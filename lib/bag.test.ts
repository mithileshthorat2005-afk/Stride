import { describe, expect, it } from "vitest";

import {
  addBagItem,
  changeBagItemVariant,
  clearBag,
  decrementBagItem,
  EMPTY_BAG_STATE,
  getBagItemCount,
  getPricingLines,
  getSellingSubtotal,
  incrementBagItem,
  MAX_LINE_QUANTITY,
  removeBagCoupon,
  removeBagItem,
  resolveBagLines,
  revalidateAppliedCoupon,
  sanitizeBagState,
  setBagCoupon,
  setBagItemQuantity,
} from "@/lib/bag";
import type { Coupon } from "@/types/coupon";
import type { PersistedBagState } from "@/types/bag";
import type { Product } from "@/types/product";

const productA: Product = {
  id: "product-a",
  brand: "Test",
  name: "Alpha",
  category: "Running",
  price: 1000,
  mrp: 1500,
  image: "/images/products/alpha.svg",
  imageAlt: "Alpha",
  variants: [
    { id: "a-8", size: 8, inStock: true },
    { id: "a-9", size: 9, inStock: true },
    { id: "a-10", size: 10, inStock: false },
  ],
};

const productB: Product = {
  id: "product-b",
  brand: "Test",
  name: "Beta",
  category: "Casual",
  price: 2000,
  mrp: 2000,
  image: "/images/products/beta.svg",
  imageAlt: "Beta",
  variants: [
    { id: "b-8", size: 8, inStock: true },
    { id: "b-9", size: 9, inStock: true },
  ],
};

const catalogue: readonly Product[] = [productA, productB];

const fixedNow = new Date("2026-12-19T10:00:00Z");

const testCoupons: readonly Coupon[] = [
  {
    code: "SAVE100",
    title: "Save",
    description: "Save 100",
    minOrder: 1000,
    expiresAt: "2027-12-31",
    discount: { type: "flat", amount: 100 },
  },
];

function snapshot(state: PersistedBagState): string {
  return JSON.stringify(state);
}

describe("bag line operations", () => {
  it("adds a product variant as a new line", () => {
    const next = addBagItem(EMPTY_BAG_STATE, catalogue, "product-a", "a-8");
    expect(next?.items).toEqual([
      { productId: "product-a", variantId: "a-8", quantity: 1 },
    ]);
  });

  it("increments quantity when the same product and variant is added again", () => {
    const once = addBagItem(EMPTY_BAG_STATE, catalogue, "product-a", "a-8");
    const twice =
      once && addBagItem(once, catalogue, "product-a", "a-8", 2);

    expect(twice?.items).toEqual([
      { productId: "product-a", variantId: "a-8", quantity: 3 },
    ]);
  });

  it("creates a separate line for the same product with a different variant", () => {
    const once = addBagItem(EMPTY_BAG_STATE, catalogue, "product-a", "a-8");
    const twice =
      once && addBagItem(once, catalogue, "product-a", "a-9");

    expect(twice?.items).toHaveLength(2);
    expect(twice?.items.map((item) => item.variantId)).toEqual(["a-8", "a-9"]);
  });

  it("caps a line at the maximum quantity when adding more", () => {
    let state = addBagItem(EMPTY_BAG_STATE, catalogue, "product-a", "a-8", 9);
    state = state && addBagItem(state, catalogue, "product-a", "a-8", 5);

    expect(state?.items[0]?.quantity).toBe(MAX_LINE_QUANTITY);

    const again = state && addBagItem(state, catalogue, "product-a", "a-8");
    expect(again).toBe(state);
  });

  it("rejects invalid quantities passed to addBagItem", () => {
    for (const quantity of [0, -1, 11, 1.5, Number.NaN]) {
      expect(
        addBagItem(EMPTY_BAG_STATE, catalogue, "product-a", "a-8", quantity),
      ).toBeNull();
    }
  });

  it("increments and decrements quantity within limits", () => {
    const added = addBagItem(EMPTY_BAG_STATE, catalogue, "product-a", "a-8");
    if (!added) {
      throw new Error("Expected bag item");
    }

    const incremented = incrementBagItem(added, "product-a", "a-8");
    expect(incremented.items[0]?.quantity).toBe(2);

    const decremented = decrementBagItem(incremented, "product-a", "a-8");
    expect(decremented.items[0]?.quantity).toBe(1);

    // Never decrements below 1.
    expect(decrementBagItem(decremented, "product-a", "a-8")).toBe(decremented);
  });

  it("does not increment past the maximum quantity", () => {
    let state: PersistedBagState | null = addBagItem(
      EMPTY_BAG_STATE,
      catalogue,
      "product-a",
      "a-8",
      10,
    );
    if (!state) {
      throw new Error("Expected bag item");
    }

    for (let step = 0; step < 3; step += 1) {
      state = incrementBagItem(state, "product-a", "a-8");
    }
    expect(state.items[0]?.quantity).toBe(10);
  });

  it("sets exact quantities and ignores invalid ones", () => {
    const added = addBagItem(EMPTY_BAG_STATE, catalogue, "product-a", "a-8");
    if (!added) {
      throw new Error("Expected bag item");
    }

    expect(setBagItemQuantity(added, "product-a", "a-8", 7).items[0]?.quantity).toBe(7);

    for (const quantity of [0, 11, -3, 2.5, Number.NaN]) {
      expect(
        setBagItemQuantity(added, "product-a", "a-8", quantity),
      ).toBe(added);
    }

    expect(setBagItemQuantity(added, "product-a", "a-9", 3)).toBe(added);
  });

  it("removes an item and ignores missing items", () => {
    const state = addBagItem(EMPTY_BAG_STATE, catalogue, "product-a", "a-8");
    if (!state) {
      throw new Error("Expected bag item");
    }

    const removed = removeBagItem(state, "product-a", "a-8");
    expect(removed.items).toEqual([]);
    expect(removeBagItem(removed, "product-a", "a-8")).toBe(removed);
  });

  it("never mutates the previous state or its item objects", () => {
    const added = addBagItem(EMPTY_BAG_STATE, catalogue, "product-a", "a-8");
    if (!added) {
      throw new Error("Expected bag item");
    }

    const before = snapshot(added);
    const firstItemBefore = added.items[0];

    incrementBagItem(added, "product-a", "a-8");
    setBagItemQuantity(added, "product-a", "a-8", 5);
    removeBagItem(added, "product-a", "a-8");
    addBagItem(added, catalogue, "product-a", "a-9");
    changeBagItemVariant(added, catalogue, "product-a", "a-8", "a-9");
    setBagCoupon(added, "SAVE100");
    clearBag(added);

    expect(snapshot(added)).toBe(before);
    expect(added.items[0]).toBe(firstItemBefore);
  });
});

describe("changing variants", () => {
  const base = addBagItem(EMPTY_BAG_STATE, catalogue, "product-a", "a-8", 2);
  if (!base) {
    throw new Error("Expected base bag");
  }

  it("moves a line to another available variant keeping its quantity", () => {
    const moved = changeBagItemVariant(
      base,
      catalogue,
      "product-a",
      "a-8",
      "a-9",
    );

    expect(moved?.items).toEqual([
      { productId: "product-a", variantId: "a-9", quantity: 2 },
    ]);
  });

  it("merges quantities when the target variant already has a line", () => {
    const withBoth =
      addBagItem(base, catalogue, "product-a", "a-9", 3) ?? base;
    const merged = changeBagItemVariant(
      withBoth,
      catalogue,
      "product-a",
      "a-8",
      "a-9",
    );

    expect(merged?.items).toEqual([
      { productId: "product-a", variantId: "a-9", quantity: 5 },
    ]);
  });

  it("caps merged quantities at the maximum without dropping the target line", () => {
    const source = addBagItem(EMPTY_BAG_STATE, catalogue, "product-a", "a-8", 9);
    if (!source) {
      throw new Error("Expected bag");
    }
    const withTarget = addBagItem(source, catalogue, "product-a", "a-9", 4);
    if (!withTarget) {
      throw new Error("Expected bag");
    }

    const merged = changeBagItemVariant(
      withTarget,
      catalogue,
      "product-a",
      "a-8",
      "a-9",
    );

    expect(merged?.items).toEqual([
      { productId: "product-a", variantId: "a-9", quantity: 10 },
    ]);
  });

  it("rejects unavailable targets and invalid lines", () => {
    expect(
      changeBagItemVariant(base, catalogue, "product-a", "a-8", "a-10"),
    ).toBeNull();
    expect(
      changeBagItemVariant(base, catalogue, "product-a", "a-8", "missing"),
    ).toBeNull();
    expect(
      changeBagItemVariant(base, catalogue, "product-b", "b-8", "b-9"),
    ).toBeNull();
    expect(
      changeBagItemVariant(base, catalogue, "product-a", "a-8", "a-8"),
    ).toBe(base);
  });
});

describe("bag count, coupons and clearing", () => {
  it("counts total quantity across all lines, not just distinct lines", () => {
    let state = addBagItem(EMPTY_BAG_STATE, catalogue, "product-a", "a-8", 3);
    state = state && addBagItem(state, catalogue, "product-b", "b-8", 2);

    expect(state?.items).toHaveLength(2);
    expect(getBagItemCount(state?.items ?? [])).toBe(5);
  });

  it("stores coupons uppercase and removes them", () => {
    const applied = setBagCoupon(EMPTY_BAG_STATE, "  save100 ");
    expect(applied.couponCode).toBe("SAVE100");
    expect(setBagCoupon(applied, "SAVE100")).toBe(applied);
    expect(setBagCoupon(applied, "   ")).toBe(applied);

    const removed = removeBagCoupon(applied);
    expect(removed.couponCode).toBeNull();
    expect(removeBagCoupon(removed)).toBe(removed);
  });

  it("clears all items and the coupon", () => {
    const filled = setBagCoupon(
      addBagItem(EMPTY_BAG_STATE, catalogue, "product-a", "a-8", 2) ??
        EMPTY_BAG_STATE,
      "SAVE100",
    );
    expect(clearBag(filled)).toEqual(EMPTY_BAG_STATE);
    expect(clearBag(EMPTY_BAG_STATE)).toBe(EMPTY_BAG_STATE);
  });
});

describe("resolving bag lines and pricing inputs", () => {
  it("resolves items into products, variants, line totals and discounts", () => {
    let state = addBagItem(EMPTY_BAG_STATE, catalogue, "product-a", "a-8", 2);
    state = state && addBagItem(state, catalogue, "product-b", "b-9", 1);
    if (!state) {
      throw new Error("Expected bag");
    }

    const lines = resolveBagLines(state, catalogue);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({
      lineTotal: 2000,
      discountPercent: 33,
      product: { id: "product-a" },
      variant: { id: "a-8" },
    });
    expect(lines[1]).toMatchObject({
      lineTotal: 2000,
      discountPercent: 0,
      product: { id: "product-b" },
      variant: { id: "b-9" },
    });
    expect(getSellingSubtotal(state, catalogue)).toBe(4000);
    expect(getPricingLines(state, catalogue)).toEqual([
      { price: 1000, mrp: 1500, quantity: 2 },
      { price: 2000, mrp: 2000, quantity: 1 },
    ]);
  });

  it("skips items whose product or variant no longer exists", () => {
    const state: PersistedBagState = {
      version: 1,
      items: [
        { productId: "missing", variantId: "x", quantity: 1 },
        { productId: "product-a", variantId: "a-10", quantity: 1 },
        { productId: "product-a", variantId: "a-8", quantity: 2 },
      ],
      couponCode: null,
    };

    expect(resolveBagLines(state, catalogue)).toHaveLength(1);
    expect(getSellingSubtotal(state, catalogue)).toBe(2000);
  });
});

describe("sanitizing persisted bag state", () => {
  it("round-trips a valid persisted bag", () => {
    let state = addBagItem(EMPTY_BAG_STATE, catalogue, "product-a", "a-8", 2);
    state = state && addBagItem(state, catalogue, "product-b", "b-8", 1);
    state = state && setBagCoupon(state, "save100");
    if (!state) {
      throw new Error("Expected bag");
    }

    const persisted = JSON.parse(JSON.stringify(state)) as unknown;
    expect(sanitizeBagState(persisted, catalogue)).toEqual(state);
  });

  it("returns an empty bag for missing, malformed or wrong-version data", () => {
    for (const raw of [
      null,
      undefined,
      "not-an-object",
      42,
      [],
      {},
      { version: 2, items: [], couponCode: null },
      { version: 1, items: "nope", couponCode: 123 },
    ]) {
      const sanitized = sanitizeBagState(raw, catalogue);
      expect(sanitized.items).toEqual([]);
      expect(sanitized.couponCode).toBeNull();
    }
  });

  it("drops unknown products, unknown or unavailable variants and invalid quantities", () => {
    const raw = {
      version: 1,
      items: [
        { productId: "missing", variantId: "x", quantity: 1 },
        { productId: "product-a", variantId: "missing", quantity: 1 },
        { productId: "product-a", variantId: "a-10", quantity: 1 },
        { productId: "product-a", variantId: "a-8", quantity: 0 },
        { productId: "product-a", variantId: "a-8", quantity: 11 },
        { productId: "product-a", variantId: "a-8", quantity: 1.5 },
        { productId: "product-a", variantId: "a-8", quantity: "2" },
        null,
        { productId: "product-b", variantId: "b-9", quantity: 2 },
      ],
      couponCode: "  save100 ",
    };

    const sanitized = sanitizeBagState(raw, catalogue);
    expect(sanitized.items).toEqual([
      { productId: "product-b", variantId: "b-9", quantity: 2 },
    ]);
    expect(sanitized.couponCode).toBe("SAVE100");
  });

  it("merges duplicate persisted lines and caps them at the maximum", () => {
    const raw = {
      version: 1,
      items: [
        { productId: "product-a", variantId: "a-8", quantity: 6 },
        { productId: "product-a", variantId: "a-8", quantity: 9 },
      ],
      couponCode: null,
    };

    expect(sanitizeBagState(raw, catalogue).items).toEqual([
      { productId: "product-a", variantId: "a-8", quantity: 10 },
    ]);
  });
});

describe("revalidating an applied coupon", () => {
  const eligibleBag: PersistedBagState = {
    version: 1,
    items: [{ productId: "product-a", variantId: "a-8", quantity: 1 }],
    couponCode: "SAVE100",
  };

  it("keeps a coupon that is still eligible", () => {
    const result = revalidateAppliedCoupon(
      eligibleBag,
      catalogue,
      testCoupons,
      fixedNow,
    );
    expect(result.state).toBe(eligibleBag);
    expect(result.removedMessage).toBeNull();
  });

  it("removes the coupon with a notice when the bag drops below its minimum", () => {
    const smallBag: PersistedBagState = {
      version: 1,
      items: [{ productId: "product-a", variantId: "a-8", quantity: 1 }],
      couponCode: "BIG500",
    };
    const bigCoupon: Coupon = {
      code: "BIG500",
      title: "Big",
      description: "Big",
      minOrder: 1500,
      expiresAt: "2027-12-31",
      discount: { type: "flat", amount: 500 },
    };

    const result = revalidateAppliedCoupon(
      smallBag,
      catalogue,
      [bigCoupon],
      fixedNow,
    );
    expect(result.state.couponCode).toBeNull();
    expect(result.removedMessage).toContain("BIG500");
    expect(result.removedMessage).toContain("₹1,500");
  });

  it("removes expired or unknown coupons with a notice", () => {
    const baseCoupon = testCoupons[0];
    if (!baseCoupon) {
      throw new Error("Expected fixture coupon");
    }
    const expiredCoupon: Coupon = {
      ...baseCoupon,
      expiresAt: "2026-01-01",
    };
    const expired = revalidateAppliedCoupon(
      eligibleBag,
      catalogue,
      [expiredCoupon],
      fixedNow,
    );
    expect(expired.state.couponCode).toBeNull();
    expect(expired.removedMessage).toContain("expired");

    const unknown = revalidateAppliedCoupon(
      eligibleBag,
      catalogue,
      [],
      fixedNow,
    );
    expect(unknown.state.couponCode).toBeNull();
    expect(unknown.removedMessage).toContain("no longer available");
  });

  it("silently drops the coupon when the bag becomes empty", () => {
    const emptyWithCoupon: PersistedBagState = {
      version: 1,
      items: [],
      couponCode: "SAVE100",
    };
    const result = revalidateAppliedCoupon(
      emptyWithCoupon,
      catalogue,
      testCoupons,
      fixedNow,
    );
    expect(result.state.couponCode).toBeNull();
    expect(result.removedMessage).toBeNull();
  });
});
