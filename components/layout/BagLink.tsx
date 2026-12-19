"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";

import { getBagItemCount } from "@/lib/bag";
import { useBagStore } from "@/store/bag-store";

/**
 * Header bag link with the live total quantity. It reads from the bag store
 * directly so the header stays a server component around this small island.
 */
export function BagLink() {
  const { bag, hydrated } = useBagStore();
  const count = hydrated ? getBagItemCount(bag.items) : 0;
  const label = hydrated
    ? `Shopping bag, ${count} ${count === 1 ? "item" : "items"}`
    : "Shopping bag";

  return (
    <Link
      href="/bag"
      aria-label={label}
      className="relative grid h-11 w-11 place-items-center justify-self-end rounded-full transition-colors hover:bg-surface"
    >
      <ShoppingBag aria-hidden="true" className="h-5 w-5" strokeWidth={1.6} />
      <span
        aria-hidden="true"
        className="absolute right-0.5 top-0.5 min-w-[1.125rem] rounded-full border border-line bg-canvas px-1 text-center text-[10px] font-medium leading-4"
      >
        {count}
      </span>
    </Link>
  );
}
