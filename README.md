# STRIDE. — Premium Sneaker Store (demo e-commerce assignment)

STRIDE is a complete, frontend-only sneaker store demo built with Next.js (App Router), React, TypeScript and Tailwind CSS. It covers the full shopping journey — browse and filter a 12-product catalogue, pick a UK size, manage a persistent bag, apply eligibility-aware coupons, check out with a validated Indian address and a simulated payment method, and view an immutable order confirmation — without a backend, database, real payment gateway or paid service.

> **Demo only.** No real payment is processed, no order is shipped and no data leaves the browser. Use fictional details only.

| Quick link | Location |
| --- | --- |
| Live demo URL | **Not deployed yet** — see [Live Demo & Deployment Status](#2-live-demo--deployment-status) |
| Reviewer tour | [`docs/REVIEW_GUIDE.md`](docs/REVIEW_GUIDE.md) |
| Architecture | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) |
| Design decisions | [`docs/DESIGN_DECISIONS.md`](docs/DESIGN_DECISIONS.md) |
| Test report | [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md) |
| Assignment checklist | [`docs/ASSIGNMENT_CHECKLIST.md`](docs/ASSIGNMENT_CHECKLIST.md) |
| Demo script | [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) |
| Progress log | [`docs/PROGRESS.md`](docs/PROGRESS.md) |

---

## 1. Project Overview

- **What it is:** a production-build-verified, responsive e-commerce front end for the STRIDE sneaker brand, delivered across Phases 1.1 → 5 of the assignment.
- **Who it is for:** reviewers evaluating product thinking, front-end architecture, state management, accessibility and testing.
- **Core flow:** Catalogue (`/`) → size dialog → Bag (`/bag`) → Coupons (`/coupons`) → Checkout (`/checkout`) → Confirmation (`/success`).
- **Persistence:** bag and last completed order are stored in `localStorage` under versioned keys (`stride.bag.v1`, `stride.order.v1`); derived prices are never stored.
- **Runtime shape:** every route is statically prerendered. Only interactive islands are client components; there is no API route, server action, database or external service.

## 2. Live Demo & Deployment Status

**Status: not deployed.** The assignment asks for deployment using an existing authenticated Vercel CLI only if available. In this environment (checked 20 Dec 2026):

- no `vercel` executable on `PATH` and no global npm `vercel` package,
- no `.vercel` project link in the repository,
- no Vercel CLI config directory (`%APPDATA%\com.vercel.cli`),
- no `VERCEL_TOKEN` environment variable.

The CLI was therefore **not** installed and no URL is claimed. To deploy manually:

1. Push this repository to GitHub (already synced to `origin/main`).
2. Either import the repo at [vercel.com/new](https://vercel.com/new), or run locally after authenticating:
   ```bash
   npm install -g vercel
   vercel login
   vercel link
   vercel --prod
   ```
3. Accept the auto-detected **Next.js** framework preset. Build command: `npm run build`; install command: `npm install`; output uses the default `.next`. No environment variables are required. Node 20+ is recommended (verified locally on Node 24.11.0).
4. After deploy, smoke-test `/`, `/bag`, `/coupons`, `/checkout` and `/success`, and add the resulting URL here.

## 3. Screenshots

All ten screenshots are real captures from the production build (`npm run build && npm run screenshots`), taken at **1440×900** (desktop) and **390×844** (mobile) with a fresh browser context per flow.

| Screen | Desktop (1440×900) | Mobile (390×844) |
| --- | --- | --- |
| Catalogue | [`docs/screenshots/01-catalogue-desktop.png`](docs/screenshots/01-catalogue-desktop.png) | [`docs/screenshots/01-catalogue-mobile.png`](docs/screenshots/01-catalogue-mobile.png) |
| Bag | [`docs/screenshots/02-bag-desktop.png`](docs/screenshots/02-bag-desktop.png) | [`docs/screenshots/02-bag-mobile.png`](docs/screenshots/02-bag-mobile.png) |
| Coupons | [`docs/screenshots/03-coupons-desktop.png`](docs/screenshots/03-coupons-desktop.png) | [`docs/screenshots/03-coupons-mobile.png`](docs/screenshots/03-coupons-mobile.png) |
| Checkout | [`docs/screenshots/04-checkout-desktop.png`](docs/screenshots/04-checkout-desktop.png) | [`docs/screenshots/04-checkout-mobile.png`](docs/screenshots/04-checkout-mobile.png) |
| Success | [`docs/screenshots/05-success-desktop.png`](docs/screenshots/05-success-desktop.png) | [`docs/screenshots/05-success-mobile.png`](docs/screenshots/05-success-mobile.png) |

- Desktop demo: Drift Low ×2 + Arc Low ×1 (selling subtotal ₹4,297) → RUN20 applied (20% capped at ₹500, highlighted as **Best offer**) → UPI / Google Pay → paid demo confirmation (payable ₹3,797).
- Mobile demo: Drift Low + Everyday Knit (selling subtotal ₹1,698) → STRIDE200 applied (−₹200) → Cash on delivery → order placed confirmation (₹1,498 due on delivery).
- Coupon screenshots are scrolled to the available/unavailable lists so the eligibility states and the best-offer highlight are visible; the mobile bag screenshot is scrolled to the order summary and checkout action.
- An automated 60–120 s video was not recorded; [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) provides a timed, reproducible walkthrough instead.

## 4. Features

- **Catalogue (Phase 1.1–1.3, preserved):** 12 products, brand/category data, client-side search, category filter, sorting, empty state, loading states, product cards with images, discounts derived from price and MRP, native `<dialog>` variant selector with unavailable sizes and focus/scroll handling.
- **Shopping bag (Phase 1.4 + 2):** centralized external store (no Zustand), add/remove/increment/decrement/set quantity/change variant/clear, quantity capped at 10, unique line per `productId + variantId`, variant-change merge into an existing line, header count badge, accessible live-region toast with **View bag** and dismiss controls, versioned `localStorage` persistence with corrupt/invalid data sanitization.
- **Bag screen:** line items with image, brand, name, size, unit price, MRP, derived discount %, quantity stepper, remove, change size dialog; integer-paise pricing breakdown (Total MRP, product discount, coupon discount, delivery fee, amount payable); delivery shortfall hint; applied coupon management; polished empty state.
- **Coupons (Phase 3):** five mock coupons (flat and percentage with caps), eligibility based on selling subtotal before coupon/delivery, Available/Unavailable split with exact reasons, one active coupon, manual code entry (trimmed, case-insensitive, specific errors for empty/unknown/expired/min-order/already-applied), card application, automatic removal + notice when bag edits invalidate an applied coupon, deterministic **Best offer** highlight.
- **Checkout (Phase 4):** fictional saved Indian addresses (select, edit, add) with full validation; always-visible order summary (sticky side panel on desktop, fixed total/pay bar above the footer on mobile); reused pricing engine; exact demo-payment notice; UPI app/ID (including deterministic `fail@upi` failure), card validation with brand detection + demo cards (transient in-memory state only), net banking quick picks + full list, COD available strictly below ₹5,000 and invalidated automatically when the bag changes; explicit idle/processing/success/failure states; synchronous double-submit lock; 1.4 s simulated processing; editable state after failure with the bag unchanged.
- **Success (Phase 5):** unique order ID, immutable deep-frozen snapshot (items, variants, quantities, pricing, coupon, safe payment label, payment status, estimated delivery), paid vs COD wording ("due on delivery", not paid), reduced-motion-safe check animation, refresh-safe persisted order, safe fallbacks for direct visits/back navigation, Continue shopping clears bag + order and returns to the catalogue.
- **Global:** exact fixed footer text "Made with ❤️ by Mithilesh Thorat" on every route, layout padding so content and controls clear it, responsive from 360 px to 1440 px, one primary H1 per screen, landmarks, labelled controls, keyboard-operable dialogs with explicit focus wrap, focus-visible styling, live status/alert regions.
- **Engineering:** 175 Vitest unit tests across 11 files, 15 browser E2E scenarios against the production build, automated screenshot capture, full submission docs.

## 5. Tech Stack

| Layer | Choice | Version |
| --- | --- | --- |
| Framework | Next.js App Router (static routes) | 15.5.31 |
| UI | React / React DOM | 19.0.0 |
| Language | TypeScript strict (`noUncheckedIndexedAccess`) | 5.7.2 |
| Styling | Tailwind CSS + CSS custom properties | 3.4.17 |
| Icons | `lucide-react` | 0.468.0 |
| Fonts | Space Grotesk (display) + Inter (body) via `next/font/google` | build-time self-hosted |
| Unit tests | Vitest (node environment) | 5.1.2 |
| E2E | `puppeteer-core` driving system Edge/Chrome | 26.3.0 (dev only) |
| Lint | `next lint` (ESLint 8) | 8.57.1 |

No state library, form library, payment SDK, analytics, remote API or extra runtime dependency is used.

## 6. Architecture at a Glance

- **Server shell, client islands:** `app/layout.tsx` stays a server component and mounts `Header`, `main`, fixed `Footer` and the tiny `BagRuntime` client component. Client components read shared state through `useSyncExternalStore`.
- **Pure domain layer (`lib/`):** pricing (integer paise internally, whole-rupee API), coupons, bag updates/sanitization, address validation, payment validation, order creation/snapshot validation, storage helpers, catalogue filtering/sorting. All are deterministic and unit-tested.
- **Stores (`store/`):** `bag-store.ts` and `order-store.ts` are module-level external stores with a stable `SERVER_STATE` snapshot (`hydrated: false`) shared by server and client render, avoiding hydration mismatches. Hydration happens once in `BagRuntime`'s effect.
- **Persistence:** localStorage only (`stride.bag.v1`, `stride.order.v1`); derived prices, addresses, card data and payment drafts are never stored.
- **UI composition:** `components/catalogue`, `bag`, `coupons`, `checkout`, `order`, `pricing`, `layout`, `ui`.

Full diagrams and module tables are in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## 7. Routes

| Route | File | Description |
| --- | --- | --- |
| `/` | `app/page.tsx` | Editorial hero + catalogue (`#catalogue`, `#collection` anchors), search/filter/sort, product grid and variant dialogs |
| `/bag` | `app/bag/page.tsx` | Bag lines, steppers, size-change dialog, coupon status and order summary; empty-bag state |
| `/coupons` | `app/coupons/page.tsx` | Bag snapshot, manual coupon form, Available/Unavailable coupon cards, applied-coupon banner |
| `/checkout` | `app/checkout/page.tsx` | Address book/edit form, payment method panels, sticky/fixed summary and pay action; empty-bag guard |
| `/success` | `app/success/page.tsx` | Confirmation from immutable order snapshot, or "No recent order" fallback |
| `/icon.svg` | `app/icon.svg` | App icon / favicon |

Header bag link goes to `/bag`; desktop nav links to `/#catalogue`, `/#collection` and `/coupons`. Every route has a loading state (`PageLoading` / route `loading.tsx`).

## 8. Project Structure

```text
app/
  layout.tsx, page.tsx, globals.css, icon.svg, loading.tsx
  bag/, coupons/, checkout/, success/ (page.tsx + loading.tsx each)
components/
  catalogue/   Catalogue, toolbar, grid, card, variant selector dialog, states
  bag/         BagView, BagVariantDialog, CouponNotice
  coupons/     CouponsView
  checkout/    CheckoutView, AddressSection, PaymentSection
  order/       OrderSuccess
  pricing/     PriceBreakdown
  layout/      Header, BagLink, BagRuntime, Footer, Container, PageLoading
  ui/          dialogFocus.ts (Tab wrap), useBodyScrollLock.ts
data/          products.ts, coupons.ts, addresses.ts, payment-options.ts
lib/           pricing, coupons, bag, bag-pricing, address, payment-validation,
               order, order-storage, storage, catalogue, currency (+ *.test.ts)
store/         bag-store.ts, order-store.ts
types/         product, bag, coupon, address, payment, order
scripts/       run-e2e-prod.js, capture-screenshots.js
tests/e2e/     helpers.js, flows.js
docs/          screenshots/, README companion documents
public/images/ local product illustrations + CREDITS.md
```

## 9. Getting Started

Prerequisites: Node.js 20+ (verified on 24.11.0) and npm.

```bash
npm install
npm run dev          # http://localhost:3000
```

Production build and local serve:

```bash
npm run build
npm run start        # http://localhost:3000
```

Reproduce browser tests and screenshots against the production build:

```bash
npm run build
npm run test:e2e     # boots next start on :3100, runs 15 scenarios, tears down
npm run screenshots  # captures 10 PNGs into docs/screenshots/
```

## 10. Environment Variables

No environment variables are required for the application itself. Optional test/capture variables:

| Variable | Default | Used by |
| --- | --- | --- |
| `E2E_BROWSER_PATH` | auto-detected Edge/Chrome path | helpers/E2E/screenshots |
| `E2E_PORT` | `3100` | `scripts/run-e2e-prod.js` |
| `E2E_BASE_URL` | runner-provided | `tests/e2e/flows.js`, `scripts/capture-screenshots.js` (reuse a running server) |
| `SCREENSHOT_PORT` | `3101` | `scripts/capture-screenshots.js` when it spawns its own server |

## 11. Shopping Bag Rules

- A line is uniquely identified by `productId + variantId`.
- Quantities are integers from 1 to **10** (`MAX_LINE_QUANTITY = 10`); increment at 10 is a no-op, decrement at 1 is a no-op (remove uses the explicit trash control).
- Changing a line's size to a variant that already exists in the bag merges quantities, capped at 10, and removes the old line; unavailable sizes cannot be selected.
- Persisted shape: `{ version: 1, items: [{ productId, variantId, quantity }], couponCode }` only — no prices, names or images.
- Sanitization on read drops malformed shapes, unknown products/variants, unavailable variants, invalid quantities, duplicate lines (merged/capped) and unknown version payloads; it rewrites a cleaned state back to storage. Storage exceptions (disabled/quota) are swallowed and the app continues in memory.
- An invalid/corrupt stored order is removed during hydration; applied coupons are revalidated on hydration and on every bag mutation.
- Header badge shows total quantity (sum of line quantities). Toast messages are announced in a permanently mounted polite live region, auto-dismiss after 6 s, and include **View bag** and dismiss actions.

## 12. Pricing Engine Rules

The single engine lives in `lib/pricing.ts` (`calculatePricing`, `calculateLineTotal`). All arithmetic is performed in integer paise and exposed as whole rupees (all fixtures, fees and coupon values are whole rupees).

| Row | Rule |
| --- | --- |
| Total MRP | Σ `mrp × quantity` |
| Selling subtotal (internal basis) | Σ `price × quantity` (never stored) |
| Product discount | Total MRP − selling subtotal |
| Coupon discount | Applied coupon's capped value, clamped to `[0, selling subtotal]` |
| Delivery fee | ₹0 for an empty bag; **₹49** when selling subtotal ≤ ₹999; **₹0** when selling subtotal > ₹999 (i.e. from ₹1,000) |
| Amount payable | `sellingSubtotal − couponDiscount + deliveryFee`, never negative |
| Free-delivery shortfall | `(999 + 1) − sellingSubtotal` while positive, otherwise 0 |
| Savings | product discount + coupon discount |

The engine is reused by Bag, Coupons, Checkout and the order snapshot. "Add ₹X more for free delivery" is displayed on the bag when a non-empty bag is below the threshold.

## 13. Coupons

Fixtures in `data/coupons.ts` (UTC calendar dates; the last valid instant is `23:59:59.999Z` on the expiry date). Eligibility always compares the **selling subtotal before coupon and delivery**.

| Code | Title | Type | Min order | Expires | Notes |
| --- | --- | --- | --- | --- | --- |
| `WELCOME100` | First-step welcome | Flat ₹100 | ₹799 | 30 Jun 2027 | Clamped to subtotal |
| `STRIDE200` | The everyday upgrade | Flat ₹200 | ₹1,499 | 30 Sep 2027 | Best offer at ₹1,698 |
| `MOVE15` | Keep moving | 15% capped ₹300 | ₹1,999 | 31 Dec 2027 | Rounded half-up to whole rupees |
| `RUN20` | Long-run savings | 20% capped ₹500 | ₹2,999 | 31 Mar 2028 | Best offer at ₹4,297 (20% = ₹859.4 → cap ₹500) |
| `PREMIUM750` | The premium edit | Flat ₹750 | ₹5,999 | 31 Mar 2028 | Unavailable in the demo screenshots |

- Categories on `/coupons`: **Available for your bag** (eligible, one highlighted **Best offer** — highest discount, ties keep fixture order) and **Unavailable** (reason "Add ₹X more to unlock.", "This coupon has expired." or "Add items to your bag to use this coupon."). Unavailable cards' apply buttons are disabled ("Not eligible").
- Only one coupon can be applied. Eligible cards show "Apply coupon" and return to `/bag`; the applied card shows "Applied to your bag — saving ₹X" / "View bag"; an already-applied code returns the explicit message `CODE is already applied to your bag.`
- Manual entry trims whitespace and matches case-insensitively; errors cover empty, unknown, expired, minimum order and already applied.
- If a bag change (quantity, removal, size change) makes the applied coupon ineligible, it is removed automatically and a notice explains why (e.g. `STRIDE200 was removed because your bag no longer meets its ₹1,499 minimum.`). The same revalidation runs on checkout submission.
- Expired fixtures are injected in unit tests with explicit `now` dates; fixture expiry dates are fixed in the future for the review period.

## 14. Checkout & Demo Payments

- **Addresses:** two clearly fictional saved addresses (`Home` — 411001, `Office` — 411045) are available to select, edit or add to. New addresses live in component state only and are not persisted. Validation: full name ≥ 2 chars, Indian mobile normalized to 10 digits starting 6–9 (accepts spaces/dashes/`+91`/leading `0`), address line ≥ 5 chars, city/state ≥ 2 chars, PIN exactly 6 digits starting 1–9.
- **Cash on delivery threshold:** available only when `payable < ₹5,000` (strict). At ₹5,000 or above COD is blocked; if COD was selected and the bag changes to push payable to ₹5,000+, the selection is derived-invalidated and the pay button explains why.
- **Demo notice:** exact text `Demo payment — no real money will be charged. Use fictional payment details only.` is shown inside the Payment method section; the summary/pay-bar hint separately reads `Demo payment — no real money is charged.`
- **UPI:** quick-pick Google Pay, PhonePe or Paytm, or enter a UPI ID (pattern: handle + `@` + provider). Choosing a quick-pick clears/overrides the ID; typing an ID clears the app pick. `fail@upi` is the deterministic simulated failure path; all other valid UPI inputs succeed in the demo.
- **Card:** Visa / Mastercard / RuPay detected from public test prefixes; formatted card number, cardholder name, MM/YY expiry that is not before the current month, 3-digit CVV. Demo cards: `4111 1111 1111 1111` (Visa), `5555 5555 5555 4444` (Mastercard), `6076 9000 0000 0000` (RuPay); any future MM/YY (e.g. 12/34) and any 3-digit CVV pass. Card fields live only in component memory, are cleared on method change/success, and never appear in storage or order labels ("Card · Mastercard ending 4444" only).
- **Net banking:** quick picks SBI, HDFC Bank, ICICI Bank, Axis Bank, Kotak Mahindra Bank, plus a larger select list (11 banks total).
- **Pay action:** disabled unless the bag is non-empty, hydrated, the address is valid, a method is selected, payment fields are valid, any applied coupon is still eligible, COD is eligible when chosen, and no payment is processing/complete. A reason hint explains the disabled state.
- **Submission:** Pay revalidates fresh state synchronously, takes a ref-based lock before async work, shows `Processing…` for 1.4 s (1,400 ms) and cleans the timer on unmount. Failure releases the lock, preserves the bag and allows retry; success creates the order first, then clears the bag, then routes to `/success`.
- **Layout:** desktop uses a sticky `Order summary` aside with the pay button; below `lg` the pay button is replaced by a fixed bottom bar above the footer showing `AMOUNT PAYABLE` and `Pay ₹X` / `Place order · ₹X`.

## 15. Order Confirmation & Snapshots

- Orders are built only by `createOrderSnapshot` in `lib/order.ts`: order ID `STR-<base36 timestamp>-<5-char base36 random>` with collision retries; deep-frozen snapshot; items copied from current catalogue/bag; pricing copied from the shared engine; coupon code; safe payment method label; status.
- Payment status: prepaid methods store `paid` (`Paid (demo)`) and `amountDueOnDelivery = 0`; COD stores `due_on_delivery` (`Payment due on delivery`) with `amountDueOnDelivery = payable`. The COD success screen clearly says the order is placed and payment is due on delivery, never that it was paid.
- Estimated delivery = order time + 4 days, stored as an ISO date (`YYYY-MM-DD`) and formatted in UTC.
- Snapshot persists at `stride.order.v1` and survives refresh. `OrderSuccess` reads only the snapshot — never the bag — so confirmation stays immutable if storage/catalogue changes.
- Continue shopping and the fallback link clear the bag, clear the order and navigate to `/#catalogue`. Direct navigation to `/success` without an order, or back navigation after clearing, shows the safe `No recent order` state. Re-submission is impossible because checkout requires a non-empty bag and the lock/route guard prevent duplicate orders.

## 16. Accessibility & Keyboard Support

- Semantic landmarks: `header` with `nav aria-label="Primary"`, single `main`, `footer`; one `h1` per screen; logical heading levels; labelled sections via `aria-labelledby`.
- All controls are native `button`, `a`, `input`, `select` and `fieldset`/`legend` where appropriate; icon-only controls (bag link, dismiss, remove, stepper buttons) carry `aria-label`; bag step buttons are disabled at bounds.
- Native `<dialog>` modals for size selection and bag line size change: accessible name, Escape to close, backdrop click, body scroll lock, focus restored to trigger, and an explicit Tab/Shift+Tab focus wrap (`components/ui/dialogFocus.ts`) because some engines let focus leave a modal to browser chrome.
- Announcements: permanent `role="status" aria-live="polite" aria-atomic="true"` toast region; `role="status"` coupon notice; `role="alert"` for validation/payment errors; `aria-invalid`/`aria-describedby` on invalid fields; page loading regions use `role="status" aria-busy="true"`.
- Focus-visible outlines: 2 px solid ink, 2 px offset globally. Reduced motion: the 420 ms success check animation is disabled under `prefers-reduced-motion: reduce`.
- Contrast: ink `#171717` on canvas `#F5F3ED`; muted text `#6B6960`, success `#3F6B45` and danger `#A13A2F` were darkened from lighter candidates to meet WCAG AA for normal text.
- Verified by keyboard-only E2E flow 10 (Tab navigation, focus-visible outline, dialog trap/restore, Enter submit, announcer text, reduced-motion media emulation) and responsive layout checks at five viewports.

## 17. Responsive Layout & Fixed Footer

- Fluid container: max width 1400 px with `20px / 32px / 48px` horizontal padding at base / `sm` / `lg`.
- Breakpoints exercised in E2E: 360×800, 390×844, 768×1024, 1024×768, 1440×900. No horizontal overflow at any checked width.
- Header collapses desktop nav below `md`; product grid adapts from single column mobile to multi-column desktop; checkout switches from fixed bottom pay bar + stacked summary to sticky right-hand summary at `lg` (1024 px+).
- Footer is `position: fixed` with exact text **"Made with ❤️ by Mithilesh Thorat"**, a matching CSS variable `--footer-height: 2.5625rem`, and safe-area inset support. `main` reserves bottom padding; the mobile checkout pay bar sits directly above the footer using the same variable. E2E asserts footer health, control clearance at page bottom and pay-bar clearance across all five viewports.

## 18. Visual Design System

- **Palette:** canvas `#F5F3ED`, surface `#ECE9E1`, ink `#171717`, muted ink `#6B6960`, success `#3F6B45`, danger `#A13A2F`, hairline line `#D8D5CC`. No gradients, heavy shadows or rounded cards — structure comes from 1 px rules, generous whitespace and typography.
- **Type:** Space Grotesk for display/headings (`font-display`), Inter for body (`font-sans`); small uppercase tracking labels (`11px`, `0.18em–0.22em`) for editorial eyebrows.
- **Motion:** restrained hover color transitions; one celebratory success check animation (`420ms`, disabled for reduced motion); `transition-colors` on controls.
- **Imagery:** locally stored SVG sneaker illustrations in the brand palette (`public/images/products/`); credits in `public/images/products/CREDITS.md`.

## 19. Testing & Verification

Verified on the committed source (Windows, Node 24.11.0, npm 11.6.1):

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | **Pass** — 0 errors |
| Lint | `npm run lint` | **Pass** — no warnings/errors (`next lint` prints Next 16 deprecation notice) |
| Unit tests | `npm test` | **Pass** — 11 files, **175/175** tests (Vitest 5.1.2) |
| Production build | `npm run build` | **Pass** — 7 static routes prerendered, shared JS 103 kB |
| Browser E2E | `npm run test:e2e` | **Pass** — **15/15** scenarios on the final audit run in **114.9 s** (preceding consecutive run 94.0 s; timings vary with load) against production build on :3100 (Edge headless via `puppeteer-core`) |
| Screenshots | `npm run screenshots` | **Pass** — 10 PNGs captured from production UI |
| npm audit | `npm audit` | **7 advisories** (6 moderate, 1 high) in dev/build tooling chains — see [Known Limitations](#22-known-limitations--trade-offs) |

Unit coverage includes pricing thresholds (₹998/₹999/₹1,000), coupon expiry/min-order/caps/rounding/best-offer, bag store transitions and sanitization, storage corruption/errors, address/mobile/PIN validation, payment validation (UPI/card/netbanking/COD threshold), order snapshot/IDs and catalogue behaviour. E2E covers flows 1–9 plus keyboard/dialog/reduced-motion, corrupted storage, refresh persistence and five responsive layouts. Details and limitations are in [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md).

## 20. Demo Walkthrough & Test Data

1. Open `/`, search or sort, open **Select size** on **Vayu Drift Low**, choose **UK 9**, add twice; add **Koda Arc Low** UK 9 once (bag count 3).
2. Open **Offers** (desktop nav) or **Apply a coupon** from the bag; apply **RUN20** (best offer, saves ₹500) and return to `/bag`. Totals: MRP ₹5,897, product discount ₹1,600, coupon −₹500, delivery free, payable ₹3,797.
3. Use the quantity steppers or **Change size** to see merging, caps and coupon invalidation notices (drop below threshold to see RUN20 removed).
4. Proceed to checkout, keep/edit/add an address, choose **UPI → Google Pay**, pay ₹3,797. After the 1.4 s processing state, confirm the snapshot, refresh `/success`, then use **Continue shopping**.
5. Failure path: on checkout enter UPI ID `fail@upi`, pay, observe the failure alert with the bag unchanged, then pick Google Pay and retry.
6. COD path: with a bag payable below ₹5,000 choose **Cash on delivery**; the success screen shows "Your order is placed." with payment due on delivery. Raise payable to ₹5,000+ to see COD blocked/invalidated.

Demo data: saved addresses from Aarav Sharma (fictional); manual UPI IDs like `demo@upi`; cards `4111 1111 1111 1111`, `5555 5555 5555 4444`, `6076 9000 0000 0000` with any future MM/YY and any 3-digit CVV. Use only fictional details.

## 21. Privacy, Security & Data Handling

- No network requests are made for payments, orders or analytics; payments are simulated locally with a 1.4 s timer.
- `localStorage` holds only non-sensitive bag identifiers/quantities/coupon code and the safe order snapshot. Card numbers, CVVs, UPI IDs, addresses and payment drafts are **never** persisted. Order snapshots store only safe labels (e.g. `UPI · Google Pay`, `Card · Visa ending 1111`).
- Storage access is wrapped in `try/catch`; unavailable storage (private mode/sandbox/quota) degrades to in-memory use. Corrupt payloads are discarded and rewritten cleanly.
- All rendering is React-escaped; no `dangerouslySetInnerHTML`, no user-controlled CSS or HTML. External links are limited to documentation links in these docs, not the runtime app.
- Known dependency advisories are documented in section 22; no secrets or `.env` files are committed.

## 22. Known Limitations & Trade-offs

- **Not deployed:** no authenticated Vercel CLI in the environment, so no live URL exists yet (manual steps in section 2).
- **npm audit (7 total: 6 moderate, 1 high, 0 critical):**
  - `eslint@8.57.1` (dev dependency) → `file-entry-cache` → `flat-cache` → `rimraf` → `glob` advisory GHSA-c6wh-w8c3-cv3g (moderate). Fix offered: `eslint@10.17.0` (semver major, breaking config migration).
  - `next@15.5.31` → bundled `postcss` (direct Next dependency, build tooling): advisories GHSA-qx2v-qp2m-jg93 (moderate), GHSA-6g55-p6wh-862q (high), GHSA-fxqj-rqcc-2cmp (moderate), GHSA-r28c-9q8g-f849 (high). Fix offered: `next@16.5.3` (semver major).
  - These were **not** force-fixed at submission freeze to avoid a risky framework/linter major migration. The app is statically prerendered, serves fixed trusted CSS and accepts no untrusted CSS/source maps/uploads at runtime, so exposure is confined to dev/build tooling. Re-evaluate upgrading Next 16 and ESLint 10 after submission.
- **Demo behaviour by design:** no real authentication, inventory reservation, shipping or payment; addresses added at checkout are in-memory only; only `fail@upi` triggers a simulated failure and card validation checks format/brand/expiry rather than real authorization. Coupon dates are fixed in 2027–2028 for the review period.
- **Storage scope:** state is per-browser-origin `localStorage`; cross-tab live sync and cross-device sync are not implemented.
- **Browser coverage:** E2E is automated only on desktop Edge (Chromium) headless via `puppeteer-core`; Firefox/Safari and physical devices were not automated. Responsive checks use viewport emulation.
- **Automated accessibility tooling:** keyboard, focus, semantics, announcements and reduced-motion were verified by scripted assertions; a full axe-core/Pa11y scan was not run. Contrast was set by token choice, not exhaustively measured per element.
- **No video:** a 60–120 s automated recording was not produced; [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) is the reproducible alternative.
- **Screenshot crops:** fixed-footer viewports show scrollable content continuing below the footer on long pages (bag/success mobile, checkout desktop); controls and summaries highlighted in captures are fully clear of the footer.
- **E2E environment dependencies:** tests need a production build first and a local Edge/Chrome executable (or `E2E_BROWSER_PATH`); port 3100/3101 must be free.
- **`next lint` deprecation:** Next.js 15 emits a deprecation warning for `next lint`; lint still passes with zero findings.

## 23. Documentation, Credits & Submission Notes

- **Documentation:** [`docs/DESIGN_DECISIONS.md`](docs/DESIGN_DECISIONS.md) · [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`docs/ASSIGNMENT_CHECKLIST.md`](docs/ASSIGNMENT_CHECKLIST.md) · [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md) · [`docs/REVIEW_GUIDE.md`](docs/REVIEW_GUIDE.md) · [`docs/PROGRESS.md`](docs/PROGRESS.md) · [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md).
- **Screenshots:** ten PNGs in [`docs/screenshots/`](docs/screenshots/).
- **Scripts:** `npm run dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:e2e`, `screenshots`.
- **Git:** branch `main`, remote `origin` → `https://github.com/mithileshthorat2005-afk/Stride.git`; see [`docs/PROGRESS.md`](docs/PROGRESS.md) for milestone hashes.
- **Manual actions remaining:** deploy via Vercel (blocker above), optionally record the walkthrough video, optionally add the live URL to this README.
- **Credits:** product illustrations are adapted/recolored public-domain sneaker artwork — see `public/images/products/CREDITS.md`; icons by Lucide; fonts Space Grotesk and Inter via Google Fonts / `next/font`. Built with ❤️ by Mithilesh Thorat.
