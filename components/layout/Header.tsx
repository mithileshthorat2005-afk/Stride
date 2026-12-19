import Link from "next/link";
import { ShoppingBag } from "lucide-react";

import { Container } from "./Container";

const NAV_ITEMS = [
  { label: "Shop all", href: "#catalogue" },
  { label: "The collection", href: "#collection" },
] as const;

/** Bag is intentionally empty until the bag phase. */
const BAG_ITEM_COUNT = 0;

export function Header() {
  return (
    <header className="border-b border-line">
      <Container>
        <div className="grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4 md:h-20">
          <Link
            href="/"
            className="justify-self-start font-display text-xl font-bold tracking-tight md:text-2xl"
          >
            STRIDE.
          </Link>

          <nav aria-label="Collection" className="hidden md:block">
            <ul className="flex items-center gap-10">
              {NAV_ITEMS.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="text-sm text-muted transition-colors hover:text-ink"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <button
            type="button"
            aria-label={`Shopping bag, ${BAG_ITEM_COUNT} items`}
            className="justify-self-end rounded-full p-2 transition-colors hover:bg-surface"
          >
            <span className="flex items-center gap-1.5">
              <ShoppingBag aria-hidden="true" className="h-5 w-5" strokeWidth={1.6} />
              <span
                aria-hidden="true"
                className="min-w-5 rounded-full border border-line px-1 text-center text-[10px] font-medium leading-4"
              >
                {BAG_ITEM_COUNT}
              </span>
            </span>
          </button>
        </div>
      </Container>
    </header>
  );
}
