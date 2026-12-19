"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useState } from "react";

import { BagVariantDialog } from "@/components/bag/BagVariantDialog";
import { CouponNotice } from "@/components/bag/CouponNotice";
import { Container } from "@/components/layout/Container";
import { PageLoading } from "@/components/layout/PageLoading";
import { PriceBreakdown } from "@/components/pricing/PriceBreakdown";
import { coupons } from "@/data/coupons";
import { products } from "@/data/products";
import { MAX_LINE_QUANTITY } from "@/lib/bag";
import { summarizeBag } from "@/lib/bag-pricing";
import { formatINR } from "@/lib/currency";
import { FREE_DELIVERY_THRESHOLD } from "@/lib/pricing";
import {
  changeBagItemVariant,
  decrementBagItem,
  dismissCouponNotice,
  incrementBagItem,
  removeAppliedCoupon,
  removeFromBag,
  useBagStore,
} from "@/store/bag-store";

interface ChangeTarget {
  productId: string;
  variantId: string;
}

export function BagView() {
  const { hydrated, bag, couponNotice } = useBagStore();
  const [changeTarget, setChangeTarget] = useState<ChangeTarget | null>(null);

  if (!hydrated) {
    return <PageLoading label="Loading your bag" />;
  }

  const summary = summarizeBag(bag, products, coupons);

  if (summary.lines.length === 0) {
    return (
      <Container className="py-12 md:py-20">
        <div className="mx-auto flex max-w-lg flex-col items-center border border-line px-6 py-16 text-center">
          <ShoppingBag
            aria-hidden="true"
            className="h-7 w-7 text-muted"
            strokeWidth={1.5}
          />
          <h1 className="mt-5 font-display text-3xl font-medium tracking-tight sm:text-4xl">
            Your bag is empty
          </h1>
          <p className="mt-3 text-sm text-muted">
            Your next pair is waiting in the collection.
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

  const targetLine = changeTarget
    ? (summary.lines.find(
        (line) =>
          line.item.productId === changeTarget.productId &&
          line.item.variantId === changeTarget.variantId,
      ) ?? null)
    : null;
  const deliveryTarget = FREE_DELIVERY_THRESHOLD + 1;
  const progressPercent = Math.min(
    100,
    Math.round((summary.subtotal / deliveryTarget) * 100),
  );
  const couponIsApplied =
    summary.coupon !== null && summary.couponEvaluation?.eligible === true;

  return (
    <Container className="py-10 md:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted">
            Your selection
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight sm:text-4xl">
            Your bag
          </h1>
        </div>
        <p className="text-sm text-muted">
          {summary.count} {summary.count === 1 ? "item" : "items"}
        </p>
      </div>

      {couponNotice ? (
        <div className="mt-6">
          <CouponNotice message={couponNotice} onDismiss={dismissCouponNotice} />
        </div>
      ) : null}

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
        <section aria-labelledby="bag-items-heading" className="min-w-0">
          <h2 id="bag-items-heading" className="sr-only">
            Items in your bag
          </h2>
          <ul className="border-t border-line">
            {summary.lines.map((line) => {
              const product = line.product;
              const variant = line.variant;
              const quantity = line.item.quantity;

              return (
                <li
                  key={`${line.item.productId}:${line.item.variantId}`}
                  className="flex gap-4 border-b border-line py-5 sm:gap-6 sm:py-6"
                >
                  <div className="relative aspect-square w-24 shrink-0 self-start overflow-hidden bg-surface sm:w-32">
                    <Image
                      src={product.image}
                      alt={product.imageAlt}
                      fill
                      sizes="(min-width: 640px) 8rem, 6rem"
                      unoptimized
                      className="object-contain p-2"
                    />
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted sm:text-[11px]">
                          {product.brand}
                        </p>
                        <h3 className="mt-0.5 font-display text-base font-medium leading-snug sm:text-lg">
                          {product.name}
                        </h3>
                        <p className="mt-1 text-xs text-muted">
                          UK {variant.size} · {line.discountPercent}% off
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          removeFromBag(line.item.productId, line.item.variantId)
                        }
                        aria-label={`Remove ${product.name} UK ${variant.size} from bag`}
                        className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center text-muted transition-colors hover:text-ink sm:-mr-3 sm:-mt-3"
                      >
                        <Trash2
                          aria-hidden="true"
                          className="h-4 w-4"
                          strokeWidth={1.6}
                        />
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-end justify-between gap-3 sm:mt-auto sm:pt-4">
                      <div className="flex items-center border border-line">
                        <button
                          type="button"
                          onClick={() =>
                            decrementBagItem(
                              line.item.productId,
                              line.item.variantId,
                            )
                          }
                          disabled={quantity <= 1}
                          aria-label={`Decrease quantity of ${product.name} UK ${variant.size}`}
                          className="grid h-11 w-11 place-items-center text-ink transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:text-muted/50 disabled:hover:bg-transparent"
                        >
                          <Minus aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                        <span
                          className="min-w-8 text-center text-sm font-medium"
                          aria-label={`Quantity: ${quantity}`}
                        >
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            incrementBagItem(
                              line.item.productId,
                              line.item.variantId,
                            )
                          }
                          disabled={quantity >= MAX_LINE_QUANTITY}
                          aria-label={`Increase quantity of ${product.name} UK ${variant.size}`}
                          className="grid h-11 w-11 place-items-center text-ink transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:text-muted/50 disabled:hover:bg-transparent"
                        >
                          <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="text-right">
                        <p className="text-sm font-semibold sm:text-base">
                          {formatINR(line.lineTotal)}
                        </p>
                        <p className="text-xs text-muted">
                          <span className="line-through">
                            {formatINR(product.mrp * quantity)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() =>
                          setChangeTarget({
                            productId: line.item.productId,
                            variantId: line.item.variantId,
                          })
                        }
                        className="inline-flex min-h-11 items-center text-xs font-medium underline decoration-line underline-offset-4 transition-colors hover:decoration-ink"
                      >
                        Change size
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="mt-5">
            <Link
              href="/#catalogue"
              className="inline-flex min-h-11 items-center text-sm text-muted underline decoration-line underline-offset-4 transition-colors hover:text-ink hover:decoration-ink"
            >
              Continue shopping
            </Link>
          </div>
        </section>

        <aside
          aria-labelledby="bag-summary-heading"
          className="lg:sticky lg:top-6 lg:self-start"
        >
          <div className="border border-line p-5 sm:p-6">
            <h2
              id="bag-summary-heading"
              className="font-display text-lg font-medium"
            >
              Order summary
            </h2>

            <div className="mt-4">
              <PriceBreakdown
                pricing={summary.pricing}
                couponCode={couponIsApplied ? summary.coupon?.code : null}
              />
            </div>

            {summary.pricing.freeDeliveryShortfall > 0 ? (
              <div className="mt-4 border-t border-line pt-4">
                <p className="text-xs text-muted">
                  Add{" "}
                  <span className="font-medium text-ink">
                    {formatINR(summary.pricing.freeDeliveryShortfall)}
                  </span>{" "}
                  more for free delivery.
                </p>
                <div aria-hidden="true" className="mt-2 h-1 w-full bg-surface">
                  <div
                    className="h-full bg-success"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="mt-4 border-t border-line pt-4 text-xs text-success">
                Free delivery unlocked.
              </p>
            )}

            <div className="mt-4 border-t border-line pt-2 text-sm">
              {couponIsApplied && summary.coupon ? (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs">
                    <span className="text-muted">Coupon</span>{" "}
                    <span className="ml-1 inline-block border border-line px-1.5 py-0.5 font-medium tracking-wide">
                      {summary.coupon.code}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={removeAppliedCoupon}
                    className="inline-flex min-h-11 items-center px-1 text-xs text-muted underline decoration-line underline-offset-4 transition-colors hover:text-ink hover:decoration-ink"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <Link
                  href="/coupons"
                  className="inline-flex min-h-11 items-center text-xs font-medium underline decoration-line underline-offset-4 transition-colors hover:decoration-ink"
                >
                  {summary.coupon ? "Choose another coupon" : "Apply a coupon"}
                </Link>
              )}
            </div>

            <Link
              href="/checkout"
              className="mt-4 inline-flex min-h-12 w-full items-center justify-center border border-ink bg-ink px-4 text-sm font-medium text-canvas transition-colors hover:bg-transparent hover:text-ink"
            >
              Proceed to checkout
            </Link>
            <p className="mt-3 text-center text-xs text-muted">
              Demo checkout — no real payment is taken.
            </p>
          </div>
        </aside>
      </div>

      {targetLine && changeTarget ? (
        <BagVariantDialog
          product={targetLine.product}
          currentVariantId={changeTarget.variantId}
          onSelectVariant={(toVariantId) => {
            const result = changeBagItemVariant(
              changeTarget.productId,
              changeTarget.variantId,
              toVariantId,
            );
            if (result.ok) {
              setChangeTarget(null);
            }
            return result;
          }}
          onClose={() => setChangeTarget(null)}
        />
      ) : null}
    </Container>
  );
}
