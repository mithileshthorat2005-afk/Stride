# Assignment Checklist

Status key: ✅ implemented and verified · ⚠️ implemented/documented with a limitation · ❌ not completed (blocked or intentionally deferred).

Verified on the final committed source with `npm run typecheck`, `npm run lint`, `npm test` (**175/175**), `npm run build`, `npm run test:e2e` (**15/15**), and `npm run screenshots` (**10 PNGs**). Full evidence is in [`TEST_REPORT.md`](TEST_REPORT.md).

## Phase 1.1–1.3 — Catalogue (preserved, not redone)

| Requirement | Status | Evidence |
| --- | --- | --- |
| Static product catalogue with images, brand, name, category, price/MRP | ✅ | 12 products in `data/products.ts`; `ProductGrid`/`ProductCard`; E2E Flow 10 expects 12 cards; screenshots `01-catalogue-*` |
| Search, category filter, sorting and empty state | ✅ | `lib/catalogue.ts`, `CatalogueToolbar`, `CatalogueEmptyState` + `.test.ts`, `lib/catalogue.test.ts` |
| Variant availability per product (unavailable sizes disabled) and discount % derived, not stored | ✅ | `createVariants`, `calculateDiscountPercent`, `lib/products.test.ts`, `lib/pricing.test.ts` |
| Native size dialog, add-to-bag handoff, keyboard/scroll handling | ✅ | `ProductVariantSelector`, `useBodyScrollLock`, E2E Flow 10 |
| Existing STRIDE visual identity retained (palette, fonts, editorial layout) | ✅ | `app/globals.css`, `tailwind.config.ts`, screenshots |

## Phase 1.4 — Centralized bag store

| Requirement | Status | Evidence |
| --- | --- | --- |
| Custom centralized bag store, no Zustand | ✅ | `store/bag-store.ts` using React `useSyncExternalStore`; no state library in `package.json` |
| Actions: add, remove, increment, decrement, set quantity, change variant, clear | ✅ | Pure operations in `lib/bag.ts`; store actions in `bag-store.ts`; `lib/bag.test.ts` |
| Max quantity 10 per line | ✅ | `MAX_LINE_QUANTITY = 10`; increment/set/merge clamps; unit tests |
| Unique line by `productId + variantId`; merge when changing variant into an existing line | ✅ | `addBagItem`, `changeBagItemVariant`; unit tests; E2E Flow 2 |
| Header total-quantity badge | ✅ | `components/layout/BagLink.tsx`; E2E checks count and aria-label |
| Accessible immediate toast + open-bag shortcut | ✅ | `BagRuntime` permanent `role="status"` live region, 6 s auto-dismiss, View bag link, dismiss button; E2E Flow 10 |
| Persist bag + coupon in `localStorage` | ✅ | `stride.bag.v1` via guarded helpers in `lib/storage.ts`; E2E Flows 6/7 |
| Versioned storage tolerant of corruption, unknown IDs, stock changes, invalid quantities, storage failures | ✅ | `sanitizeBagState`, `revalidateAppliedCoupon`, `getBrowserStorage` try/catch, corrupt-JSON E2E Flow 6, `lib/storage.test.ts`, `lib/bag.test.ts` |
| No hydration mismatch | ✅ | Stable `SERVER_STATE` for SSR and first client render; `hydrated` gate; E2E suite asserts zero console/page errors |
| No persisted derived prices | ✅ | Stored bag contains only `version`, `items[{productId, variantId, quantity}]`, `couponCode` |

## Phase 2 — Bag screen and pricing engine

| Requirement | Status | Evidence |
| --- | --- | --- |
| Bag items with image, brand/name, size, price, MRP, discount, quantity stepper, remove, change variant | ✅ | `BagView`, `BagVariantDialog`; E2E Flows 2/3/5/6; screenshot `02-bag-*` |
| Centralized integer-paise pricing engine | ✅ | `lib/pricing.ts` (`toPaise`/`fromPaise`); `lib/pricing.test.ts` |
| Breakdown: Total MRP, product discount, coupon discount, delivery fee, amount payable | ✅ | `components/pricing/PriceBreakdown.tsx` used by Bag, Checkout, Success |
| Free delivery strictly above ₹999: ₹998/₹999 → ₹49, ₹1,000 → free, empty → ₹0 | ✅ | `FREE_DELIVERY_THRESHOLD = 999`, `DELIVERY_FEE = 49`; unit tests + E2E Flow 3 |
| "Add ₹X more for free delivery" feedback | ✅ | `BagView` uses `freeDeliveryShortfall`; E2E Flow 3 |
| Coupons link/entry from bag; applied coupon shown with remove and notices | ✅ | `BagView`, `CouponNotice`; E2E Flow 5 |
| Polished empty state | ✅ | Bag empty screen with continue-shopping CTA; E2E Flow 8 |
| Trade-off: line quantity decrement at 1 is a no-op (explicit remove required) | ✅ | Intentional UX decision documented in `DESIGN_DECISIONS.md`; tested in `lib/bag.test.ts` |

## Phase 3 — Coupons

| Requirement | Status | Evidence |
| --- | --- | --- |
| At least 5 mock coupons with code, title, description, min order, expiry, discount type/value/cap | ✅ | 5 fixtures in `data/coupons.ts` (3 flat, 2 percentage with caps); `types/coupon.ts` |
| Fixed future expiries; expired fixtures covered by tests | ✅ | Expiries 2027–2028; expired fixtures with injected `now` in `lib/coupons.test.ts` |
| Eligibility on selling subtotal before coupon/delivery | ✅ | `evaluateCoupon` + `summarizeBag`; unit tests and E2E Flow 5 |
| Available/Unavailable split with exact reasons (shortfall/expired/empty) | ✅ | `CouponsView`; `getCouponIneligibilityMessage`; E2E Flow 5; screenshots `03-coupons-*` |
| One active coupon; valid apply returns to `/bag` | ✅ | `applyBagCoupon`, `CouponsView`; E2E Flows 5/6 |
| Automatic invalidation + notice when bag edits invalidate applied coupon | ✅ | `revalidateAppliedCoupon`; E2E Flow 5 checks `STRIDE200 was removed because…` |
| Manual entry: trim, case-insensitive, errors for empty/unknown/expired/min-order/already-applied | ✅ | `resolveCouponEntry`; unit tests; E2E Flow 5 |
| Flat and percentage discounts capped and never negative | ✅ | Flat clamped to subtotal; percentage rounded half-up and capped; `lib/coupons.test.ts` |
| Best-offer highlight | ✅ | `getBestCoupon`, deterministic tie-break; E2E Flows 5/6; coupon screenshots |

## Phase 4 / 4.1 — Checkout

| Requirement | Status | Evidence |
| --- | --- | --- |
| Fictional saved Indian addresses: select, edit, add | ✅ | `data/addresses.ts`, `AddressSection`; E2E Flow 4 (edit Office, add Meera Iyer) |
| Required fields, Indian mobile, 6-digit PIN validation | ✅ | `lib/address.ts`, `lib/address.test.ts`; E2E Flow 4 |
| Order summary always visible: sticky side panel desktop, fixed pay bar mobile | ✅ | `CheckoutView` sticky aside + `data-mobile-paybar`; E2E Layout 1024/1440 and 360/390/768 tests; screenshots `04-checkout-*` |
| Reuse centralized pricing engine | ✅ | `summarizeBag` + `PriceBreakdown`; no local total formulas |
| Safe empty-bag guard after hydration | ✅ | `CheckoutView` empty state; E2E Flow 8 |
| Exact notice: "Demo payment — no real money will be charged. Use fictional payment details only." | ✅ | `PaymentSection`; E2E Flows 1/2/3/4 |
| UPI: Google Pay/PhonePe/Paytm quick picks or UPI ID; `fail@upi` deterministic failure | ✅ | `PaymentSection`, `lib/payment-validation.ts`; E2E Flows 1/7; unit tests |
| Card: formatting, brand detection Visa/Mastercard/RuPay, holder name, MM/YY not past, CVV, demo cards | ✅ | `lib/payment-validation.ts`; E2E Flow 2; unit tests |
| Card data transient in memory only; cleared on success/method change; never persisted | ✅ | Component state only; cleared on method change/success; E2E Flows 2/6; no card fields stored |
| Net banking: quick picks SBI/HDFC/ICICI/Axis/Kotak + larger list | ✅ | `data/payment-options.ts` (11 banks), `PaymentSection`; E2E Flow 4 |
| COD only when payable < ₹5,000 (strict) and invalidated when bag changes | ✅ | `COD_MAX_PAYABLE_EXCLUSIVE = 5000`; derived invalidation in `CheckoutView`; unit tests + E2E Flow 4 |
| Disabled Pay conditions + explicit reasons | ✅ | `canPay` and `payDisabledReason`; E2E checks button state/hints |
| Explicit Idle / Processing / Success / Failure states | ✅ | `PaymentStatus`, `aria-busy`, alerts; E2E Flows 2/7/9 |
| Synchronous submission lock against rapid duplicate clicks; timer cleanup | ✅ | `submissionLockRef`, `timerRef` cleanup; E2E Flow 9 rapid clicks → one order |
| Failure preserves bag and retry works | ✅ | E2E Flow 7 (`fail@upi` → Google Pay succeeds) |
| No sensitive card data persisted | ✅ | Inspected stored order/bag in E2E Flow 2/6; snapshot only keeps safe label |
| Trade-off: addresses added/edited during checkout are in-memory for the visit | ✅ | Documented in §22 of README; fictional fixtures initialise each visit |

## Phase 5 — Confirmation

| Requirement | Status | Evidence |
| --- | --- | --- |
| Success screen with confirmation message | ✅ | `OrderSuccess`; E2E Flows 1/2/3/4; screenshots `05-success-*` |
| Reduced-motion-safe check animation | ✅ | `stride-check-in` + `prefers-reduced-motion`; E2E Flow 10 checks computed `animationName`/duration |
| Unique order ID | ✅ | `generateOrderId` (`STR-…`), collision retry; unit tests; E2E snapshot checks |
| Immutable snapshot: id, timestamp, items/variants/qty, pricing, coupon, safe payment label, status, estimated delivery | ✅ | `createOrderSnapshot` deep-freezes; `lib/order.test.ts`; E2E verification |
| COD clearly "due on delivery" (not paid) | ✅ | `paymentStatus: "due_on_delivery"`, distinct headings/copy/status; E2E Flow 4 (COD) |
| Continue shopping clears bag + persisted order and returns to catalogue | ✅ | `OrderSuccess.continueShopping`; E2E Flow 1 |
| Refresh restores persisted order | ✅ | `stride.order.v1` hydration; E2E Flow 1 reload assertion |
| Direct navigation/back after completion shows safe fallback; no double payment/duplicate orders | ✅ | "No recent order" fallback; E2E Flows 8/9 (back guard, guard after clearing) |

## Global requirements

| Requirement | Status | Evidence |
| --- | --- | --- |
| Fixed footer exact text "Made with ❤️ by Mithilesh Thorat" on every screen | ✅ | `components/layout/Footer.tsx`; E2E `assertFooterHealthy` on catalogue/bag/coupons/checkout/success and layout tests |
| Footer never obscures cards/forms/controls/actions | ✅ | Reserved bottom padding, `--footer-height`, mobile pay bar above footer; `assertControlsClearOfFooter` at page bottom across 5 viewports and all flows |
| Responsive 360/390/768/1024/1440 with no overflow/overlap | ✅ | Five responsive E2E scenarios (360×800, 390×844, 768×1024, 1024×768, 1440×900) |
| Landmarks, labels, focus handling, dialog focus trap/Escape/restoration, announcements, reduced motion | ✅ | E2E Flow 10; `dialogFocus.ts`; `BagRuntime`; `PageLoading`; unit/flow assertions |
| Contrast | ✅ | Token contrast computed: ink 16.16:1, muted 4.96:1, success 5.57:1, danger 5.99:1 on canvas; hairline borders noted as decorative trade-off |
| All routes connected; no dead controls or dev messages in production | ✅ | Routes linked from header/bag/checkout/success; E2E exercises every route; zero console/page/network errors per scenario |
| Commit and push each milestone to `origin/main` without history rewriting or force push | ✅ | Milestone hashes in `PROGRESS.md`; working tree synced with `origin/main` |

## Testing and verification

| Requirement | Status | Evidence |
| --- | --- | --- |
| Vitest unit tests | ✅ | 11 files, **175/175** passing |
| Reproducible test scripts | ✅ | `npm test`, `npm run test:e2e`, `npm run screenshots`, `scripts/run-e2e-prod.js`, `scripts/capture-screenshots.js` |
| Reuse `puppeteer-core`; E2E flows 1–9 + keyboard/mobile checks against production build | ✅ | `tests/e2e/helpers.js`, `tests/e2e/flows.js`; **15/15** passing on the final audit in 114.9 s (preceding consecutive run 94.0 s) against `next start` |
| Honest actual counts and limitations | ✅ | `TEST_REPORT.md`, README §19/§22 |
| Typecheck / lint / build | ✅ | `tsc --noEmit` pass; `next lint` zero findings; `next build` 7 static routes |
| Dependency audit | ⚠️ | 7 advisories (6 moderate, 1 high) in ESLint 8 and Next 15→PostCSS tooling chains; fixes require semver-major upgrades (ESLint 10 / Next 16). Not force-applied; documented in README §22 and `TEST_REPORT.md` |
| Automated accessibility scan (axe/Pa11y) | ⚠️ | Not run; scripted keyboard/ARIA/semantics/reduced-motion checks and contrast token analysis were done instead |

## Deliverables

| Deliverable | Status | Location / note |
| --- | --- | --- |
| Rewritten README with 23 sections | ✅ | [`README.md`](../README.md) |
| Design decisions document | ✅ | [`docs/DESIGN_DECISIONS.md`](DESIGN_DECISIONS.md) |
| Architecture document with Mermaid diagrams | ✅ | [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) |
| Assignment checklist | ✅ | This file |
| Test report | ✅ | [`docs/TEST_REPORT.md`](TEST_REPORT.md) |
| Review guide | ✅ | [`docs/REVIEW_GUIDE.md`](REVIEW_GUIDE.md) |
| Progress log updated through final milestone | ✅ | [`docs/PROGRESS.md`](PROGRESS.md) |
| Demo script (alternative to 60–120 s automated video) | ✅ | [`docs/DEMO_SCRIPT.md`](DEMO_SCRIPT.md) |
| 10 screenshots in `docs/screenshots/` with exact required names | ✅ | `01-catalogue-desktop.png`, `01-catalogue-mobile.png`, `02-bag-desktop.png`, `02-bag-mobile.png`, `03-coupons-desktop.png`, `03-coupons-mobile.png`, `04-checkout-desktop.png`, `04-checkout-mobile.png`, `05-success-desktop.png`, `05-success-mobile.png` |
| Screenshots inspected for quality | ✅ | Each PNG reviewed; coupon/bag/checkout frames scrolled to show key states and footer clearance |
| Attempt deployment using existing authenticated Vercel CLI only, else document blocker + manual steps | ⚠️ | No Vercel CLI on PATH, no global package, no `.vercel` link, no CLI config dir, no `VERCEL_TOKEN`; no install attempted. Blocker + manual steps in README §2, `TEST_REPORT.md`, `PROGRESS.md` |
| Optional 60–120 s video | ⚠️ | Not recorded; timed `DEMO_SCRIPT.md` provided as the brief's alternative |

## Optional enhancements (only after mandatory)

| Optional item | Status | Note |
| --- | --- | --- |
| Catalogue search | ✅ | Existing Phase 1.2 search preserved and E2E tested indirectly |
| Best-coupon highlight | ✅ | `getBestCoupon` + badge on coupon cards |
| Savings highlight | ✅ | Product/coupon discount rows in success green; "You save ₹X" on coupon cards |
| Delivery progress / shortfall feedback | ✅ | "Add ₹X more for free delivery" / "Free delivery unlocked." in bag |
| Mock failure and retry | ✅ | `fail@upi` deterministic path with bag preserved and retry |
| Coupon copy-to-clipboard | ❌ | Not added; optional, skipped to avoid clipboard-permission complexity and regression risk |
| Expandable terms | ❌ | Not added; optional |
| Enhanced/better imagery | ❌ | Existing recoloured local SVG illustrations retained; optional |
