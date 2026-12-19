import { describe, expect, it } from "vitest";

import {
  calculateDiscountPercent,
  calculateLineTotal,
  calculatePricing,
} from "@/lib/pricing";

describe("calculateDiscountPercent", () => {
  it("derives and rounds the discount from price and MRP", () => {
    expect(calculateDiscountPercent(4499, 5999)).toBe(25);
    expect(calculateDiscountPercent(3299, 4499)).toBe(27);
    expect(calculateDiscountPercent(799, 1099)).toBe(27);
  });

  it("returns zero when MRP equals price", () => {
    expect(calculateDiscountPercent(999, 999)).toBe(0);
  });

  it("returns 50 for a half-price product", () => {
    expect(calculateDiscountPercent(5000, 10000)).toBe(50);
  });

  it("returns 0 rather than a negative discount for invalid prices", () => {
    expect(calculateDiscountPercent(1200, 1000)).toBe(0);
    expect(calculateDiscountPercent(100, 0)).toBe(0);
    expect(calculateDiscountPercent(-100, 1000)).toBe(0);
  });
});

describe("calculatePricing — empty and single-item bags", () => {
  it("returns zero totals and no delivery fee for an empty bag", () => {
    expect(calculatePricing([])).toEqual({
      totalMrp: 0,
      sellingSubtotal: 0,
      productDiscount: 0,
      couponDiscount: 0,
      deliveryFee: 0,
      payable: 0,
      savings: 0,
      freeDeliveryShortfall: 0,
    });
  });

  it("ignores lines with zero or invalid quantities", () => {
    const pricing = calculatePricing([
      { price: 1000, mrp: 1500, quantity: 0 },
      { price: 1000, mrp: 1500, quantity: -2 },
      { price: 1000, mrp: 1500, quantity: 1.5 },
    ]);
    expect(pricing.payable).toBe(0);
    expect(pricing.deliveryFee).toBe(0);
    expect(pricing.totalMrp).toBe(0);
  });

  it("prices a single item below the free-delivery threshold", () => {
    expect(
      calculatePricing([{ price: 899, mrp: 1299, quantity: 1 }]),
    ).toEqual({
      totalMrp: 1299,
      sellingSubtotal: 899,
      productDiscount: 400,
      couponDiscount: 0,
      deliveryFee: 49,
      payable: 948,
      savings: 400,
      freeDeliveryShortfall: 101,
    });
  });
});

describe("calculatePricing — delivery boundaries", () => {
  const line = (price: number) => [{ price, mrp: price, quantity: 1 }];

  it("charges ₹49 at a ₹998 selling subtotal", () => {
    const pricing = calculatePricing(line(998));
    expect(pricing.deliveryFee).toBe(49);
    expect(pricing.payable).toBe(1047);
    expect(pricing.freeDeliveryShortfall).toBe(2);
  });

  it("charges ₹49 at a ₹999 selling subtotal", () => {
    const pricing = calculatePricing(line(999));
    expect(pricing.deliveryFee).toBe(49);
    expect(pricing.payable).toBe(1048);
    expect(pricing.freeDeliveryShortfall).toBe(1);
  });

  it("gives free delivery at a ₹1,000 selling subtotal", () => {
    const pricing = calculatePricing(line(1000));
    expect(pricing.deliveryFee).toBe(0);
    expect(pricing.payable).toBe(1000);
    expect(pricing.freeDeliveryShortfall).toBe(0);
  });

  it("gives free delivery above ₹1,000", () => {
    expect(calculatePricing(line(1001)).deliveryFee).toBe(0);
    expect(calculatePricing(line(2499)).deliveryFee).toBe(0);
  });

  it("sums multiple lines before deciding the delivery fee", () => {
    const below = calculatePricing([
      { price: 500, mrp: 500, quantity: 1 },
      { price: 499, mrp: 499, quantity: 1 },
    ]);
    expect(below.sellingSubtotal).toBe(999);
    expect(below.deliveryFee).toBe(49);
    expect(below.freeDeliveryShortfall).toBe(1);

    const at = calculatePricing([
      { price: 500, mrp: 500, quantity: 1 },
      { price: 500, mrp: 500, quantity: 1 },
    ]);
    expect(at.sellingSubtotal).toBe(1000);
    expect(at.deliveryFee).toBe(0);
    expect(at.freeDeliveryShortfall).toBe(0);
  });

  it("uses quantity when deciding delivery", () => {
    const pricing = calculatePricing([{ price: 500, mrp: 800, quantity: 2 }]);
    expect(pricing.sellingSubtotal).toBe(1000);
    expect(pricing.deliveryFee).toBe(0);
  });

  it("decides delivery on the selling subtotal before coupon discounts", () => {
    const pricing = calculatePricing(line(999), 100);
    expect(pricing.sellingSubtotal).toBe(999);
    expect(pricing.couponDiscount).toBe(100);
    expect(pricing.deliveryFee).toBe(49);
    expect(pricing.payable).toBe(948);
  });
});

describe("calculatePricing — multiple items, quantities and coupons", () => {
  it("calculates MRP total, product discount and subtotal across lines", () => {
    const pricing = calculatePricing([
      { price: 799, mrp: 1099, quantity: 2 },
      { price: 1499, mrp: 1999, quantity: 1 },
    ]);

    expect(pricing.totalMrp).toBe(4197);
    expect(pricing.sellingSubtotal).toBe(3097);
    expect(pricing.productDiscount).toBe(1100);
    expect(pricing.deliveryFee).toBe(0);
    expect(pricing.payable).toBe(3097);
    expect(pricing.savings).toBe(1100);
  });

  it("subtracts a flat coupon discount and adds it to savings", () => {
    const pricing = calculatePricing(
      [
        { price: 799, mrp: 1099, quantity: 2 },
        { price: 1499, mrp: 1999, quantity: 1 },
      ],
      200,
    );

    expect(pricing.couponDiscount).toBe(200);
    expect(pricing.payable).toBe(2897);
    expect(pricing.savings).toBe(1300);
  });

  it("adds the delivery fee after the coupon discount", () => {
    const pricing = calculatePricing(
      [{ price: 899, mrp: 1299, quantity: 1 }],
      100,
    );
    expect(pricing.couponDiscount).toBe(100);
    expect(pricing.deliveryFee).toBe(49);
    expect(pricing.payable).toBe(848);
  });

  it("caps a flat coupon at the selling subtotal so payable never goes negative", () => {
    const pricing = calculatePricing(
      [{ price: 500, mrp: 700, quantity: 1 }],
      5000,
    );
    expect(pricing.couponDiscount).toBe(500);
    expect(pricing.sellingSubtotal).toBe(500);
    expect(pricing.deliveryFee).toBe(49);
    expect(pricing.payable).toBe(49);
    expect(pricing.savings).toBe(700);
  });

  it("never allows a negative payable amount", () => {
    const pricing = calculatePricing(
      [{ price: 1000, mrp: 1000, quantity: 1 }],
      5000,
    );
    expect(pricing.payable).toBe(0);
    expect(pricing.couponDiscount).toBe(1000);
  });

  it("accepts a percentage coupon discount computed by the coupon engine", () => {
    // ₹1,999 · 15% = ₹299.85 → rounded to ₹300, capped at ₹300.
    const pricing = calculatePricing(
      [{ price: 1999, mrp: 2499, quantity: 1 }],
      300,
    );
    expect(pricing.couponDiscount).toBe(300);
    expect(pricing.payable).toBe(1699);
  });

  it("treats negative coupon values as zero", () => {
    const pricing = calculatePricing(
      [{ price: 1000, mrp: 1200, quantity: 1 }],
      -250,
    );
    expect(pricing.couponDiscount).toBe(0);
    expect(pricing.payable).toBe(1000);
  });

  it("clamps MRP below price defensively so product discount is never negative", () => {
    const pricing = calculatePricing([{ price: 1200, mrp: 1000, quantity: 1 }]);
    expect(pricing.totalMrp).toBe(1200);
    expect(pricing.productDiscount).toBe(0);
  });

  it("keeps large multi-quantity totals exact (integer paise arithmetic)", () => {
    const pricing = calculatePricing(
      [
        { price: 5499, mrp: 7299, quantity: 3 },
        { price: 4499, mrp: 5999, quantity: 2 },
      ],
      750,
    );

    expect(pricing.totalMrp).toBe(7299 * 3 + 5999 * 2);
    expect(pricing.sellingSubtotal).toBe(5499 * 3 + 4499 * 2);
    expect(pricing.productDiscount).toBe(1800 * 3 + 1500 * 2);
    expect(pricing.couponDiscount).toBe(750);
    expect(pricing.deliveryFee).toBe(0);
    expect(pricing.payable).toBe(5499 * 3 + 4499 * 2 - 750);
  });
});

describe("calculateLineTotal", () => {
  it("multiplies unit price by quantity exactly", () => {
    expect(calculateLineTotal(899, 3)).toBe(2697);
    expect(calculateLineTotal(999999, 10)).toBe(9999990);
  });

  it("returns zero for non-positive or non-integer quantities", () => {
    expect(calculateLineTotal(899, 0)).toBe(0);
    expect(calculateLineTotal(899, -1)).toBe(0);
    expect(calculateLineTotal(899, 1.5)).toBe(0);
  });
});
