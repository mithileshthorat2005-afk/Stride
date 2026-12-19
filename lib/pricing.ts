/**
 * Discount percentage derived from MRP and selling price so the value is
 * never stored twice in the product data.
 */
export function calculateDiscountPercent(price: number, mrp: number): number {
  if (mrp <= 0 || price < 0 || price > mrp) {
    return 0;
  }

  return Math.round(((mrp - price) / mrp) * 100);
}

/** Delivery is free strictly above this selling subtotal (₹999). */
export const FREE_DELIVERY_THRESHOLD = 999;
/** Flat delivery fee in whole rupees when the threshold is not met. */
export const DELIVERY_FEE = 49;

const PAISE_PER_RUPEE = 100;
const FREE_DELIVERY_SUBTOTAL_PAISE = (FREE_DELIVERY_THRESHOLD + 1) * PAISE_PER_RUPEE;
const DELIVERY_FEE_PAISE = DELIVERY_FEE * PAISE_PER_RUPEE;

/** Converts whole rupees to integer paise for exact arithmetic. */
function toPaise(rupees: number): number {
  return Math.round(rupees * PAISE_PER_RUPEE);
}

/**
 * Converts integer paise back to whole rupees. Every amount produced by the
 * pricing engine is a whole number of rupees, so this conversion is exact.
 */
function fromPaise(paise: number): number {
  return paise / PAISE_PER_RUPEE;
}

export interface PricingLine {
  /** Unit selling price in whole rupees. */
  price: number;
  /** Unit MRP in whole rupees. */
  mrp: number;
  quantity: number;
}

export interface PriceBreakdown {
  /** Sum of MRP × quantity. */
  totalMrp: number;
  /** Sum of selling price × quantity. */
  sellingSubtotal: number;
  /** totalMrp − sellingSubtotal. */
  productDiscount: number;
  /** Coupon discount after capping; never exceeds the selling subtotal. */
  couponDiscount: number;
  /** ₹49 when a non-empty bag's selling subtotal is ₹999 or less, else ₹0. */
  deliveryFee: number;
  /** sellingSubtotal − couponDiscount + deliveryFee, never negative. */
  payable: number;
  /** productDiscount + couponDiscount. */
  savings: number;
  /** Whole rupees still needed for free delivery; 0 when unlocked or empty. */
  freeDeliveryShortfall: number;
}

/**
 * The single pricing engine used by the Bag, Coupons, Checkout and Order
 * confirmation screens. All arithmetic happens on integer paise; results are
 * whole rupees because product prices, fees and coupon values are whole
 * rupees. Delivery is decided on the selling subtotal before coupon discounts.
 */
export function calculatePricing(
  lines: readonly PricingLine[],
  couponDiscount = 0,
): PriceBreakdown {
  let totalMrpPaise = 0;
  let sellingSubtotalPaise = 0;
  let itemCount = 0;

  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
      continue;
    }

    const unitPricePaise = Math.max(toPaise(line.price), 0);
    // Guard against bad data making productDiscount negative.
    const unitMrpPaise = Math.max(toPaise(line.mrp), unitPricePaise);

    totalMrpPaise += unitMrpPaise * line.quantity;
    sellingSubtotalPaise += unitPricePaise * line.quantity;
    itemCount += line.quantity;
  }

  const hasItems = itemCount > 0;
  const productDiscountPaise = totalMrpPaise - sellingSubtotalPaise;
  // Defensive clamp: a coupon can never discount more than the subtotal.
  const requestedCouponPaise = Math.max(toPaise(couponDiscount), 0);
  const couponDiscountPaise = Math.min(
    requestedCouponPaise,
    sellingSubtotalPaise,
  );

  const deliveryFeePaise = !hasItems
    ? 0
    : sellingSubtotalPaise > FREE_DELIVERY_THRESHOLD * PAISE_PER_RUPEE
      ? 0
      : DELIVERY_FEE_PAISE;

  const payablePaise = Math.max(
    0,
    sellingSubtotalPaise - couponDiscountPaise + deliveryFeePaise,
  );

  const freeDeliveryShortfallPaise = !hasItems
    ? 0
    : Math.max(0, FREE_DELIVERY_SUBTOTAL_PAISE - sellingSubtotalPaise);

  return {
    totalMrp: fromPaise(totalMrpPaise),
    sellingSubtotal: fromPaise(sellingSubtotalPaise),
    productDiscount: fromPaise(productDiscountPaise),
    couponDiscount: fromPaise(couponDiscountPaise),
    deliveryFee: fromPaise(deliveryFeePaise),
    payable: fromPaise(payablePaise),
    savings: fromPaise(productDiscountPaise + couponDiscountPaise),
    freeDeliveryShortfall: fromPaise(freeDeliveryShortfallPaise),
  };
}

/** Exact whole-rupee line total (unit price × quantity) via integer paise. */
export function calculateLineTotal(price: number, quantity: number): number {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return 0;
  }

  return fromPaise(Math.max(toPaise(price), 0) * quantity);
}
