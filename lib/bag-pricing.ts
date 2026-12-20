import { resolveBagLines, type BagLine } from "@/lib/bag";
import { evaluateCoupon, findCouponByCode } from "@/lib/coupons";
import { calculatePricing, type PriceBreakdown } from "@/lib/pricing";
import type { PersistedBagState } from "@/types/bag";
import type { Coupon, CouponEvaluation } from "@/types/coupon";
import type { Product } from "@/types/product";

export interface BagSummary {
  lines: BagLine[];
  /** Total quantity across all lines. */
  count: number;
  /** Selling subtotal before coupon and delivery. */
  subtotal: number;
  coupon: Coupon | null;
  couponEvaluation: CouponEvaluation | null;
  /** Applied coupon discount in whole rupees (0 when none or ineligible). */
  couponDiscount: number;
  pricing: PriceBreakdown;
}

/**
 * Derives everything the Bag and Checkout screens display from the persisted
 * bag plus the static catalogue and coupon list. The pricing engine runs once
 * so every screen shows identical numbers.
 */
export function summarizeBag(
  bag: PersistedBagState,
  products: readonly Product[],
  couponList: readonly Coupon[],
  now: Date = new Date(),
): BagSummary {
  const lines = resolveBagLines(bag, products);
  const subtotal = lines.reduce((total, line) => total + line.lineTotal, 0);
  const coupon = bag.couponCode
    ? findCouponByCode(bag.couponCode, couponList)
    : null;
  const couponEvaluation = coupon
    ? evaluateCoupon(coupon, subtotal, now)
    : null;
  const couponDiscount =
    couponEvaluation?.eligible === true ? couponEvaluation.discount : 0;
  const pricing = calculatePricing(
    lines.map((line) => ({
      price: line.product.price,
      mrp: line.product.mrp,
      quantity: line.item.quantity,
    })),
    couponDiscount,
  );

  return {
    lines,
    count: lines.reduce((total, line) => total + line.item.quantity, 0),
    subtotal,
    coupon,
    couponEvaluation,
    couponDiscount,
    pricing,
  };
}
