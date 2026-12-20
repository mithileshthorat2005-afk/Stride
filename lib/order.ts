import { calculateLineTotal, type PriceBreakdown } from "@/lib/pricing";
import type {
  OrderItemSnapshot,
  OrderPaymentStatus,
  OrderSnapshot,
} from "@/types/order";
import type { PaymentMethodId } from "@/types/payment";
import type { UkSize } from "@/types/product";

/** Estimated delivery is a simple deterministic offset from the order date. */
const ESTIMATED_DELIVERY_DAYS = 4;

export interface OrderLineInput {
  productId: string;
  variantId: string;
  brand: string;
  name: string;
  size: UkSize;
  image: string;
  imageAlt: string;
  price: number;
  mrp: number;
  quantity: number;
}

export interface CreateOrderInput {
  now?: Date;
  random?: () => number;
  existingOrderIds?: readonly string[];
  lines: readonly OrderLineInput[];
  pricing: PriceBreakdown;
  couponCode: string | null;
  paymentMethod: PaymentMethodId;
  paymentMethodLabel: string;
}

/**
 * Generates an order ID such as "STR-M8X1K2-4F9QA". Uniqueness is checked
 * against known IDs and the random component makes collisions unlikely.
 */
export function generateOrderId(
  now: Date = new Date(),
  random: () => number = Math.random,
  existingIds: readonly string[] = [],
): string {
  const timestamp = now.getTime().toString(36).toUpperCase();

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const randomPart = Math.floor(random() * 36 ** 5)
      .toString(36)
      .toUpperCase()
      .padStart(5, "0");
    const id = `STR-${timestamp}-${randomPart}`;
    if (!existingIds.includes(id)) {
      return id;
    }
  }

  // Extremely unlikely fallback: add a counter to guarantee an unseen ID.
  for (let suffix = 1; suffix < 10_000; suffix += 1) {
    const id = `STR-${timestamp}-${suffix.toString(36).toUpperCase()}`;
    if (!existingIds.includes(id)) {
      return id;
    }
  }

  return `STR-${timestamp}-${Date.now().toString(36).toUpperCase()}`;
}

/** ISO date (UTC calendar) for the estimated delivery day. */
export function calculateEstimatedDeliveryDate(
  now: Date = new Date(),
  days: number = ESTIMATED_DELIVERY_DAYS,
): string {
  const target = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  return target.toISOString().slice(0, 10);
}

/**
 * Creates a frozen order snapshot from resolved checkout data. This is the
 * only place an order is built, so every screen sees the same immutable data.
 */
export function createOrderSnapshot(input: CreateOrderInput): OrderSnapshot {
  const now = input.now ?? new Date();
  const items: OrderItemSnapshot[] = input.lines.map((line) =>
    Object.freeze({
      productId: line.productId,
      variantId: line.variantId,
      brand: line.brand,
      name: line.name,
      size: line.size,
      image: line.image,
      imageAlt: line.imageAlt,
      price: line.price,
      mrp: line.mrp,
      quantity: line.quantity,
      lineTotal: calculateLineTotal(line.price, line.quantity),
    }),
  );

  const paymentStatus: OrderPaymentStatus =
    input.paymentMethod === "cod" ? "due_on_delivery" : "paid";
  const pricing = Object.freeze({ ...input.pricing });

  return Object.freeze({
    orderId: generateOrderId(now, input.random, input.existingOrderIds),
    createdAt: now.toISOString(),
    items: Object.freeze(items),
    pricing,
    couponCode: input.couponCode,
    paymentMethod: input.paymentMethod,
    paymentMethodLabel: input.paymentMethodLabel,
    paymentStatus,
    amountDueOnDelivery:
      paymentStatus === "due_on_delivery" ? pricing.payable : 0,
    estimatedDeliveryDate: calculateEstimatedDeliveryDate(now),
  });
}

/** Formats an ISO timestamp like "19 Dec 2026, 10:45 pm" in local time. */
export function formatOrderDateTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/** Formats the ISO delivery date, e.g. "Wed, 23 Dec 2026". */
export function formatEstimatedDeliveryDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
