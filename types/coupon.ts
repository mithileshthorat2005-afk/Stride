export interface FlatCouponDiscount {
  type: "flat";
  /** Whole rupees off; never more than the selling subtotal. */
  amount: number;
}

export interface PercentageCouponDiscount {
  type: "percentage";
  /** Whole percent, 1 to 100. */
  percent: number;
  /** Whole-rupee cap on the percentage discount. */
  maxDiscount: number;
}

export type CouponDiscount = FlatCouponDiscount | PercentageCouponDiscount;

export interface Coupon {
  /** Unique code, stored uppercase and matched case-insensitively. */
  code: string;
  title: string;
  description: string;
  /** Minimum selling subtotal (before coupon and delivery) in whole rupees. */
  minOrder: number;
  /** Last valid calendar day as an ISO date (YYYY-MM-DD, UTC). */
  expiresAt: string;
  discount: CouponDiscount;
}

export type CouponIneligibilityReason = "empty-bag" | "expired" | "min-order";

export type CouponEvaluation =
  | { eligible: true; discount: number }
  | {
      eligible: false;
      reason: CouponIneligibilityReason;
      /** Whole rupees still needed to reach the minimum, 0 otherwise. */
      shortfall: number;
    };

export type CouponEntryResult =
  | { status: "applied"; coupon: Coupon; discount: number }
  | { status: "already-applied"; coupon: Coupon; message: string }
  | { status: "invalid"; message: string };
