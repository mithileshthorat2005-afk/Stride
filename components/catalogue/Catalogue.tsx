"use client";

import { useState } from "react";

import { CatalogueEmptyState } from "./CatalogueEmptyState";
import { CatalogueToolbar } from "./CatalogueToolbar";
import { ProductGrid } from "./ProductGrid";
import { Container } from "@/components/layout/Container";
import {
  getCatalogueProducts,
  type CategoryFilter,
  type SortOption,
} from "@/lib/catalogue";
import type { Product } from "@/types/product";

/**
 * Smallest client boundary that coordinates the toolbar and grid. It owns only
 * the two user choices; products, count and empty state are derived on render.
 */
export function Catalogue({ products }: { products: readonly Product[] }) {
  const [category, setCategory] = useState<CategoryFilter>("All");
  const [sort, setSort] = useState<SortOption>("featured");

  const visibleProducts = getCatalogueProducts(products, category, sort);

  return (
    <>
      <CatalogueToolbar
        productCount={visibleProducts.length}
        selectedCategory={category}
        onCategoryChange={setCategory}
        selectedSort={sort}
        onSortChange={setSort}
      />

      <section aria-labelledby="catalogue-heading" className="py-8 md:py-12">
        <Container>
          <h2 id="catalogue-heading" className="sr-only">
            Sneaker catalogue
          </h2>
          {visibleProducts.length > 0 ? (
            <ProductGrid products={visibleProducts} />
          ) : (
            <CatalogueEmptyState
              onClearFilters={() => setCategory("All")}
            />
          )}
        </Container>
      </section>
    </>
  );
}
