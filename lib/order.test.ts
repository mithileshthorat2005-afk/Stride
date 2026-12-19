import { describe, expect, it } from "vitest";

import {
  calculateEstimatedDeliveryDate,
  createOrderSnapshot,
  formatEstimatedDeliveryDate,
  formatOrderDateTime,
  generateOrderId,
  type CreateOrderInput,
} from "@/lib/order";
import { calculatePricing } from "@/lib/pricing";
import type { PriceBreakdown } from "@/lib/pricing";
import {
  clearOrderSnapshot,
  loadOrderSnapshot,
  sanitizeOrderSnapshot,
  saveOrderSnapshot,
} from "@/lib/order-storage";
import { ORDER_STORAGE_KEY, type StorageLike } from "@/lib/storage";
import type { OrderSnapshot } from "@/types/order";

const NOW = new Date("2026-12-19T10:00:00.000Z");

const SAMPLE_PRICING: PriceBreakdown = calculatePricing(
  [{ price: 899, mrp: 1299, quantity: 2 }],
  100,
);

function createInput(overrides: Partial<CreateOrderInput> = {}): CreateOrderInput {
  return {
    now: NOW,
    lines: [
      {
        productId: "vayu-drift-low",
        variantId: "vayu-drift-low-uk-9",
        brand: "Vayu",
        name: "Drift Low",
        size: 9,
        image: "/images/products/drift-low.svg",
        imageAlt: "Vayu Drift Low running sneaker",
        price: 899,
        mrp: 1299,
        quantity: 2,
      },
    ],
    pricing: SAMPLE_PRICING,
    couponCode: "WELCOME100",
    paymentMethod: "upi",
    paymentMethodLabel: "UPI · Google Pay",
    ...overrides,
  };
}

class MemoryStorage implements StorageLike {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }

  keys(): string[] {
    return Array.from(this.values.keys());
  }
}

describe("generateOrderId", () => {
  it("formats a timestamp and random suffix in uppercase base 36", () => {
    expect(generateOrderId(NOW, () => 0)).toBe(
      `STR-${NOW.getTime().toString(36).toUpperCase()}-00000`,
    );
    expect(generateOrderId(NOW, () => 0.999999)).toMatch(
      /^STR-[0-9A-Z]+-[0-9A-Z]{5}$/,
    );
  });

  it("produces unique IDs across many generations", () => {
    const ids = new Set<string>();
    for (let index = 0; index < 250; index += 1) {
      ids.add(generateOrderId(new Date(NOW.getTime() + index)));
    }
    expect(ids.size).toBe(250);
  });

  it("avoids collisions with known IDs using a deterministic fallback", () => {
    const collidingId = generateOrderId(NOW, () => 0);
    const next = generateOrderId(NOW, () => 0, [collidingId]);
    expect(next).not.toBe(collidingId);
    expect(next).toMatch(/^STR-[0-9A-Z]+-/);
  });
});

describe("estimated delivery date", () => {
  it("adds four days to the order time", () => {
    expect(calculateEstimatedDeliveryDate(NOW)).toBe("2026-12-23");
  });

  it("rolls over month boundaries correctly", () => {
    expect(calculateEstimatedDeliveryDate(new Date("2026-12-30T10:00:00Z"))).toBe(
      "2027-01-03",
    );
  });

  it("formats the ISO date in UTC without shifting the day", () => {
    const formatted = formatEstimatedDeliveryDate("2026-12-23");
    expect(formatted).toContain("23");
    expect(formatted).toContain("Dec");
    expect(formatted).toContain("2026");
    expect(formatEstimatedDeliveryDate("not-a-date")).toBe("Date unavailable");
  });
});

describe("createOrderSnapshot", () => {
  it("builds an immutable prepaid order from checkout data", () => {
    const order = createOrderSnapshot(createInput());

    expect(order).toMatchObject({
      orderId: expect.any(String),
      createdAt: NOW.toISOString(),
      couponCode: "WELCOME100",
      paymentMethod: "upi",
      paymentMethodLabel: "UPI · Google Pay",
      paymentStatus: "paid",
      amountDueOnDelivery: 0,
      estimatedDeliveryDate: "2026-12-23",
      pricing: SAMPLE_PRICING,
      items: [
        {
          productId: "vayu-drift-low",
          variantId: "vayu-drift-low-uk-9",
          brand: "Vayu",
          name: "Drift Low",
          size: 9,
          quantity: 2,
          price: 899,
          mrp: 1299,
          lineTotal: 1798,
        },
      ],
    });
    expect(order.orderId.startsWith("STR-")).toBe(true);
    // ₹899 × 2 = ₹1,798 subtotal → free delivery → − ₹100 coupon = ₹1,698.
    expect(order.pricing.payable).toBe(1698);
  });

  it("marks cash on delivery orders as due on delivery for the full payable amount", () => {
    const order = createOrderSnapshot(
      createInput({ paymentMethod: "cod", paymentMethodLabel: "Cash on delivery" }),
    );

    expect(order.paymentStatus).toBe("due_on_delivery");
    expect(order.amountDueOnDelivery).toBe(SAMPLE_PRICING.payable);
  });

  it("freezes the snapshot, its items, pricing and items array", () => {
    const order = createOrderSnapshot(createInput());

    expect(Object.isFrozen(order)).toBe(true);
    expect(Object.isFrozen(order.items)).toBe(true);
    expect(Object.isFrozen(order.items[0])).toBe(true);
    expect(Object.isFrozen(order.pricing)).toBe(true);
    expect(() => {
      (order as { orderId: string }).orderId = "HACKED";
    }).toThrow();
    expect(() => {
      (order.items[0] as { quantity: number }).quantity = 99;
    }).toThrow();
  });

  it("copies item data so later source changes do not affect the snapshot", () => {
    const input = createInput();
    const order = createOrderSnapshot(input);

    (input.lines[0] as { name: string }).name = "Changed Later";
    expect(order.items[0]?.name).toBe("Drift Low");
    expect(order.items[0]).not.toBe(input.lines[0]);
  });
});

describe("formatOrderDateTime", () => {
  it("formats a valid ISO timestamp for display", () => {
    const formatted = formatOrderDateTime("2026-12-19T10:00:00.000Z");
    expect(formatted).toContain("2026");
    expect(formatted.length).toBeGreaterThan(8);
  });

  it("returns a safe fallback for invalid timestamps", () => {
    expect(formatOrderDateTime("not-a-date")).toBe("Date unavailable");
  });
});

describe("sanitizeOrderSnapshot", () => {
  it("round-trips a valid snapshot through JSON", () => {
    const order = createOrderSnapshot(createInput());
    const roundTripped = sanitizeOrderSnapshot(
      JSON.parse(JSON.stringify(order)) as unknown,
    );

    expect(roundTripped).toEqual(order);
    expect(Object.isFrozen(roundTripped)).toBe(true);
    expect(Object.isFrozen(roundTripped?.items[0])).toBe(true);
  });

  it("rejects missing or malformed top-level fields", () => {
    const order = createOrderSnapshot(createInput());
    const base = JSON.parse(JSON.stringify(order)) as Record<string, unknown>;

    const invalidValues: unknown[] = [
      null,
      undefined,
      "string",
      42,
      [],
      {},
      { ...base, orderId: "" },
      { ...base, createdAt: "not-a-date" },
      { ...base, items: [] },
      { ...base, items: "nope" },
      { ...base, paymentMethod: "bitcoin" },
      { ...base, paymentStatus: "refunded" },
      { ...base, paymentMethodLabel: "" },
      { ...base, amountDueOnDelivery: -1 },
      { ...base, amountDueOnDelivery: "500" },
      { ...base, estimatedDeliveryDate: "23-12-2026" },
      { ...base, couponCode: 123 },
      { ...base, pricing: null },
      { ...base, pricing: { ...(base.pricing as object), payable: -5 } },
      { ...base, pricing: { totalMrp: 1 } },
    ];

    for (const candidate of invalidValues) {
      expect(sanitizeOrderSnapshot(candidate)).toBeNull();
    }
  });

  it("rejects items with invalid sizes, quantities, prices or text", () => {
    const order = createOrderSnapshot(createInput());
    const base = JSON.parse(JSON.stringify(order)) as {
      items: Record<string, unknown>[];
    };

    const invalidItems: Record<string, unknown>[] = [
      { ...base.items[0], size: 12 },
      { ...base.items[0], size: "9" },
      { ...base.items[0], quantity: 0 },
      { ...base.items[0], quantity: 1.5 },
      { ...base.items[0], price: -1 },
      { ...base.items[0], mrp: "1299" },
      { ...base.items[0], name: "" },
      { ...base.items[0], imageAlt: 123 },
      null as unknown as Record<string, unknown>,
    ];

    for (const badItem of invalidItems) {
      expect(
        sanitizeOrderSnapshot({ ...base, items: [badItem] }),
        JSON.stringify(badItem),
      ).toBeNull();
    }
  });

  it("drops unknown extra properties so persisted orders stay minimal", () => {
    const order = createOrderSnapshot(createInput());
    const withExtras = {
      ...JSON.parse(JSON.stringify(order)),
      cvv: "123",
      cardNumber: "4111 1111 1111 1111",
    };

    const sanitized = sanitizeOrderSnapshot(withExtras);
    expect(sanitized).not.toBeNull();
    const serialized = JSON.stringify(sanitized);
    expect(serialized).not.toContain("cvv");
    expect(serialized).not.toContain("cardNumber");
    expect(serialized).not.toContain("4111 1111");
  });
});

describe("order snapshot persistence", () => {
  it("saves, loads and clears the persisted order in versioned storage", () => {
    const storage = new MemoryStorage();
    const order = createOrderSnapshot(createInput());

    expect(loadOrderSnapshot(storage)).toBeNull();
    expect(saveOrderSnapshot(storage, order)).toBe(true);
    expect(storage.keys()).toEqual([ORDER_STORAGE_KEY]);
    expect(loadOrderSnapshot(storage)).toEqual(order);

    clearOrderSnapshot(storage);
    expect(loadOrderSnapshot(storage)).toBeNull();
    expect(storage.keys()).toEqual([]);
  });

  it("never persists raw card data or CVV", () => {
    const storage = new MemoryStorage();
    const order = createOrderSnapshot(
      createInput({
        paymentMethod: "card",
        paymentMethodLabel: "Card · Visa ending 1111",
      }),
    );
    saveOrderSnapshot(storage, order);

    const raw = storage.getItem(ORDER_STORAGE_KEY) ?? "";
    expect(raw).toContain("Card · Visa ending 1111");
    expect(raw).not.toContain("4111 1111 1111 1111");
    expect(raw).not.toContain("cvv");
    expect(raw).not.toContain("12/34");
  });

  it("returns null for corrupted persisted JSON and handles failing storage", () => {
    const storage = new MemoryStorage();
    storage.setItem(ORDER_STORAGE_KEY, "{not-json");
    expect(loadOrderSnapshot(storage)).toBeNull();

    const failingStorage: StorageLike = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("quota");
      },
      removeItem() {
        throw new Error("blocked");
      },
    };

    const order: OrderSnapshot = createOrderSnapshot(createInput());
    expect(loadOrderSnapshot(failingStorage)).toBeNull();
    expect(saveOrderSnapshot(failingStorage, order)).toBe(false);
    expect(() => clearOrderSnapshot(failingStorage)).not.toThrow();
    expect(loadOrderSnapshot(null)).toBeNull();
  });
});
