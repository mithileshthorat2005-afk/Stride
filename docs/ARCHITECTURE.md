# Architecture

STRIDE is a statically prerendered Next.js App Router application with client-side islands and browser-only persistence. There is no server API, database, authentication provider or real payment integration. This document describes the runtime topology, module boundaries, state flow, business pipelines and test tooling.

## 1. System context

```mermaid
flowchart LR
  shopper["Shopper (desktop or mobile browser)"]
  shell["Next.js App Router shell (static HTML + RSC payload)"]
  islands["Client islands (catalogue selector, bag, coupons, checkout, success, BagRuntime)"]
  domain["Pure domain layer (lib/ + data/)"]
  storage[("Browser localStorage: stride.bag.v1 + stride.order.v1")]

  shopper -->|"requests routes"| shell
  shell -->|"hydrates"| islands
  shopper <-->|"interactions"| islands
  islands -->|"pure calls"| domain
  islands <-->|"read / write via guarded helpers"| storage
```

- No HTTP requests are made after the initial page load (fonts and product SVGs are self-hosted assets from the build/public folder).
- The server only renders HTML/RSC. Every route is marked `○ (Static)` in the production build output.
- The browser owns all live state; `localStorage` is optional and failures degrade to an in-memory session.

## 2. Layered architecture

```mermaid
flowchart TB
  subgraph presentation["Presentation (app/ + components/)"]
    routes["Routes: /, /bag, /coupons, /checkout, /success"]
    serverShell["Server shell: layout, Header, Footer, Container"]
    clientUI["Client islands: Catalogue, BagView, CouponsView, CheckoutView, OrderSuccess, BagRuntime, BagLink, dialogs"]
  end

  subgraph state["State (store/)"]
    bagStore["bag-store.ts (useSyncExternalStore)"]
    orderStore["order-store.ts (useSyncExternalStore)"]
  end

  subgraph domainLayer["Domain (lib/ + data/ + types/)"]
    pricing["pricing.ts + bag-pricing.ts"]
    couponsLib["coupons.ts"]
    bagLib["bag.ts"]
    addressLib["address.ts"]
    paymentLib["payment-validation.ts"]
    orderLib["order.ts + order-storage.ts"]
    storageLib["storage.ts"]
    catalogueLib["catalogue.ts + currency.ts"]
    fixtures["data/: products, coupons, addresses, payment-options"]
  end

  subgraph browser["Browser"]
    ls[("localStorage")]
    timer["setTimeout (1.4 s payment simulation)"]
  end

  routes --> serverShell
  routes --> clientUI
  clientUI --> bagStore
  clientUI --> orderStore
  clientUI --> pricing
  clientUI --> couponsLib
  clientUI --> paymentLib
  clientUI --> addressLib
  clientUI --> orderLib
  bagStore --> bagLib
  bagStore --> couponsLib
  bagStore --> storageLib
  bagStore --> pricing
  orderStore --> orderLib
  orderStore --> storageLib
  bagLib --> fixtures
  couponsLib --> fixtures
  pricing --> fixtures
  orderLib --> pricing
  storageLib <--> ls
  clientUI --> timer
```

## 3. Routes and app shell

```mermaid
flowchart LR
  layout["app/layout.tsx (server)"] --> header["Header (server) + BagLink (client)"]
  layout --> main["main (reserves bottom space for fixed footer)"]
  layout --> footer["Footer (server, fixed, exact credit text)"]
  layout --> runtime["BagRuntime (client, hydrates stores + live toast region)"]
  main --> home["/ → Catalogue"]
  main --> bag["/bag → BagView"]
  main --> coupons["/coupons → CouponsView"]
  main --> checkout["/checkout → CheckoutView"]
  main --> success["/success → OrderSuccess"]
```

| Route | Entry component | Client? | Loading fallback | Empty/guard state |
| --- | --- | --- | --- | --- |
| `/` | `app/page.tsx` → `Catalogue` | Client (catalogue filtering is interactive) | `app/loading.tsx` + `CatalogueLoading` | `CatalogueEmptyState` when filters match nothing |
| `/bag` | `BagView` | Client | `app/bag/loading.tsx` → `PageLoading` | "Your bag is empty" with continue shopping |
| `/coupons` | `CouponsView` | Client | `app/coupons/loading.tsx` → `PageLoading` | Empty-bag summary and ineligible reasons |
| `/checkout` | `CheckoutView` | Client | `app/checkout/loading.tsx` → `PageLoading` | "Your bag is empty" after completed order |
| `/success` | `OrderSuccess` | Client | `app/success/loading.tsx` → `PageLoading` | "No recent order" fallback |

`BagRuntime` is always mounted by the root layout. On first effect it calls `hydrateBagStore()` and `hydrateOrderStore()` once, then keeps the single `role="status"` toast region mounted.

All routes render `PageLoading` while a store is not yet hydrated (`hydrated === false`), so no route flashes wrong totals or stale content during client hydration.

## 4. Domain module responsibilities

| Module | Purity | Responsibility | Key exports |
| --- | --- | --- | --- |
| `lib/pricing.ts` | Pure | Integer-paise price arithmetic (integer input/output rupee API) | `calculatePricing`, `calculateLineTotal`, `FREE_DELIVERY_THRESHOLD`, `DELIVERY_FEE` |
| `lib/bag-pricing.ts` | Pure | Composes sanitized bag + catalogue + coupons + clock into display lines, coupon evaluation, pricing and best coupon | `summarizeBag` |
| `lib/coupons.ts` | Pure (clock injected) | Coupon lookup, discount calculation, eligibility + reasons, manual entry resolution, best coupon, formatting | `evaluateCoupon`, `calculateCouponValue`, `resolveCouponEntry`, `getBestCoupon`, `formatCouponExpiry`, `formatCouponDiscount` |
| `lib/bag.ts` | Pure | Immutable bag operations, quantity caps, variant merge, sanitization, coupon revalidation, line resolution | `addBagItem`, `incrementBagItem`, `decrementBagItem`, `setBagItemQuantity`, `removeBagItem`, `changeBagItemVariant`, `sanitizeBagState`, `revalidateAppliedCoupon`, `resolveBagLines`, `getSellingSubtotal` |
| `lib/address.ts` | Pure | Mobile normalization and Indian address validation/trimming | `normalizeMobile`, `validateAddressDraft`, `normalizeAddressDraft`, `isDeliveryAddressValid` |
| `lib/payment-validation.ts` | Pure (clock injected) | Card formatting/brand detection/expiry, UPI ID pattern, bank/COD validation, safe method labels, `fail@upi` flag | `validatePayment`, `detectCardBrand`, `formatCardNumber`, `formatExpiry`, `formatCvv`, `COD_MAX_PAYABLE_EXCLUSIVE` |
| `lib/order.ts` | Pure (clock/random injected) | Order ID generation, deep-frozen snapshot creation, delivery date calculation/formatting | `createOrderSnapshot`, `generateOrderId`, `calculateEstimatedDeliveryDate`, `formatOrderDateTime`, `formatEstimatedDeliveryDate` |
| `lib/order-storage.ts` | Side-effecting storage wrapper | Persist/load/clear/validate `OrderSnapshot`; rejects malformed fields and strips extra keys | `loadOrderSnapshot`, `saveOrderSnapshot`, `clearOrderSnapshot` |
| `lib/storage.ts` | Side-effecting guarded wrapper | Versioned keys, browser storage lookup, safe raw read/JSON parse/write/remove | `BAG_STORAGE_KEY`, `ORDER_STORAGE_KEY`, `getBrowserStorage`, `readStoredText`, `readJson`, `writeJson`, `removeStoredItem` |
| `lib/catalogue.ts` | Pure | Search, category filter, sorting helpers for the 12-product catalogue | `getCatalogueProducts`, `CATEGORY_FILTERS`, `SORT_OPTIONS` |
| `lib/currency.ts` | Pure | INR formatting (`Intl.NumberFormat("en-IN")`) | `formatINR` |
| `data/*.ts` | Static fixtures | 12 products + variants, 5 coupons, 2 fictional addresses, UPI apps/banks/demo cards | typed readonly arrays |

Types are shared from `types/product.ts`, `bag.ts`, `coupon.ts`, `address.ts`, `payment.ts`, `order.ts`.

## 5. State stores and persistence lifecycle

### Store contract

Both stores follow the same pattern:

```ts
let state: StoreState = { hydrated: false, ... }; // shared by SSR and first client render
const listeners = new Set<() => void>();
function subscribe(listener) { ... }
function getSnapshot() { return state; }
function getServerSnapshot() { return SERVER_STATE; }
```

- `useBagStore()` / `useOrderStore()` call `useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)`.
- `getBagStoreState()` / `getOrderStoreState()` expose the current snapshot for synchronous event-time reads (checkout revalidation).
- Actions call pure functions, persist when needed, update the single `state` object immutably, then emit to all listeners.

### Hydration and write-back

```mermaid
sequenceDiagram
  participant SSR as Server render
  participant UI as Client components
  participant Runtime as BagRuntime
  participant Bag as bag-store
  participant Order as order-store
  participant LS as localStorage

  SSR-->>UI: hydrated=false snapshot (badge 0, PageLoading on protected views)
  UI->>Runtime: mount effect runs once
  Runtime->>Bag: hydrateBagStore()
  Bag->>LS: readStoredText + readJson(stride.bag.v1)
  Bag->>Bag: sanitizeBagState + revalidateAppliedCoupon(now)
  alt raw existed but corrupt or changed after cleaning
    Bag->>LS: writeJson(cleaned bag)
  end
  Bag-->>UI: emit hydrated=true + cleaned bag (+ coupon notice if removed)
  Runtime->>Order: hydrateOrderStore()
  Order->>LS: readStoredText + loadOrderSnapshot(stride.order.v1)
  alt raw existed but invalid
    Order->>LS: clearOrderSnapshot()
  end
  Order-->>UI: emit hydrated=true + valid order or null
  Runtime->>Runtime: feedback changes schedule 6 s auto-dismiss timer
```

### Bag action flow

```mermaid
sequenceDiagram
  participant User as User action
  participant Store as bag-store
  participant Pure as lib/bag.ts + lib/coupons.ts
  participant LS as localStorage
  participant UI as Subscribed components

  User->>Store: addToBag / increment / decrement / set quantity / remove / change variant / apply coupon
  Store->>Pure: compute next immutable PersistedBagState
  Store->>Pure: revalidateAppliedCoupon(next, products, coupons, now)
  alt coupon invalidated
    Pure-->>Store: bag without coupon + removedMessage
  end
  Store->>LS: writeJson(stride.bag.v1, bag) (guarded)
  Store-->>UI: emit new snapshot
  UI->>UI: BagLink badge, BagView/CouponsView/CheckoutView re-render, notice/toast
```

### Persisted data contracts

```json
// stride.bag.v1
{
  "version": 1,
  "items": [
    { "productId": "vayu-drift-low", "variantId": "vayu-drift-low-uk-9", "quantity": 2 }
  ],
  "couponCode": "RUN20"
}
```

```json
// stride.order.v1 (shape after validation; prices frozen at payment time)
{
  "orderId": "STR-M8X1K2-4F9QA",
  "createdAt": "2026-12-19T18:29:00.000Z",
  "items": [
    {
      "productId": "vayu-drift-low",
      "variantId": "vayu-drift-low-uk-9",
      "brand": "Vayu",
      "name": "Drift Low",
      "size": 9,
      "image": "/images/products/drift-low.svg",
      "imageAlt": "Vayu Drift Low running sneaker in sand and olive",
      "price": 899,
      "mrp": 1299,
      "quantity": 2,
      "lineTotal": 1798
    }
  ],
  "pricing": {
    "totalMrp": 2598,
    "sellingSubtotal": 1798,
    "productDiscount": 800,
    "couponDiscount": 200,
    "deliveryFee": 0,
    "payable": 1598,
    "savings": 1000,
    "freeDeliveryShortfall": 0
  },
  "couponCode": "STRIDE200",
  "paymentMethod": "upi",
  "paymentMethodLabel": "UPI · Google Pay",
  "paymentStatus": "paid",
  "amountDueOnDelivery": 0,
  "estimatedDeliveryDate": "2026-12-23"
}
```

No addresses, payment drafts, UPI IDs, card numbers, CVVs or expiry values are present in either key.

## 6. Pricing and coupon pipeline

```mermaid
flowchart LR
  bagState["BagStoreState.bag"] --> sanitize["Sanitize on hydrate + resolveBagLines"]
  products["data/products.ts"] --> sanitize
  sanitize --> lines["Valid in-stock lines with product + variant"]
  lines --> pricingLines["getPricingLines (price, mrp, qty)"]
  lines --> subtotal["sellingSubtotal"]
  subtotal --> couponEval["evaluateCoupon(applied coupon, subtotal, now)"]
  coupons["data/coupons.ts + injected now"] --> couponEval
  couponEval -->|eligible| discount["couponDiscount"]
  couponEval -->|ineligible| zero["couponDiscount = 0 + reason"]
  pricingLines --> engine["calculatePricing(lines, couponDiscount)"]
  discount --> engine
  engine --> breakdown["totalMrp, productDiscount, couponDiscount, deliveryFee, payable, savings, freeDeliveryShortfall"]
  subtotal --> best["getBestCoupon(coupons, subtotal, now)"]
  best --> bestHighlight["Best offer highlight on /coupons"]
  breakdown --> bagView["BagView + PriceBreakdown"]
  breakdown --> checkout["CheckoutView + summary + pay button"]
  breakdown --> snapshot["createOrderSnapshot pricing"]
```

Key ordering rules:

1. Selling subtotal is computed from valid lines only, before coupon or delivery.
2. Coupon eligibility checks expiry → empty bag → minimum order against that subtotal.
3. Coupon value is capped by its own rule and by the subtotal.
4. Delivery fee is decided on the pre-coupon selling subtotal (`≤ ₹999 → ₹49`, `> ₹999 → ₹0`).
5. Payable clamps at zero and is used for COD eligibility (`payable < ₹5,000`).

## 7. Payment flow and state machine

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Processing: handlePay() revalidates fresh state, acquires ref lock
  Processing --> Failed: timer ends and simulatedFailure is true (fail@upi)
  Processing --> Success: timer ends and payment valid
  Failed --> Processing: retry Pay
  Failed --> Idle: edit address or payment detail
  Success --> [*]: save order, clear bag, router.push('/success')
```

```mermaid
sequenceDiagram
  actor User
  participant Checkout as CheckoutView
  participant Lock as submissionLockRef
  participant Bag as getBagStoreState + summarizeBag
  participant Pay as validatePayment
  participant Order as createOrderSnapshot + saveOrder
  participant Timer as setTimeout 1400 ms

  User->>Checkout: Click Pay / Place order (possibly repeatedly)
  Checkout->>Lock: Check and set synchronously
  alt already locked or busy
    Checkout-->>User: ignore click
  end
  Checkout->>Bag: fresh hydrated bag + recomputed summary at click time
  Checkout->>Checkout: revalidate applied coupon and selected address
  Checkout->>Pay: validatePayment(effectivePayment, fresh payable, now)
  alt invalid
    Checkout-->>User: failed alert (no timer, lock released)
  else valid
    Checkout->>Timer: schedule 1400 ms
    Checkout-->>User: Processing… (buttons/fieldset disabled, aria-busy)
    Timer->>Checkout: timeout fires
    alt fail@upi simulatedFailure
      Checkout->>Lock: release lock
      Checkout-->>User: failed alert; bag unchanged; retry allowed
    else success
      Checkout->>Order: create deep-frozen snapshot + saveOrder(stride.order.v1)
      Checkout->>Checkout: clearBag()
      Checkout-->>User: router.push('/success')
    end
  end
```

Guards against duplicate orders:

- `submissionLockRef` acquired synchronously before any state update.
- Buttons disabled and fieldsets disabled while `processing` or `success`.
- Timer is cleared on unmount.
- Order is saved and bag is cleared in the same callback; returning to `/checkout` shows the empty-bag guard.
- `/success` only renders a confirmation when a valid persisted snapshot exists.

## 8. Order snapshot lifecycle

```mermaid
flowchart LR
  paySuccess["Successful demo payment"] --> create["createOrderSnapshot (deep frozen)"]
  create --> save["saveOrder → validate + write stride.order.v1"]
  save --> clear["clearBag → stride.bag.v1 emptied"]
  clear --> route["router.push('/success')"]
  route --> success["OrderSuccess reads snapshot"]
  save --> refresh["Refresh /success → hydrateOrderStore restores same snapshot"]
  success --> continue["Continue shopping: clearBag + clearOrder → /#catalogue"]
  direct["Direct /success or after clearing"] --> fallback["No recent order fallback"]
  corrupt["Corrupt or invalid stored order"] --> hydrate["hydrateOrderStore clears raw value"] --> fallback
```

Order snapshot validation (`lib/order-storage.ts`) checks every required field, allowed UK sizes, payment method IDs, payment status values, finite non-negative numbers, timestamp/date formats, non-empty items and pricing shape. The object is rebuilt from recognised fields only, so unknown extra properties are stripped and the snapshot is re-frozen. It is a structural/safety check — it does not re-derive totals from the current catalogue, because the snapshot is intentionally immutable at purchase time.

## 9. Component map and rendering strategy

| Component | Type | Notes |
| --- | --- | --- |
| `app/layout.tsx` | Server | Fonts, metadata, viewport, shell, `BagRuntime` |
| `Header`, `Footer`, `Container`, `PageLoading` | Server/shared | Static chrome; `BagLink` is the only client part of the header |
| `BagLink` | Client | Reads bag count; renders `aria-label="Shopping bag, N items"` |
| `BagRuntime` | Client | Hydration once, toast live region, 6 s auto-dismiss timer |
| `Catalogue`, `CatalogueToolbar`, `ProductGrid`, `ProductCard`, `ProductVariantSelector`, `CatalogueEmptyState`, `CatalogueLoading`, `CollectionIntro` | Client / shared | Filter/sort/search, native dialog size picker, add-to-bag |
| `BagView`, `BagVariantDialog`, `CouponNotice` | Client | Lines, steppers, remove, size-change dialog, applied coupon status, pricing summary |
| `CouponsView` | Client | Manual form, available/unavailable cards, best-offer highlight, applied banner |
| `CheckoutView`, `AddressSection`, `PaymentSection` | Client | Address management, payment panels/validation, summary, sticky/mobile pay controls |
| `OrderSuccess` | Client | Immutable confirmation, COD/prepaid wording, reduced-motion-safe check animation, fallback |
| `PriceBreakdown` | Shared | Single renderer for pricing rows, used by Bag, Checkout and Success |
| `dialogFocus.ts`, `useBodyScrollLock.ts` | Client utilities | Explicit Tab wrap for modal dialogs; body scroll lock with cleanup |

## 10. Error handling and edge cases

| Situation | Behaviour |
| --- | --- |
| `localStorage` missing/blocked/quota error | Guarded helpers return `null`/no-op; stores continue in memory |
| Corrupt JSON or wrong version in bag | Sanitized to valid state; rewritten cleanly if raw existed |
| Unknown product/variant, unavailable size or bad quantity in storage | Dropped; duplicates merged and capped at 10; cleaned state rewritten |
| Applied coupon unknown/expired/min not met on hydration | Removed; transient notice explains non-empty-bag removals |
| Coupon invalidated by bag edit | Removed immediately; notice rendered on Bag/Coupons/Checkout |
| Empty bag checkout | "Your bag is empty" guard; no payment possible |
| Direct `/success` with no snapshot | "No recent order" fallback with continue shopping link |
| Stale/invalid stored order | Removed during hydration; fallback shown |
| `fail@upi` simulated failure | Lock released, alert shown, bag preserved, retry allowed |
| COD selected then payable reaches ₹5,000+ | Method derived as unselected; pay disabled with explicit reason |
| Component unmount during processing | Timeout cleared; no setState after unmount |
| Missing/invalid runtime image or route | Routes use local assets; favicon provided by `app/icon.svg`; E2E fails on any HTTP ≥ 400 |

## 11. Testing architecture

```mermaid
flowchart LR
  subgraph unit["Unit layer (Vitest, node env)"]
    u1["pricing.test.ts"]
    u2["coupons.test.ts"]
    u3["bag.test.ts"]
    u4["address.test.ts"]
    u5["payment-validation.test.ts"]
    u6["order.test.ts"]
    u7["storage.test.ts"]
    u8["catalogue / currency / products / empty-state tests"]
  end

  subgraph browserTests["Browser layer (puppeteer-core + system Edge/Chrome)"]
    runner["scripts/run-e2e-prod.js: build check → next start :3100 → spawn flows → taskkill/SIGTERM"]
    flows["tests/e2e/flows.js: 10 functional/keyboard flows + 5 responsive layouts"]
    helpers["tests/e2e/helpers.js: launch/session/actions/assertions/metrics"]
    shots["scripts/capture-screenshots.js: production server :3101 → 10 PNGs"]
  end

  prod["Production build (.next, required by both browser scripts)"]
  unit --> source["lib/ components/ data/"]
  runner --> prod
  runner --> flows
  flows --> helpers
  shots --> helpers
  shots --> prod
```

- Unit tests run pure functions with injected clocks (`now`) for expiry/payment/order boundary cases and `MemoryStorage`/failing storage doubles for persistence.
- E2E tests launch a fresh browser context per scenario, against `next start` (never dev mode). Every flow asserts no console errors, no page errors and no HTTP status ≥ 400.
- Scripts are deterministic and tear down the temporary server; `E2E_PORT`, `SCREENSHOT_PORT`, `E2E_BASE_URL`, `E2E_BROWSER_PATH` allow reruns on other machines/ports.

## 12. Deployment topology

```mermaid
flowchart LR
  browser["Browser"] -->|"HTTPS"| cdn["Vercel edge/CDN"]
  cdn --> html["Prerendered HTML + RSC payload + assets"]
  browser <--> local[("Browser localStorage")]
```

- The application is live at [https://stride-nine-henna.vercel.app/](https://stride-nine-henna.vercel.app/) on Vercel.
- The deployment serves the five application routes (`/`, `/bag`, `/coupons`, `/checkout`, `/success`) with HTTP 200.
- No environment variables, server functions, databases or external domains are required at runtime.
- The same production output runs locally with `npm run build` + `npm run start`.
