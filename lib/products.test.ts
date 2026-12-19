import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { products } from "@/data/products";
import {
  addBagItem,
  EMPTY_BAG_STATE,
  findProductById,
  findVariantById,
  setBagCoupon,
} from "@/lib/bag";
import { PRODUCT_CATEGORIES, UK_SIZES } from "@/types/product";

describe("product and variant data", () => {
  it("contains at least 12 products with unique IDs", () => {
    expect(products.length).toBeGreaterThanOrEqual(12);
    const ids = products.map((product) => product.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every variant a unique ID across the whole catalogue", () => {
    const variantIds = products.flatMap((product) =>
      product.variants.map((variant) => variant.id),
    );
    expect(new Set(variantIds).size).toBe(variantIds.length);
  });

  it("offers every UK size from 6 to 11 exactly once per product", () => {
    for (const product of products) {
      expect(product.variants.map((variant) => variant.size)).toEqual([
        ...UK_SIZES,
      ]);
    }
  });

  it("uses only valid categories, positive whole-rupee prices and MRP >= price", () => {
    for (const product of products) {
      expect(PRODUCT_CATEGORIES).toContain(product.category);
      expect(Number.isInteger(product.price)).toBe(true);
      expect(Number.isInteger(product.mrp)).toBe(true);
      expect(product.price).toBeGreaterThan(0);
      expect(product.mrp).toBeGreaterThanOrEqual(product.price);
    }
  });

  it("references a product image that exists locally and has alt text", () => {
    for (const product of products) {
      expect(product.imageAlt.trim().length).toBeGreaterThan(0);
      const imagePath = resolve(
        process.cwd(),
        "public",
        product.image.replace(/^\//, ""),
      );
      expect(existsSync(imagePath), product.image).toBe(true);
    }
  });

  it("includes both available and unavailable variants", () => {
    const variants = products.flatMap((product) => product.variants);
    expect(variants.some((variant) => variant.inStock)).toBe(true);
    expect(variants.some((variant) => !variant.inStock)).toBe(true);
  });
});

describe("variant validation in bag operations", () => {
  it("rejects an unavailable variant", () => {
    const product = findProductById(products, "vayu-drift-low");
    expect(product).not.toBeNull();

    const unavailable = product?.variants.find((variant) => !variant.inStock);
    expect(unavailable).toBeDefined();
    if (!product || !unavailable) {
      return;
    }

    expect(
      addBagItem(EMPTY_BAG_STATE, products, product.id, unavailable.id),
    ).toBeNull();
  });

  it("accepts an available variant and rejects invalid product or variant IDs", () => {
    const product = findProductById(products, "vayu-drift-low");
    const available = product?.variants.find((variant) => variant.inStock);
    expect(product).toBeDefined();
    expect(available).toBeDefined();
    if (!product || !available) {
      return;
    }

    const added = addBagItem(EMPTY_BAG_STATE, products, product.id, available.id);
    expect(added?.items).toEqual([
      { productId: product.id, variantId: available.id, quantity: 1 },
    ]);

    expect(
      addBagItem(EMPTY_BAG_STATE, products, "missing-product", available.id),
    ).toBeNull();
    expect(
      addBagItem(EMPTY_BAG_STATE, products, product.id, "missing-variant"),
    ).toBeNull();

    // A variant belonging to another product must not resolve by ID alone.
    const other = products.find((candidate) => candidate.id !== product.id);
    const otherVariant = other?.variants.find((variant) => variant.inStock);
    expect(otherVariant).toBeDefined();
    if (otherVariant) {
      expect(
        addBagItem(EMPTY_BAG_STATE, products, product.id, otherVariant.id),
      ).toBeNull();
    }
  });

  it("finds variants only within their own product", () => {
    const product = products[0];
    expect(product).toBeDefined();
    if (!product) {
      return;
    }

    expect(findVariantById(product, `${product.id}-uk-8`)).not.toBeNull();
    expect(findVariantById(product, "not-a-variant")).toBeNull();
    expect(setBagCoupon(EMPTY_BAG_STATE, "welcome100").couponCode).toBe(
      "WELCOME100",
    );
  });
});
