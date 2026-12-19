export const BAG_STATE_VERSION = 1 as const;

export interface BagItem {
  /** Product in the catalogue. */
  productId: string;
  /** Variant (size) belonging to that product. */
  variantId: string;
  /** Whole number of pairs, 1 to MAX_LINE_QUANTITY. */
  quantity: number;
}

/**
 * Everything the bag needs to persist. Totals, counts and eligibility are
 * always derived from this state plus the static catalogue and coupons.
 */
export interface PersistedBagState {
  version: typeof BAG_STATE_VERSION;
  items: readonly BagItem[];
  couponCode: string | null;
}
