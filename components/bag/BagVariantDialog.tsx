"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { trapTabKeyWithin } from "@/components/ui/dialogFocus";
import { useBodyScrollLock } from "@/components/ui/useBodyScrollLock";
import type { BagActionResult } from "@/store/bag-store";
import type { Product } from "@/types/product";

interface BagVariantDialogProps {
  product: Product;
  currentVariantId: string;
  onSelectVariant: (toVariantId: string) => BagActionResult;
  onClose: () => void;
}

/**
 * Native modal dialog for changing the size of a bag line. Changing to a size
 * that already has a line merges the quantities in the bag store.
 */
export function BagVariantDialog({
  product,
  currentVariantId,
  onSelectVariant,
  onClose,
}: BagVariantDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const titleId = `bag-variant-title-${product.id}`;

  useBodyScrollLock(true);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onKeyDown={trapTabKeyWithin}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[90dvh] w-full max-w-none border-0 bg-canvas p-0 text-ink backdrop:bg-ink/30 md:inset-0 md:m-auto md:max-h-[85vh] md:max-w-md"
    >
      <div className="flex max-h-[90dvh] flex-col md:max-h-[85vh]">
        <div className="flex items-start justify-between gap-4 px-5 pb-2 pt-5">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
              {product.brand}
            </p>
            <h2 id={titleId} className="mt-1 font-display text-xl font-medium leading-tight">
              Change size · {product.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close size selector"
            className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center text-muted transition-colors hover:text-ink"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 pb-5 pt-2">
          <p className="text-xs leading-relaxed text-muted">
            Choose a new UK size. Unavailable sizes are disabled; a size already
            in your bag is merged with this line, up to 10 pairs.
          </p>

          <fieldset className="mt-4">
            <legend className="sr-only">Select UK size</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {product.variants.map((variant) => {
                const isCurrent = variant.id === currentVariantId;

                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={!variant.inStock}
                    aria-pressed={isCurrent}
                    onClick={() => {
                      if (isCurrent || !variant.inStock) {
                        return;
                      }

                      const result = onSelectVariant(variant.id);
                      if (!result.ok) {
                        setErrorMessage(result.message);
                      }
                    }}
                    className={`min-h-11 border px-2 text-sm transition-colors ${
                      isCurrent
                        ? "border-ink bg-ink text-canvas"
                        : variant.inStock
                          ? "border-line text-ink hover:border-ink"
                          : "cursor-not-allowed border-line/70 text-muted line-through opacity-60"
                    }`}
                  >
                    UK {variant.size}
                    {isCurrent ? <span className="sr-only"> (current)</span> : null}
                    {!variant.inStock ? (
                      <span className="sr-only"> (unavailable)</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {errorMessage ? (
            <p role="alert" className="mt-4 text-xs leading-relaxed text-danger">
              {errorMessage}
            </p>
          ) : null}
        </div>
      </div>
    </dialog>
  );
}
