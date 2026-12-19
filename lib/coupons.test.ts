import { describe, expect, it } from "vitest";

import { coupons } from "@/data/coupons";
import {
  calculateCouponValue,
  calculatePercentageDiscount,
  evaluateCoupon,
  findCouponByCode,
  formatCouponDiscount,
  formatCouponExpiry,
  getBestCoupon,
  getCouponIneligibilityMessage,
  resolveCouponEntry,
} from "@/lib/coupons";
import type { Coupon } from "@/types/coupon";

const NOW = new Date("2026-12-19T12:00:00Z");

function couponByCode(code: string): Coupon {
  const coupon = findCouponByCode(code, coupons);
  if (!coupon) {
    throw new Error(`Missing coupon fixture ${code}`);
  }
  return coupon;
}

describe("coupon catalogue data", () => {
  it("provides five unique uppercase coupon codes", () => {
    expect(coupons.length).toBeGreaterThanOrEqual(5);
    const codes = coupons.map((coupon) => coupon.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) {
      expect(code).toBe(code.toUpperCase());
    }
  });

  it("uses valid discounts, positive minimums and future expiry dates", () => {
    for (const coupon of coupons) {
      expect(coupon.minOrder).toBeGreaterThan(0);
      expect(Number.isFinite(Date.parse(`${coupon.expiresAt}T00:00:00Z`))).toBe(
        true,
      );
      expect(evaluateCoupon(coupon, 1_000_000, NOW).eligible).toBe(true);
      if (coupon.discount.type === "flat") {
        expect(coupon.discount.amount).toBeGreaterThan(0);
      } else {
        expect(coupon.discount.percent).toBeGreaterThan(0);
        expect(coupon.discount.percent).toBeLessThanOrEqual(100);
        expect(coupon.discount.maxDiscount).toBeGreaterThan(0);
      }
    }
  });
});

describe("findCouponByCode", () => {
  it("matches case-insensitively and ignores surrounding whitespace", () => {
    expect(findCouponByCode(" move15 ", coupons)?.code).toBe("MOVE15");
    expect(findCouponByCode("WELCOME100", coupons)?.code).toBe("WELCOME100");
  });

  it("returns null for unknown or empty codes", () => {
    expect(findCouponByCode("NOPE", coupons)).toBeNull();
    expect(findCouponByCode("   ", coupons)).toBeNull();
  });
});

describe("discount calculation", () => {
  it("rounds percentage discounts to the nearest rupee and applies the cap", () => {
    expect(calculatePercentageDiscount(2000, 15, 300)).toBe(300);
    expect(calculatePercentageDiscount(1999, 15, 300)).toBe(300);
    expect(calculatePercentageDiscount(1001, 15, 1000)).toBe(150);
    expect(calculatePercentageDiscount(1005, 15, 1000)).toBe(151);
    expect(calculatePercentageDiscount(10000, 20, 500)).toBe(500);
    expect(calculatePercentageDiscount(0, 15, 300)).toBe(0);
    expect(calculatePercentageDiscount(-50, 15, 300)).toBe(0);
  });

  it("caps flat discounts at the subtotal", () => {
    const flat: Coupon = {
      code: "FLAT500",
      title: "Flat",
      description: "Flat",
      minOrder: 0,
      expiresAt: "2027-12-31",
      discount: { type: "flat", amount: 500 },
    };
    expect(calculateCouponValue(flat, 800)).toBe(500);
    expect(calculateCouponValue(flat, 400)).toBe(400);
    expect(calculateCouponValue(flat, 0)).toBe(0);
  });

  it("returns percentage values capped by maxDiscount", () => {
    const fifteen = couponByCode("MOVE15");
    expect(calculateCouponValue(fifteen, 1999)).toBe(300);
    expect(calculateCouponValue(fifteen, 2000)).toBe(300);
    expect(calculateCouponValue(fifteen, 1999 + 1000)).toBe(300);
  });
});

describe("evaluateCoupon eligibility", () => {
  it("allows a flat coupon exactly at its minimum order", () => {
    const welcome = couponByCode("WELCOME100");
    expect(evaluateCoupon(welcome, 799, NOW)).toEqual({
      eligible: true,
      discount: 100,
    });
    expect(evaluateCoupon(welcome, 798, NOW)).toEqual({
      eligible: false,
      reason: "min-order",
      shortfall: 1,
    });
  });

  it("reports the exact shortfall below the minimum order", () => {
    const evaluation = evaluateCoupon(couponByCode("RUN20"), 2759, NOW);
    expect(evaluation).toEqual({
      eligible: false,
      reason: "min-order",
      shortfall: 240,
    });
    if (!evaluation.eligible) {
      expect(getCouponIneligibilityMessage(evaluation)).toBe(
        "Add ₹240 more to unlock.",
      );
    }
  });

  it("explains that a coupon needs items in the bag", () => {
    const evaluation = evaluateCoupon(couponByCode("WELCOME100"), 0, NOW);
    expect(evaluation).toEqual({
      eligible: false,
      reason: "empty-bag",
      shortfall: 0,
    });
    if (!evaluation.eligible) {
      expect(getCouponIneligibilityMessage(evaluation)).toBe(
        "Add items to your bag to use this coupon.",
      );
    }
  });

  it("treats a coupon as valid through the end of its expiry day (UTC)", () => {
    const expiring: Coupon = {
      ...couponByCode("WELCOME100"),
      expiresAt: "2026-12-31",
    };
    const lastMoment = new Date("2026-12-31T23:59:59.999Z");
    const justAfter = new Date("2027-01-01T00:00:00.000Z");

    expect(evaluateCoupon(expiring, 1000, lastMoment).eligible).toBe(true);
    expect(evaluateCoupon(expiring, 1000, justAfter)).toEqual({
      eligible: false,
      reason: "expired",
      shortfall: 0,
    });
  });

  it("reports expired coupons before bag problems", () => {
    const expired: Coupon = {
      ...couponByCode("WELCOME100"),
      expiresAt: "2026-01-01",
    };
    const evaluation = evaluateCoupon(expired, 0, NOW);
    expect(evaluation).toEqual({
      eligible: false,
      reason: "expired",
      shortfall: 0,
    });
    if (!evaluation.eligible) {
      expect(getCouponIneligibilityMessage(evaluation)).toBe(
        "This coupon has expired.",
      );
    }
  });

  it("treats an unparseable expiry date as expired", () => {
    const broken: Coupon = {
      ...couponByCode("WELCOME100"),
      expiresAt: "not-a-date",
    };
    expect(evaluateCoupon(broken, 1000, NOW)).toEqual({
      eligible: false,
      reason: "expired",
      shortfall: 0,
    });
  });
});

describe("resolveCouponEntry (manual entry)", () => {
  it("rejects empty input", () => {
    const result = resolveCouponEntry("   ", coupons, 2000, null, NOW);
    expect(result).toEqual({ status: "invalid", message: "Enter a coupon code." });
  });

  it("rejects unknown codes with a helpful message", () => {
    const result = resolveCouponEntry("NOTREAL", coupons, 2000, null, NOW);
    expect(result.status).toBe("invalid");
    if (result.status === "invalid") {
      expect(result.message).toContain("isn’t recognised");
    }
  });

  it("applies a valid code case-insensitively with whitespace trimmed", () => {
    const result = resolveCouponEntry("  move15  ", coupons, 2000, null, NOW);
    expect(result.status).toBe("applied");
    if (result.status === "applied") {
      expect(result.coupon.code).toBe("MOVE15");
      expect(result.discount).toBe(300);
    }
  });

  it("reports when the same coupon is already applied", () => {
    const result = resolveCouponEntry("MOVE15", coupons, 2000, "MOVE15", NOW);
    expect(result.status).toBe("already-applied");
    if (result.status === "already-applied") {
      expect(result.message).toContain("already applied");
    }
  });

  it("replaces a different previously applied coupon", () => {
    const result = resolveCouponEntry("RUN20", coupons, 4000, "MOVE15", NOW);
    expect(result.status).toBe("applied");
    if (result.status === "applied") {
      expect(result.coupon.code).toBe("RUN20");
      expect(result.discount).toBe(500);
    }
  });

  it("rejects an expired coupon", () => {
    const expired: Coupon = {
      ...couponByCode("MOVE15"),
      expiresAt: "2026-01-01",
    };
    const result = resolveCouponEntry("MOVE15", [expired], 4000, null, NOW);
    expect(result).toEqual({
      status: "invalid",
      message: "This coupon has expired.",
    });
  });

  it("rejects an empty bag with a specific message", () => {
    const result = resolveCouponEntry("MOVE15", coupons, 0, null, NOW);
    expect(result).toEqual({
      status: "invalid",
      message: "Add items to your bag to use this coupon.",
    });
  });

  it("rejects a bag below the coupon minimum with the shortfall", () => {
    const result = resolveCouponEntry("STRIDE200", coupons, 1259, null, NOW);
    expect(result).toEqual({
      status: "invalid",
      message: "Add ₹240 more to unlock.",
    });
  });
});

describe("getBestCoupon", () => {
  it("returns null when the bag is empty", () => {
    expect(getBestCoupon(coupons, 0, NOW)).toBeNull();
  });

  it("picks the highest saving eligible for the current subtotal", () => {
    expect(getBestCoupon(coupons, 799, NOW)).toEqual({
      coupon: expect.objectContaining({ code: "WELCOME100" }),
      discount: 100,
    });
    expect(getBestCoupon(coupons, 1499, NOW)?.coupon.code).toBe("STRIDE200");
    expect(getBestCoupon(coupons, 1999, NOW)?.coupon.code).toBe("MOVE15");
    expect(getBestCoupon(coupons, 4999, NOW)?.coupon.code).toBe("RUN20");
    expect(getBestCoupon(coupons, 5999, NOW)?.coupon.code).toBe("PREMIUM750");
  });

  it("keeps catalogue order on ties", () => {
    const tieCoupons: readonly Coupon[] = [
      {
        code: "FIRST100",
        title: "First",
        description: "First",
        minOrder: 500,
        expiresAt: "2027-12-31",
        discount: { type: "flat", amount: 100 },
      },
      {
        code: "SECOND100",
        title: "Second",
        description: "Second",
        minOrder: 500,
        expiresAt: "2027-12-31",
        discount: { type: "flat", amount: 100 },
      },
    ];
    expect(getBestCoupon(tieCoupons, 1000, NOW)?.coupon.code).toBe("FIRST100");
  });
});

describe("coupon formatting", () => {
  it("formats flat and percentage discounts", () => {
    expect(formatCouponDiscount(couponByCode("WELCOME100"))).toBe("₹100 off");
    expect(formatCouponDiscount(couponByCode("MOVE15"))).toBe(
      "15% off up to ₹300",
    );
  });

  it("formats expiry dates and handles invalid dates", () => {
    expect(formatCouponExpiry("2027-06-30")).toBe("Valid till 30 Jun 2027");
    expect(formatCouponExpiry("nonsense")).toBe("Expiry unavailable");
  });
});
