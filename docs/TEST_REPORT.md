# Test Report

This report records verification actually performed on the STRIDE submission. Commands in the final section reproduce every result below. Earlier-round results remain part of the history; the cleanup verification is the authoritative final run.

## 1. Environment

| Item | Value |
| --- | --- |
| OS / shell | Windows, PowerShell |
| Node.js / npm | v24.11.0 / 11.6.1 |
| Working directory | `E:\stride` |
| Branch / remote | `main` → `origin` (`https://github.com/mithileshthorat2005-afk/Stride.git`) |
| Framework | Next.js 15.5.31, React 19.0.0, TypeScript 5.7.2 |
| Unit runner | Vitest 5.1.2 (node environment) |
| Browser automation | System Microsoft Edge (Chromium) through `puppeteer-core@26.3.0` (dev only) |
| Final verification | 20 December 2026, after final source and documentation cleanup |

E2E tests and screenshots run against a production build served by `next start`; no E2E test runs against the dev server.

## 2. Final verification summary

| Check | Command | Result | Notes |
| --- | --- | --- | --- |
| TypeScript | `npm run typecheck` (`tsc --noEmit`) | Pass, exit 0 | Strict + `noUncheckedIndexedAccess`, 0 errors |
| ESLint | `npm run lint` (`next lint`) | Pass, exit 0 | "No ESLint warnings or errors"; framework prints a deprecation notice for `next lint` |
| Unit tests | `npm test` (`vitest run`) | Pass, exit 0 | 11 files, **175/175 tests passed**, 3.08 s |
| Production build | `npm run build` | Pass, exit 0 | Compiled in 4.1 s; 9/9 static pages; 7 static routes; 103 kB shared JS |
| Browser E2E | `npm run test:e2e` | Pass, exit 0 | **15/15 scenarios passed**, 0 failed, 163.8 s |
| Screenshots | `npm run screenshots` (earlier run) | 10 PNGs | Generated from production build; UI unchanged by cleanup, so not regenerated |
| Dependency audit | `npm audit` | 7 advisories | 6 moderate, 1 high, 0 critical; details in section 7 |
| Live deployment | Vercel routes | HTTP 200 | All five routes checked on 20 December 2026 |

## 3. TypeScript and lint

`tsc --noEmit` completes with no output and exit code 0. `next lint` reports no ESLint warnings or errors. Next 15 prints on stderr that `next lint` is deprecated and will be removed in Next.js 16, suggesting migration to the ESLint CLI; the command still exits 0. Migration is noted as post-submission work alongside the major dependency upgrade.

## 4. Unit tests (Vitest)

```text
Test Files  11 passed (11)
     Tests  175 passed (175)
  Duration  3.08s
```

| Test file | Coverage focus |
| --- | --- |
| `lib/pricing.test.ts` | Integer-paise arithmetic, line totals, delivery at ₹998/₹999/₹1,000 and empty bag, discount/payable math, free-delivery shortfall |
| `lib/coupons.test.ts` | Case-insensitive lookup, flat and percentage caps/rounding, expiry boundaries with injected clocks, minimum-order/empty-bag reasons, manual entry errors, best-coupon ties, formatting |
| `lib/bag.test.ts` | Add/increment/decrement/set/remove/clear, quantity cap 10, unique lines, variant-change merge + cap, sanitization of malformed/unknown/unavailable data, coupon revalidation + notices, line resolution, subtotal |
| `lib/address.test.ts` | Mobile normalization (spaces, dashes, `+91`, leading 0), Indian mobile and PIN rules, required fields, trim/normalize, validity |
| `lib/payment-validation.test.ts` | Card formatting, brand detection, expiry rules, CVV/holder, UPI app/ID, `fail@upi`, net banking, COD strictly below ₹5,000, labels, errors |
| `lib/order.test.ts` | Order ID generation/collision retry, deep-frozen snapshot immutability, COD vs prepaid statuses, +4 day delivery date, formatting |
| `lib/storage.test.ts` | Versioned keys, JSON round trip, corrupted JSON, throwing storage, raw-text reads, browser-storage absence in node |
| `lib/catalogue.test.ts` | Category filters, sorting options, stable ties and combinations |
| `lib/products.test.ts` | Product/variant fixture integrity and lookup helpers |
| `lib/currency.test.ts` | INR formatting |
| `components/catalogue/CatalogueEmptyState.test.ts` | Empty-state output and clear-filter callback |

## 5. Production build

```text
Route (app)                                 Size  First Load JS
┌ ○ /                                    4.71 kB         118 kB
├ ○ /_not-found                            993 B         104 kB
├ ○ /bag                                 4.97 kB         122 kB
├ ○ /checkout                            11.1 kB         123 kB
├ ○ /coupons                             3.26 kB         115 kB
├ ○ /icon.svg                                0 B            0 B
└ ○ /success                             4.61 kB         121 kB
+ First Load JS shared by all             103 kB
```

All routes are statically prerendered (`○ Static`). `app/icon.svg` serves `/icon.svg`.

## 6. Browser E2E (Puppeteer against production build)

`npm run test:e2e` runs `scripts/run-e2e-prod.js`, which:

1. Refuses to run without `.next/BUILD_ID`, so `npm run build` must run first.
2. Refuses to reuse an already-serving port.
3. Starts `next start` on port 3100 (or `E2E_PORT`).
4. Runs `tests/e2e/flows.js` with `E2E_BASE_URL=http://localhost:3100`.
5. Stops the server tree on completion (including Windows `taskkill` cleanup).

Each scenario runs in a fresh browser context (isolated `localStorage` and history) at 1440×900 unless it is a layout scenario. Every scenario tracks console errors, page errors and HTTP responses with status ≥ 400, and asserts all three are empty.

### Final cleanup run — 15/15 passed in 163.8 s

| # | Scenario | Time | Key assertions |
| --- | --- | --- | --- |
| 01 | Flow 1 · UPI success, confirmation snapshot, refresh and continue shopping | 14.7 s | Add Drift Low UK 9 ×2, bag totals, coupon/delivery rules, saved address, UPI Google Pay, processing state, snapshot fields, refresh persistence, Continue shopping clears bag and order, direct `/success` fallback |
| 02 | Flow 2 · Multi-variant bag, size-change merge and Mastercard demo payment | 17.7 s | Two variants, change size merges quantities, rebuilt lines, demo Mastercard formatting/brand chip/pay, card fields absent from storage, success snapshot |
| 03 | Flow 3 · Free-delivery threshold feedback and low-value cash on delivery | 14.8 s | Sub-₹1,000 delivery fee and shortfall copy, add item to unlock free delivery, COD allowed below ₹5,000, COD success wording and due-on-delivery amount |
| 04 | Flow 4 · High-value COD block, address edit/add validation and net banking | 20.6 s | COD blocked/invalidated at payable ≥ ₹5,000, edit saved address, empty add-address errors, Enter submit of valid new address, HDFC quick pick, processing/success |
| 05 | Flow 5 · Coupon eligibility, manual entry, apply, invalidation and removal | 12.6 s | Available/unavailable split, best-offer badge tracking, manual errors (empty/unknown/case-insensitive), apply returns to `/bag`, already-applied handling, decrement invalidates STRIDE200 with notice, remove/apply/switch/remove |
| 06 | Flow 6 · Refresh persistence, payment draft reset and corrupted storage handling | 19.9 s | Reload keeps bag/order; payment drafts reset; corrupted bag JSON, unknown/duplicate/unavailable items sanitized and rewritten; invalid order removed with fallback; clean storage restored |
| 07 | Flow 7 · `fail@upi` failure preserves bag and retry succeeds | 6.1 s | Processing, failure alert, no order created, bag and storage unchanged, retry with Google Pay succeeds, snapshot reflects retry |
| 08 | Flow 8 · Empty checkout/success fallbacks and back-navigation guards | 7.2 s | Empty guards on `/bag`, `/checkout`, `/success`; Continue shopping paths; direct `/success` shows "No recent order"; no stale order after clearing |
| 09 | Flow 9 · Repeated rapid pay clicks create exactly one order | 7.6 s | Multiple rapid clicks/Enter presses during processing produce one processing cycle and one persisted order snapshot |
| 10 | Flow 10 · Keyboard operation, dialog focus trap and reduced-motion support | 7.7 s | Single H1/lang/viewport/landmarks, 12 products, image alts, polite live region, Tab focus with visible ≥ 2 px outline, Enter opens dialog, 18 Tabs stay inside, Escape restores focus and scroll lock, unavailable sizes, keyboard add/toast/dismiss, coupon keyboard entry, reduced-motion animation |
| 11 | Layout 360×800 · mobile overflow, footer clearance and fixed pay bar | 6.4 s | No horizontal overflow, exact footer text/height, controls clear footer at page end, pay bar sits on footer, pay button fits viewport |
| 12 | Layout 390×844 · mobile overflow, footer clearance and fixed pay bar | 6.3 s | Same mobile checks at iPhone-class viewport |
| 13 | Layout 768×1024 · tablet overflow, footer clearance and fixed pay bar | 6.2 s | Same checks at tablet width (below `lg`) |
| 14 | Layout 1024×768 · desktop breakpoint, sticky summary and pay placement | 6.8 s | `lg` breakpoint switches to desktop aside, sticky summary, desktop pay button visible and clear of footer, mobile bar absent |
| 15 | Layout 1440×900 · desktop overflow, sticky summary and pay placement | 6.8 s | Same desktop checks at wide viewport |

```text
E2E summary: 15/15 scenarios passed, 0 failed in 163.8s
```

### Earlier testing iterations and fixes (preserved record)

Testing during implementation was iterative; failures were triaged and documented rather than hidden:

1. E2E harness: `normalizeText` was accidentally `async`, causing timeouts until made synchronous.
2. E2E expectations were aligned with real uppercase CSS rendering (`innerText`) and actual bag/success amounts instead of weakening app styling.
3. Real app fix: native modal dialogs allowed Tab to escape to browser chrome in headless Chromium; added `components/ui/dialogFocus.ts` (`trapTabKeyWithin`) and verified with 18 consecutive Tabs.
4. Real app fix: hydration originally could not distinguish no stored value from unreadable stored value; added `readStoredText` and safe rewrite/removal of corrupt bag and order data (unit tests 174 → 175).
5. Flow 10 flake fixed in the test by waiting for the scroll-lock cleanup effect to commit after Escape (13 ms race, not an app defect).
6. E2E server teardown noise on Windows fixed by ignoring the exit code of the runner-initiated `taskkill` stop.

## 7. Dependency audit

Final `npm audit` metadata: `{ "info": 0, "low": 0, "moderate": 6, "high": 1, "critical": 0, "total": 7 }`.

| Chain | Severity | Advisory focus | Fix suggested by npm |
| --- | --- | --- | --- |
| `eslint@8.57.1` (direct dev) → `file-entry-cache`, `flat-cache`, `glob`, `rimraf` | Moderate entries (6 in this chain including eslint) | Glob absolute `ignore` pattern bypass when root/cwd contains braces | `eslint@10.17.0` (semver major) |
| `next@15.5.31` and `postcss@8.4.49` (direct) | High for postcss, moderate for next | PostCSS XSS via unescaped `</style>`, arbitrary file read via `sourceMappingURL`, incomplete fix and path traversal variants | `next@16.5.3` (semver major) |

No major dependency upgrade was applied during cleanup and `npm audit fix --force` was not run. The advisories remain an open, documented risk. The shift to Next 16 and ESLint 10 is recommended after submission; `next lint` must also move to the ESLint CLI at that time.

## 8. Screenshots

`npm run screenshots` produced ten PNG files in `docs/screenshots/` from the production build earlier in the project (five screens at 1440×900 and 390×844). They were visually inspected after capture. The final cleanup changed domain helper calls, storage helper signature and test helpers only; no visual markup or styling changed, so the existing captures remain representative and were not regenerated.

## 9. Live deployment

Live URL: [https://stride-nine-henna.vercel.app/](https://stride-nine-henna.vercel.app/) — verified 20 December 2026:

| Route | Status | Page title |
| --- | --- | --- |
| `/` | 200 | STRIDE. - Premium Sneakers |
| `/bag` | 200 | Your bag - STRIDE. |
| `/coupons` | 200 | Coupons & offers - STRIDE. |
| `/checkout` | 200 | Checkout - STRIDE. |
| `/success` | 200 | Order confirmed - STRIDE. |

The deployment is frontend-only and needs no environment variables, API routes, database or external services. Local production parity uses `npm run build` followed by `npm run start`.

## 10. Checks not performed and limitations

- No automated axe-core/Pa11y WCAG scan and no screen-reader session (NVDA or VoiceOver). Scripted keyboard, focus-trap, semantics, ARIA/live-region, reduced-motion and label checks run in Flow 10. Primary colour contrast ratios were calculated; hairline borders are low-contrast and may not meet 3:1 non-text contrast, and compact filter tabs/some inline links are smaller than 44 px targets.
- No Firefox, Safari or physical-device automation. All browser automation ran on headless Microsoft Edge (Chromium) on Windows; responsive checks use viewport emulation at five widths.
- No load, performance-budget, visual-regression or cross-tab storage tests.
- `next lint` deprecation remains; dependency advisories remain open as documented in section 7.
- E2E needs port 3100 and screenshots need port 3101 free unless `E2E_PORT`, `SCREENSHOT_PORT` or `E2E_BASE_URL` are set.
- Screenshot dates and order IDs/timestamps reflect capture time; amounts, items and coupon behaviour are deterministic.

## 11. Reproducing verification

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e      # requires build; uses port 3100 or E2E_PORT
npm run screenshots   # optional; requires build; uses port 3101 or SCREENSHOT_PORT
```

Set `E2E_BROWSER_PATH` when Chrome, Edge or Chromium is not in a standard location.
