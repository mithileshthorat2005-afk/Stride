# Test Report

This report records the verification actually performed on the STRIDE submission — commands, counts, timings, fixes made during testing, and honest limitations. No test results, screenshots or deployment URLs are fabricated.

## 1. Environment

| Item | Value |
| --- | --- |
| OS / shell | Windows, PowerShell (win32) |
| Node.js | v24.11.0 |
| npm | 11.6.1 |
| Working directory | `E:\stride` |
| Branch / remote | `main` → `origin` (`https://github.com/mithileshthorat2005-afk/Stride.git`) |
| Browser for E2E/screenshots | System Microsoft Edge (Chromium) via `puppeteer-core@26.3.0` headless |
| Framework / runtime | Next.js 15.5.31, React 19.0.0, TypeScript 5.7.2 |
| Unit runner | Vitest 5.1.2 (node environment) |
| Verification date | 20 Dec 2026 (local time; shell clock rolled past midnight during work) |

No test was run against the dev server for E2E; all browser checks and screenshots used a fresh `next build` served with `next start`.

## 2. Results summary

| # | Check | Command | Result | Notes |
| --- | --- | --- | --- | --- |
| 1 | TypeScript | `npm run typecheck` (`tsc --noEmit`) | ✅ **Pass** (exit 0) | 0 errors, strict + `noUncheckedIndexedAccess` |
| 2 | ESLint | `npm run lint` (`next lint`) | ✅ **Pass** (exit 0) | "No ESLint warnings or errors"; Next prints a deprecation notice for `next lint` |
| 3 | Unit tests | `npm test` (`vitest run`) | ✅ **Pass** (exit 0) | **11 files passed, 175/175 tests passed**, 1.06 s (run varies ~1–3 s) |
| 4 | Production build | `npm run build` | ✅ **Pass** (exit 0) | 9/9 static pages generated, 7 routes in manifest, shared JS 103 kB |
| 5 | Browser E2E | `npm run test:e2e` | ✅ **Pass** (exit 0) | **15/15 scenarios in 114.9 s** on final audit (preceding consecutive run 94.0 s); production server on :3100 auto-started and stopped |
| 6 | Screenshots | `npm run screenshots` | ✅ **Pass** (exit 0) | 10 PNGs generated from production UI; all visually inspected |
| 7 | Dependency audit | `npm audit` | ⚠️ **7 advisories** | 6 moderate, 1 high, 0 critical; fixes require semver-major upgrades; see §8 |
| 8 | Live deployment | Vercel URL | ✅ **Pass** | Live at [https://stride-nine-henna.vercel.app/](https://stride-nine-henna.vercel.app/); `/`, `/bag`, `/coupons`, `/checkout` and `/success` return HTTP 200 |

## 3. TypeScript and lint

```text
> stride@0.1.0 typecheck
> tsc --noEmit
TYPECHECK_EXIT=0

> stride@0.1.0 lint
> next lint
`next lint` is deprecated and will be removed in Next.js 16. ...
✔ No ESLint warnings or errors
LINT_EXIT=0
```

`next lint` prints a framework deprecation message on stderr (this caused PowerShell to colour it as a native-command error), but the process exits `0` with zero lint findings. Migration to ESLint CLI is noted as future work alongside a potential Next 16 / ESLint 10 upgrade.

## 4. Unit tests (Vitest)

```text
 RUN  v5.1.2 E:/stride

 Test Files  11 passed (11)
      Tests  175 passed (175)
   Duration  1.06s
```

Test files and coverage focus:

| Test file | Focus |
| --- | --- |
| `lib/pricing.test.ts` | Paise arithmetic, line totals, delivery at ₹998/₹999/₹1,000 and empty bag, MRP/discount/payable math, free-delivery shortfall |
| `lib/coupons.test.ts` | Lookup/case handling, flat & percentage caps/rounding, expiry boundaries with injected clocks and expired fixtures, min-order/empty reasons, manual entry errors, best coupon ties, formatting |
| `lib/bag.test.ts` | Add/increment/decrement/set/remove/clear, cap 10, unique lines, variant-change merge + cap, sanitization of malformed/unknown/unavailable/invalid data, coupon revalidation + notices, line resolution, subtotal |
| `lib/address.test.ts` | Mobile normalization (spaces, dashes, `+91`, leading 0), Indian mobile rules, PIN rules, required fields, trim/normalize, validity |
| `lib/payment-validation.test.ts` | Card formatting/brand detection/expiry past-current-month/CVV/holder, UPI app vs ID, `fail@upi`, net banking, COD strict < ₹5,000, method labels, errors |
| `lib/order.test.ts` | Order ID generation/collision retry, deep-frozen snapshot immutability, COD `due_on_delivery` vs prepaid `paid`, delivery date +4, formatting |
| `lib/storage.test.ts` | Versioned keys, JSON round trip, corrupted JSON, failing/blocked storage, raw text read helper, browser-storage absence in node |
| `lib/catalogue.test.ts` | Search, category filters, sorting options and combinations |
| `lib/products.test.ts` | Product/variant fixture integrity and lookup |
| `lib/currency.test.ts` | INR formatting |
| `components/catalogue/CatalogueEmptyState.test.ts` | Empty-state output/behaviour |

Total: **11 files, 175 tests**, all passing on the final source.

## 5. Production build

```text
Route (app)                                 Size  First Load JS
┌ ○ /                                    4.71 kB         118 kB
├ ○ /_not-found                            993 B         104 kB
├ ○ /bag                                 4.97 kB         122 kB
├ ○ /checkout                            11.1 kB         123 kB
├ ○ /coupons                             3.26 kB         115 kB
├ ○ /icon.svg                                0 B            0 B
└ ○ /success                             4.62 kB         121 kB
+ First Load JS shared by all             103 kB
  ├ chunks/255-7494a9ede854e6b1.js       46.6 kB
  ├ chunks/4bd1b696-c023c6e3521b1417.js  54.2 kB
  └ other shared chunks (total)          1.99 kB

○  (Static)  prerendered as static content
```

All routes are statically prerendered. `app/icon.svg` serves `/icon.svg` (0 B in route table because it is a static asset), eliminating a `/favicon.ico` 404.

## 6. Browser E2E (Puppeteer against production build)

`npm run test:e2e` runs `scripts/run-e2e-prod.js`:

1. Refuses to run without `.next/BUILD_ID` (requires `npm run build` first).
2. Refuses to reuse an already-serving port (avoid testing a stale server).
3. Spawns `next start -p 3100` (or `E2E_PORT`).
4. Runs `tests/e2e/flows.js` with `E2E_BASE_URL=http://localhost:3100`.
5. Kills the server tree on exit (Windows `taskkill`, `SIGTERM` elsewhere) without treating the forced exit code as a failure.

Each scenario gets a fresh browser context (isolated `localStorage` and history) at 1440×900 unless it is a layout scenario. Every scenario collects console errors, page errors and HTTP responses with status ≥ 400 and asserts all three are empty at the end.

### Final audit run — 15/15 passed in 114.9 s (exit 0)

The table records the final post-documentation audit run. A consecutive run of the identical suite immediately beforehand passed 15/15 in 94.0 s; per-scenario times vary with machine load (for example Flow 4 took 6.9 s in the earlier run and 14.7 s in the final audit).

| # | Scenario | Time | Key assertions |
| --- | --- | --- | --- |
| 01 | Flow 1 · UPI success, confirmation snapshot, refresh and continue shopping | 9.4 s | Add Drift Low UK 9 ×2, bag totals, coupon/delivery rules, saved address, UPI Google Pay, processing state, success snapshot fields, refresh persistence, Continue shopping clears bag + order, direct `/success` fallback |
| 02 | Flow 2 · Multi-variant bag, size-change merge and Mastercard demo payment | 8.6 s | Two variants, change size to merge quantities, rebuilt lines, demo Mastercard formatter/brand chip/pay, card fields not in storage, success snapshot order ID/items/meta |
| 03 | Flow 3 · Free-delivery threshold feedback and low-value cash on delivery | 4.6 s | ₹998/₹999-style under-threshold delivery fee and shortfall copy, add item to unlock free delivery, COD allowed below ₹5,000, COD success wording "placed"/due on delivery |
| 04 | Flow 4 · High-value COD block, address edit/add validation and net banking | 14.7 s | COD blocked/invalidated at payable ≥ ₹5,000, edit saved address, invalid empty add-address errors, Enter submit of valid new address, net banking HDFC quick pick, processing/success |
| 05 | Flow 5 · Coupon eligibility, manual entry, apply, invalidation and removal | 6.5 s | Available/unavailable split, best-offer badge tracking, manual errors (empty/unknown/case-insensitive), apply returns to `/bag`, already-applied handling, decrement invalidates STRIDE200 with notice, remove coupon, apply via card, switch coupon, remove |
| 06 | Flow 6 · Refresh persistence, payment draft reset and corrupted storage handling | 12.2 s | Reload keeps bag/order; payment drafts reset on refresh; corrupted bag JSON, unknown/duplicate/unavailable items sanitized and rewritten; invalid order removed; fallback shown; clean storage restored |
| 07 | Flow 7 · `fail@upi` simulated failure preserves the bag and retry succeeds | 6.0 s | Processing state, failure alert, no order created, bag + storage unchanged, retry with Google Pay succeeds, snapshot reflects retry |
| 08 | Flow 8 · Empty checkout/success fallbacks and back-navigation guards | 7.0 s | Empty bag guards on `/bag`, `/checkout`, `/success`; Continue shopping paths; direct `/success` shows "No recent order"; no stale order after clearing |
| 09 | Flow 9 · Repeated rapid pay clicks create exactly one order | 7.1 s | Multiple rapid `Pay` clicks/enter presses during processing → exactly one processing cycle and one persisted order snapshot/order ID |
| 10 | Flow 10 · Keyboard operation, dialog focus trap and reduced-motion support | 6.7 s | Single H1/lang/viewport/landmarks, 12 products, images with alt, permanent polite live region, Tab to first size button with visible ≥ 2 px outline, Enter opens dialog, focus inside, 18 Tabs never escape (explicit wrap), Escape restores focus and scroll lock clears, disabled/unavailable sizes + `aria-pressed`, Enter adds item + toast, keyboard dismiss, coupon form label/hint/error/Enter submit, reduced-motion animation names/durations |
| 11 | Layout 360×800 · mobile overflow, footer clearance and fixed pay bar | 6.0 s | No horizontal overflow, footer exact text/height, controls clear footer at bottom, mobile pay bar sits on footer, pay button fits viewport, routes reachable |
| 12 | Layout 390×844 · mobile overflow, footer clearance and fixed pay bar | 5.5 s | Same mobile checks at iPhone-class viewport |
| 13 | Layout 768×1024 · tablet overflow, footer clearance and fixed pay bar | 5.8 s | Same checks at tablet width (still below `lg`) |
| 14 | Layout 1024×768 · desktop breakpoint, sticky summary and pay placement | 5.7 s | `lg` breakpoint switches to desktop aside; sticky summary at top; desktop pay button visible and clear of footer; no mobile pay bar |
| 15 | Layout 1440×900 · desktop overflow, sticky summary and pay placement | 5.5 s | Same desktop checks at wide viewport |

**Final summary output:**

```text
E2E summary: 15/15 scenarios passed, 0 failed in 114.9s
E2E_EXIT=0
```

### Testing iterations and fixes (honest record)

Testing was iterative; failures during development were triaged and fixed rather than hidden:

1. **Harness bug:** `normalizeText` in `tests/e2e/helpers.js` was accidentally `async`, so `waitForText` awaited a Promise and all 15 scenarios initially timed out. Fixed to a synchronous normalizer.
2. **CSS `text-transform` vs `innerText`:** badges styled `uppercase` appear uppercase in `innerText` ("MASTERCARD", "BEST OFFER", "SAVED ADDRESS", "POPULAR BANKS"). Tests were updated to case-insensitive regexes / exact visible labels instead of weakening app styling.
3. **Line-total expectations:** success item lines show unit-price × quantity (not delivery/coupon), e.g. ₹899 for Drift Low and ₹799 for Everyday Knit; assertions corrected.
4. **Applied-coupon navigation:** once a coupon is applied on the bag, the link becomes an explicit Remove control; tests navigate via the real header **Offers** link to `/coupons` instead of a non-existent "Choose another coupon" link.
5. **Disabled fieldset check:** card inputs are disabled through `<fieldset disabled>`, so `.disabled` IDL was false; test now checks `:disabled` matching.
6. **Real app fix — dialog focus trap:** native modal dialogs allowed Tab from the last control to escape to browser chrome in headless Chromium. Added `components/ui/dialogFocus.ts` (`trapTabKeyWithin`) and wired it into both size dialogs; verified by 18 consecutive Tab presses staying inside.
7. **Real app fix — corrupted storage cleanup:** bag hydration now distinguishes "no stored value" from "unreadable stored value" using `readStoredText` and rewrites cleaned/corrupt states; order hydration removes invalid stored snapshots instead of leaving dead data. Added unit coverage for `readStoredText` (unit count moved 174 → 175).
8. **Invalid generated expectations:** removed an unintended `waitForText("Popular banks")` (uppercase legend) in favour of waiting for real bank buttons.
9. **Test timing flake:** Flow 10 briefly failed once at the assertion checking `body.style.overflow !== "hidden"` immediately after Escape, because the React scroll-lock cleanup effect had not yet committed. The test now waits for the overflow style to be restored before asserting (13 ms race, not an app defect). The re-run passed 15/15 in 94.0 s, and the final post-documentation audit passed 15/15 in 114.9 s.
10. **Runner cleanup noise:** the production server teardown uses `taskkill /F`, which exits non-zero on Windows; the runner now ignores teardown exit codes when it initiated the stop. Final run exited 0 with no teardown error.

## 7. Screenshots verification

`npm run screenshots` spawns a production server on :3101 (or reuses `E2E_BASE_URL`), opens fresh contexts at 1440×900 and 390×844, performs real UI flows, waits for fonts/images/app states, parks the pointer off interactive elements and captures viewport PNGs. All ten files were opened and visually inspected; coupon, mobile bag and checkout/success frames were adjusted/re-captured so key states, the best-offer badge, summary/pay controls and footer clearance are visible.

| File | Viewport | State captured | Size |
| --- | --- | --- | --- |
| `docs/screenshots/01-catalogue-desktop.png` | 1440×900 | Catalogue hero, filters, product grid, footer | 137,738 B |
| `docs/screenshots/01-catalogue-mobile.png` | 390×844 | Mobile catalogue hero and footer | 73,026 B |
| `docs/screenshots/02-bag-desktop.png` | 1440×900 | Bag: Drift Low ×2 + Arc Low ×1, RUN20 applied, breakdown, free delivery | 88,214 B |
| `docs/screenshots/02-bag-mobile.png` | 390×844 | Bag scrolled to order summary: Drift Low + Everyday Knit, STRIDE200 −₹200, payable ₹1,498, Proceed button above footer | 47,203 B |
| `docs/screenshots/03-coupons-desktop.png` | 1440×900 | Coupon cards: RUN20 applied + Best offer, available/unavailable lists | 85,977 B |
| `docs/screenshots/03-coupons-mobile.png` | 390×844 | Mobile available offers: WELCOME100, STRIDE200 Best offer, unavailable list begins | 55,714 B |
| `docs/screenshots/04-checkout-desktop.png` | 1440×900 | Payment section with UPI/Google Pay selected, ID field, order summary + Pay ₹3,797, footer clear | 78,299 B |
| `docs/screenshots/04-checkout-mobile.png` | 390×844 | Payment methods with COD selected, fixed pay bar "Place order · ₹1,498", footer clear | 50,555 B |
| `docs/screenshots/05-success-desktop.png` | 1440×900 | Prepaid confirmation with check, order meta, items, pricing, disclaimer, Continue shopping above footer | 79,211 B |
| `docs/screenshots/05-success-mobile.png` | 390×844 | COD confirmation: "Your order is placed.", due on delivery ₹1,498, meta | 47,995 B |

Observations accepted as normal viewport behavior: long pages show scrollable content continuing beyond the viewport, so a frame may cut through a lower section at the footer edge; automated checks confirm every control (including final actions) is fully reachable above the footer at the bottom of each page. Success desktop is captured scrolled to the page end so the disclaimer and Continue shopping are both clear of the footer; mobile success is captured at the top to show the confirmation heading and due-on-delivery message.

## 8. Dependency audit (npm audit)

Actual result after adding `puppeteer-core` as a dev dependency:

```text
{"info":0,"low":0,"moderate":6,"high":1,"critical":0,"total":7}
```

| Chain | Severity | Advisory summary | Fix suggested by npm |
| --- | --- | --- | --- |
| `eslint@8.57.1` (direct dev) → `file-entry-cache` → `flat-cache` → `rimraf` → `glob` | moderate (6 vulnerable package entries in this chain incl. eslint) | GHSA-c6wh-w8c3-cv3g — glob absolute `ignore` pattern silently bypassed when root/cwd contains braces | `eslint@10.17.0` (semver major; `npm audit fix --force`) |
| `next@15.5.31` (direct runtime framework) → bundled `postcss` | high for `postcss`; moderate for `next` | GHSA-qx2v-qp2m-jg93 (PostCSS XSS via unescaped `</style>`), GHSA-6g55-p6wh-862q (arbitrary file read via `sourceMappingURL`, high), GHSA-fxqj-rqcc-2cmp (incomplete fix, moderate), GHSA-r28c-9q8g-f849 (path traversal, high) | `next@16.5.3` (semver major) |

**Decision:** not force-fixed. Both available fixes are semver-major framework/linter upgrades (Next 15 → 16 and ESLint 8 → 10) that could break config/build behaviour at submission freeze. STRIDE is statically prerendered, ships fixed CSS and accepts no user-supplied CSS, source maps, uploads or dynamic stylesheets, so these paths are not reachable from app input. This remains a documented risk and a recommended post-submission upgrade.

## 9. Live deployment

**Live URL:** [https://stride-nine-henna.vercel.app/](https://stride-nine-henna.vercel.app/)

STRIDE is deployed on Vercel. Verified on 20 Dec 2026:

| Route | Status | Page title |
| --- | --- | --- |
| `/` | 200 | STRIDE. - Premium Sneakers |
| `/bag` | 200 | Your bag - STRIDE. |
| `/coupons` | 200 | Coupons & offers - STRIDE. |
| `/checkout` | 200 | Checkout - STRIDE. |
| `/success` | 200 | Order confirmed - STRIDE. |

The deployment serves the production Next.js application with no environment variables, API routes, database or external services required. Local production parity is available with `npm run build` + `npm run start`.

## 10. Limitations and checks not performed

The final submission includes a demo video; [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md) is its timed run sheet. The following checks were not part of the automated verification:
- **No axe-core/Pa11y automated WCAG scan** or screen-reader software session (NVDA/VoiceOver). Scripted keyboard, focus-trap, semantics, ARIA/live-region, reduced-motion and label checks were performed in E2E Flow 10; contrast ratios were computed for primary tokens. Hairline borders are deliberately subtle and may not meet 3:1 non-text contrast on their own.
- **No Firefox/Safari/real mobile device automation.** All browser automation ran on headless Microsoft Edge (Chromium) on Windows. Responsive checks use viewport emulation at five sizes.
- **No load, performance-budget, visual-regression or cross-tab storage tests.**
- **No backend/security penetration testing** — none is applicable to this frontend-only demo beyond storage hygiene and dependency audit.
- **`next lint` deprecation** remains (see §3).
- **E2E port requirements:** port 3100 (tests) and 3101 (screenshots) must be free unless overridden via `E2E_PORT` / `SCREENSHOT_PORT` / `E2E_BASE_URL`.
- **Screenshot content** reflects local clock dates (19–20 Dec 2026) and randomly generated order IDs/timestamps at capture time; amounts, items and coupon behavior are deterministic.

## 11. Reproducing everything

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e      # requires build; frees port 3100 or set E2E_PORT
npm run screenshots   # requires build; uses port 3101 or set E2E_BASE_URL
```

On a machine without Edge/Chrome in the default paths, set `E2E_BROWSER_PATH` to a Chromium-based browser executable before running E2E/screenshots.
