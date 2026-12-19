"use client";

import Image from "next/image";
import { X } from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent } from "react";

import { formatINR } from "@/lib/currency";
import type { Product, ProductVariant } from "@/types/product";

export function ProductVariantSelector({ product }: { product: Product }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    null,
  );
  const [confirmation, setConfirmation] = useState<string | null>(null);

  /**
   * Validity is always derived from the product's variants, never from a
   * separate boolean, so stale or unavailable selections cannot be submitted.
   */
  const selectedVariant =
    product.variants.find(
      (variant) => variant.id === selectedVariantId && variant.inStock,
    ) ?? null;

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const { body } = document;
    const previousOverflow = body.style.overflow;
    const previousPaddingRight = body.style.paddingRight;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }

    return () => {
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPaddingRight;
    };
  }, [isOpen]);

  function openSelector() {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) {
      return;
    }

    // Each card owns a selector, so close any other open one to keep a single
    // panel active. Its own close handler resets that product's selection.
    document
      .querySelectorAll<HTMLDialogElement>("dialog[data-variant-selector][open]")
      .forEach((openDialog) => openDialog.close());

    setSelectedVariantId(null);
    setConfirmation(null);
    dialog.showModal();
    setIsOpen(true);
  }

  function closeSelector() {
    dialogRef.current?.close();
  }

  function handleDialogClose() {
    setIsOpen(false);
    setSelectedVariantId(null);
    setConfirmation(null);
  }

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      closeSelector();
    }
  }

  function handleSelectVariant(variant: ProductVariant) {
    if (!variant.inStock) {
      return;
    }

    setSelectedVariantId(variant.id);
    setConfirmation(null);
  }

  function handleAddToBag() {
    // Re-validate here rather than relying on the disabled button alone.
    if (!selectedVariant) {
      return;
    }

    // Submission boundary: a future bag action only needs to replace this
    // development confirmation with the real bag update.
    setConfirmation(
      `Development preview: UK ${selectedVariant.size} would be added to the bag. Bag state is not implemented yet.`,
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={openSelector}
        aria-haspopup="dialog"
        aria-label={`Select size for ${product.brand} ${product.name}`}
        className="w-full border border-line py-2.5 text-[11px] font-medium tracking-wide transition-colors hover:border-ink hover:bg-ink hover:text-canvas sm:text-xs"
      >
        Select size
      </button>

      <dialog
        ref={dialogRef}
        data-variant-selector="true"
        aria-labelledby={`variant-selector-title-${product.id}`}
        onClose={handleDialogClose}
        onClick={handleBackdropClick}
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[90dvh] w-full max-w-none border-0 bg-canvas p-0 text-ink backdrop:bg-ink/30 md:inset-0 md:m-auto md:max-h-[85vh] md:max-w-[34rem]"
      >
        <div className="flex max-h-[90dvh] flex-col md:max-h-[85vh]">
          <div className="flex items-start justify-between gap-4 px-5 pt-5">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
                {product.brand}
              </p>
              <h2
                id={`variant-selector-title-${product.id}`}
                className="mt-1 font-display text-xl font-medium leading-tight sm:text-2xl"
              >
                {product.name}
              </h2>
              <p className="mt-1.5 text-sm font-semibold">
                {formatINR(product.price)}
              </p>
            </div>

            <button
              type="button"
              onClick={closeSelector}
              aria-label="Close size selector"
              className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center text-muted transition-colors hover:text-ink"
            >
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>

          <div className="overflow-y-auto px-5 pb-5">
            <div className="relative mt-4 aspect-[16/9] overflow-hidden bg-surface md:aspect-[4/3]">
              <Image
                src={product.image}
                alt={product.imageAlt}
                fill
                sizes="(min-width: 768px) 34rem, 100vw"
                unoptimized
                className="object-contain p-3 sm:p-6"
              />
            </div>

            <fieldset className="mt-6">
              <legend className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
                Select UK size
              </legend>
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {product.variants.map((variant) => {
                  const isSelected = variant.id === selectedVariantId;

                  return (
                    <button
                      key={variant.id}
                      type="button"
                      data-variant-id={variant.id}
                      disabled={!variant.inStock}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectVariant(variant)}
                      className={`min-h-11 border px-2 text-sm transition-colors ${
                        isSelected
                          ? "border-ink bg-ink text-canvas"
                          : variant.inStock
                            ? "border-line text-ink hover:border-ink"
                            : "cursor-not-allowed border-line/70 text-muted line-through opacity-60"
                      }`}
                    >
                      UK {variant.size}
                      {variant.inStock ? null : (
                        <span className="sr-only"> (unavailable)</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <div className="border-t border-line px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 md:pb-5">
            {confirmation ? (
              <p
                role="status"
                className="mb-3 text-xs leading-relaxed text-success"
              >
                {confirmation}
              </p>
            ) : null}

            <button
              type="button"
              onClick={handleAddToBag}
              disabled={!selectedVariant}
              className="min-h-12 w-full border border-ink bg-ink px-4 text-sm font-medium text-canvas transition-colors hover:bg-transparent hover:text-ink disabled:cursor-not-allowed disabled:border-line disabled:bg-transparent disabled:text-muted"
            >
              Add to bag · {formatINR(product.price)}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
