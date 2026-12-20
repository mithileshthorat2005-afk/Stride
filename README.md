# STRIDE

STRIDE is a frontend-only sneaker storefront built for the Quickeee engineering assignment with Next.js (App Router), React, TypeScript and Tailwind CSS. It covers the complete shopping flow: browse a 12-product catalogue, choose a UK size, manage a persistent bag, apply eligible coupons, check out with a validated Indian address and simulated payment, and view an immutable order confirmation.

> **Demo only.** No real payment is processed, no order is shipped, and no data leaves the browser. Use fictional details only.

**Live demo:** [stride-nine-henna.vercel.app](https://stride-nine-henna.vercel.app/) · **Demo video:** [Google Drive](https://drive.google.com/file/d/11A_Sn-XeJKhOruF64O0wTeUnxIW1XwjI/view?usp=sharing)

## 1. STRIDE

STRIDE is a statically prerendered e-commerce front end with no backend, database, authentication provider or payment gateway. The bag and the most recent completed order persist in browser `localStorage`; every price, discount, coupon result and delivery fee is derived from static catalogue and coupon data at render time.

The main path is `/` → size dialog → `/bag` → `/coupons` → `/checkout` → `/success`. Every route has a loading state, and secondary routes have safe empty or fallback states.

## 2. Live Demo & Demo Video

| Resource | Link |
| --- | --- |
| Live application (Vercel) | [https://stride-nine-henna.vercel.app/](https://stride-nine-henna.vercel.app/) |
| Demonstration video | [https://drive.google.com/file/d/11A_Sn-XeJKhOruF64O0wTeUnxIW1XwjI/view?usp=sharing](https://drive.google.com/file/d/11A_Sn-XeJKhOruF64O0wTeUnxIW1XwjI/view?usp=sharing) |

The Vercel deployment was verified on 20 December 2026: `/`, `/bag`, `/coupons`, `/checkout` and `/success` all returned HTTP 200. The deployment is frontend-only and requires no environment variables, API routes or external services.

## 3. Screenshots

| Catalogue — desktop | Bag with coupon — desktop |
| --- | --- |
| ![Catalogue page on desktop](docs/screenshots/01-catalogue-desktop.png) | ![Bag page with RUN20 applied on desktop](docs/screenshots/02-bag-desktop.png) |
| **Checkout — mobile** | **Order confirmation — desktop** |
| ![Checkout with cash on delivery on mobile](docs/screenshots/04-checkout-mobile.png) | ![Order confirmation on desktop](docs/screenshots/05-success-desktop.png) |

All ten production captures (five screens at 1440×900 and 390×844) are in [`docs/screenshots/`](docs/screenshots/). They are generated from the production build with `npm run screenshots`.

## 4. Core Features

- **Catalogue:** 12 products with local SVG artwork, category filters, four sort modes, derived discount percentages, a native size dialog with unavailable sizes disabled, and an empty state when a filter matches nothing.
- **Bag:** custom external store (no Zustand or Redux) with add, increment, decrement, remove, change size, clear and quantity limit of 10 per product/variant line. Changing to a size already in the bag merges quantities. The header badge shows total quantity; a permanent live-region toast confirms additions and links to the bag.
- **Pricing and delivery:** one pricing engine performs arithmetic in integer paise. The breakdown shows Total MRP, product discount, coupon discount, delivery fee and amount payable. Delivery is free strictly above ₹999 selling subtotal (₹49 otherwise; ₹0 for an empty bag), with an "add ₹X more" shortfall hint.
- **Coupons:** five mock coupons (flat and percentage with caps). Eligibility uses the selling subtotal before coupon and delivery. The coupons page splits available and unavailable offers with specific reasons, highlights the highest-value eligible offer, supports manual code entry and keeps one coupon active. Bag edits that invalidate the applied coupon remove it and show a dismissible notice.
- **Checkout:** fictional saved Indian addresses can be selected, edited or added with field-level validation. Payment options are UPI (app quick-pick or UPI ID, including deterministic `fail@upi` failure), card (demo formatting, brand detection and validation; details remain in memory only), net banking (11 banks) and cash on delivery (available only when payable is strictly below ₹5,000). A synchronous lock prevents duplicate submissions, and processing takes 1.4 seconds before an explicit success or failure state. Failure keeps the bag unchanged and allows retry.
- **Confirmation:** a unique order ID and deep-frozen order snapshot are saved on success. Prepaid orders show as paid; COD orders show the amount due on delivery. Refreshing `/success` restores the snapshot; direct visits without an order show a safe fallback; **Continue shopping** clears both bag and order.
- **Global UX:** fixed footer with the exact text `Made with ❤️ by Mithilesh Thorat`, layout spacing so controls stay clear of it, responsive layouts from 360 px to 1440 px, keyboard-operable dialogs with explicit focus wrapping, visible focus styles, labelled controls and reduced-motion support.

## 5. Technology Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15.5.31 (App Router, static routes) |
| UI | React 19.0.0 / React DOM 19.0.0 |
| Language | TypeScript 5.7.2 (strict, `noUncheckedIndexedAccess`) |
| Styling | Tailwind CSS 3.4.17 with CSS custom properties |
| Icons and fonts | `lucide-react`; Space Grotesk and Inter through `next/font/google` (self-hosted at build) |
| Unit tests | Vitest 5.1.2 (node environment) |
| Browser tests | `puppeteer-core` 26.3.0 driving system Edge/Chrome (dev only) |
| Linting | ESLint 8.57.1 via `next lint` |

No state-management, form, payment or analytics libraries are used.

## 6. Local Setup

Requires Node.js 22.12+ (developed and verified on Node 24.11.0) and npm. For browser tests and screenshots, a local Chromium-based browser (Chrome, Edge or Chromium) is also required.

```bash
npm install
npm run dev          # http://localhost:3000
```

Production build and checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e     # requires the build above; starts/stops production server on port 3100
npm run screenshots  # optional; requires the build; renders the ten PNGs on port 3101
```

`test:e2e` and `screenshots` refuse to reuse an already-running port. Override with `E2E_PORT`, `SCREENSHOT_PORT` or `E2E_BASE_URL`; set `E2E_BROWSER_PATH` if the browser is not in a standard location.

## 7. Architecture & Engineering Decisions

- **Static shell, client islands.** All routes are statically prerendered. The root layout, header, footer and containers are server components; catalogue controls, bag, coupons, checkout, confirmation and `BagRuntime` are small client components.
- **Pure domain layer.** `lib/` contains deterministic, unit-tested logic for bag operations, pricing, coupons, address validation, payment validation, order snapshots, storage wrappers and catalogue filtering/sorting. Static fixtures live in `data/`, shared contracts in `types/`.
- **Custom external stores.** `store/bag-store.ts` and `store/order-store.ts` use `useSyncExternalStore` with a stable server snapshot (`hydrated: false`) and one-time hydration in `BagRuntime`, avoiding hydration mismatches. Checkout reads the bag store synchronously at click time so payment revalidates fresh state rather than stale UI values.
- **Derived state, minimal persistence.** Only `stride.bag.v1` (version, product/variant IDs, quantities, coupon code) and a validated `stride.order.v1` snapshot are persisted. Totals, counts, eligibility and labels are always derived. Storage access is guarded; invalid JSON, unknown products or variants, bad quantities, duplicate lines and invalid orders are sanitized or discarded and cleaned data is written back.
- **One pricing engine.** `lib/pricing.ts` uses integer paise internally and returns whole rupees. Coupons are evaluated on the pre-coupon, pre-delivery selling subtotal; delivery is decided on the same pre-coupon subtotal; COD eligibility uses the final payable amount. Bag, coupons, checkout and order snapshot all derive from `summarizeBag`.
- **Safe mock payments.** Payment states are explicit (`idle`, `processing`, `success`, `failed`). A synchronous ref lock and disabled controls prevent duplicate orders, the simulation timer is cleared on unmount, and the order is saved before the bag is cleared. Card, UPI and CVV inputs stay in component memory only; the order stores just a safe label such as `UPI · Google Pay`.
- **Immutable confirmation.** `createOrderSnapshot` deep-freezes the order items, pricing and top-level object. Persisted snapshots are re-validated and re-frozen on load rather than recomputed from the current catalogue.
- **Accessible interactions.** Native `<dialog>` elements, a Tab/Shift+Tab focus wrap utility, body scroll locking with cleanup, semantic form labels, live regions for toast/notices and visible focus rings cover keyboard and screen-reader basics.

For the three system diagrams and module map see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md); for rationale and trade-offs see [`docs/DESIGN_DECISIONS.md`](docs/DESIGN_DECISIONS.md).

## 8. Testing

Final verification on the cleaned source:

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | Pass (exit 0) |
| Lint | `npm run lint` | Pass, 0 findings (only Next's `next lint` deprecation notice) |
| Unit tests | `npm test` | 11 files, **175/175 tests passed** |
| Production build | `npm run build` | Pass; 7 static routes, 9/9 pages generated, 103 kB shared JS |
| Browser E2E | `npm run test:e2e` | **15/15 scenarios passed** in 163.8 s against `next start` |
| Live deployment | Vercel routes | `/`, `/bag`, `/coupons`, `/checkout`, `/success` returned HTTP 200 on 20 Dec 2026 |

Unit tests cover pricing arithmetic and boundaries (₹998/₹999/₹1,000, empty bag), coupon eligibility/caps/rounding/expiry, bag invariants, address and payment validation, order snapshot freezing, storage corruption and catalogue filtering/sorting. E2E scenarios run in isolated browser contexts against the production build and assert no console errors, page errors or HTTP ≥ 400 responses. They cover UPI success, card and COD flows, delivery thresholds, high-value COD blocking, address editing/adding, coupon invalidation, corrupted storage recovery, `fail@upi` retry, fallbacks, duplicate-click protection, keyboard/focus/reduced-motion behaviour and five responsive layouts (360, 390, 768, 1024 and 1440 px).

Full evidence and testing notes are in [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md); requirement mapping is in [`docs/ASSIGNMENT_CHECKLIST.md`](docs/ASSIGNMENT_CHECKLIST.md).

## 9. Trade-offs & Limitations

- **Frontend-only demo:** there is no backend, account system, order fulfilment, real payment gateway or server-side persistence. Orders and bag data exist only in the current browser's `localStorage`. Tabs are not kept in sync, and addresses added or edited during checkout reset on refresh.
- **Simplified mock validation:** card brand detection uses public test prefixes, expiry/CVV checks are basic, and no credentials are verified. UPI ID validation is shape-based; `fail@upi` is the deterministic failure path.
- **Catalogue scope:** the catalogue supports category filters and sorting but has no free-text search.
- **Unresolved dependency advisories:** `npm audit` reports 7 advisories (6 moderate, 1 high, 0 critical) in the ESLint 8 dev chain and the Next 15/PostCSS tooling chain. Available fixes require semver-major upgrades (`eslint@10` and `next@16`), which were not applied during the submission freeze and `npm audit fix --force` was not run. The risk remains open and should be addressed by upgrading after submission; the app is statically rendered and accepts no user-supplied CSS, uploads or source maps.
- **Accessibility and browser coverage:** keyboard, focus, semantics, live regions, reduced-motion and contrast tokens were checked through scripted Chromium/Edge tests and manual calculation. No automated axe/Pa11y scan, screen-reader session, Firefox, Safari or physical-device run was performed. Hairline dividers and subtle form-control borders are intentionally low-contrast and may not meet 3:1 non-text contrast; compact catalogue filter tabs and some inline links also have hit areas below 44 px.
- **Tooling caveats:** `next lint` prints a deprecation notice in Next 15, though it exits 0 with no findings. E2E and screenshot scripts require ports 3100 and 3101 to be free unless overridden. Screenshots contain the local capture date and randomly generated order IDs; amounts and order contents are deterministic.
