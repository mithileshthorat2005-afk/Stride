import type { Coupon } from "@/types/coupon";

/**
 * Fixed review-period dates keep the demo coupons valid for the assignment
 * walkthrough. Eligibility always compares against the current date; tests
 * inject an explicit `now` to cover expired and boundary cases.
 */
export const coupons: readonly Coupon[] = [
  {
    code: "WELCOME100",
    title: "First-step welcome",
    description: "₹100 off your first pair from the Everyday Collection.",
    minOrder: 799,
    expiresAt: "2027-06-30",
    discount: { type: "flat", amount: 100 },
  },
  {
    code: "STRIDE200",
    title: "The everyday upgrade",
    description: "A flat ₹200 off when your bag crosses ₹1,499.",
    minOrder: 1499,
    expiresAt: "2027-09-30",
    discount: { type: "flat", amount: 200 },
  },
  {
    code: "MOVE15",
    title: "Keep moving",
    description: "15% off your bag, capped at ₹300.",
    minOrder: 1999,
    expiresAt: "2027-12-31",
    discount: { type: "percentage", percent: 15, maxDiscount: 300 },
  },
  {
    code: "RUN20",
    title: "Long-run savings",
    description: "20% off your bag, capped at ₹500.",
    minOrder: 2999,
    expiresAt: "2028-03-31",
    discount: { type: "percentage", percent: 20, maxDiscount: 500 },
  },
  {
    code: "PREMIUM750",
    title: "The premium edit",
    description: "₹750 off orders of ₹5,999 or more.",
    minOrder: 5999,
    expiresAt: "2028-03-31",
    discount: { type: "flat", amount: 750 },
  },
];
