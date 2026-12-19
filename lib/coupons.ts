import { formatINR } from "@/lib/currency";
import type {
  Coupon,
  CouponEntryResult,
  CouponEvaluation,
} from "@/types/coupon";

/** Last millisecond of the coupon's expiry day, interpreted in UTC. */
function expiryDeadline(isoDate: string): number {
  return Date.parse(`${isoDate}T23:59:59.999Z`);
}

export function findCouponByCode(
  code: string,
  couponList: readonly Coupon[],
): Coupon | null {
  const normalized = code.trim().toUpperCase();
  if (!normalized) {
    return null;
  }

  return (
    couponList.find((coupon) => coupon.code.toUpperCase() === normalized) ??
    null
  );
}

/**
 * Percentage discounts are rounded to the nearest whole rupee (half up) and
 * capped by both the configured maximum and the subtotal.
 */
export function calculatePercentageDiscount(
  subtotal: number,
  percent: number,
  maxDiscount: number,
): number {
  if (!Number.isFinite(subtotal) || subtotal <= 0) {
    return 0;
  }

  const proposed = Math.round((subtotal * percent) / 100);
  return Math.max(0, Math.min(proposed, maxDiscount, subtotal));
}

/** Whole-rupee value of a coupon before checking order eligibility. */
export function calculateCouponValue(coupon: Coupon, subtotal: number): number {
  if (subtotal <= 0) {
    return 0;
  }

  if (coupon.discount.type === "flat") {
    return Math.max(0, Math.min(coupon.discount.amount, subtotal));
  }

  return calculatePercentageDiscount(
    subtotal,
    coupon.discount.percent,
    coupon.discount.maxDiscount,
  );
}

/**
 * Pure eligibility check. `sellingSubtotal` is the bag subtotal before any
 * coupon discount or delivery fee, which is the documented basis for minimum
 * order values.
 */
export function evaluateCoupon(
  coupon: Coupon,
  sellingSubtotal: number,
  now: Date = new Date(),
): CouponEvaluation {
  const deadline = expiryDeadline(coupon.expiresAt);
  if (!Number.isFinite(deadline) || now.getTime() > deadline) {
    return { eligible: false, reason: "expired", shortfall: 0 };
  }

  if (sellingSubtotal <= 0) {
    return { eligible: false, reason: "empty-bag", shortfall: 0 };
  }

  if (sellingSubtotal < coupon.minOrder) {
    return {
      eligible: false,
      reason: "min-order",
      shortfall: coupon.minOrder - sellingSubtotal,
    };
  }

  return { eligible: true, discount: calculateCouponValue(coupon, sellingSubtotal) };
}

/** Human-readable reason shown on unavailable coupon cards and in errors. */
export function getCouponIneligibilityMessage(
  evaluation: Extract<CouponEvaluation, { eligible: false }>,
): string {
  switch (evaluation.reason) {
    case "empty-bag":
      return "Add items to your bag to use this coupon.";
    case "expired":
      return "This coupon has expired.";
    case "min-order":
      return `Add ${formatINR(evaluation.shortfall)} more to unlock.`;
  }
}

/**
 * Resolves manual coupon entry: trims whitespace, matches codes
 * case-insensitively and reports why a code cannot be applied.
 */
export function resolveCouponEntry(
  input: string,
  couponList: readonly Coupon[],
  sellingSubtotal: number,
  appliedCode: string | null,
  now: Date = new Date(),
): CouponEntryResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { status: "invalid", message: "Enter a coupon code." };
  }

  const coupon = findCouponByCode(trimmed, couponList);
  if (!coupon) {
    return {
      status: "invalid",
      message: "That coupon code isn’t recognised. Check the code and try again.",
    };
  }

  if (
    appliedCode &&
    coupon.code.toUpperCase() === appliedCode.trim().toUpperCase()
  ) {
    return {
      status: "already-applied",
      coupon,
      message: `${coupon.code} is already applied to your bag.`,
    };
  }

  const evaluation = evaluateCoupon(coupon, sellingSubtotal, now);
  if (!evaluation.eligible) {
    return {
      status: "invalid",
      message: getCouponIneligibilityMessage(evaluation),
    };
  }

  return { status: "applied", coupon, discount: evaluation.discount };
}

/**
 * Highest-value currently eligible coupon. Ties keep the catalogue order so
 * the recommendation is deterministic.
 */
export function getBestCoupon(
  couponList: readonly Coupon[],
  sellingSubtotal: number,
  now: Date = new Date(),
): { coupon: Coupon; discount: number } | null {
  let best: { coupon: Coupon; discount: number } | null = null;

  for (const coupon of couponList) {
    const evaluation = evaluateCoupon(coupon, sellingSubtotal, now);
    if (
      evaluation.eligible &&
      evaluation.discount > 0 &&
      (best === null || evaluation.discount > best.discount)
    ) {
      best = { coupon, discount: evaluation.discount };
    }
  }

  return best;
}

/** Short discount label such as "₹100 off" or "15% off up to ₹300". */
export function formatCouponDiscount(coupon: Coupon): string {
  if (coupon.discount.type === "flat") {
    return `${formatINR(coupon.discount.amount)} off`;
  }

  return `${coupon.discount.percent}% off up to ${formatINR(coupon.discount.maxDiscount)}`;
}

/** Formats the last valid day, e.g. "Valid till 30 Jun 2027". */
export function formatCouponExpiry(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return "Expiry unavailable";
  }

  const formatted = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);

  return `Valid till ${formatted}`;
}
