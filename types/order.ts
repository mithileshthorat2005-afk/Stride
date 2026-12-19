import type { PaymentMethodId } from "@/types/payment";
import type { PriceBreakdown } from "@/lib/pricing";
import type { UkSize } from "@/types/product";

/** One purchased line, copied from the catalogue at payment time. */
export interface OrderItemSnapshot {
  productId: string;
  variantId: string;
  brand: string;
  name: string;
  size: UkSize;
  image: string;
  imageAlt: string;
  /** Whole-rupee unit price at the time of purchase. */
  price: number;
  /** Whole-rupee unit MRP at the time of purchase. */
  mrp: number;
  quantity: number;
  lineTotal: number;
}

export type OrderPaymentStatus = "paid" | "due_on_delivery";

/**
 * Immutable record of a completed demo purchase. It contains no address or
 * payment credentials and never changes if the catalogue or bag changes.
 */
export interface OrderSnapshot {
  orderId: string;
  /** ISO timestamp of when the order was created. */
  createdAt: string;
  items: readonly OrderItemSnapshot[];
  pricing: PriceBreakdown;
  couponCode: string | null;
  paymentMethod: PaymentMethodId;
  /** Safe label such as "UPI · Google Pay"; never contains card numbers. */
  paymentMethodLabel: string;
  paymentStatus: OrderPaymentStatus;
  /** Whole rupees still to be collected on delivery, 0 for prepaid orders. */
  amountDueOnDelivery: number;
  /** ISO date (YYYY-MM-DD) shown as the estimated delivery day. */
  estimatedDeliveryDate: string;
}
