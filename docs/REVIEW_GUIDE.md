# Review Guide

A practical guide for evaluating the STRIDE submission in about 5–10 minutes, followed by where to look in the code and what was verified automatically.

## 1. Quick start

```bash
npm install
npm run dev          # http://localhost:3000  (manual review)
```

For the exact behaviour that was tested, use the production build:

```bash
npm run build
npm run start        # http://localhost:3000
npm run test:e2e     # optional: 15 scenarios in ~95–115 s on port 3100
```

No environment variables, backend or credentials are needed. Use a private window for a clean `localStorage`.

**Live URL:** [https://stride-nine-henna.vercel.app/](https://stride-nine-henna.vercel.app/) — deployed on Vercel; every application route verified with HTTP 200. Review it live or locally with the commands above.

## 2. Five-minute manual tour

### A. Catalogue and bag (60 s)

1. Open `/`. Note the STRIDE editorial layout, fixed footer **"Made with ❤️ by Mithilesh Thorat"**, header bag count `0`, search/filter/sort toolbar and 12 product cards.
2. Click **Select size** on **Vayu Drift Low**. In the modal:
   - UK 6 and UK 10 are disabled (out of stock); other sizes are selectable.
   - Select **UK 9** → **Add to bag · ₹899**. Modal closes; toast says `Added Vayu Drift Low · UK 9 to your bag.` with **View bag**; header badge becomes `1`.
3. Repeat for Drift Low UK 9 (badge `2`), then add **Arc Low** UK 9 (badge `3`).
4. Open the bag from the header. Expect three units, two lines, and breakdown:
   - Total MRP ₹5,897 · Product discount −₹1,600 · Coupon discount ₹0 · Delivery fee Free · Amount payable ₹4,297.
5. Click **Change size** on Drift Low and pick an in-stock size, then switch back to UK 9 to see the modal and merge behavior; change quantities with −/+ (bounded 1–10). Removing a line uses the trash button.
6. Quick threshold check: remove items until the selling subtotal is ≤ ₹999 (e.g., keep one Drift Low at ₹899). Delivery becomes ₹49 and the bag shows **"Add ₹51 more for free delivery."** Add one more Drift Low (or another item crossing ₹1,000) to unlock free delivery.

### B. Coupons and invalidation (60 s)

1. Restore the bag to **Drift Low UK 9 ×2 + Arc Low UK 9** and click **Apply a coupon** (or header **Offers** on desktop).
2. On `/coupons`:
   - **Available for your bag**: WELCOME100, STRIDE200, MOVE15, RUN20. **RUN20** carries the **BEST OFFER** badge.
   - **Unavailable**: PREMIUM750 with "Add ₹1,702 more to unlock." and a disabled "Not eligible" button.
   - Try manual entry: empty → `Enter a coupon code.`; `nope` → `That coupon code isn’t recognised. Check the code and try again.`; `run20` (lowercase) applies case-insensitively.
3. Click **Apply coupon** on RUN20. It returns to `/bag`; payable is now **₹3,797** with `Coupon discount (RUN20) − ₹500`.
4. Remove the Drift Low line with the trash button. Subtotal becomes ₹2,499, below RUN20's ₹2,999 minimum → coupon is removed automatically with notice `RUN20 was removed because your bag no longer meets its ₹2,999 minimum.`, and payable becomes ₹2,499.
5. Re-add Drift Low UK 9 ×2 and re-apply RUN20 if you want to continue to checkout with the ₹3,797 scenario from the screenshots. (Or continue with Arc Low alone — checkout works with any non-empty bag.)

### C. Checkout, failure and success (90 s)

1. From the bag click **Proceed to checkout**. Observe:
   - Existing fictional addresses (Aarav Sharma · Home 411001 / Office 411045). Select/edit them or click **Add new address** and submit empty to see required-field errors (mobile must normalize to 10 digits starting 6–9, PIN 6 digits not starting 0).
   - Exact demo notice: `Demo payment — no real money will be charged. Use fictional payment details only.`
   - Desktop (≥1024 px): order summary + Pay button in the sticky right panel while scrolling. Narrow the window to mobile: the summary moves into the page and a fixed pay bar (`Amount payable` + `Pay ₹X`) sits directly above the footer.
   - With payable ≥ ₹5,000 (for example, add a pair of **Tempo Runner** on `/bag`), **Cash on delivery** is disabled and its label shows `Available only for orders below ₹5,000.` At submit time the total and payment are revalidated again against fresh state, and `CheckoutView` treats COD as unselected whenever the current payable is ₹5,000 or more.
2. Choose **UPI**, enter `fail@upi`, click **Pay**. Buttons disable, label becomes **Processing…** for ~1.4 s, then a `role="alert"` failure message appears: `Payment failed (simulated). You have not been charged and your bag is unchanged — try again or choose another method.` Bag/totals are unchanged.
3. Choose **Google Pay** (or switch to **Card** and click a demo card, or **Net banking** and pick HDFC Bank), click **Pay ₹…** again. After processing the app routes to `/success`.
4. On `/success` verify:
   - Check mark + **Thank you for your order.** (prepaid) or **Your order is placed.** (COD), order ID `STR-…`, safe method label (e.g. `UPI · Google Pay`), status `Paid (demo)` or `Payment due on delivery`, estimated delivery (~+4 days), items, pricing and disclaimer.
   - Refresh the page: the same order snapshot is restored.
   - Click **Continue shopping**: returns to `/#catalogue`, bag badge `0`; visiting `/success` directly now shows **No recent order**.
5. Optional COD check: on a fresh bag below ₹5,000, select **Cash on delivery** and place the order. The confirmation says **"Your order is placed."**, **"Payment due on delivery"**, and **"Please pay ₹X on delivery — payment has not been collected yet."** The summary row is **Amount due on delivery**, not paid.
6. Optional persistence/corruption check: in DevTools → Application → Local Storage, set `stride.bag.v1` to `{bad json` and reload `/bag`. The bag is empty, valid, and storage is rewritten cleanly. Check `stride.order.v1` / `stride.bag.v1` after a card payment: no card number, CVV, UPI ID or address is stored.

### D. Keyboard and responsiveness (45 s)

1. On `/`, press **Tab** until the first product's **Select size** button is focused — a 2 px ink outline is visible. Press **Enter**, then **Tab** many times: focus cycles inside the dialog (Close, size buttons, Add). Press **Escape**: dialog closes and focus returns to the Select size button.
2. In DevTools device toolbar test widths **360, 390, 768, 1024, 1440**: no horizontal scrollbar; footer visible; on mobile/tablet checkout the pay bar sits immediately above the footer and can scroll content clear.
3. Emulate `prefers-reduced-motion: reduce` and complete a demo order: the check mark appears without animation.

## 3. Demo data

| Item | Value |
| --- | --- |
| Saved addresses | `Home`: Aarav Sharma, 9876543210, 14, Lotus Residency, MG Road, Pune, Maharashtra, 411001 · `Office`: same name/mobile, 5th Floor, Orion Business Park, Baner Road, Pune, Maharashtra, 411045 |
| UPI failure | `fail@upi` (any valid UPI ID otherwise succeeds; quick-pick apps succeed) |
| Demo cards | Visa `4111 1111 1111 1111` · Mastercard `5555 5555 5555 4444` · RuPay `6076 9000 0000 0000`; use any future MM/YY (e.g. `12/34`), any cardholder name, any 3-digit CVV |
| Net banking | Quick picks SBI, HDFC Bank, ICICI Bank, Axis Bank, Kotak Mahindra Bank; full list adds PNB, Bank of Baroda, Canara Bank, IndusInd Bank, Yes Bank, IDBI Bank |
| Coupons | WELCOME100 (flat ₹100, min ₹799, till 30 Jun 2027) · STRIDE200 (flat ₹200, min ₹1,499, till 30 Sept 2027) · MOVE15 (15% cap ₹300, min ₹1,999, till 31 Dec 2027) · RUN20 (20% cap ₹500, min ₹2,999, till 31 Mar 2028) · PREMIUM750 (flat ₹750, min ₹5,999, till 31 Mar 2028) |
| Delivery | ₹49 when selling subtotal ≤ ₹999; free when > ₹999; empty bag ₹0 |
| COD | Strictly when amount payable < ₹5,000 |
| Payment simulation | 1,400 ms delay; synchronous lock; timer cleared on unmount |

## 4. Where to look in the code

| Area | Files |
| --- | --- |
| Bag store and hydration | `store/bag-store.ts`, `store/order-store.ts`, `components/layout/BagRuntime.tsx` |
| Pure bag logic | `lib/bag.ts` (`MAX_LINE_QUANTITY = 10`, `changeBagItemVariant`, `sanitizeBagState`, `revalidateAppliedCoupon`) |
| Pricing | `lib/pricing.ts` (integer paise, thresholds), `lib/bag-pricing.ts` (`summarizeBag`), `components/pricing/PriceBreakdown.tsx` |
| Coupons | `data/coupons.ts`, `lib/coupons.ts`, `components/coupons/CouponsView.tsx` |
| Bag UI | `components/bag/BagView.tsx`, `components/bag/BagVariantDialog.tsx`, `components/bag/CouponNotice.tsx` |
| Checkout | `components/checkout/CheckoutView.tsx`, `AddressSection.tsx`, `PaymentSection.tsx` |
| Validation | `lib/address.ts`, `lib/payment-validation.ts`, `data/payment-options.ts` |
| Orders | `lib/order.ts`, `lib/order-storage.ts`, `components/order/OrderSuccess.tsx` |
| Storage safety | `lib/storage.ts` |
| Dialogs / accessibility | `components/catalogue/ProductVariantSelector.tsx`, `components/ui/dialogFocus.ts`, `components/ui/useBodyScrollLock.ts`, `app/globals.css` |
| Shell / footer | `app/layout.tsx`, `components/layout/Header.tsx`, `BagLink.tsx`, `Footer.tsx` |
| Tests | `lib/*.test.ts`, `components/catalogue/CatalogueEmptyState.test.ts`, `tests/e2e/helpers.js`, `tests/e2e/flows.js` |
| Scripts | `scripts/run-e2e-prod.js`, `scripts/capture-screenshots.js` |

## 5. What was verified automatically

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass (0 errors) |
| `npm run lint` | Pass (0 findings; Next prints `next lint` deprecation notice) |
| `npm test` | 11 files, **175/175** tests |
| `npm run build` | Pass; 7 static routes; shared JS 103 kB |
| `npm run test:e2e` | **15/15** scenarios in 114.9 s on final audit (94.0 s preceding run) against production build |
| `npm run screenshots` | 10 PNGs generated and visually inspected |
| `npm audit` | 7 advisories (6 moderate, 1 high) in ESLint 8 / Next 15→PostCSS tooling chains; documented, not force-fixed |

E2E coverage: Flows 1–9 plus keyboard/dialog/reduced-motion, refresh persistence, corrupted storage, double-submit protection, empty/back guard states and responsive layouts at 360×800, 390×844, 768×1024, 1024×768 and 1440×900. Full evidence: [`TEST_REPORT.md`](TEST_REPORT.md).

## 6. Submission artefacts

| Artefact | Path |
| --- | --- |
| README (23 sections) | `README.md` |
| Design decisions | `docs/DESIGN_DECISIONS.md` |
| Architecture with Mermaid | `docs/ARCHITECTURE.md` |
| Assignment checklist | `docs/ASSIGNMENT_CHECKLIST.md` |
| Test report | `docs/TEST_REPORT.md` |
| Progress log | `docs/PROGRESS.md` |
| Demo video + script | Demo video included in final submission; timed run sheet: [`docs/DEMO_SCRIPT.md`](DEMO_SCRIPT.md) |
| Screenshots (10) | `docs/screenshots/01-…` through `05-…` desktop + mobile |

## 7. Known limitations to keep in mind while reviewing

- **Live deployment:** [https://stride-nine-henna.vercel.app/](https://stride-nine-henna.vercel.app/) — all five application routes verified with HTTP 200.
- **Demo-only payments:** no money moves; `fail@upi` is the only simulated failure; card checks are format/brand/expiry only. Do not enter real card data.
- **Session-scoped checkout details:** newly added/edited addresses and payment drafts live only in component memory until order creation; relays/refreshes reset them. Successful orders persist their immutable snapshot.
- **Storage is per-browser:** no cross-tab live sync or server persistence. The bag/order are only as durable as this browser’s `localStorage`.
- **Audit advisories:** 7 in dev/build chains; fixes need major upgrades (Next 16 / ESLint 10). Not applied at submission freeze.
- **Accessibility scope:** scripted keyboard/focus/ARIA/reduced-motion checks and computed contrast tokens, but no axe scan or screen-reader session. Hairline borders are low-contrast by design; form inputs are identified by labels as well.
- **Browser scope:** automation ran on desktop Microsoft Edge headless; Firefox/Safari and physical devices were not automated. Responsive checks use viewport emulation.
- **Demo video:** included in the final submission; [`docs/DEMO_SCRIPT.md`](DEMO_SCRIPT.md) is its timed run sheet.
- **E2E ports:** 3100 (`E2E_PORT`) and 3101 (`SCREENSHOT_PORT`) must be free, or override them / pass `E2E_BASE_URL` for an already-running production server.
