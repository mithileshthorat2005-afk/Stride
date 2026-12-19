import { describe, expect, it } from "vitest";

import { calculateDiscountPercent } from "@/lib/pricing";

describe("calculateDiscountPercent", () => {
  it("derives and rounds the discount from price and MRP", () => {
    expect(calculateDiscountPercent(4499, 5999)).toBe(25);
    expect(calculateDiscountPercent(3299, 4499)).toBe(27);
    expect(calculateDiscountPercent(799, 1099)).toBe(27);
  });

  it("returns the full discount when MRP equals price", () => {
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
