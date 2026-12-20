# Design Decisions

This document records **why** STRIDE looks and works the way it does. It covers visual identity, state architecture, business rules, accessibility, testing choices and known trade-offs. For structure and data flow diagrams see [`ARCHITECTURE.md`](ARCHITECTURE.md); for verification evidence see [`TEST_REPORT.md`](TEST_REPORT.md).

## 1. Context and constraints

- Frontend-only assignment demo built on an existing Phase 1.1–1.3 catalogue; work started at Phase 1.4 without redoing completed catalogue phases.
- No backend, database, auth, payment SDK or paid service. Persistence is browser `localStorage`.
- No extra state library: the brief asked for a centralized custom bag store without Zustand. React + `useSyncExternalStore` was sufficient.
- Visual direction: premium editorial sneaker store — warm off-white canvas, ink typography, hairline rules, generous whitespace, restrained motion; avoid generic SaaS cards, gradients, pill-heavy UI and heavy shadows.
- Required footer text and fixed visibility on every screen, including checkout and success, without hiding actions.

## 2. Visual identity

### Palette and contrast

| Token | Value | Role | Contrast on canvas `#F5F3ED` |
| --- | --- | --- | --- |
| `--color-canvas` | `#F5F3ED` | Page background, text on ink | 16.16:1 against ink |
| `--color-surface` | `#ECE9E1` | Image wells, quiet panels, notice boxes | — |
| `--color-ink` | `#171717` | Primary text, primary buttons, focus outline | 16.16:1 |
| `--color-muted` | `#6B6960` | Secondary text, eyebrows, footer text | 4.96:1 (4.54:1 on surface) |
| `--color-success` | `#3F6B45` | Savings, best-offer badge, confirmation accent | 5.57:1 |
| `--color-danger` | `#A13A2F` | Validation and payment failure text/borders | 5.99:1 |
| `--color-line` | `#D8D5CC` | Hairline dividers and control borders | decorative (see §12) |

Muted, success and danger were deliberately darkened from lighter initial candidates so normal-size text meets WCAG AA (4.5:1) on both canvas and surface. Ink is never pure black, keeping the warmer editorial feel. The line token is intentionally subtle and is treated as a structural hairline, not a status colour.

### Typography

- **Space Grotesk** for display, headings, numerals and brand wordmark; **Inter** for body copy, forms and UI labels, loaded with `next/font/google` (`display: "swap"`, self-hosted at build).
- Small uppercase tracked labels (`11px`, `0.18em–0.22em`) establish an editorial rhythm for eyebrows like `YOUR SELECTION`, `ORDER CONFIRMED`, `PAYMENT METHOD`.
- Prices use tabular-friendly right alignment inside rows; the rupee symbol (₹) and Indian digit grouping come from `Intl.NumberFormat("en-IN")`.

### Shape, depth and imagery

- Cards and panels are square-cornered bordered regions (`border-line`), not rounded floating cards. Rounded pills are reserved for the circular bag icon hit area and badge/count shapes.
- Shadows appear only on the transient toast (`shadow-sm`) for legibility above content; otherwise hierarchy comes from spacing, type scale and 1 px rules.
- Product illustrations are local SVG sneaker artwork recoloured to the palette (see `public/images/products/CREDITS.md`), displayed in `surface` image wells to keep the grid calm and consistent.

## 3. State management: custom store over useSyncExternalStore

**Decision:** implement `store/bag-store.ts` and `store/order-store.ts` as module-scoped external stores with subscribe/getSnapshot functions consumed through `useSyncExternalStore`.

**Why:**

- The assignment required a centralized custom bag store without adding Zustand; this uses only React primitives.
- `useSyncExternalStore` gives a stable server snapshot (`SERVER_STATE = { hydrated: false, ... }`) so statically prerendered HTML and the first client render match. Hydration then flips `hydrated` inside a `useEffect` in `BagRuntime`.
- Business logic stays in pure immutable functions in `lib/` (`addBagItem`, `incrementBagItem`, `changeBagItemVariant`, `sanitizeBagState`, `revalidateAppliedCoupon`, etc.). The store is a thin coordinator for storage, derived messages and emitting.
- Checkout can read an authoritative snapshot synchronously at click time via `getBagStoreState()`, which avoids stale closures for payment revalidation.
- A `submissionLockRef` is used for payment submission because React state updates are asynchronous; an ordinary `useState` boolean cannot prevent two clicks in the same tick.

**Trade-offs:** no devtools/time-travel, no selector-level subscriptions (components subscribe to the whole store snapshot, which is tiny), and no cross-tab `storage` event sync.

## 4. Persistence and hydration

**Decision:** persist only minimal identifiers and snapshots in versioned keys:

- `stride.bag.v1`: `{ version: 1, items: [{ productId, variantId, quantity }], couponCode }`
- `stride.order.v1`: validated immutable order snapshot.

**Why:**

- Derived values (line totals, MRP totals, discounts, delivery fee, payable, labels) are always recomputed by the pricing/coupon engines, so price changes or logic fixes never leave stale totals in storage.
- No addresses, payment drafts, UPI IDs, card fields or CVVs are persisted. The order snapshot keeps only safe labels such as `UPI · Google Pay` or `Card · Mastercard ending 4444`.
- Reading uses `getBrowserStorage`/`readStoredText`/`readJson` with `try/catch`. Unavailable storage (privacy mode, quota, sandbox) falls back to in-memory state without crashing.
- `sanitizeBagState` rejects wrong shapes/versions, unknown products/variants, unavailable variants, invalid quantities and duplicate lines (merging and capping at 10). `revalidateAppliedCoupon` drops coupons that are unknown, expired or no longer meet the minimum order; a removed coupon due to a bag change surfaces a notice.
- If stored text existed and was corrupt, or sanitized state differs from raw state, the cleaned state is written back. The order store removes an invalid/corrupt stored snapshot during hydration and shows the safe fallback.
- Because prices are recomputed from catalogue fixtures, changing catalogue data in a future version will not create price mismatches with saved bags.

## 5. Pricing engine

**Decision:** one pure engine in `lib/pricing.ts` using integer paise internally, returning whole rupees.

- Inputs are whole-rupee catalogue prices/MRPs and quantities; `toPaise` multiplies by 100 and all sums, caps and comparisons happen on integers. `fromPaise` divides back exactly because outputs are whole rupees.
- Delivery rule: free strictly above ₹999 selling subtotal (`FREE_DELIVERY_THRESHOLD = 999`), i.e. ₹999 or less pays ₹49; ₹1,000+ is free; empty bag is ₹0 delivery. E2E and unit tests explicitly pin ₹998 / ₹999 / ₹1,000 and empty-bag cases.
- Coupon discount is calculated from the selling subtotal **before** coupon or delivery, then clamped to `[0, subtotal]`; payable is `max(0, subtotal − coupon + delivery)`.
- `freeDeliveryShortfall` is derived in the same place so the "Add ₹X more for free delivery" hint can never disagree with the delivery fee.
- The same `summarizeBag` + `calculatePricing` composition feeds Bag, Coupons, Checkout and the final order snapshot; no screen computes its own totals.

## 6. Coupons

- Five mock coupons live in `data/coupons.ts`: three flat (`WELCOME100`, `STRIDE200`, `PREMIUM750`) and two percentage with caps (`MOVE15`, `RUN20`). Fixed future expiry dates keep the demo usable during review; tests inject `now` and include expired fixtures.
- Eligibility compares `sellingSubtotal` (pre-coupon, pre-delivery) against `minOrder` and `now` against the expiry deadline (`expiresAt` end-of-day UTC). Expired takes precedence, then empty bag, then minimum order.
- Percentage discount is rounded half-up to whole rupees and capped by `maxDiscount` and the subtotal. Flat discount is clamped to the subtotal, so a coupon can never make payable negative.
- **Available vs Unavailable split:** `CouponsView` evaluates every coupon against the current bag. Unavailable cards explain the exact reason (add ₹X more / expired / add items) and disable their button.
- **Best offer:** `getBestCoupon` selects the highest actual discount among currently eligible coupons; ties keep fixture order. The highlight is shown on the card and updates as the bag changes; the applied card can be both "Best offer" and "Applied".
- **One active coupon:** applying a coupon from a card or manual form replaces the current one and routes to `/bag`; `resolveCouponEntry` returns a specific message if the same code is already applied.
- **Invalidation:** every bag mutation revalidates the applied coupon. If it becomes ineligible the coupon is removed immediately and a dismissible notice explains why. Checkout revalidates again at submit time.

## 7. Bag behaviour and feedback

- Lines are keyed by `productId + variantId`; adding an existing line increments quantity up to 10.
- Quantity stepper: minus is a no-op at 1 (disabled) and plus is a no-op at 10 (disabled); removal is an explicit trash control, avoiding accidental removal when tapping minus. `setBagItemQuantity` exists in the store/lib for programmatic use and tests.
- Changing size uses a native `<dialog>` (`BagVariantDialog`). If the target variant already exists, quantities merge (capped at 10) and the source line is removed — `changeBagItemVariant` is implemented purely and unit-tested.
- Adding from the catalogue opens the size dialog, requires an in-stock size and enabled "Add to bag"; on success the dialog closes, a toast confirms the exact product/size and the header count updates. If the bag action fails (e.g., invalid item), an inline `role="alert"` is shown inside the dialog.
- The toast lives in a permanently mounted live region in `BagRuntime` so screen readers announce text changes reliably. It auto-dismisses after 6 seconds, includes a **View bag** shortcut, and a 44 px dismiss button.
- Empty states on `/bag`, `/checkout` and `/success` are treated as first-class screens with clear copy and a primary route back to the catalogue, not blank pages.

## 8. Checkout and mock payments

### Addresses

- Two fictional saved addresses (Pune, Maharashtra) are provided via `data/addresses.ts`. They can be selected, edited or supplemented by adding a new address. Saved/edited/new addresses beyond the initial fixtures live in component state only; they are not persisted by design (privacy plus minimal scope).
- Validation is pure (`lib/address.ts`): name/line/city/state length checks, Indian mobile normalized to 10 digits starting 6–9 (accepts common separators, `+91`, leading `0`), PIN exactly 6 digits not starting with 0. Errors are field-level with `aria-invalid` and `aria-describedby`.
- Editing preserves the previous selection when cancelled; saving trims fields and normalizes mobile; invalid saved data cannot enable payment because `isDeliveryAddressValid` is checked in `canPay` and again at submit.

### Payment methods

| Method | Demo validation | Stored label example | Notes |
| --- | --- | --- | --- |
| UPI | Quick-pick app or UPI ID matching `handle@provider` | `UPI · Google Pay`, `UPI · demo@upi` | `fail@upi` deterministically triggers simulated failure |
| Card | 16 digits, Visa/Mastercard/RuPay prefix, holder ≥ 2 chars, MM/YY valid and not past, 3-digit CVV | `Card · Visa ending 1111` | Demo cards provided; drafts only in memory and cleared on method change/success |
| Net banking | Select one of 11 banks (5 popular quick picks + full select) | `Net banking · HDFC Bank` | No real redirect |
| Cash on delivery | Allowed only when payable < ₹5,000 (strict) | `Cash on delivery` | Payment status `due_on_delivery` |

- The exact demo notice required by the brief is rendered in the Payment section: `Demo payment — no real money will be charged. Use fictional payment details only.`
- Card brand detection is prefix-based for demonstration, not a real BIN lookup. Expiry is valid for the current month (not before it). CVV is length-checked only and never persisted.
- **COD strict threshold:** `payable < 5000`. This is derived from current pricing on every render. If COD is selected and the bag changes so payable reaches ₹5,000+, the checkout treats the method as unselected (no effect-based state sync) and explains why via the disabled hint. E2E Flow 4 covers a high-value bag and COD invalidation.
- **Idle → Processing → Success / Failure:** states are explicit in `PaymentStatus`. Processing shows `Processing…` for 1,400 ms using `window.setTimeout`; the timer is cleared on unmount. On simulated failure the lock releases, status becomes `failed` with a `role="alert"` message, the bag is unchanged and retry works. On success the order is saved first, the bag is cleared second, then the router navigates to `/success`.
- **Double-submit protection:** a ref lock acquired synchronously before setting state, plus disabled buttons while busy, plus post-success bag clearing. E2E Flow 9 fires rapid repeated clicks and asserts exactly one order snapshot/order ID survives.
- **Disabled pay conditions:** missing/invalid address, no method, incomplete/invalid method fields, invalid coupon, empty bag, processing/success, or invalidated COD. The reason text underneath/beside the button tells the user what to fix.

### Layout decision

- Desktop (≥ `lg`/1024 px): two-column checkout with the summary and pay button in a sticky aside (`top: 1.5rem`), so the pay action remains visible while editing address/payment fields.
- Mobile/tablet (< 1024 px): the summary appears in the page flow and a fixed pay bar is pinned directly above the fixed footer (`bottom: calc(var(--footer-height) + env(safe-area-inset-bottom))`), with `z-30` below the footer's `z-40`. The page reserves bottom padding (`pb-44`) so focused fields and content can scroll clear of both bars.

## 9. Order snapshot and success

- `createOrderSnapshot` is the only constructor for an order. It deep-freezes items, items array, pricing and the top-level object, copies quantities/prices/variants at payment time, and generates an ID with timestamp + random base36 component and collision retry (`STR-<ts>-<5 chars>`).
- Estimated delivery is a deterministic +4 days stored as an ISO date, so the snapshot does not change over time.
- Prepaid orders are stored as `paymentStatus: "paid"` with `amountDueOnDelivery: 0`; COD orders as `"due_on_delivery"` with the full payable due. The success screen uses different headings/copy for the two cases (`Your order is placed.` + "Please pay ₹X on delivery — payment has not been collected yet." vs `Thank you for your order.` + demo success message), and the pricing summary label switches between `Amount paid` and `Amount due on delivery`.
- Success reads only the snapshot, not the bag, so the confirmation is immutable. Refresh restores it. **Continue shopping** and fallback links clear both order and bag before going to `/#catalogue`; direct `/success` visits without a snapshot show the safe "No recent order" fallback.
- The check icon animates in with a 420 ms scale/opacity keyframe (`animate-check-in`); under `prefers-reduced-motion: reduce` the animation is set to `none` so the final state appears immediately.

## 10. Accessibility decisions

- Native semantics first: `<dialog>` with `showModal()` for modal behaviour (inert background, Escape handling, top layer), `<fieldset disabled>` for grouped disabling during payment, `<dl>/<dt>/<dd>` for order meta, real links for navigation and real buttons for actions.
- **Explicit focus wrap:** native modal dialogs make the page inert, but during testing Tab from the last focusable control moved focus out of the dialog to browser chrome. `trapTabKeyWithin` handles Tab/Shift+Tab at the boundaries and wraps to the first/last enabled visible focusable element. It is used by both size dialogs. Escape close restores focus to the trigger natively; `useBodyScrollLock` restores previous body overflow in effect cleanup.
- Focus-visible ring is a 2 px solid ink outline with 2 px offset, verified in E2E flow 10 via `:focus-visible` and computed styles.
- Live feedback: permanent polite status region for toast; `role="status"` notice for coupon removal with dismiss button; `role="alert"` for field/payment errors; loading screens use `role="status" aria-busy="true"`. Checkout pay button uses `aria-busy` while processing and `aria-describedby` pointing to its disabled reason hint.
- Touch targets: bag link, toast dismiss, stepper buttons and primary actions use at least 44 px height/width.
- Color is never the only carrier of state: badges use text ("BEST OFFER", "SELECTED", "Payment due on delivery"), errors use text and borders, selected payment cards have radio state and border emphasis.
- Responsive verification is scripted at 360, 390, 768, 1024 and 1440 widths, covering horizontal overflow, footer clearance, control clearance and pay-bar placement.

## 11. Footer and global shell

- The footer is fixed (`position: fixed; bottom: 0; z-40`) with a hairline top border and canvas background, containing exactly `Made with ❤️ by Mithilesh Thorat`.
- A CSS variable `--footer-height: 2.5625rem` encodes padding + text line + border. `main` reserves `pb-[calc(3.5rem+env(safe-area-inset-bottom))]`, and the mobile checkout bar and toast are offset from the footer using the same variable, preventing overlap at the page bottom.
- `BagRuntime` is mounted once in the root layout after the footer so state hydration, the toast live region and order hydration exist on every route without turning the layout into a client component.
- `app/icon.svg` provides the favicon so production pages avoid a 404 for `/favicon.ico`; E2E asserts no HTTP ≥ 400 responses per scenario.

## 12. Known design and engineering trade-offs

- **Hairline contrast:** `--color-line` (`#D8D5CC`) is intentionally subtle for editorial borders and is below 3:1 against the canvas. Text inputs rely on labels and box shape rather than border contrast; a future accessibility pass could darken form-control borders specifically while keeping dividers light.
- **Toast overlap with mobile pay bar:** the toast sits 12 px above the footer (`z-50`). On mobile checkout, the fixed pay bar is also above the footer, so the transient toast (normally absent on checkout after adding items) could temporarily cover the pay bar if a bag event occurred there. No bag mutation is triggered from checkout itself, so this was accepted as a low-risk edge; moving the toast above the pay bar would be a straightforward refinement.
- **No cross-tab sync:** `storage` events are not subscribed; opening two tabs means whichever tab writes last wins on reload. Acceptable for a single-session demo; adding a `storage` listener would be simple in `BagRuntime`.
- **Address persistence:** newly added addresses reset on reload by design; this keeps storage minimal and avoids persisting personal data in a demo.
- **Date semantics:** coupon expiry uses UTC end-of-day and delivery date formatting uses UTC for stability across environments; local order timestamps use the browser timezone (`Intl.DateTimeFormat("en-IN")`).
- **Dependency advisories:** adding `puppeteer-core` and retaining Next 15.5.31 / ESLint 8 produces `npm audit` findings (7 total: 6 moderate, 1 high) whose available fixes are semver-major upgrades (Next 16, ESLint 10). A major migration was intentionally not forced at submission freeze; see README §22 and `TEST_REPORT.md` for details.
- **Deployment:** live on Vercel at [https://stride-nine-henna.vercel.app/](https://stride-nine-henna.vercel.app/); all five application routes return HTTP 200.
- **Demo video:** included in the final submission; [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md) is the timed run sheet for the recorded walkthrough.
- **Test coverage boundaries:** Vitest covers pure logic; Puppeteer covers integrated browser flows and five viewport sizes on Chromium. No Safari/Firefox/real-device runs, no load/performance profiling, and no automated axe scan were performed.
- **`next lint` deprecation:** Next 15 prints a deprecation notice for `next lint`; the script still runs and returns zero findings. It can be migrated to ESLint CLI when moving to Next 16.
- **E2E flake fix:** after Escape, flow 10 initially read `body.style.overflow` before React committed the scroll-lock cleanup; the test now waits for the overflow style to be restored, matching real timing.
