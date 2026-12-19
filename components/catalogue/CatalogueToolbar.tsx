import { ChevronDown } from "lucide-react";

import { Container } from "@/components/layout/Container";

const CATEGORIES = ["All sneakers", "Running", "Casual", "Training"] as const;

/**
 * Visual placeholder: the controls render the final structure but filtering
 * and sorting are deliberately not wired up yet.
 */
export function CatalogueToolbar({ productCount }: { productCount: number }) {
  return (
    <div id="catalogue" className="border-y border-line">
      <Container>
        <div className="flex flex-col gap-3 py-3.5 md:flex-row md:items-center md:justify-between">
          <nav aria-label="Filter by category" className="-mx-1 overflow-x-auto">
            <ul className="flex items-center gap-1">
              {CATEGORIES.map((category, index) => (
                <li key={category}>
                  <button
                    type="button"
                    aria-pressed={index === 0}
                    className={`whitespace-nowrap border-b-2 px-2.5 py-1.5 text-xs transition-colors sm:px-3 sm:text-sm ${
                      index === 0
                        ? "border-ink text-ink"
                        : "border-transparent text-muted hover:text-ink"
                    }`}
                  >
                    {category}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center justify-between gap-6 md:justify-end">
            <p className="text-xs text-muted">
              <span className="text-ink">{productCount}</span> products
            </p>
            <button
              type="button"
              aria-label="Sort products, currently featured"
              className="flex items-center gap-2 text-xs text-ink"
            >
              <span className="text-muted">Sort</span>
              <span>Featured</span>
              <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </Container>
    </div>
  );
}
