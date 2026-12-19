import { formatINR } from "@/lib/currency";
import type { PriceBreakdown as PriceBreakdownData } from "@/lib/pricing";

interface PriceBreakdownProps {
  pricing: PriceBreakdownData;
  couponCode?: string | null;
  payableLabel?: string;
  showPayable?: boolean;
}

/**
 * Shared presentation of the centralized pricing engine. Used on the Bag,
 * Checkout and Order confirmation screens so every total has one source.
 */
export function PriceBreakdown({
  pricing,
  couponCode = null,
  payableLabel = "Amount payable",
  showPayable = true,
}: PriceBreakdownProps) {
  const couponLabel = couponCode
    ? `Coupon discount (${couponCode})`
    : "Coupon discount";
  const deliveryIsFree = pricing.deliveryFee === 0 && pricing.sellingSubtotal > 0;

  return (
    <dl className="space-y-2.5 text-sm">
      <div
        data-breakdown-row="totalMrp"
        className="flex items-baseline justify-between gap-4"
      >
        <dt className="text-muted">Total MRP</dt>
        <dd>{formatINR(pricing.totalMrp)}</dd>
      </div>
      <div
        data-breakdown-row="productDiscount"
        className="flex items-baseline justify-between gap-4"
      >
        <dt className="text-muted">Product discount</dt>
        <dd className="text-success">− {formatINR(pricing.productDiscount)}</dd>
      </div>
      <div
        data-breakdown-row="couponDiscount"
        className="flex items-baseline justify-between gap-4"
      >
        <dt className="text-muted">{couponLabel}</dt>
        <dd className={pricing.couponDiscount > 0 ? "text-success" : undefined}>
          {pricing.couponDiscount > 0
            ? `− ${formatINR(pricing.couponDiscount)}`
            : formatINR(0)}
        </dd>
      </div>
      <div
        data-breakdown-row="deliveryFee"
        className="flex items-baseline justify-between gap-4"
      >
        <dt className="text-muted">Delivery fee</dt>
        <dd>{deliveryIsFree ? "Free" : formatINR(pricing.deliveryFee)}</dd>
      </div>
      {showPayable ? (
        <div
          data-breakdown-row="payable"
          className="mt-1 flex items-baseline justify-between gap-4 border-t border-line pt-3"
        >
          <dt className="text-base font-semibold text-ink">{payableLabel}</dt>
          <dd className="font-display text-xl font-semibold text-ink">
            {formatINR(pricing.payable)}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}
