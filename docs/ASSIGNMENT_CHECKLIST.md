# Assignment Checklist

Status values: **Done**, **Partial**, **Not done**. Verification evidence comes from the final cleanup run on 20 December 2026 (`npm run typecheck`, `npm run lint`, `npm test` **175/175**, `npm run build`, `npm run test:e2e` **15/15**). Full details are in [`TEST_REPORT.md`](TEST_REPORT.md).

## Catalogue and shell

| Requirement | Status | Evidence |
| --- | --- | --- |
| Static 12-product catalogue with local images, brand, name, category, price and MRP | Done | `data/products.ts`, `ProductCard`, `ProductGrid`; E2E Flow 10 counts 12 cards; `01-catalogue-*` screenshots |
| Category filter, four sort modes and empty state | Done | `lib/catalogue.ts`, `CatalogueToolbar`, `CatalogueEmptyState` test; `lib/catalogue.test.ts`; E2E Flow 10 |
| Variant availability per product and derived discount percentage | Done | `createVariants`, `calculateDiscountPercent`; `lib/products.test.ts`, `lib/pricing.test.ts` |
| Native size dialog, add-to-bag handoff, keyboard/scroll handling | Done | `ProductVariantSelector`, `dialogFocus.ts`, `useBodyScrollLock`; E2E Flow 10 |
| Existing STRIDE visual identity retained | Done | `app/globals.css`, `tailwind.config.ts`, screenshots |

## Centralized bag store

| Requirement | Status | Evidence |
| --- | --- | --- |
| Custom centralized bag store without Zustand or Redux | Done | `store/bag-store.ts` using React `useSyncExternalStore`; no state library in `package.json` |
| Add, remove, increment, decrement, set quantity, change variant, clear | Done | Pure operations in `lib/bag.ts`; actions in `bag-store.ts`; `lib/bag.test.ts` |
| Maximum quantity 10 per line | Done | `MAX_LINE_QUANTITY = 10`; increment/set/merge clamp; unit tests |
| Unique line per `productId + variantId`; size change into existing line merges quantities | Done | `addBagItem`, `changeBagItemVariant`; unit tests; E2E Flow 2 |
| Header total-quantity badge and accessible label | Done | `components/layout/BagLink.tsx`; E2E checks badge and `aria-label` |
| Accessible immediate toast with open-bag shortcut | Done | `BagRuntime` permanent `role="status"` live region, 6 s auto-dismiss, View bag link, dismiss button; E2E Flow 10 |
| Persist bag and coupon code in `localStorage` | Done | `stride.bag.v1` through guarded helpers in `lib/storage.ts`; E2E Flows 6/7 |
| Versioned storage tolerant of corruption, unknown IDs, stock changes, invalid quantities and blocked storage | Done | `sanitizeBagState`, `revalidateAppliedCoupon`, `getBrowserStorage` try/catch; E2E Flow 6; `lib/storage.test.ts`, `lib/bag.test.ts` |
| No hydration mismatch | Done | Stable server snapshot (`hydrated: false`) and one-time hydration; E2E scenarios assert zero console/page errors |
| No persisted derived prices or totals | Done | Stored bag contains only `version`, `items[{ productId, variantId, quantity }]` and `couponCode` |

## Bag screen, pricing and delivery

| Requirement | Status | Evidence |
| --- | --- | --- |
| Bag rows with image, brand/name, size, price, MRP, discount, quantity stepper, remove and change variant | Done | `BagView`, `BagVariantDialog`; E2E Flows 2/3/5/6; `02-bag-*` screenshots |
| Centralized integer-paise pricing engine | Done | `lib/pricing.ts`; `calculateLineTotal` shared by bag lines and order items; `lib/pricing.test.ts` |
| Breakdown rows: Total MRP, product discount, coupon discount, delivery fee, amount payable | Done | Shared `PriceBreakdown` on Bag, Checkout and confirmation |
| Free delivery strictly above ₹999 selling subtotal; ₹49 otherwise; ₹0 for empty bag | Done | `FREE_DELIVERY_THRESHOLD = 999`, `DELIVERY_FEE = 49`; tests at ₹998/₹999/₹1,000; E2E Flow 3 |
| Free-delivery shortfall feedback | Done | `freeDeliveryShortfall` from the pricing engine rendered in `BagView`; E2E Flow 3 |
| Coupon entry link/state and remove action from bag | Done | `BagView`, `CouponNotice`; E2E Flow 5 |
| Polished empty state with continue-shopping link | Done | `BagView` empty state; E2E Flow 8 |
| Quantity decrement at 1 is a no-op; explicit remove required | Done | Intentional rule in `decrementBagItem`, documented in `DESIGN_DECISIONS.md`, tested in `lib/bag.test.ts` |

## Coupons

| Requirement | Status | Evidence |
| --- | --- | --- |
| At least five mock coupons with code, title, description, minimum order, expiry and discount config | Done | Five fixtures in `data/coupons.ts` (three flat, two capped percentage); `types/coupon.ts` |
| Fixed future expiries; expired behavior tested with injected clock | Done | Expiries in 2027–2028; `lib/coupons.test.ts` |
| Eligibility evaluated on selling subtotal before coupon and delivery | Done | `evaluateCoupon` + `summarizeBag`; unit tests and E2E Flow 5 |
| Available/unavailable split with exact reasons | Done | `CouponsView`, `getCouponIneligibilityMessage`; E2E Flow 5; `03-coupons-*` screenshots |
| One active coupon; valid apply on coupons page returns to `/bag` | Done | `applyBagCoupon`, `CouponsView`; E2E Flows 5/6 |
| Automatic invalidation and notice after bag edits | Done | `revalidateAppliedCoupon`; E2E Flow 5 checks `STRIDE200 was removed because…` |
| Manual entry trims and matches case-insensitively; errors for empty, unknown, expired, minimum-order and already-applied cases | Done | `resolveCouponEntry`; unit tests and E2E Flow 5 |
| Flat discounts clamped to subtotal; percentage discounts rounded and capped; never negative | Done | `lib/coupons.ts`, `lib/coupons.test.ts` |
| Best-offer highlight with deterministic tie-break | Done | `getBestCoupon`; E2E Flows 5/6; coupon screenshots |

## Checkout and mock payments

| Requirement | Status | Evidence |
| --- | --- | --- |
| Fictional saved Indian addresses: select, edit, add | Done | `data/addresses.ts`, `AddressSection`; E2E Flow 4 |
| Required fields, Indian mobile and 6-digit PIN validation | Done | `lib/address.ts`, `lib/address.test.ts`; E2E Flow 4 |
| Order summary always reachable: sticky aside on desktop, fixed pay bar on mobile | Done | `CheckoutView`; layout E2E scenarios at 360, 390, 768, 1024 and 1440 px; `04-checkout-*` screenshots |
| Centralized pricing reused; no local total formulas | Done | `summarizeBag` + `PriceBreakdown` |
| Safe empty-bag guard after hydration | Done | `CheckoutView` empty state; E2E Flow 8 |
| Exact demo notice in payment section | Done | `PaymentSection`: `Demo payment — no real money will be charged. Use fictional payment details only.`; E2E Flows 1–4 |
| UPI: Google Pay/PhonePe/Paytm quick picks or UPI ID; `fail@upi` deterministic failure | Done | `PaymentSection`, `lib/payment-validation.ts`; E2E Flows 1/7; unit tests |
| Card: formatting, Visa/Mastercard/RuPay brand detection, holder, MM/YY not past, CVV, demo cards | Done | `lib/payment-validation.ts`; E2E Flow 2; unit tests |
| Card data stays in component memory, clears on method change/success, never persisted | Done | Component state only; E2E Flows 2/6 inspect storage and order snapshot |
| Net banking: SBI/HDFC/ICICI/Axis/Kotak quick picks plus full 11-bank list | Done | `data/payment-options.ts`, `PaymentSection`; E2E Flow 4 |
| COD strictly below ₹5,000 payable; derived invalidation when bag changes | Done | `COD_MAX_PAYABLE_EXCLUSIVE = 5000`; derived COD availability in `CheckoutView`; tests + E2E Flow 4 |
| Disabled Pay conditions with explicit reasons | Done | `canPay` and `payDisabledReason`; E2E checks disabled states and hints |
| Explicit Idle / Processing / Success / Failure states | Done | `PaymentStatus`, `aria-busy`, alerts; E2E Flows 2/7/9 |
| Synchronous submission lock against rapid duplicate clicks; timer cleanup | Done | `submissionLockRef`, `timerRef` cleanup; E2E Flow 9 rapid clicks create one order |
| Failure preserves bag and allows retry | Done | E2E Flow 7: `fail@upi` → edit to Google Pay → success |
| No sensitive payment data in storage | Done | E2E Flows 2/6; snapshots keep only safe labels such as `UPI · Google Pay` |
| Added/edited addresses stay in memory for the checkout visit | Done | Deliberate minimal-persistence trade-off documented in `DESIGN_DECISIONS.md` and README |

## Confirmation and global requirements

| Requirement | Status | Evidence |
| --- | --- | --- |
| Success screen with clear confirmation message | Done | `OrderSuccess`; E2E Flows 1/2/3/4; `05-success-*` screenshots |
| Reduced-motion-safe check animation | Done | `stride-check-in` + `prefers-reduced-motion`; E2E Flow 10 checks computed animation |
| Unique order ID | Done | `generateOrderId` (`STR-…`) with collision retry; unit tests and E2E snapshot assertions |
| Immutable snapshot: ID, timestamp, item/variant/quantity, pricing, coupon, safe label, status, estimated delivery | Done | `createOrderSnapshot` deep-freezes; `ORDER_STORAGE_KEY`; `lib/order.test.ts`; E2E |
| COD shown as due on delivery, not paid | Done | `paymentStatus: "due_on_delivery"`, distinct headings/copy/payable label; E2E Flow 4 |
| Continue shopping clears bag and order and returns to catalogue | Done | `OrderSuccess`; E2E Flow 1 |
| Refresh restores persisted order | Done | `stride.order.v1` hydration; E2E Flow 1 reload |
| Direct navigation/back shows safe fallback and no double payment/duplicate order | Done | "No recent order" fallback; E2E Flows 8/9 |
| Fixed footer with exact text `Made with ❤️ by Mithilesh Thorat` on every screen | Done | `Footer`; E2E footer assertion across all screens and layouts |
| Footer never obscures controls/actions | Done | Bottom padding, `--footer-height`, mobile pay bar offset; bottom-of-page checks at five viewports |
| Responsive 360/390/768/1024/1440 with no overflow or overlap | Done | Five layout E2E scenarios |
| Landmarks, labels, focus handling, dialog trap/Escape/restoration, announcements, reduced motion | Done | E2E Flow 10; `dialogFocus.ts`; `BagRuntime`; `PageLoading` |
| Text contrast and focus visibility | Done | Token ratios: ink 16.16:1, muted 4.96:1, success 5.57:1, danger 5.99:1 on canvas; hairlines intentionally subtle and below 3:1 |
| All routes connected; no dead controls or dev messages | Done | E2E exercises all routes with zero console/page/HTTP ≥ 400 errors |

## Verification, tooling and deliverables

| Requirement | Status | Evidence |
| --- | --- | --- |
| TypeScript and lint | Done | `npm run typecheck` exit 0; `npm run lint` exit 0 with 0 findings (`next lint` deprecation notice only) |
| Unit tests | Done | 11 files, 175/175 passing in final run (`npm test`) |
| Reproducible scripts | Done | `npm test`, `npm run test:e2e`, `npm run screenshots`; `scripts/run-e2e-prod.js`, `scripts/capture-screenshots.js` |
| Production-build browser E2E: flows 1–9 plus keyboard/storage/responsive checks | Done | 15/15 scenarios passed in 163.8 s against `next start` |
| Production build | Done | `npm run build` pass; 7 static routes, 9/9 pages, 103 kB shared JS |
| Dependency audit documented without force upgrades | Done | 7 advisories (6 moderate, 1 high, 0 critical) in ESLint 8 and Next 15/PostCSS chains; fixes need major upgrades; documented in README and `TEST_REPORT.md` |
| Concise README with nine requested sections, live demo, demo video and sample screenshots | Done | [`README.md`](../README.md) |
| Demo video link | Done | [Google Drive](https://drive.google.com/file/d/11A_Sn-XeJKhOruF64O0wTeUnxIW1XwjI/view?usp=sharing) |
| Live Vercel deployment verified | Done | [https://stride-nine-henna.vercel.app/](https://stride-nine-henna.vercel.app/); all five routes HTTP 200 on 20 Dec 2026 |
| Architecture (3 diagrams), design decisions, test report and checklist | Done | [`ARCHITECTURE.md`](ARCHITECTURE.md), [`DESIGN_DECISIONS.md`](DESIGN_DECISIONS.md), [`TEST_REPORT.md`](TEST_REPORT.md), this file |
| Ten production screenshots in `docs/screenshots/` | Done | Five screens × desktop 1440×900 and mobile 390×844; visually inspected; UI unchanged by cleanup |
| Incremental commits pushed to `origin/main` without history rewriting | Done | Clean `main` synced with `origin/main`; verified after the final cleanup commit |

## Optional items and known gaps

| Item | Status | Note |
| --- | --- | --- |
| Catalogue free-text search | Not done | Catalogue has category filters and sorting only; no search field exists in the current source, and no search claim is made in the final docs |
| Best-coupon highlight, savings highlight, delivery shortfall, mock failure/retry | Done | Implemented and covered by tests as listed above |
| Coupon copy-to-clipboard | Not added | Optional; skipped to avoid clipboard-permission handling |
| Expandable coupon terms | Not added | Optional |
| Enhanced imagery | Not added | Existing recoloured local SVG illustrations retained |
| Automated axe/Pa11y scan, screen-reader session, Firefox/Safari or physical-device runs | Not done | Documented limitation; scripted Chromium/Edge checks and contrast calculations performed |
| Cross-tab storage sync, load/performance-budget or visual-regression tests | Not done | Outside frontend-only demo scope; documented in `TEST_REPORT.md` |
