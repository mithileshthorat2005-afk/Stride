# Architecture

STRIDE is a statically prerendered Next.js App Router application with browser-only state and persistence. There is no API layer, database, authentication or real payment integration. See [`DESIGN_DECISIONS.md`](DESIGN_DECISIONS.md) for rationale and [`TEST_REPORT.md`](TEST_REPORT.md) for verification evidence.

## 1. System overview

```mermaid
flowchart LR
  subgraph Delivery["Build and hosting"]
    Static["Static HTML, RSC payload and assets<br/>Vercel deployment or next start"]
  end

  subgraph Browser["Browser"]
    Shell["Server-rendered shell<br/>layout, Header, Footer, Container"]
    UI["Client islands<br/>catalogue, bag, coupons, checkout, confirmation, BagRuntime"]
    Stores["External stores<br/>bag-store.ts, order-store.ts"]
    Domain["Pure domain modules<br/>lib/"]
    Fixtures["Static fixtures<br/>data/"]
    LS[("localStorage<br/>stride.bag.v1, stride.order.v1")]
  end

  Static --> Shell
  Static --> UI
  Shell --> UI
  UI --> Stores
  UI --> Domain
  Stores --> Domain
  Domain --> Fixtures
  Stores <--> LS
```

- Every route is prerendered; the browser owns all live state and persistence.
- After initial page load there are no runtime API calls. Product SVGs are local assets and fonts are self-hosted at build time.
- `lib/` stays independent of React and storage side effects (pure functions with injectable clocks/randomness), while `store/` coordinates persistence and subscriptions.

## 2. Routes and component boundaries

| Route | Entry component | Loading state | Empty / fallback state |
| --- | --- | --- | --- |
| `/` | `app/page.tsx` → `CollectionIntro`, `Catalogue` | `CatalogueLoading` via `app/loading.tsx` | `CatalogueEmptyState` when a category has no matches |
| `/bag` | `app/bag/page.tsx` → `BagView` | `PageLoading` | "Your bag is empty" with continue-shopping link |
| `/coupons` | `app/coupons/page.tsx` → `CouponsView` | `PageLoading` | Empty-bag explanation and unavailable reasons |
| `/checkout` | `app/checkout/page.tsx` → `CheckoutView` | `PageLoading` | "Your bag is empty" guard |
| `/success` | `app/success/page.tsx` → `OrderSuccess` | `PageLoading` | "No recent order" fallback |

`app/layout.tsx` is a server component that renders the header, `<main>`, fixed footer and `BagRuntime`. `BagRuntime` is a client component mounted once per page: its effect hydrates both stores and hosts the permanent `role="status"` toast region. `BagLink` is the only client part of the header.

## 3. Module responsibilities

| Area | Files | Responsibility |
| --- | --- | --- |
| Pricing | `lib/pricing.ts` | Integer-paise calculations with whole-rupee input/output, delivery rule, free-delivery shortfall |
| Bag summary | `lib/bag-pricing.ts` | Composes bag, catalogue, coupons and clock into lines, coupon discount and one `PriceBreakdown` |
| Bag domain | `lib/bag.ts` | Immutable add/remove/quantity/variant operations, sanitization, coupon revalidation, line resolution |
| Coupons | `lib/coupons.ts` | Lookup, eligibility, flat/percentage discount caps, manual entry, best coupon, formatting |
| Address | `lib/address.ts` | Mobile normalization, Indian mobile/PIN and required-field validation |
| Payments | `lib/payment-validation.ts` | Card formatting/brand detection/expiry, UPI ID validation, net-banking and COD rules, safe labels |
| Orders | `lib/order.ts`, `lib/order-storage.ts` | ID generation, deep-frozen snapshot creation, date formatting, guarded validation/load/save/clear |
| Storage | `lib/storage.ts` | Versioned keys, `localStorage` lookup, safe read/parse/write/remove |
| Catalogue | `lib/catalogue.ts`, `lib/currency.ts` | Category filter, stable sorting and INR formatting |
| State | `store/bag-store.ts`, `store/order-store.ts` | `useSyncExternalStore` subscriptions, hydration, persistence and actions |
| Fixtures | `data/products.ts`, `coupons.ts`, `addresses.ts`, `payment-options.ts` | 12 products, 5 coupons, 2 fictional addresses, UPI apps, 11 banks, card demo values |
| Types | `types/*.ts` | Shared contracts for products, bag, coupons, address, payment and orders |

## 4. Bag and pricing data flow

```mermaid
flowchart LR
  Action["Bag action or hydration"] --> Pure["Pure bag operation or sanitization<br/>lib/bag.ts"]
  Pure --> Revalidate["revalidateAppliedCoupon<br/>selling subtotal before coupon/delivery"]
  Revalidate --> Persist["Write cleaned state to stride.bag.v1"]
  Revalidate --> Store["Emit new store snapshot"]
  Store --> Summary["summarizeBag"]
  Products["products fixture"] --> Summary
  Coupons["coupons fixture"] --> Summary
  Summary --> Lines["Resolved in-stock lines"]
  Summary --> Coupon["Coupon evaluation on selling subtotal"]
  Lines --> Pricing["calculatePricing (integer paise)"]
  Coupon --> Pricing
  Pricing --> Screens["Bag, Coupons, Checkout, order snapshot"]
```

Key rules:

1. Only `{ version, items: [{ productId, variantId, quantity }], couponCode }` is stored; totals and counts are derived on every render.
2. Hydration reads storage once, sanitizes against the current catalogue (dropping unknown/out-of-stock entries, merging duplicates, capping at 10, rejecting bad quantities/coupons) and rewrites cleaned state when stored text existed and differed.
3. Coupon eligibility checks expiry, empty bag, then minimum order against the selling subtotal before coupon and delivery.
4. Percentage discounts round to the nearest rupee and are capped by `maxDiscount` and the subtotal; flat discounts are clamped to the subtotal.
5. Delivery is free strictly above ₹999 selling subtotal; otherwise a non-empty bag pays ₹49. Empty bag delivery is ₹0.
6. Every bag mutation revalidates the applied coupon; an invalid coupon is removed with an explanatory notice. Checkout revalidates again at submission time.
7. `getBestCoupon` picks the highest actual discount among eligible coupons; ties keep fixture order.

## 5. Checkout and order lifecycle

```mermaid
flowchart TD
  Idle["Idle"] -->|"Pay clicked: revalidate fresh bag, coupon, address and payment; acquire ref lock"| Processing["Processing<br/>1,400 ms simulated timer"]
  Idle -->|"Validation fails"| Failed["Failed<br/>role=alert message"]
  Processing -->|"fail@upi simulated failure: release lock"| Failed
  Failed -->|"Edit address or payment details"| Idle
  Failed -->|"Retry"| Processing
  Processing -->|"Valid payment"| Snapshot["Create deep-frozen order snapshot<br/>save stride.order.v1"]
  Snapshot --> Clear["Clear bag and stride.bag.v1"]
  Clear --> Success["Navigate to /success<br/>render snapshot"]
  Success --> Refresh["Refresh restores the same snapshot"]
  Success --> Continue["Continue shopping:<br/>clear order + bag, go to /#catalogue"]
```

Payment and order invariants:

- The submission lock is a `useRef` flag acquired synchronously before state updates; buttons/fieldsets are also disabled while processing or successful. The simulation timer is cleared on unmount.
- Failure leaves the bag intact, releases the lock and allows editing or retry. Success saves the order before clearing the bag, so back navigation to `/checkout` hits the empty-bag guard.
- `createOrderSnapshot` copies items, pricing, coupon code, safe payment label, status and dates into a deep-frozen object. Prepaid orders use `paymentStatus: "paid"` with zero due on delivery; COD orders use `"due_on_delivery"` with the full payable amount due.
- `sanitizeOrderSnapshot` validates every persisted field, allowed sizes and payment enums, rebuilds only known fields and re-freezes the result. Invalid stored snapshots are removed during hydration.
- Card, UPI, CVV and address-form data never enter `localStorage` or the order snapshot. Only safe labels such as `UPI · Google Pay` or `Card · Visa ending 1111` are kept.

## 6. Accessibility, shell and responsive behaviour

- Native `<dialog>` with `showModal()` provides modal semantics; `components/ui/dialogFocus.ts` wraps Tab/Shift+Tab inside enabled visible controls and `useBodyScrollLock` restores body overflow/padding on cleanup.
- One `<h1>` per route, landmark elements, labelled inputs, `aria-invalid`/`aria-describedby` on errors, `aria-busy` on processing/pay controls, live regions for toast/notices, and `role="alert"` for failures.
- The fixed footer contains exactly `Made with ❤️ by Mithilesh Thorat`. A shared `--footer-height` token positions the toast and mobile checkout pay bar above it; page padding and bottom spacing keep controls reachable above it.
- The checkout summary is sticky in a desktop aside (`lg` and above) and paired with a fixed mobile pay bar below `lg`. Layout checks cover 360, 390, 768, 1024 and 1440 px widths.
- `prefers-reduced-motion` disables the 420 ms confirmation check animation and skeleton pulse.

## 7. Testing and deployment

- **Unit tests (Vitest):** pure functions and storage helpers with injected clocks, deterministic random functions and in-memory/failing storage doubles. See `lib/*.test.ts` and `components/catalogue/CatalogueEmptyState.test.ts`.
- **Browser E2E (Puppeteer):** `scripts/run-e2e-prod.js` checks for a production build, starts `next start` on a dedicated port, runs `tests/e2e/flows.js` in fresh browser contexts and tears the server down. Scenarios assert no console errors, page errors or HTTP ≥ 400 responses.
- **Screenshots:** `scripts/capture-screenshots.js` replays the desktop and mobile flows against the production build and writes the ten PNGs in `docs/screenshots/`.
- **Deployment:** the static build is live on Vercel at [https://stride-nine-henna.vercel.app/](https://stride-nine-henna.vercel.app/). It needs no environment variables or server functions; local parity uses `npm run build` followed by `npm run start`. All five routes returned HTTP 200 when verified on 20 December 2026.
