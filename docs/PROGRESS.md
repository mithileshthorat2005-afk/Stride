# Progress Log

Branch: `main` · Remote: `origin` → `https://github.com/mithileshthorat2005-afk/Stride.git`

This log tracks the STRIDE assignment from the pre-existing Phase 1.1–1.3 catalogue through Phase 5, testing, screenshots and documentation. All commits were pushed to `origin/main` without force-pushing or rewriting history.

## Status at a glance

| Area | Status |
| --- | --- |
| Phase 1.1–1.3 Catalogue | ✅ Pre-existing; preserved and verified |
| Phase 1.4 Bag store & persistence | ✅ Complete |
| Phase 2 Bag screen & pricing | ✅ Complete |
| Phase 3 Coupons | ✅ Complete |
| Phase 4 / 4.1 Checkout & mock payments | ✅ Complete |
| Phase 5 Confirmation | ✅ Complete |
| Unit tests | ✅ 11 files, 175/175 passing |
| Production build | ✅ Passing (7 static routes) |
| Browser E2E (Puppeteer, production build) | ✅ 15/15 passing (114.9 s final audit; 94.0 s preceding run) |
| Screenshots (10) | ✅ Captured from production UI and visually inspected |
| Documentation suite | ✅ README (23 sections) + 7 companion docs |
| Live deployment (Vercel) | ⚠️ Blocked — no Vercel CLI/link/auth in environment; manual steps documented |
| npm audit | ⚠️ 7 advisories (6 moderate, 1 high) in ESLint 8 / Next 15→PostCSS tooling chains; not force-fixed |
| Automated video | ⚠️ Not recorded; timed `DEMO_SCRIPT.md` supplied as the brief's alternative |

## Commit history and milestones

| Date (local) | Commit | Milestone | Summary |
| --- | --- | --- | --- |
| 19 Dec 2026 21:29 | `c718ff0` | Initial | Repository initial commit |
| 19 Dec 2026 21:36 | `177c278` | Phase 1.1–1.2 | Store scaffold and static product catalogue |
| 19 Dec 2026 21:39 | `d1fd63d` | Merge | Integrate Phase 1.2 with existing history |
| 19 Dec 2026 22:53 | `cd002cf` | Phase 1.3 | Catalogue sorting, filtering and UI states (search/filter/sort, empty/loading states) |
| 19 Dec 2026 23:12 | `27f2539` | Phase 1.4/2/3/4/5 domain | Pricing (integer paise), coupons, bag logic, address, payment validation, order creation/storage engines + unit tests |
| 19 Dec 2026 23:13 | `8e9161f` | Phase 1.4 | Persistent bag store (`useSyncExternalStore`), header count link, toast runtime, localStorage sanitization/hydration |
| 19 Dec 2026 23:13 | `6954e0e` | Phase 2 + 3 | Bag screen, size-change dialog, pricing breakdown, coupons page with eligibility/best-offer/invalidation |
| 19 Dec 2026 23:13 | `e09f5e3` | Phase 4/4.1 + 5 | Checkout (addresses, UPI/card/netbanking/COD, sticky summary/mobile pay bar, lock/timer) and immutable success confirmation |
| 19 Dec 2026 23:50 | `9a4ff06` | Testing & a11y hardening | Puppeteer E2E helpers + 15 scenarios, runner script; explicit dialog Tab wrap; corrupted storage cleanup for bag/order; favicon; data attributes |
| 20 Dec 2026 00:03 | `01299a6` | Screenshots | Automated capture script + 10 production PNGs (`docs/screenshots/`) |
| 20 Dec 2026 (final) | see `git log -1` | Docs & final verification | README rewrite (23 sections), DESIGN_DECISIONS, ARCHITECTURE, ASSIGNMENT_CHECKLIST, TEST_REPORT, REVIEW_GUIDE, PROGRESS, DEMO_SCRIPT; final E2E timing-flake fix committed |

> The final documentation commit hash is intentionally not hard-coded here because a file cannot contain the hash of the commit that adds it. Run `git log --oneline -1` to see it.

## Work completed by phase

### Phase 1.1–1.3 — Catalogue (preserved)

- 12 products with brand, name, category, price, MRP, local SVG artwork and UK 6–11 variants with unavailable flags.
- Search, category filter, sorting, loading/empty states, product cards, native size dialog.
- No regression to existing behaviour; verified by unit fixtures, E2E Flow 10 and layout flows.

### Phase 1.4 — Centralized bag store

- `store/bag-store.ts` with React `useSyncExternalStore` and stable `SERVER_STATE` (`hydrated: false`) to avoid hydration mismatch.
- Pure immutable bag functions in `lib/bag.ts`: add/remove/increment/decrement/set quantity/change variant/clear, unique `productId + variantId` lines, quantity cap 10, variant merge capped at 10.
- `BagRuntime` mounted in root layout: hydrates bag + order once, renders permanently mounted `role="status"` toast with **View bag** and dismiss, auto-dismiss 6 s.
- `BagLink` in header shows total quantity badge with dynamic `aria-label`.
- Persistence `stride.bag.v1` / `stride.order.v1` via guarded `lib/storage.ts`; sanitizer drops corrupt/unknown/unavailable/invalid data, merges duplicates, rewrites cleaned state; storage failures degrade gracefully.
- Tests: `lib/bag.test.ts`, `lib/storage.test.ts`.

### Phase 2 — Bag screen and pricing

- `BagView`: item rows with image, brand, name, size, unit price, MRP, derived discount %, stepper, remove, **Change size** dialog; applied coupon chip with remove; notice; "Continue shopping"; empty state.
- `lib/pricing.ts`: integer paise arithmetic, whole-rupee outputs; delivery strictly > ₹999 (₹998/₹999 → ₹49, ₹1,000 → free, empty → ₹0); breakdown rows via `PriceBreakdown`; shortfall hint.
- `lib/bag-pricing.ts`: `summarizeBag` composes bag + catalogue + coupons + clock for all screens.
- Tests: `lib/pricing.test.ts`, `lib/bag.test.ts`, `lib/currency.test.ts`.

### Phase 3 — Coupons

- 5 fixtures in `data/coupons.ts` (flat and percentage with caps), fixed future expiries through 2027–2028; expired fixtures via injected `now` in tests.
- Eligibility on pre-coupon/pre-delivery selling subtotal; Available/Unavailable split with exact reasons; one active coupon; apply from card or manual form returns to `/bag`; already-applied/empty/unknown/expired/min-order errors; percentage cap/rounding and flat clamp; best-offer highlight with deterministic ties.
- Automatic removal + dismissible notice when bag edits invalidate the applied coupon; checkout revalidates at pay time.
- Tests: `lib/coupons.test.ts`; E2E Flow 5/6.

### Phase 4 / 4.1 — Checkout and mock payments

- Saved fictional Indian addresses with select/edit/add; full validation (name, Indian mobile normalization 6–9 + 10 digits, address line, city, state, 6-digit PIN not starting 0).
- Exact demo notice; UPI (Google Pay/PhonePe/Paytm or UPI ID, `fail@upi` deterministic failure), Card (formatted number, brand detection Visa/Mastercard/RuPay, holder, MM/YY not past, CVV, demo cards, transient memory only, reset on method change/success), Net banking (5 popular quick picks + 11-bank select), COD strictly payable < ₹5,000 with derived invalidation.
- Pay button disable reasons; explicit Idle/Processing/Success/Failure; synchronous `submissionLockRef`; 1,400 ms simulated timer cleared on unmount; failure keeps bag and allows retry.
- Desktop sticky summary/pay aside; mobile fixed pay bar directly above footer.
- Tests: `lib/address.test.ts`, `lib/payment-validation.test.ts`, `lib/order.test.ts`; E2E Flows 1–4, 7–9.

### Phase 5 — Confirmation

- `OrderSuccess`: immutable deep-frozen snapshot loaded from `stride.order.v1`; unique `STR-<base36 ts>-<5 char>` ID; COD `due_on_delivery` with "Your order is placed." and due-on-delivery copy; prepaid "Thank you for your order." / `Paid (demo)`; safe payment labels; +4 day estimated delivery; reduced-motion-safe check animation.
- Refresh restores snapshot; Continue shopping clears bag + order and routes to `/#catalogue`; direct `/success` or after clearing shows "No recent order"; payment guard prevents double orders.
- Tests: `lib/order.test.ts`; E2E Flows 1, 2, 3, 4, 8, 9.

### Testing, accessibility and screenshots

- Added `puppeteer-core` dev dependency, `scripts/run-e2e-prod.js`, `tests/e2e/helpers.js`, `tests/e2e/flows.js` (10 functional/keyboard flows + 5 responsive layouts = 15 scenarios).
- Fixed real issues found while testing: dialog Tab wrap escaping to browser chrome (`dialogFocus.ts`); corrupted storage rewrite for bag and cleanup for invalid order; favicon 404 (`app/icon.svg`); disabled-state semantics verified.
- Final E2E runs: **15/15 passed in 94.0 s**, then **15/15 passed in 114.9 s** in the final post-documentation audit (both exit 0); final unit run **175/175**; typecheck/build/lint pass.
- Added `scripts/capture-screenshots.js`; generated and visually inspected 10 PNGs at 1440×900 and 390×844 in `docs/screenshots/`.

### Documentation and deployment check

- Rewrote `README.md` with exactly 23 numbered sections.
- Wrote `docs/DESIGN_DECISIONS.md`, `docs/ARCHITECTURE.md` (Mermaid), `docs/ASSIGNMENT_CHECKLIST.md`, `docs/TEST_REPORT.md`, `docs/REVIEW_GUIDE.md`, `docs/DEMO_SCRIPT.md` and this `docs/PROGRESS.md`.
- Deployment attempt (20 Dec 2026): checked `where vercel`, `Get-Command vercel`, `npm ls -g vercel`, `.vercel`, `%APPDATA%\com.vercel.cli` and `VERCEL_TOKEN` presence. None exist. Per the "existing authenticated Vercel CLI only" instruction, no install or login was attempted and no URL was invented. Manual deploy steps are in README §2 and `TEST_REPORT.md` §9.
- `npm audit`: 7 advisories (6 moderate, 1 high) in `eslint@8` dev chain and `next@15` → bundled `postcss`; available fixes require Next 16 / ESLint 10 major upgrades. Not applied at freeze; documented in README §22 and `TEST_REPORT.md` §8.

## Remaining manual actions

1. **Deploy to Vercel** with an authenticated account (CLI `vercel --prod` or import the GitHub repo) and add the resulting URL to README §2 / the submission form.
2. **Optional:** record the 60–120 s walkthrough video using `docs/DEMO_SCRIPT.md`.
3. **Optional post-submission upgrade:** migrate to Next 16 + ESLint 10 and re-run the full suite to clear `npm audit` advisories.
4. **Optional polish:** add axe-core/Pa11y scan, run on Firefox/Safari/physical devices, consider coupon copy/expandable terms if not risking regressions.
