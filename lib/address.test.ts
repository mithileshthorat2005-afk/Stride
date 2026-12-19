import { describe, expect, it } from "vitest";

import { savedAddresses } from "@/data/addresses";
import {
  isDeliveryAddressValid,
  normalizeAddressDraft,
  normalizeMobile,
  toAddressDraft,
  validateAddressDraft,
} from "@/lib/address";
import type { AddressDraft, DeliveryAddress } from "@/types/address";

const validDraft: AddressDraft = {
  fullName: "Meera Iyer",
  mobile: "9876543210",
  line1: "22, Jasmine Apartments, FC Road",
  city: "Pune",
  state: "Maharashtra",
  pinCode: "411004",
};

describe("saved demo addresses", () => {
  it("provides at least two clearly fictional addresses with unique IDs", () => {
    expect(savedAddresses.length).toBeGreaterThanOrEqual(2);
    const ids = savedAddresses.map((address) => address.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("contains only valid Indian delivery details", () => {
    for (const address of savedAddresses) {
      expect(isDeliveryAddressValid(address)).toBe(true);
      expect(address.label.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("normalizeMobile", () => {
  it("keeps a plain 10-digit number", () => {
    expect(normalizeMobile("9876543210")).toBe("9876543210");
  });

  it("strips spaces, dashes, +91 and a leading trunk zero", () => {
    expect(normalizeMobile("+91 98765-43210")).toBe("9876543210");
    expect(normalizeMobile("91 98765 43210")).toBe("9876543210");
    expect(normalizeMobile("09876543210")).toBe("9876543210");
    expect(normalizeMobile("(987) 654 3210")).toBe("9876543210");
  });
});

describe("validateAddressDraft", () => {
  it("accepts a complete valid address", () => {
    expect(validateAddressDraft(validDraft)).toEqual({
      valid: true,
      errors: {},
    });
  });

  it("accepts +91 and trunk-zero mobile formats", () => {
    expect(
      validateAddressDraft({ ...validDraft, mobile: "+91 98765 43210" }).valid,
    ).toBe(true);
    expect(
      validateAddressDraft({ ...validDraft, mobile: "09876543210" }).valid,
    ).toBe(true);
  });

  it("reports an error for every empty field", () => {
    const result = validateAddressDraft({
      fullName: "",
      mobile: "",
      line1: "",
      city: "",
      state: "",
      pinCode: "",
    });

    expect(result.valid).toBe(false);
    expect(Object.keys(result.errors).sort()).toEqual([
      "city",
      "fullName",
      "line1",
      "mobile",
      "pinCode",
      "state",
    ]);
  });

  it("rejects malformed Indian mobile numbers", () => {
    for (const mobile of [
      "5876543210", // does not start 6-9
      "98765", // too short
      "98765432101", // too long
      "98765abcde", // non-digits
      "+1 98765 43210", // wrong country code
    ]) {
      const result = validateAddressDraft({ ...validDraft, mobile });
      expect(result.valid, mobile).toBe(false);
      expect(result.errors.mobile).toBeDefined();
    }
  });

  it("rejects PIN codes that are not six digits starting 1-9", () => {
    for (const pinCode of ["011001", "41100", "4110012", "41100a"]) {
      const result = validateAddressDraft({ ...validDraft, pinCode });
      expect(result.valid, pinCode).toBe(false);
      expect(result.errors.pinCode).toBeDefined();
    }
  });

  it("rejects too-short name, address line, city and state", () => {
    const result = validateAddressDraft({
      ...validDraft,
      fullName: " A ",
      line1: "12",
      city: "P",
      state: "M",
    });

    expect(result.errors.fullName).toBeDefined();
    expect(result.errors.line1).toBeDefined();
    expect(result.errors.city).toBeDefined();
    expect(result.errors.state).toBeDefined();
  });
});

describe("normalizeAddressDraft and conversions", () => {
  it("trims fields and normalizes the mobile number before saving", () => {
    const normalized = normalizeAddressDraft({
      fullName: "  Meera Iyer ",
      mobile: "+91 98765 43210",
      line1: " 22, Jasmine Apartments, FC Road ",
      city: " Pune ",
      state: " Maharashtra ",
      pinCode: " 411004 ",
    });

    expect(normalized).toEqual(validDraft);
  });

  it("converts a saved address into an editable draft", () => {
    const saved: DeliveryAddress = {
      id: "address-test",
      label: "Home",
      ...validDraft,
    };
    expect(toAddressDraft(saved)).toEqual(validDraft);
  });
});
