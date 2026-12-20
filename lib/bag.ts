import { formatINR } from "@/lib/currency";
import { evaluateCoupon } from "@/lib/coupons";
import {
  calculateDiscountPercent,
  calculateLineTotal,
  type PricingLine,
} from "@/lib/pricing";
import {
  BAG_STATE_VERSION,
  type BagItem,
  type PersistedBagState,
} from "@/types/bag";
import type { Coupon } from "@/types/coupon";
import type { Product, ProductVariant } from "@/types/product";

/** Chosen upper bound per product/variant line. */
export const MAX_LINE_QUANTITY = 10;

export const EMPTY_BAG_STATE: PersistedBagState = Object.freeze({
  version: BAG_STATE_VERSION,
  items: Object.freeze([]),
  couponCode: null,
});

function isValidQuantity(quantity: number): boolean {
  return (
    Number.isInteger(quantity) &&
    quantity >= 1 &&
    quantity <= MAX_LINE_QUANTITY
  );
}

export function findProductById(
  products: readonly Product[],
  productId: string,
): Product | null {
  return products.find((product) => product.id === productId) ?? null;
}

export function findVariantById(
  product: Product,
  variantId: string,
): ProductVariant | null {
  return product.variants.find((variant) => variant.id === variantId) ?? null;
}

function findBagItem(
  items: readonly BagItem[],
  productId: string,
  variantId: string,
): BagItem | null {
  return (
    items.find(
      (item) => item.productId === productId && item.variantId === variantId,
    ) ?? null
  );
}

/** Total quantity across every line (not the number of distinct lines). */
export function getBagItemCount(items: readonly BagItem[]): number {
  return items.reduce((total, item) => total + item.quantity, 0);
}

function withItems(
  state: PersistedBagState,
  items: readonly BagItem[],
): PersistedBagState {
  return { ...state, items };
}

/**
 * Adds pairs for a product/variant. Returns null when the product, variant
 * or quantity is invalid; returns the same state when the line is already at
 * the maximum. Adding the same variant increments; another variant adds a
 * separate line.
 */
export function addBagItem(
  state: PersistedBagState,
  products: readonly Product[],
  productId: string,
  variantId: string,
  quantity = 1,
): PersistedBagState | null {
  if (!isValidQuantity(quantity)) {
    return null;
  }

  const product = findProductById(products, productId);
  const variant = product ? findVariantById(product, variantId) : null;
  if (!product || !variant || !variant.inStock) {
    return null;
  }

  const existing = findBagItem(state.items, productId, variantId);
  if (existing) {
    if (existing.quantity >= MAX_LINE_QUANTITY) {
      return state;
    }

    const nextQuantity = Math.min(
      MAX_LINE_QUANTITY,
      existing.quantity + quantity,
    );
    return withItems(
      state,
      state.items.map((item) =>
        item.productId === productId && item.variantId === variantId
          ? { ...item, quantity: nextQuantity }
          : item,
      ),
    );
  }

  return withItems(state, [
    ...state.items,
    { productId, variantId, quantity },
  ]);
}

export function removeBagItem(
  state: PersistedBagState,
  productId: string,
  variantId: string,
): PersistedBagState {
  if (!findBagItem(state.items, productId, variantId)) {
    return state;
  }

  return withItems(
    state,
    state.items.filter(
      (item) =>
        !(item.productId === productId && item.variantId === variantId),
    ),
  );
}

export function incrementBagItem(
  state: PersistedBagState,
  productId: string,
  variantId: string,
): PersistedBagState {
  const existing = findBagItem(state.items, productId, variantId);
  if (!existing || existing.quantity >= MAX_LINE_QUANTITY) {
    return state;
  }

  return withItems(
    state,
    state.items.map((item) =>
      item.productId === productId && item.variantId === variantId
        ? { ...item, quantity: item.quantity + 1 }
        : item,
    ),
  );
}

export function decrementBagItem(
  state: PersistedBagState,
  productId: string,
  variantId: string,
): PersistedBagState {
  const existing = findBagItem(state.items, productId, variantId);
  if (!existing || existing.quantity <= 1) {
    return state;
  }

  return withItems(
    state,
    state.items.map((item) =>
      item.productId === productId && item.variantId === variantId
        ? { ...item, quantity: item.quantity - 1 }
        : item,
    ),
  );
}

/** Sets an exact quantity. Non-integers and out-of-range values are ignored. */
export function setBagItemQuantity(
  state: PersistedBagState,
  productId: string,
  variantId: string,
  quantity: number,
): PersistedBagState {
  if (!isValidQuantity(quantity)) {
    return state;
  }

  const existing = findBagItem(state.items, productId, variantId);
  if (!existing || existing.quantity === quantity) {
    return state;
  }

  return withItems(
    state,
    state.items.map((item) =>
      item.productId === productId && item.variantId === variantId
        ? { ...item, quantity }
        : item,
    ),
  );
}

/**
 * Moves a line to another in-stock variant of the same product. If the target
 * variant already has a line, the quantities merge (capped at the maximum)
 * and the source line is removed. Returns null for invalid targets.
 */
export function changeBagItemVariant(
  state: PersistedBagState,
  products: readonly Product[],
  productId: string,
  fromVariantId: string,
  toVariantId: string,
): PersistedBagState | null {
  if (fromVariantId === toVariantId) {
    return state;
  }

  const product = findProductById(products, productId);
  const target = product ? findVariantById(product, toVariantId) : null;
  const source = findBagItem(state.items, productId, fromVariantId);
  if (!product || !target || !target.inStock || !source) {
    return null;
  }

  const existingTarget = findBagItem(state.items, productId, toVariantId);
  if (existingTarget) {
    const mergedQuantity = Math.min(
      MAX_LINE_QUANTITY,
      existingTarget.quantity + source.quantity,
    );
    const nextItems = state.items
      .filter(
        (item) =>
          !(item.productId === productId && item.variantId === fromVariantId),
      )
      .map((item) =>
        item.productId === productId && item.variantId === toVariantId
          ? { ...item, quantity: mergedQuantity }
          : item,
      );
    return withItems(state, nextItems);
  }

  return withItems(
    state,
    state.items.map((item) =>
      item.productId === productId && item.variantId === fromVariantId
        ? { ...item, variantId: toVariantId }
        : item,
    ),
  );
}

export function setBagCoupon(
  state: PersistedBagState,
  code: string,
): PersistedBagState {
  const normalized = code.trim().toUpperCase();
  if (!normalized || normalized === state.couponCode) {
    return state;
  }

  return { ...state, couponCode: normalized };
}

export function removeBagCoupon(state: PersistedBagState): PersistedBagState {
  if (state.couponCode === null) {
    return state;
  }

  return { ...state, couponCode: null };
}

export function clearBag(state: PersistedBagState): PersistedBagState {
  if (state.items.length === 0 && state.couponCode === null) {
    return state;
  }

  return EMPTY_BAG_STATE;
}

export interface BagLine {
  item: BagItem;
  product: Product;
  variant: ProductVariant;
  lineTotal: number;
  discountPercent: number;
}

/** Resolves persisted IDs against the catalogue, skipping anything invalid. */
export function resolveBagLines(
  state: PersistedBagState,
  products: readonly Product[],
): BagLine[] {
  const lines: BagLine[] = [];

  for (const item of state.items) {
    const product = findProductById(products, item.productId);
    const variant = product ? findVariantById(product, item.variantId) : null;
    if (!product || !variant || !variant.inStock || !isValidQuantity(item.quantity)) {
      continue;
    }

    lines.push({
      item,
      product,
      variant,
      lineTotal: calculateLineTotal(product.price, item.quantity),
      discountPercent: calculateDiscountPercent(product.price, product.mrp),
    });
  }

  return lines;
}

export function getPricingLines(
  state: PersistedBagState,
  products: readonly Product[],
): PricingLine[] {
  return resolveBagLines(state, products).map((line) => ({
    price: line.product.price,
    mrp: line.product.mrp,
    quantity: line.item.quantity,
  }));
}

export function getSellingSubtotal(
  state: PersistedBagState,
  products: readonly Product[],
): number {
  return resolveBagLines(state, products).reduce(
    (total, line) => total + line.lineTotal,
    0,
  );
}

export interface CouponRevalidationResult {
  state: PersistedBagState;
  /** Set when an applied coupon was removed and the user should be told. */
  removedMessage: string | null;
}

/**
 * Ensures an applied coupon still exists, is unexpired and still meets its
 * minimum order for the current bag. An empty bag silently drops the coupon;
 * any other failure removes it and returns an explanatory notice.
 */
export function revalidateAppliedCoupon(
  state: PersistedBagState,
  products: readonly Product[],
  couponList: readonly Coupon[],
  now: Date = new Date(),
): CouponRevalidationResult {
  if (!state.couponCode) {
    return { state, removedMessage: null };
  }

  const subtotal = getSellingSubtotal(state, products);
  if (subtotal <= 0) {
    return { state: removeBagCoupon(state), removedMessage: null };
  }

  const coupon =
    couponList.find(
      (entry) => entry.code.toUpperCase() === state.couponCode?.toUpperCase(),
    ) ?? null;
  if (!coupon) {
    return {
      state: removeBagCoupon(state),
      removedMessage: "Your applied coupon is no longer available and was removed.",
    };
  }

  const evaluation = evaluateCoupon(coupon, subtotal, now);
  if (evaluation.eligible) {
    return { state, removedMessage: null };
  }

  const message =
    evaluation.reason === "expired"
      ? `${coupon.code} was removed because it has expired.`
      : `${coupon.code} was removed because your bag no longer meets its ${formatINR(coupon.minOrder)} minimum.`;

  return { state: removeBagCoupon(state), removedMessage: message };
}

/**
 * Validates persisted shape and content. Unknown products, unknown or
 * out-of-stock variants, invalid quantities and duplicate lines are dropped
 * or merged so corrupt storage can never crash the store.
 */
export function sanitizeBagState(
  raw: unknown,
  products: readonly Product[],
): PersistedBagState {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return EMPTY_BAG_STATE;
  }

  const record = raw as Record<string, unknown>;
  if (record.version !== BAG_STATE_VERSION) {
    return EMPTY_BAG_STATE;
  }

  const items: BagItem[] = [];
  if (Array.isArray(record.items)) {
    for (const entry of record.items) {
      if (typeof entry !== "object" || entry === null) {
        continue;
      }

      const candidate = entry as Record<string, unknown>;
      if (
        typeof candidate.productId !== "string" ||
        typeof candidate.variantId !== "string" ||
        typeof candidate.quantity !== "number" ||
        !isValidQuantity(candidate.quantity)
      ) {
        continue;
      }

      const product = findProductById(products, candidate.productId);
      const variant = product
        ? findVariantById(product, candidate.variantId)
        : null;
      if (!product || !variant || !variant.inStock) {
        continue;
      }

      const existing = findBagItem(
        items,
        candidate.productId,
        candidate.variantId,
      );
      if (existing) {
        existing.quantity = Math.min(
          MAX_LINE_QUANTITY,
          existing.quantity + candidate.quantity,
        );
      } else {
        items.push({
          productId: candidate.productId,
          variantId: candidate.variantId,
          quantity: candidate.quantity,
        });
      }
    }
  }

  const couponCode =
    typeof record.couponCode === "string" && record.couponCode.trim()
      ? record.couponCode.trim().toUpperCase()
      : null;

  return { version: BAG_STATE_VERSION, items, couponCode };
}
