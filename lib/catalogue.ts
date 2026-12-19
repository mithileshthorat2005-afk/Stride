import { calculateDiscountPercent } from "@/lib/pricing";
import type { Product, ProductCategory } from "@/types/product";

/**
 * "All" is the sentinel for no category filter; every other value is a real
 * product category, so the UI never compares arbitrary display strings.
 */
export type CategoryFilter = "All" | ProductCategory;

export const CATEGORY_FILTERS: readonly {
  value: CategoryFilter;
  label: string;
}[] = [
  { value: "All", label: "All sneakers" },
  { value: "Running", label: "Running" },
  { value: "Casual", label: "Casual" },
  { value: "Training", label: "Training" },
];

export type SortOption =
  | "featured"
  | "price-asc"
  | "price-desc"
  | "discount-desc";

export const SORT_OPTIONS: readonly { value: SortOption; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: Low to high" },
  { value: "price-desc", label: "Price: High to low" },
  { value: "discount-desc", label: "Highest discount" },
];

/**
 * Stable sort: the original index breaks ties, so equal prices or discounts
 * keep their dataset order regardless of the JavaScript engine.
 */
function stableSort<T>(
  items: readonly T[],
  compare: (a: T, b: T) => number,
): T[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => compare(a.item, b.item) || a.index - b.index)
    .map(({ item }) => item);
}

/**
 * Pure catalogue transformation. Returns a new array and never mutates the
 * input collection.
 */
export function getCatalogueProducts(
  products: readonly Product[],
  category: CategoryFilter,
  sort: SortOption,
): Product[] {
  const filtered =
    category === "All"
      ? [...products]
      : products.filter((product) => product.category === category);

  switch (sort) {
    case "featured":
      return filtered;
    case "price-asc":
      return stableSort(filtered, (a, b) => a.price - b.price);
    case "price-desc":
      return stableSort(filtered, (a, b) => b.price - a.price);
    case "discount-desc":
      return stableSort(
        filtered,
        (a, b) =>
          calculateDiscountPercent(b.price, b.mrp) -
          calculateDiscountPercent(a.price, a.mrp),
      );
    default: {
      const unreachable: never = sort;
      return unreachable;
    }
  }
}
