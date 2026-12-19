import { describe, expect, it } from "vitest";

import { products } from "@/data/products";
import { sanitizeBagState, EMPTY_BAG_STATE, addBagItem } from "@/lib/bag";
import {
  BAG_STORAGE_KEY,
  getBrowserStorage,
  ORDER_STORAGE_KEY,
  readJson,
  readStoredText,
  removeStoredItem,
  writeJson,
  type StorageLike,
} from "@/lib/storage";
import type { PersistedBagState } from "@/types/bag";

class MemoryStorage implements StorageLike {
  readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

describe("storage keys", () => {
  it("uses versioned keys for the bag and order", () => {
    expect(BAG_STORAGE_KEY).toBe("stride.bag.v1");
    expect(ORDER_STORAGE_KEY).toBe("stride.order.v1");
  });
});

describe("readJson / writeJson / removeStoredItem", () => {
  it("round-trips JSON values through a StorageLike", () => {
    const storage = new MemoryStorage();
    const value = { version: 1, items: [], couponCode: "MOVE15" };

    expect(writeJson(storage, "key", value)).toBe(true);
    expect(readJson(storage, "key")).toEqual(value);
  });

  it("returns null when the key is missing", () => {
    expect(readJson(new MemoryStorage(), "missing")).toBeNull();
  });

  it("returns null for corrupted JSON without throwing", () => {
    const storage = new MemoryStorage();
    storage.setItem("broken", "{not valid json");
    expect(readJson(storage, "broken")).toBeNull();
  });

  it("returns null when storage is unavailable", () => {
    expect(readJson(null, "key")).toBeNull();
    expect(writeJson(null, "key", { a: 1 })).toBe(false);
  });

  it("turns storage exceptions into safe return values", () => {
    const failingStorage: StorageLike = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("quota exceeded");
      },
      removeItem() {
        throw new Error("blocked");
      },
    };

    expect(readJson(failingStorage, "key")).toBeNull();
    expect(writeJson(failingStorage, "key", { a: 1 })).toBe(false);
    expect(() => removeStoredItem(failingStorage, "key")).not.toThrow();
    expect(() => removeStoredItem(null, "key")).not.toThrow();
  });

  it("removes stored items", () => {
    const storage = new MemoryStorage();
    storage.setItem("key", "value");
    removeStoredItem(storage, "key");
    expect(storage.values.has("key")).toBe(false);
  });

  it("exposes raw stored text, including corrupted payloads, so it can be cleaned", () => {
    const storage = new MemoryStorage();
    expect(readStoredText(storage, "missing")).toBeNull();
    storage.setItem("broken", "{not valid json");
    expect(readStoredText(storage, "broken")).toBe("{not valid json");
    expect(readStoredText(null, "broken")).toBeNull();
  });

  it("returns null for browser storage outside the browser", () => {
    expect(typeof window).toBe("undefined");
    expect(getBrowserStorage("local")).toBeNull();
    expect(getBrowserStorage("session")).toBeNull();
  });
});

describe("corrupted persisted bag behavior", () => {
  it("ignores invalid JSON and falls back to an empty bag", () => {
    const storage = new MemoryStorage();
    storage.setItem(BAG_STORAGE_KEY, "{oops");
    const raw = readJson(storage, BAG_STORAGE_KEY);
    expect(sanitizeBagState(raw, products)).toEqual(EMPTY_BAG_STATE);
  });

  it("cleans a partially valid persisted bag and keeps valid lines and coupon", () => {
    const storage = new MemoryStorage();
    storage.setItem(
      BAG_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        items: [
          { productId: "vayu-drift-low", variantId: "vayu-drift-low-uk-9", quantity: 2 },
          { productId: "deleted-product", variantId: "gone", quantity: 1 },
          { productId: "vayu-drift-low", variantId: "vayu-drift-low-uk-10", quantity: 1 },
          { productId: "vayu-drift-low", variantId: "vayu-drift-low-uk-8", quantity: 10 },
          { productId: "vayu-drift-low", variantId: "vayu-drift-low-uk-8", quantity: 5 },
        ],
        couponCode: " welcome100 ",
      }),
    );

    const sanitized = sanitizeBagState(
      readJson(storage, BAG_STORAGE_KEY),
      products,
    );

    expect(sanitized).toEqual({
      version: 1,
      items: [
        { productId: "vayu-drift-low", variantId: "vayu-drift-low-uk-9", quantity: 2 },
        { productId: "vayu-drift-low", variantId: "vayu-drift-low-uk-8", quantity: 10 },
      ],
      couponCode: "WELCOME100",
    });
  });

  it("persisted bag state never contains derived totals", () => {
    const added = addBagItem(
      EMPTY_BAG_STATE,
      products,
      "vayu-drift-low",
      "vayu-drift-low-uk-9",
      2,
    );
    const storage = new MemoryStorage();
    writeJson(storage, BAG_STORAGE_KEY, added);

    const raw = storage.getItem(BAG_STORAGE_KEY) ?? "";
    expect(raw).toContain("quantity");
    expect(raw).not.toContain("payable");
    expect(raw).not.toContain("deliveryFee");
    expect(raw).not.toContain("lineTotal");
  });

  it("keeps a persisted bag shape typed as PersistedBagState", () => {
    const stored: PersistedBagState = { version: 1, items: [], couponCode: null };
    expect(sanitizeBagState(stored, products)).toEqual(EMPTY_BAG_STATE);
  });
});
