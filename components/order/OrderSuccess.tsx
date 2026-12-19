"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, PackageOpen } from "lucide-react";
import { useState } from "react";

import { Container } from "@/components/layout/Container";
import { PageLoading } from "@/components/layout/PageLoading";
import { PriceBreakdown } from "@/components/pricing/PriceBreakdown";
import { formatINR } from "@/lib/currency";
import {
  formatEstimatedDeliveryDate,
  formatOrderDateTime,
} from "@/lib/order";
import { clearBag } from "@/store/bag-store";
import { clearOrder, useOrderStore } from "@/store/order-store";

function Meta({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
        {label}
      </dt>
      <dd
        className={`mt-1 text-sm ${strong ? "font-semibold" : "font-medium"}`}
      >
        {value}
      </dd>
    </div>
  );
}

/**
 * Order confirmation backed only by the immutable persisted snapshot. Refresh
 * keeps it; Continue shopping clears both the order and the bag so the same
 * purchase cannot be paid again from back navigation.
 */
export function OrderSuccess() {
  const router = useRouter();
  const { hydrated, order } = useOrderStore();
  const [leaving, setLeaving] = useState(false);

  if (!hydrated) {
    return <PageLoading label="Loading order confirmation" />;
  }

  function continueShopping() {
    if (leaving) {
      return;
    }

    setLeaving(true);
    clearBag();
    clearOrder();
    router.push("/#catalogue");
  }

  if (!order) {
    return (
      <Container className="py-12 md:py-20">
        <div className="mx-auto flex max-w-lg flex-col items-center border border-line px-6 py-16 text-center">
          <PackageOpen
            aria-hidden="true"
            className="h-7 w-7 text-muted"
            strokeWidth={1.5}
          />
          <h1 className="mt-5 font-display text-3xl font-medium tracking-tight sm:text-4xl">
            No recent order
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Complete a demo checkout to see your order confirmation here. If you
            continued shopping after your last order, its confirmation has been
            cleared.
          </p>
          <Link
            href="/#catalogue"
            className="mt-8 inline-flex min-h-12 items-center justify-center border border-ink bg-ink px-7 text-sm font-medium text-canvas transition-colors hover:bg-transparent hover:text-ink"
          >
            Continue shopping
          </Link>
        </div>
      </Container>
    );
  }

  const isCod = order.paymentStatus === "due_on_delivery";

  return (
    <Container className="py-10 md:py-14">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-col items-start gap-5 border-b border-line pb-8 sm:flex-row sm:items-center">
          <div className="animate-check-in grid h-14 w-14 shrink-0 place-items-center rounded-full border border-success text-success">
            <Check aria-hidden="true" className="h-7 w-7" strokeWidth={1.8} />
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted">
              Order confirmed
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-medium tracking-tight sm:text-4xl">
              {isCod ? "Your order is placed." : "Thank you for your order."}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {isCod
                ? `Your order is confirmed. Please pay ${formatINR(order.amountDueOnDelivery)} on delivery — payment has not been collected yet.`
                : `Your demo payment of ${formatINR(order.pricing.payable)} was successful. No real money was charged.`}
            </p>
          </div>
        </div>

        <dl className="mt-8 grid gap-x-8 gap-y-5 border-b border-line pb-8 sm:grid-cols-2">
          <Meta label="Order ID" value={order.orderId} />
          <Meta label="Order date" value={formatOrderDateTime(order.createdAt)} />
          <Meta label="Payment method" value={order.paymentMethodLabel} />
          <Meta
            label="Payment status"
            value={isCod ? "Payment due on delivery" : "Paid (demo)"}
          />
          <Meta
            label="Estimated delivery"
            value={formatEstimatedDeliveryDate(order.estimatedDeliveryDate)}
          />
          {isCod ? (
            <Meta
              label="Amount due on delivery"
              value={formatINR(order.amountDueOnDelivery)}
              strong
            />
          ) : null}
        </dl>

        {isCod ? (
          <p className="mt-6 border border-line bg-surface px-4 py-3 text-sm leading-relaxed">
            <span className="font-medium">Cash on delivery:</span> pay{" "}
            {formatINR(order.amountDueOnDelivery)} when your order arrives. No
            payment has been collected yet.
          </p>
        ) : null}

        <div className="mt-8 grid gap-8 md:grid-cols-[minmax(0,1fr)_18rem]">
          <section aria-labelledby="order-items-heading">
            <h2
              id="order-items-heading"
              className="font-display text-lg font-medium"
            >
              Items
            </h2>
            <ul className="mt-3 border-t border-line">
              {order.items.map((item) => (
                <li
                  key={`${item.productId}:${item.variantId}`}
                  className="flex items-center gap-4 border-b border-line py-4"
                >
                  <div className="relative aspect-square w-16 shrink-0 overflow-hidden bg-surface">
                    <Image
                      src={item.image}
                      alt={item.imageAlt}
                      fill
                      sizes="4rem"
                      unoptimized
                      className="object-contain p-1.5"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted">
                      {item.brand}
                    </p>
                    <p className="mt-0.5 font-display text-sm font-medium leading-snug">
                      {item.name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      UK {item.size} · Qty {item.quantity}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold">
                    {formatINR(item.lineTotal)}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section
            aria-labelledby="order-pricing-heading"
            className="border border-line p-5 md:self-start"
          >
            <h2
              id="order-pricing-heading"
              className="font-display text-lg font-medium"
            >
              Payment summary
            </h2>
            <div className="mt-4">
              <PriceBreakdown
                pricing={order.pricing}
                couponCode={order.couponCode}
                payableLabel={isCod ? "Amount due on delivery" : "Amount paid"}
              />
            </div>
          </section>
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-muted">
            Demo order — no real payment was processed and nothing will be
            shipped.
          </p>
          <button
            type="button"
            onClick={continueShopping}
            disabled={leaving}
            className="inline-flex min-h-12 shrink-0 items-center justify-center border border-ink bg-ink px-7 text-sm font-medium text-canvas transition-colors hover:bg-transparent hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
          >
            {leaving ? "Taking you to the collection…" : "Continue shopping"}
          </button>
        </div>
      </div>
    </Container>
  );
}
