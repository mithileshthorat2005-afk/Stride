"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { useEffect } from "react";

import {
  dismissBagFeedback,
  hydrateBagStore,
  useBagStore,
} from "@/store/bag-store";
import { hydrateOrderStore } from "@/store/order-store";

const FEEDBACK_TIMEOUT_MS = 6000;

/**
 * Bootstraps client-only persistence after hydration and hosts the single
 * global add-to-bag announcement. Keeping the live region mounted means screen
 * readers reliably announce each new message.
 */
export function BagRuntime() {
  const { feedback } = useBagStore();

  useEffect(() => {
    hydrateBagStore();
    hydrateOrderStore();
  }, []);

  useEffect(() => {
    if (!feedback) {
      return;
    }

    const timer = window.setTimeout(() => {
      dismissBagFeedback();
    }, FEEDBACK_TIMEOUT_MS);

    return () => window.clearTimeout(timer);
  }, [feedback]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--footer-height)+0.75rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-5"
    >
      {feedback ? (
        <div className="pointer-events-auto flex w-full max-w-md items-center gap-2 border border-ink bg-ink py-2 pl-4 pr-1 text-sm text-canvas shadow-sm">
          <p className="min-w-0 flex-1 leading-snug">{feedback.message}</p>
          <Link
            href="/bag"
            onClick={dismissBagFeedback}
            className="inline-flex min-h-11 shrink-0 items-center border-b border-canvas/70 px-1 text-xs font-medium hover:border-canvas"
          >
            View bag
          </Link>
          <button
            type="button"
            onClick={dismissBagFeedback}
            aria-label="Dismiss notification"
            className="grid h-11 w-11 shrink-0 place-items-center text-canvas/80 transition-colors hover:text-canvas"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
