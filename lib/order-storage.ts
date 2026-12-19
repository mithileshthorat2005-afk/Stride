import type { PriceBreakdown } from "@/lib/pricing";
import {
  ORDER_STORAGE_KEY,
  readJson,
  removeStoredItem,
  writeJson,
  type StorageLike,
} from "@/lib/storage";
import type {
  OrderItemSnapshot,
  OrderPaymentStatus,
  OrderSnapshot,
} from "@/types/order";
import {
  PAYMENT_METHOD_IDS,
  type PaymentMethodId,
} from "@/types/payment";
import { UK_SIZES, type UkSize } from "@/types/product";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isUkSize(value: unknown): value is UkSize {
  return (
    typeof value === "number" &&
    (UK_SIZES as readonly number[]).includes(value)
  );
}

function isPaymentMethodId(value: unknown): value is PaymentMethodId {
  return (
    typeof value === "string" &&
    (PAYMENT_METHOD_IDS as readonly string[]).includes(value)
  );
}

function isPaymentStatus(value: unknown): value is OrderPaymentStatus {
  return value === "paid" || value === "due_on_delivery";
}

function parseOrderItem(raw: unknown): OrderItemSnapshot | null {
  if (!isRecord(raw)) {
    return null;
  }

  if (
    !isNonEmptyString(raw.productId) ||
    !isNonEmptyString(raw.variantId) ||
    !isNonEmptyString(raw.brand) ||
    !isNonEmptyString(raw.name) ||
    !isUkSize(raw.size) ||
    !isNonEmptyString(raw.image) ||
    !isNonEmptyString(raw.imageAlt) ||
    !isFiniteNumber(raw.price) ||
    raw.price < 0 ||
    !isFiniteNumber(raw.mrp) ||
    raw.mrp < 0 ||
    !Number.isInteger(raw.quantity) ||
    (raw.quantity as number) <= 0 ||
    !isFiniteNumber(raw.lineTotal) ||
    raw.lineTotal < 0
  ) {
    return null;
  }

  return Object.freeze({
    productId: raw.productId,
    variantId: raw.variantId,
    brand: raw.brand,
    name: raw.name,
    size: raw.size,
    image: raw.image,
    imageAlt: raw.imageAlt,
    price: raw.price,
    mrp: raw.mrp,
    quantity: raw.quantity as number,
    lineTotal: raw.lineTotal,
  });
}

function parsePricing(raw: unknown): PriceBreakdown | null {
  if (!isRecord(raw)) {
    return null;
  }

  const keys: readonly (keyof PriceBreakdown)[] = [
    "totalMrp",
    "sellingSubtotal",
    "productDiscount",
    "couponDiscount",
    "deliveryFee",
    "payable",
    "savings",
    "freeDeliveryShortfall",
  ];

  for (const key of keys) {
    if (!isFiniteNumber(raw[key]) || (raw[key] as number) < 0) {
      return null;
    }
  }

  return Object.freeze({
    totalMrp: raw.totalMrp as number,
    sellingSubtotal: raw.sellingSubtotal as number,
    productDiscount: raw.productDiscount as number,
    couponDiscount: raw.couponDiscount as number,
    deliveryFee: raw.deliveryFee as number,
    payable: raw.payable as number,
    savings: raw.savings as number,
    freeDeliveryShortfall: raw.freeDeliveryShortfall as number,
  });
}

/**
 * Defensive validation for a persisted order. Any missing or malformed field
 * discards the snapshot entirely rather than rendering a partial order.
 */
export function sanitizeOrderSnapshot(raw: unknown): OrderSnapshot | null {
  if (!isRecord(raw)) {
    return null;
  }

  if (
    !isNonEmptyString(raw.orderId) ||
    !isNonEmptyString(raw.createdAt) ||
    Number.isNaN(Date.parse(raw.createdAt)) ||
    !Array.isArray(raw.items) ||
    raw.items.length === 0 ||
    !isNonEmptyString(raw.paymentMethodLabel) ||
    !isPaymentMethodId(raw.paymentMethod) ||
    !isPaymentStatus(raw.paymentStatus) ||
    !isFiniteNumber(raw.amountDueOnDelivery) ||
    raw.amountDueOnDelivery < 0 ||
    typeof raw.estimatedDeliveryDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(raw.estimatedDeliveryDate) ||
    !(raw.couponCode === null || typeof raw.couponCode === "string")
  ) {
    return null;
  }

  const pricing = parsePricing(raw.pricing);
  if (!pricing) {
    return null;
  }

  const items: OrderItemSnapshot[] = [];
  for (const entry of raw.items) {
    const item = parseOrderItem(entry);
    if (!item) {
      return null;
    }
    items.push(item);
  }

  return Object.freeze({
    orderId: raw.orderId,
    createdAt: raw.createdAt,
    items: Object.freeze(items),
    pricing,
    couponCode: raw.couponCode,
    paymentMethod: raw.paymentMethod,
    paymentMethodLabel: raw.paymentMethodLabel,
    paymentStatus: raw.paymentStatus,
    amountDueOnDelivery: raw.amountDueOnDelivery,
    estimatedDeliveryDate: raw.estimatedDeliveryDate,
  });
}

export function loadOrderSnapshot(
  storage: StorageLike | null,
): OrderSnapshot | null {
  return sanitizeOrderSnapshot(readJson(storage, ORDER_STORAGE_KEY));
}

export function saveOrderSnapshot(
  storage: StorageLike | null,
  order: OrderSnapshot,
): boolean {
  return writeJson(storage, ORDER_STORAGE_KEY, order);
}

export function clearOrderSnapshot(storage: StorageLike | null): void {
  removeStoredItem(storage, ORDER_STORAGE_KEY);
}
