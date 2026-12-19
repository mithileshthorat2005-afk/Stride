"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { AddressSection } from "@/components/checkout/AddressSection";
import { PaymentSection } from "@/components/checkout/PaymentSection";
import { CouponNotice } from "@/components/bag/CouponNotice";
import { Container } from "@/components/layout/Container";
import { PageLoading } from "@/components/layout/PageLoading";
import { PriceBreakdown } from "@/components/pricing/PriceBreakdown";
import { savedAddresses } from "@/data/addresses";
import { coupons } from "@/data/coupons";
import { products } from "@/data/products";
import { isDeliveryAddressValid } from "@/lib/address";
import { summarizeBag } from "@/lib/bag-pricing";
import { formatINR } from "@/lib/currency";
import { createOrderSnapshot } from "@/lib/order";
import {
  COD_MAX_PAYABLE_EXCLUSIVE,
  validatePayment,
} from "@/lib/payment-validation";
import {
  clearBag,
  dismissCouponNotice,
  getBagStoreState,
  removeAppliedCoupon,
  useBagStore,
} from "@/store/bag-store";
import { getOrderStoreState, saveOrder } from "@/store/order-store";
import type { DeliveryAddress } from "@/types/address";
import {
  EMPTY_CARD_DRAFT,
  EMPTY_PAYMENT_DRAFT,
  type PaymentDraft,
  type PaymentStatus,
} from "@/types/payment";

/** Short simulated network delay for the mock payment. No request is sent. */
const PAYMENT_SIMULATION_MS = 1400;

export function CheckoutView() {
  const router = useRouter();
  const { hydrated, bag, couponNotice } = useBagStore();
  const [selectedAddress, setSelectedAddress] = useState<DeliveryAddress | null>(
    savedAddresses[0] ?? null,
  );
  const [paymentDraft, setPaymentDraft] = useState<PaymentDraft>({
    ...EMPTY_PAYMENT_DRAFT,
    card: { ...EMPTY_CARD_DRAFT },
  });
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>({
    status: "idle",
  });

  // A ref provides a synchronous lock so two clicks in the same tick cannot
  // both start a payment before React disables the button.
  const submissionLockRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  if (!hydrated) {
    return <PageLoading label="Loading checkout" />;
  }

  const now = new Date();
  const summary = summarizeBag(bag, products, coupons, now);

  if (summary.lines.length === 0) {
    return (
      <Container className="py-12 md:py-20">
        <div className="mx-auto flex max-w-lg flex-col items-center border border-line px-6 py-16 text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted">
            Demo checkout
          </p>
          <h1 className="mt-3 font-display text-3xl font-medium tracking-tight sm:text-4xl">
            Your bag is empty
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Add a pair to your bag before checking out. If you just completed an
            order, it has been cleared so it cannot be paid for twice.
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

  const payable = summary.pricing.payable;
  const codAvailable = payable < COD_MAX_PAYABLE_EXCLUSIVE;
  const codWasInvalidated = paymentDraft.method === "cod" && !codAvailable;
  // Derived invalidation: if COD is selected but the order no longer qualifies,
  // treat the payment method as unselected without an effect-based sync.
  const effectivePayment: PaymentDraft = codWasInvalidated
    ? { ...paymentDraft, method: null }
    : paymentDraft;

  const paymentValidation = validatePayment(effectivePayment, payable, now);
  const addressValid =
    selectedAddress !== null && isDeliveryAddressValid(selectedAddress);
  const couponResolved =
    !bag.couponCode ||
    (summary.coupon !== null && summary.couponEvaluation?.eligible === true);
  const busy =
    paymentStatus.status === "processing" || paymentStatus.status === "success";
  const canPay =
    !busy &&
    addressValid &&
    paymentValidation.valid &&
    couponResolved &&
    summary.lines.length > 0;

  let payDisabledReason: string | null = null;
  if (paymentStatus.status === "processing") {
    payDisabledReason = "Processing your demo payment…";
  } else if (paymentStatus.status === "success") {
    payDisabledReason = "Payment successful — taking you to your order…";
  } else if (!addressValid) {
    payDisabledReason = "Select or save a delivery address to continue.";
  } else if (paymentDraft.method === null) {
    payDisabledReason = "Select a payment method to continue.";
  } else if (codWasInvalidated) {
    payDisabledReason =
      "Choose another payment method — cash on delivery is no longer available.";
  } else if (!couponResolved) {
    payDisabledReason =
      "Your applied coupon is no longer valid. Review your bag and try again.";
  } else if (!paymentValidation.valid) {
    payDisabledReason =
      Object.values(paymentValidation.errors)[0] ??
      "Complete the payment details to continue.";
  }

  const payButtonLabel =
    paymentStatus.status === "processing"
      ? "Processing…"
      : paymentStatus.status === "success"
        ? "Payment successful"
        : paymentDraft.method === "cod" && codAvailable
          ? `Place order · ${formatINR(payable)}`
          : `Pay ${formatINR(payable)}`;

  function handlePay() {
    if (submissionLockRef.current) {
      return;
    }
    if (
      paymentStatus.status === "processing" ||
      paymentStatus.status === "success"
    ) {
      return;
    }

    // Revalidate everything against authoritative state at the moment of
    // submission instead of trusting values rendered earlier.
    const freshNow = new Date();
    const bagSnapshot = getBagStoreState();
    if (!bagSnapshot.hydrated) {
      return;
    }

    const freshSummary = summarizeBag(
      bagSnapshot.bag,
      products,
      coupons,
      freshNow,
    );
    if (freshSummary.lines.length === 0) {
      setPaymentStatus({ status: "idle" });
      return;
    }

    if (
      bagSnapshot.bag.couponCode &&
      !(freshSummary.coupon && freshSummary.couponEvaluation?.eligible)
    ) {
      removeAppliedCoupon();
      setPaymentStatus({
        status: "failed",
        message:
          "Your coupon is no longer valid and was removed. Review the updated total and try again.",
      });
      return;
    }

    if (!selectedAddress || !isDeliveryAddressValid(selectedAddress)) {
      setPaymentStatus({
        status: "failed",
        message: "Select a valid delivery address before paying.",
      });
      return;
    }

    const freshPayment = validatePayment(
      effectivePayment,
      freshSummary.pricing.payable,
      freshNow,
    );
    if (!freshPayment.valid) {
      setPaymentStatus({
        status: "failed",
        message: "Review your payment details and try again.",
      });
      return;
    }

    // Synchronous lock acquired before any async work begins.
    submissionLockRef.current = true;
    setPaymentStatus({ status: "processing" });

    const orderTime = new Date();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;

      if (freshPayment.simulatedFailure) {
        submissionLockRef.current = false;
        setPaymentStatus({
          status: "failed",
          message:
            "Payment failed (simulated). You have not been charged and your bag is unchanged — try again or choose another method.",
        });
        return;
      }

      const existingOrder = getOrderStoreState().order;
      const order = createOrderSnapshot({
        now: orderTime,
        existingOrderIds: existingOrder ? [existingOrder.orderId] : [],
        lines: freshSummary.lines.map((line) => ({
          productId: line.product.id,
          variantId: line.variant.id,
          brand: line.product.brand,
          name: line.product.name,
          size: line.variant.size,
          image: line.product.image,
          imageAlt: line.product.imageAlt,
          price: line.product.price,
          mrp: line.product.mrp,
          quantity: line.item.quantity,
        })),
        pricing: freshSummary.pricing,
        couponCode: freshSummary.coupon?.code ?? null,
        paymentMethod: freshPayment.method,
        paymentMethodLabel: freshPayment.methodLabel,
      });

      // Order first, then clear the bag: a completed order can never be paid
      // for a second time from back navigation or refresh.
      saveOrder(order);
      clearBag();
      setPaymentStatus({ status: "success" });
      router.push("/success");
    }, PAYMENT_SIMULATION_MS);
  }

  return (
    <>
      <Container className="pb-44 pt-10 md:pt-14 lg:pb-16">
        <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted">
          Demo checkout
        </p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
            Checkout
          </h1>
          <Link
            href="/bag"
            className="inline-flex min-h-11 items-center text-sm text-muted underline decoration-line underline-offset-4 transition-colors hover:text-ink hover:decoration-ink"
          >
            Back to bag
          </Link>
        </div>

        {couponNotice ? (
          <div className="mt-6">
            <CouponNotice
              message={couponNotice}
              onDismiss={dismissCouponNotice}
            />
          </div>
        ) : null}

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start lg:gap-10 xl:grid-cols-[minmax(0,1fr)_25rem]">
          <div className="min-w-0 space-y-6">
            <AddressSection
              selectedAddress={selectedAddress}
              onSelectedAddressChange={(address) => {
                setSelectedAddress(address);
                if (paymentStatus.status === "failed") {
                  setPaymentStatus({ status: "idle" });
                }
              }}
              disabled={busy}
            />
            <PaymentSection
              payment={effectivePayment}
              onChange={(next) => {
                setPaymentDraft(next);
                if (paymentStatus.status === "failed") {
                  setPaymentStatus({ status: "idle" });
                }
              }}
              payable={payable}
              disabled={busy}
              invalidatedCod={codWasInvalidated}
            />
          </div>

          <aside
            aria-labelledby="checkout-summary-heading"
            className="lg:sticky lg:top-6"
          >
            <div className="border border-line p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-3">
                <h2
                  id="checkout-summary-heading"
                  className="font-display text-lg font-medium"
                >
                  Order summary
                </h2>
                <p className="text-xs text-muted">
                  {summary.count} {summary.count === 1 ? "item" : "items"}
                </p>
              </div>

              <ul className="mt-4 space-y-1.5 border-b border-line pb-4 text-xs text-muted">
                {summary.lines.map((line) => (
                  <li
                    key={`${line.item.productId}:${line.item.variantId}`}
                    className="flex items-baseline justify-between gap-3"
                  >
                    <span className="min-w-0 truncate">
                      {line.product.name} · UK {line.variant.size} ×{" "}
                      {line.item.quantity}
                    </span>
                    <span className="shrink-0 text-ink">
                      {formatINR(line.lineTotal)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-4">
                <PriceBreakdown
                  pricing={summary.pricing}
                  couponCode={
                    summary.coupon && summary.couponEvaluation?.eligible
                      ? summary.coupon.code
                      : null
                  }
                />
              </div>

              {paymentStatus.status === "failed" ? (
                <p
                  role="alert"
                  className="mt-4 hidden border border-danger bg-surface px-3 py-2 text-xs leading-relaxed text-danger lg:block"
                >
                  {paymentStatus.message}
                </p>
              ) : null}

              <button
                type="button"
                data-pay-variant="desktop"
                onClick={handlePay}
                disabled={!canPay}
                aria-busy={paymentStatus.status === "processing"}
                aria-describedby="checkout-pay-hint-desktop"
                className="mt-4 hidden min-h-12 w-full items-center justify-center border border-ink bg-ink px-4 text-sm font-medium text-canvas transition-colors hover:bg-transparent hover:text-ink disabled:cursor-not-allowed disabled:border-line disabled:bg-transparent disabled:text-muted lg:inline-flex"
              >
                {payButtonLabel}
              </button>
              <p
                id="checkout-pay-hint-desktop"
                className="mt-2 hidden text-center text-xs leading-relaxed text-muted lg:block"
              >
                {payDisabledReason ?? "Demo payment — no real money is charged."}
              </p>
            </div>
          </aside>
        </div>
      </Container>

      {/* Mobile: total and pay action stay visible above the fixed footer. */}
      <div
        data-mobile-paybar="true"
        className="fixed inset-x-0 bottom-[calc(var(--footer-height)+env(safe-area-inset-bottom))] z-30 border-t border-line bg-canvas lg:hidden"
      >
        <Container className="py-3">
          {paymentStatus.status === "failed" ? (
            <p
              role="alert"
              className="mb-2 border border-danger bg-surface px-3 py-2 text-xs leading-relaxed text-danger"
            >
              {paymentStatus.message}
            </p>
          ) : null}
          <div className="flex items-center justify-between gap-4">
            <div className="shrink-0">
              <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted">
                Amount payable
              </p>
              <p className="font-display text-lg font-semibold">
                {formatINR(payable)}
              </p>
            </div>
            <button
              type="button"
              data-pay-variant="mobile"
              onClick={handlePay}
              disabled={!canPay}
              aria-busy={paymentStatus.status === "processing"}
              aria-describedby="checkout-pay-hint-mobile"
              className="inline-flex min-h-12 min-w-0 max-w-[16rem] flex-1 items-center justify-center border border-ink bg-ink px-4 text-center text-sm font-medium leading-snug text-canvas transition-colors hover:bg-transparent hover:text-ink disabled:cursor-not-allowed disabled:border-line disabled:bg-transparent disabled:text-muted"
            >
              {payButtonLabel}
            </button>
          </div>
          <p
            id="checkout-pay-hint-mobile"
            className="mt-1.5 text-[11px] leading-snug text-muted"
          >
            {payDisabledReason ?? "Demo checkout — no real payment is taken."}
          </p>
        </Container>
      </div>
    </>
  );
}
