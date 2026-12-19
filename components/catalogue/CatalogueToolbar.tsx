import { ChevronDown } from "lucide-react";

import { Container } from "@/components/layout/Container";
import {
  CATEGORY_FILTERS,
  SORT_OPTIONS,
  type CategoryFilter,
  type SortOption,
} from "@/lib/catalogue";

interface CatalogueToolbarProps {
  productCount: number;
  selectedCategory: CategoryFilter;
  onCategoryChange: (category: CategoryFilter) => void;
  selectedSort: SortOption;
  onSortChange: (sort: SortOption) => void;
}

export function CatalogueToolbar({
  productCount,
  selectedCategory,
  onCategoryChange,
  selectedSort,
  onSortChange,
}: CatalogueToolbarProps) {
  return (
    <div id="catalogue" className="border-y border-line">
      <Container>
        <div className="flex flex-col gap-3 py-3.5 md:flex-row md:items-center md:justify-between">
          <nav aria-label="Filter by category" className="-mx-1 overflow-x-auto">
            <ul className="flex items-center gap-1">
              {CATEGORY_FILTERS.map(({ value, label }) => {
                const isActive = value === selectedCategory;

                return (
                  <li key={value}>
                    <button
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => onCategoryChange(value)}
                      className={`whitespace-nowrap border-b-2 px-2.5 py-1.5 text-xs transition-colors sm:px-3 sm:text-sm ${
                        isActive
                          ? "border-ink text-ink"
                          : "border-transparent text-muted hover:text-ink"
                      }`}
                    >
                      {label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex items-center justify-between gap-6 md:justify-end">
            <p aria-live="polite" className="text-xs text-muted">
              <span className="text-ink">{productCount}</span> products
            </p>

            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="catalogue-sort" className="text-muted">
                Sort
              </label>
              <div className="relative">
                <select
                  id="catalogue-sort"
                  value={selectedSort}
                  onChange={(event) => {
                    const nextSort = SORT_OPTIONS.find(
                      (option) => option.value === event.target.value,
                    );
                    if (nextSort) {
                      onSortChange(nextSort.value);
                    }
                  }}
                  className="cursor-pointer appearance-none bg-transparent py-1 pr-5 text-xs text-ink"
                >
                  {SORT_OPTIONS.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
                />
              </div>
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}
