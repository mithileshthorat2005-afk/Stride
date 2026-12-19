import { describe, expect, it } from "vitest";

import { getCatalogueProducts } from "@/lib/catalogue";
import type { Product, ProductCategory } from "@/types/product";

function makeProduct(
  id: string,
  category: ProductCategory,
  price: number,
  mrp: number,
): Product {
  return {
    id,
    brand: "Test",
    name: `Test ${id}`,
    category,
    price,
    mrp,
    image: `/images/products/${id}.svg`,
    imageAlt: `Test ${id}`,
    variants: [{ id: `${id}-uk-8`, size: 8, inStock: true }],
  };
}

/**
 * a: Running  2000/2500 (20%)
 * b: Casual   1000/1250 (20%)
 * c: Training 3000/4000 (25%)
 * d: Running  1000/2000 (50%)
 * e: Casual   5000/10000 (50%)
 */
const catalogue: readonly Product[] = [
  makeProduct("a", "Running", 2000, 2500),
  makeProduct("b", "Casual", 1000, 1250),
  makeProduct("c", "Training", 3000, 4000),
  makeProduct("d", "Running", 1000, 2000),
  makeProduct("e", "Casual", 5000, 10000),
];

const ids = (products: readonly Product[]) => products.map((product) => product.id);

describe("getCatalogueProducts", () => {
  it("returns all products in featured order by default", () => {
    expect(ids(getCatalogueProducts(catalogue, "All", "featured"))).toEqual([
      "a",
      "b",
      "c",
      "d",
      "e",
    ]);
  });

  it("filters each category while preserving dataset order", () => {
    expect(ids(getCatalogueProducts(catalogue, "Running", "featured"))).toEqual([
      "a",
      "d",
    ]);
    expect(ids(getCatalogueProducts(catalogue, "Casual", "featured"))).toEqual([
      "b",
      "e",
    ]);
    expect(
      ids(getCatalogueProducts(catalogue, "Training", "featured")),
    ).toEqual(["c"]);
  });

  it("sorts by ascending price", () => {
    const result = getCatalogueProducts(catalogue, "All", "price-asc");

    expect(ids(result)).toEqual(["b", "d", "a", "c", "e"]);
    expect(result.map((product) => product.price)).toEqual([
      1000, 1000, 2000, 3000, 5000,
    ]);
  });

  it("sorts by descending price", () => {
    const result = getCatalogueProducts(catalogue, "All", "price-desc");

    expect(ids(result)).toEqual(["e", "c", "a", "b", "d"]);
    expect(result.map((product) => product.price)).toEqual([
      5000, 3000, 2000, 1000, 1000,
    ]);
  });

  it("sorts by highest discount using the shared discount utility", () => {
    const result = getCatalogueProducts(catalogue, "All", "discount-desc");

    expect(ids(result)).toEqual(["d", "e", "c", "a", "b"]);
    expect(
      result.map((product) =>
        Math.round(((product.mrp - product.price) / product.mrp) * 100),
      ),
    ).toEqual([50, 50, 25, 20, 20]);
  });

  it("combines category filtering with sorting", () => {
    expect(ids(getCatalogueProducts(catalogue, "Casual", "price-asc"))).toEqual([
      "b",
      "e",
    ]);
    expect(
      ids(getCatalogueProducts(catalogue, "Running", "discount-desc")),
    ).toEqual(["d", "a"]);
  });

  it("returns an empty array for an empty input", () => {
    expect(getCatalogueProducts([], "All", "featured")).toEqual([]);
  });

  it("returns an empty array when no product matches the category", () => {
    const runningOnly = [makeProduct("x", "Running", 1000, 1500)];

    expect(getCatalogueProducts(runningOnly, "Casual", "featured")).toEqual([]);
  });

  it("keeps original relative order for equal prices", () => {
    const ascending = ids(getCatalogueProducts(catalogue, "All", "price-asc"));
    const descending = ids(getCatalogueProducts(catalogue, "All", "price-desc"));

    expect(ascending.indexOf("b")).toBeLessThan(ascending.indexOf("d"));
    expect(descending.indexOf("b")).toBeLessThan(descending.indexOf("d"));
  });

  it("keeps original relative order for equal discounts", () => {
    const result = ids(getCatalogueProducts(catalogue, "All", "discount-desc"));

    expect(result.indexOf("d")).toBeLessThan(result.indexOf("e"));
    expect(result.indexOf("a")).toBeLessThan(result.indexOf("b"));
  });

  it("restores the original order when returning to featured", () => {
    expect(ids(getCatalogueProducts(catalogue, "All", "price-desc"))).not.toEqual(
      ids(catalogue),
    );
    expect(ids(getCatalogueProducts(catalogue, "All", "featured"))).toEqual(
      ids(catalogue),
    );
    expect(ids(getCatalogueProducts(catalogue, "Casual", "featured"))).toEqual([
      "b",
      "e",
    ]);
  });

  it("does not mutate the original product array", () => {
    const originalIds = ids(catalogue);
    const originalPrices = catalogue.map((product) => product.price);
    const result = getCatalogueProducts(catalogue, "All", "price-desc");

    expect(result).not.toBe(catalogue);
    expect(ids(catalogue)).toEqual(originalIds);
    expect(catalogue.map((product) => product.price)).toEqual(originalPrices);
  });

  it("returns a product count matching the filtered result", () => {
    for (const category of ["All", "Running", "Casual", "Training"] as const) {
      const expectedCount =
        category === "All"
          ? catalogue.length
          : catalogue.filter((product) => product.category === category).length;

      for (const sort of [
        "featured",
        "price-asc",
        "price-desc",
        "discount-desc",
      ] as const) {
        expect(getCatalogueProducts(catalogue, category, sort)).toHaveLength(
          expectedCount,
        );
      }
    }
  });
});
