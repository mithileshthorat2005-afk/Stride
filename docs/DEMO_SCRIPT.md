# Demo Script (60–120 seconds)

An automated 60–120 second video was **not** recorded for this submission. Instead, this is a timed, reproducible walkthrough you can perform (and record) in roughly **90 seconds** to demonstrate every mandatory flow. The same journeys are automated by `npm run test:e2e` and captured as stills in [`screenshots/`](screenshots/).

## Setup (before recording)

```bash
npm install
npm run build
npm run start        # http://localhost:3000
```

- Use a fresh private/incognito window (empty `localStorage`) and a **1440×900** viewport for the main recording.
- Optional cutaway: a **390×844** viewport/device emulation for the mobile COD flow.
- Use only fictional details: demo address Aarav Sharma, UPI ID `fail@upi` / Google Pay, demo card numbers, etc.
- The 1.4 s payment processing delay is intentional. Leave it visible in the recording.

Reference stills (same states): `docs/screenshots/01-catalogue-desktop.png` … `05-success-mobile.png`.

## Timed run sheet

| Time | Route | Action | What the viewer should see | Suggested narration |
| --- | --- | --- | --- | --- |
| **0:00–0:10** | `/` | Load the storefront. Point out hero, header bag count `0`, fixed footer text, and product grid. | Editorial STRIDE layout, 12 products, footer visible with exact credit. | "STRIDE is a static Next.js storefront with an editorial palette and a fixed attribution footer on every screen." |
| **0:10–0:24** | `/` | Click **Select size** on **Vayu Drift Low**. In the dialog point out disabled **UK 6** and **UK 10**, select **UK 9**, click **Add to bag · ₹899**. Repeat once more for Drift Low UK 9. Then add **Arc Low** UK 9 once. | Native modal dialog, unavailable sizes disabled, focus ring visible; toast announces "Added Vayu Drift Low · UK 9 to your bag." with **View bag**; bag badge climbs to 3. | "Sizes are stock-aware. Adding uses a centralized bag store with immediate live-region feedback and a header count." |
| **0:24–0:36** | Toast → `View bag` | Dismiss or click **View bag** to open `/bag`. Scroll the summary: lines, steppers, **Change size**, pricing breakdown. Hover/point at **Add ₹X more for free delivery** if showing an under-threshold state; here subtotal ₹4,297 shows free delivery. | Drift Low ×2 and Arc Low ×1; Total MRP ₹5,897, product discount ₹1,600, delivery free, payable without coupon ₹4,297. | "One pricing engine computes MRP, product discount, coupon, delivery and payable everywhere." |
| **0:36–0:50** | `/bag` → `/coupons` | Click **Apply a coupon** (or header **Offers**). On `/coupons`, point out the bag snapshot, manual entry, **Available for your bag**, **Unavailable**, and **RUN20** carrying **Best offer**. Click **Apply coupon** on RUN20. | RUN20 highlighted best; unavailable PREMIUM750 shows "Add ₹1,702 more to unlock."; applying returns to `/bag` with payable ₹3,797. | "Eligibility is checked on selling subtotal before coupons or delivery. Only one coupon is active, and the best eligible saving is highlighted." |
| **0:50–1:00** | `/bag` | Click the trash (remove) control on the **Drift Low** line (quantity 2). Point at the notice and updated total. | Bag keeps Arc Low ×1; selling subtotal drops to ₹2,499, below RUN20's ₹2,999 minimum, so the coupon is removed automatically with notice: `RUN20 was removed because your bag no longer meets its ₹2,999 minimum.` Payable becomes ₹2,499. | "Bag edits revalidate the coupon instantly, remove it when the minimum is no longer met, and explain why. Totals always come from the same pricing engine." |
| **1:00–1:16** | `/checkout` | Click **Proceed to checkout**. Point out the fictional saved addresses and the order summary in the sticky aside. Choose **UPI**, enter `fail@upi`, click **Pay ₹2,499**. After the failure alert, click **Google Pay**, show the enabled button, and click **Pay ₹2,499** again. | Required demo notice visible; **Processing…** for ~1.4 s; failure alert preserves the bag and totals; second attempt processes; after success the bag clears and `/success` opens. | "Mock payments validate UPI, cards, net banking and COD. A synchronous lock blocks duplicate submits; `fail@upi` deterministically fails without touching the bag, and retry works." |
| **1:16–1:29** | `/success` | Point at the check mark, **Thank you for your order.**, order ID, UPI · Google Pay, Paid (demo), estimated delivery, items and pricing. Press browser **Refresh** to prove the snapshot survives. Click **Continue shopping**, then navigate directly to `/success` to show the fallback. | Confirmation restored after refresh; Continue shopping lands on `/#catalogue` and clears bag + order; direct `/success` shows **No recent order**. | "The confirmation is an immutable persisted snapshot. Refresh keeps it; continuing clears both bag and order so the order cannot be paid twice." |

**Total: ~90 seconds.**

## Bonus cutaways (optional, each +10–15 s)

1. **Card + saved-address validation:** At checkout choose **Card**, click one of the demo cards (**Visa**, **Mastercard**, **RuPay** — e.g. Mastercard `5555 5555 5555 4444`), any future expiry like `12/34`, any 3-digit CVV. Show brand chip, then switch methods and show the card fields reset. Under **Address**, choose **Add new address**, submit empty to show required-field errors, then add a fictional address with a 10-digit mobile starting 6–9 and 6-digit PIN.
2. **COD success on mobile (390×844):** Fresh session → add Drift Low UK 9 + Everyday Knit UK 9 (subtotal ₹1,698) → apply `STRIDE200` on `/coupons` (payable ₹1,498) → `/checkout` → choose **Cash on delivery** → note the fixed pay bar `Place order · ₹1,498` above the footer → place order. Success heading reads **"Your order is placed."**, status **"Payment due on delivery"**, with ₹1,498 due — matching `docs/screenshots/05-success-mobile.png`.
3. **Corrupted storage resilience:** DevTools → Application → Local Storage → set `stride.bag.v1` to `{not-json` → reload `/bag`. App shows an empty, valid bag and rewrites clean storage. (Automated by E2E Flow 6.)

## Keyboard-only proof (optional, 15 s)

- Tab from page load to the first product's **Select size** button — 2 px focus outline is visible.
- Press **Enter** to open the dialog; press **Tab** repeatedly — focus wraps inside the dialog (Close, sizes, Add).
- Press **Escape** — dialog closes and focus returns to the triggered button.
- With `prefers-reduced-motion: reduce` emulated, the success check appears without animation.

## One-command reproduction

```bash
npm run build
npm run test:e2e    # 15/15 browser scenarios in ~95–115 s, includes all flows above
npm run screenshots # regenerates the 10 PNGs in docs/screenshots/
```

## Recording tips

- Capture at 1440×900 at 30 fps; use a fresh browser context per take to avoid toast/timer carry-over.
- Do not cut the 1.4 s processing state; it demonstrates the explicit idle → processing → success/failure state machine.
- If time is tight, prioritize: catalogue add → bag/coupons RUN20 → checkout fail@upi then Google Pay → success refresh → continue. The mobile COD cutaway and keyboard proof are strongest as bonus clips.
