"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { CouponNotice } from "@/components/bag/CouponNotice";
import { Container } from "@/components/layout/Container";
import { PageLoading } from "@/components/layout/PageLoading";
import { coupons } from "@/data/coupons";
import { products } from "@/data/products";
import { summarizeBag } from "@/lib/bag-pricing";
import {
  evaluateCoupon,
  formatCouponDiscount,
  formatCouponExpiry,
  getBestCoupon,
  getCouponIneligibilityMessage,
} from "@/lib/coupons";
import { formatINR } from "@/lib/currency";
import type { Coupon, CouponEvaluation } from "@/types/coupon";
import {
  applyBagCoupon,
  dismissCouponNotice,
  removeAppliedCoupon,
  useBagStore,
} from "@/store/bag-store";

interface CouponEntry {
  coupon: Coupon;
  evaluation: CouponEvaluation;
}

export function CouponsView() {
  const router = useRouter();
  const { hydrated, bag, couponNotice } = useBagStore();
  const [codeInput, setCodeInput] = useState("");
  const [entryError, setEntryError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  if (!hydrated) {
    return <PageLoading label="Loading coupons" />;
  }

  const now = new Date();
  const summary = summarizeBag(bag, products, coupons, now);
  const entries: CouponEntry[] = coupons.map((coupon) => ({
    coupon,
    evaluation: evaluateCoupon(coupon, summary.subtotal, now),
  }));
  const available = entries.filter((entry) => entry.evaluation.eligible);
  const unavailable = entries.filter((entry) => !entry.evaluation.eligible);
  const bestOffer = getBestCoupon(coupons, summary.subtotal, now);
  const appliedCouponCode =
    summary.coupon && summary.couponEvaluation?.eligible
      ? summary.coupon.code
      : null;
  const appliedDiscount = appliedCouponCode ? summary.couponDiscount : 0;
  const nextUnlock = unavailable
    .filter(
      (entry) =>
        !entry.evaluation.eligible && entry.evaluation.reason === "min-order",
    )
    .map((entry) =>
      entry.evaluation.eligible ? 0 : entry.evaluation.shortfall,
    )
    .sort((a, b) => a - b)[0];

  function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = applyBagCoupon(codeInput);
    if (!result.ok) {
      setEntryError(result.message);
      return;
    }

    setEntryError(null);
    router.push("/bag");
  }

  function handleApply(code: string) {
    const result = applyBagCoupon(code);
    if (!result.ok) {
      setPageError(result.message);
      return;
    }

    setPageError(null);
    router.push("/bag");
  }

  function renderCouponCard({ coupon, evaluation }: CouponEntry) {
    const isApplied = appliedCouponCode === coupon.code;
    const isBestOffer = bestOffer?.coupon.code === coupon.code;

    return (
      <li key={coupon.code} className="flex flex-col border border-line p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
              {coupon.title}
            </p>
            <h3 className="mt-1.5 font-display text-xl font-medium tracking-wide">
              {coupon.code}
            </h3>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <span className="border border-line px-2 py-1 text-xs font-medium text-ink">
              {formatCouponDiscount(coupon)}
            </span>
            {evaluation.eligible && isBestOffer ? (
              <span className="bg-success px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-canvas">
                Best offer
              </span>
            ) : null}
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-muted">
          {coupon.description}
        </p>
        <p className="mt-3 text-xs text-muted">
          Min. order {formatINR(coupon.minOrder)} ·{" "}
          {formatCouponExpiry(coupon.expiresAt)}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          {evaluation.eligible ? (
            isApplied ? (
              <p className="text-xs font-medium text-success">
                Applied to your bag — saving {formatINR(appliedDiscount)}
              </p>
            ) : (
              <p className="text-xs text-muted">
                You save {formatINR(evaluation.discount)}
              </p>
            )
          ) : (
            <p className="text-xs font-medium text-ink">
              {getCouponIneligibilityMessage(evaluation)}
            </p>
          )}

          {evaluation.eligible ? (
            isApplied ? (
              <Link
                href="/bag"
                className="inline-flex min-h-11 items-center text-xs font-medium underline decoration-line underline-offset-4 hover:decoration-ink"
              >
                View bag
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => handleApply(coupon.code)}
                className="inline-flex min-h-11 shrink-0 items-center justify-center border border-ink bg-ink px-5 text-xs font-medium text-canvas transition-colors hover:bg-transparent hover:text-ink"
              >
                Apply coupon
              </button>
            )
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex min-h-11 shrink-0 cursor-not-allowed items-center justify-center border border-line px-4 text-xs font-medium text-muted"
            >
              Not eligible
            </button>
          )}
        </div>
      </li>
    );
  }

  return (
    <Container className="py-10 md:py-14">
      <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted">
        Offers / 001
      </p>
      <div className="mt-2 flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-8">
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Coupons &amp; offers
        </h1>
        <p className="max-w-md text-sm text-muted">
          {summary.count > 0
            ? `Your bag has ${summary.count} ${summary.count === 1 ? "item" : "items"} worth ${formatINR(summary.subtotal)} before discounts.`
            : "Add a pair to your bag to unlock member offers."}
        </p>
      </div>

      {couponNotice ? (
        <div className="mt-6">
          <CouponNotice message={couponNotice} onDismiss={dismissCouponNotice} />
        </div>
      ) : null}

      {appliedCouponCode ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-line bg-surface px-4 py-3">
          <p className="text-sm">
            <span className="font-medium">{appliedCouponCode}</span> is applied —
            you save <span className="font-medium">{formatINR(appliedDiscount)}</span>.
          </p>
          <div className="flex items-center gap-4">
            <Link
              href="/bag"
              className="inline-flex min-h-11 items-center text-xs font-medium underline decoration-line underline-offset-4 hover:decoration-ink"
            >
              View bag
            </Link>
            <button
              type="button"
              onClick={removeAppliedCoupon}
              className="inline-flex min-h-11 items-center px-1 text-xs text-muted underline decoration-line underline-offset-4 transition-colors hover:text-ink hover:decoration-ink"
            >
              Remove
            </button>
          </div>
        </div>
      ) : null}

      <form
        onSubmit={handleManualSubmit}
        noValidate
        className="mt-6 border border-line p-5 sm:p-6"
      >
        <label
          htmlFor="coupon-code"
          className="font-display text-base font-medium"
        >
          Have a coupon code?
        </label>
        <p id="coupon-code-hint" className="mt-1 text-xs text-muted">
          Codes are not case-sensitive. Only one coupon can be applied at a time.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            id="coupon-code"
            name="coupon-code"
            type="text"
            value={codeInput}
            onChange={(event) => {
              setCodeInput(event.target.value.toUpperCase());
              if (entryError) {
                setEntryError(null);
              }
            }}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={entryError ? true : undefined}
            aria-describedby={
              entryError
                ? "coupon-code-hint coupon-code-error"
                : "coupon-code-hint"
            }
            placeholder="e.g. MOVE15"
            className="h-12 w-full border border-line bg-transparent px-3 text-sm tracking-wide placeholder:text-muted focus:border-ink sm:max-w-xs"
          />
          <button
            type="submit"
            className="inline-flex min-h-12 items-center justify-center border border-ink bg-ink px-6 text-sm font-medium text-canvas transition-colors hover:bg-transparent hover:text-ink"
          >
            Apply code
          </button>
        </div>
        {entryError ? (
          <p
            id="coupon-code-error"
            role="alert"
            className="mt-2 text-xs text-danger"
          >
            {entryError}
          </p>
        ) : null}
      </form>

      {pageError ? (
        <p
          role="alert"
          className="mt-6 border border-line px-4 py-3 text-sm text-danger"
        >
          {pageError}
        </p>
      ) : null}

      <section aria-labelledby="available-coupons-heading" className="mt-10">
        <div className="flex items-baseline justify-between gap-4">
          <h2
            id="available-coupons-heading"
            className="font-display text-xl font-medium"
          >
            Available for your bag
          </h2>
          <p className="text-xs text-muted">
            {available.length} {available.length === 1 ? "offer" : "offers"}
          </p>
        </div>

        {available.length > 0 ? (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {available.map(renderCouponCard)}
          </ul>
        ) : (
          <p className="mt-4 border border-line px-5 py-6 text-sm text-muted">
            No offers are available for your bag yet.{" "}
            {summary.count === 0
              ? "Add items to your bag to use a coupon."
              : nextUnlock !== undefined
                ? `Add ${formatINR(nextUnlock)} more to unlock your first offer.`
                : "Check back soon for new offers."}
          </p>
        )}
      </section>

      <section aria-labelledby="unavailable-coupons-heading" className="mt-10">
        <div className="flex items-baseline justify-between gap-4">
          <h2
            id="unavailable-coupons-heading"
            className="font-display text-xl font-medium"
          >
            Unavailable
          </h2>
          <p className="text-xs text-muted">
            {unavailable.length}{" "}
            {unavailable.length === 1 ? "offer" : "offers"}
          </p>
        </div>

        {unavailable.length > 0 ? (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {unavailable.map(renderCouponCard)}
          </ul>
        ) : (
          <p className="mt-4 border border-line px-5 py-6 text-sm text-muted">
            Every coupon is currently available for your bag.
          </p>
        )}
      </section>

      <div className="mt-10">
        <Link
          href="/bag"
          className="inline-flex min-h-11 items-center text-sm text-muted underline decoration-line underline-offset-4 transition-colors hover:text-ink hover:decoration-ink"
        >
          Back to bag
        </Link>
      </div>
    </Container>
  );
}
