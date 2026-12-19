import Link from "next/link";

import { Container } from "./Container";
import { BagLink } from "./BagLink";

const NAV_ITEMS = [
  { label: "Shop all", href: "/#catalogue" },
  { label: "The collection", href: "/#collection" },
  { label: "Offers", href: "/coupons" },
] as const;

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

          <nav aria-label="Primary" className="hidden md:block">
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

          <BagLink />
        </div>
      </Container>
    </header>
  );
}
