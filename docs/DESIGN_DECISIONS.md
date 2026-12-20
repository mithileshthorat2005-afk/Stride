# Design Decisions

This document records why STRIDE is built the way it is. System structure and data flow live in [`ARCHITECTURE.md`](ARCHITECTURE.md); actual verification evidence is in [`TEST_REPORT.md`](TEST_REPORT.md).

## 1. Context and constraints

- Frontend-only assignment built on an existing catalogue shell; no backend, database, authentication, payment SDK or paid service.
- Persistence is limited to browser `localStorage`.
- The bag store is custom (no Zustand or Redux), as required by the brief; React's `useSyncExternalStore` is sufficient.
- Visual direction: editorial sneaker storefront with warm off-white canvas, ink typography, hairline rules and restrained motion — not rounded SaaS cards, gradients or heavy shadows.
- The footer credit `Made with ❤️ by Mithilesh Thorat` is fixed and visible on every screen without hiding actions.

## 2. Visual system

| Token | Value | Role | Contrast on canvas `#F5F3ED` |
| --- | --- | --- | --- |
| `--color-canvas` | `#F5F3ED` | Page background | 16.16:1 against ink |
| `--color-surface` | `#ECE9E1` | Image wells, quiet panels, notices | — |
| `--color-ink` | `#171717` | Primary text, buttons, focus ring | 16.16:1 |
| `--color-muted` | `#6B6960` | Secondary text, eyebrows, footer | 4.96:1 (4.54:1 on surface) |
| `--color-success` | `#3F6B45` | Savings, best-offer badge, confirmation | 5.57:1 |
| `--color-danger` | `#A13A2F` | Validation and failure text/borders | 5.99:1 |
| `--color-line` | `#D8D5CC` | Hairline dividers and control borders | Decorative; below 3:1 |

- **Typography:** Space Grotesk for display/headings and Inter for body/forms, loaded via `next/font/google` with `display: "swap"`. Prices use `Intl.NumberFormat("en-IN")`.
- **Shape and depth:** square-cornered bordered panels; rounded shapes only for the header bag hit area and count badge. The only shadow is on the transient toast for legibility.
- **Imagery:** local SVG sneaker illustrations recoloured to the palette (see `public/images/products/CREDITS.md`).

## 3. Custom external store

**Decision:** module-scoped stores in `store/bag-store.ts` and `store/order-store.ts` using `useSyncExternalStore`.

- A shared `SERVER_STATE` with `hydrated: false` is used for server rendering and the first client render. Hydration flips state only inside a `useEffect` in `BagRuntime`, preventing hydration mismatches.
- Pure state transitions stay in `lib/bag.ts`; the store only coordinates hydration, persistence, notices and subscriber notification.
- Checkout reads `getBagStoreState()` synchronously on click to revalidate fresh state instead of trusting values captured at render time.
- Trade-off: components subscribe to the whole small snapshot (no selector layer, devtools or cross-tab `storage` sync). This keeps the implementation simple and predictable.

## 4. Persistence and validation

**Decision:** store only minimal identifiers and the validated order snapshot.

- `stride.bag.v1`: `{ version: 1, items: [{ productId, variantId, quantity }], couponCode }`.
- `stride.order.v1`: validated `OrderSnapshot`.
- Derived values (totals, discounts, delivery fee, counts) are recomputed from fixtures every render, so stale derived prices cannot be loaded from storage.
- No address form data, payment drafts, UPI IDs, card numbers or CVVs are persisted. Orders keep only a safe payment label.
- Storage access is wrapped in guarded helpers (`lib/storage.ts`) that convert missing, blocked or quota-exceeded storage into safe fallbacks.
- Hydration sanitizes the bag (`sanitizeBagState` + `revalidateAppliedCoupon`): wrong versions, malformed items, unknown/out-of-stock variants and invalid quantities are dropped; duplicate lines merge and cap at 10; ineligible coupons are removed. Cleaned state is written back when stored text existed and differed.
- Invalid stored orders are removed during hydration and the confirmation screen shows its safe fallback.

## 5. Pricing engine

**Decision:** one pure engine in `lib/pricing.ts` using integer paise internally.

- Whole-rupee inputs are converted to paise, all sums/caps/comparisons use integers, and outputs convert back exactly to whole rupees.
- Delivery is free strictly above ₹999 selling subtotal; ₹999 or less (with items) pays ₹49; an empty bag pays ₹0.
- Coupons are evaluated on the selling subtotal **before** coupon and delivery; the discount is clamped to `[0, subtotal]`; payable is `max(0, subtotal − coupon + delivery)`.
- `freeDeliveryShortfall` comes from the same engine, so the bag hint cannot disagree with the fee.
- `summarizeBag` composes resolved lines, coupon evaluation and `calculatePricing` once for the Bag, Coupons, Checkout and order snapshot. `calculateLineTotal` provides the same integer-paise rule to bag lines and order items.

## 6. Coupons and bag rules

- Five fixtures in `data/coupons.ts`: three flat (`WELCOME100`, `STRIDE200`, `PREMIUM750`) and two capped percentage coupons (`MOVE15`, `RUN20`). Expiry is the last millisecond of the configured UTC day; tests inject `now` for expired and boundary dates.
- Eligibility order is expired → empty bag → minimum order. Coupons page separates Available and Unavailable cards with the exact reason ("Add ₹X more…", expired, empty bag).
- `getBestCoupon` selects the highest actual eligible discount; ties keep fixture order. One coupon is active at a time; applying another replaces it and valid manual/card application returns to `/bag`.
- Every bag mutation revalidates the applied coupon. An invalidated coupon is removed and a dismissible notice explains why.
- Lines are keyed by `productId + variantId`. Quantity is capped at 10, minus is disabled at 1 (explicit remove required) and plus at 10. Changing a size to a variant already in the bag merges quantities and removes the source line.

## 7. Checkout and mock payments

- Two fictional Pune addresses start in component state and can be selected, edited or added. Address validation normalizes Indian mobile numbers (accepts spaces, dashes, `+91`, leading 0) and enforces 10 digits starting 6–9, a 6-digit PIN not starting with 0, and required fields. New addresses are deliberately not persisted.
- The exact demo notice is shown in Payment: `Demo payment — no real money will be charged. Use fictional payment details only.`
- **UPI:** app quick-pick or custom ID matching `handle@provider`; selecting an app clears the ID and typing an ID clears the app. `fail@upi` deterministically triggers simulated failure.
- **Card:** 16 digits, prefix-based brand detection (Visa/Mastercard/RuPay), holder name, MM/YY not before the current month, 3-digit CVV. Demo cards are listed for convenience. Fields exist only in component memory and are cleared when switching methods or leaving checkout.
- **Net banking:** 5 popular bank buttons plus a full 11-bank select. **COD:** allowed only when payable `< 5000`; if the bag changes so COD becomes ineligible, the method is derived as unselected without effect-driven state synchronization.
- **States:** `idle → processing → success | failed`. Processing lasts 1,400 ms using `setTimeout`, which is cleared on unmount. Failure releases the lock, shows an alert, keeps the bag and allows retry.
- **Duplicate prevention:** a synchronous `useRef` lock is acquired before state updates, buttons/fieldsets disable while busy, and the bag is cleared only after the order is saved.
- **Responsive layout:** desktop uses a two-column layout with sticky order summary; below `lg`, a fixed pay bar sits directly above the footer with page bottom padding reserving space for both.

## 8. Order snapshot

- `createOrderSnapshot` is the only constructor for an order. It deep-freezes items, pricing and the top-level object, copies purchase-time values and generates a timestamp + random base36 ID (`STR-…`) with collision retry.
- Estimated delivery is a deterministic +4 days stored as `YYYY-MM-DD`, so the snapshot never changes after creation.
- Prepaid orders are `paid` with zero due on delivery; COD orders are `due_on_delivery` with the full payable amount due. Success headings, explanatory copy and the pricing label (`Amount paid` vs `Amount due on delivery`) reflect this distinction.
- The confirmation screen reads only the snapshot, survives refresh, and shows a safe fallback when none exists. **Continue shopping** clears both order and bag before navigating to `/#catalogue`.
- Persisted snapshots are structurally validated field by field and re-frozen; extra keys are stripped.

## 9. Accessibility and shell

- Native `<dialog>` with `showModal()` supplies modal semantics; `trapTabKeyWithin` explicitly wraps Tab/Shift+Tab inside enabled visible controls. Escape restores focus natively; `useBodyScrollLock` restores body styles on cleanup.
- Visible focus ring is a 2 px ink outline with 2 px offset. Primary actions, form controls, dialog buttons and bag icon buttons use at least 44 px hit areas; compact catalogue filter tabs and some inline text links are smaller.
- Permanent polite live region for add-to-bag feedback (6 s auto-dismiss, **View bag** link and dismiss button); `role="status"` for coupon notices; `role="alert"` for errors; `aria-busy` while loading or processing.
- The fixed footer is backed by `--footer-height: 2.5625rem`; `main` reserves bottom padding, and the toast/mobile pay bar offset from the same variable so they sit above the footer.

## 10. Rejected alternatives

- **Zustand/Redux/Context:** unnecessary for two small snapshots; the brief required a custom store, and `useSyncExternalStore` handles SSR-safe subscriptions directly.
- **Storing derived totals:** rejected to avoid stale prices and duplicated business rules.
- **Form or validation libraries:** validation is small, pure and unit-tested; adding dependencies would increase surface area.
- **Real backend/payment SDK:** out of scope for a frontend-only assignment; mock flows demonstrate state handling without network or credentials.
- **Next 16 / ESLint 10 migration during freeze:** rejected to avoid a semver-major upgrade and config regression late in submission; documented as follow-up work in the README.
