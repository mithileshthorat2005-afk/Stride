import { describe, expect, it } from "vitest";

import {
  COD_MAX_PAYABLE_EXCLUSIVE,
  detectCardBrand,
  digitsOnly,
  formatCardNumber,
  formatCvv,
  formatExpiry,
  isExpiryInPast,
  UPI_ID_PATTERN,
  validatePayment,
} from "@/lib/payment-validation";
import {
  EMPTY_CARD_DRAFT,
  EMPTY_PAYMENT_DRAFT,
  type PaymentDraft,
} from "@/types/payment";

const NOW = new Date("2026-12-19T12:00:00Z");

function draftWith(overrides: Partial<PaymentDraft>): PaymentDraft {
  return { ...EMPTY_PAYMENT_DRAFT, ...overrides };
}

function cardDraft(
  card: Partial<PaymentDraft["card"]>,
  method: PaymentDraft["method"] = "card",
): PaymentDraft {
  return draftWith({
    method,
    card: {
      ...EMPTY_CARD_DRAFT,
      number: "4111 1111 1111 1111",
      holder: "Demo Shopper",
      expiry: "12/34",
      cvv: "123",
      ...card,
    },
  });
}

describe("input formatting helpers", () => {
  it("digitsOnly strips every non-digit character", () => {
    expect(digitsOnly("4111-1111 1111_abcd")).toBe("411111111111");
    expect(digitsOnly("12/34")).toBe("1234");
  });

  it("formats card numbers in groups of four and caps at 16 digits", () => {
    expect(formatCardNumber("4111111111111111")).toBe("4111 1111 1111 1111");
    expect(formatCardNumber("4111-1111-1111-1111-9999")).toBe(
      "4111 1111 1111 1111",
    );
    expect(formatCardNumber("41111")).toBe("4111 1");
    expect(formatCardNumber("abc")).toBe("");
  });

  it("formats expiry as MM/YY while typing", () => {
    expect(formatExpiry("1")).toBe("1");
    expect(formatExpiry("12")).toBe("12");
    expect(formatExpiry("123")).toBe("12/3");
    expect(formatExpiry("1234")).toBe("12/34");
    expect(formatExpiry("228")).toBe("02/28");
    expect(formatExpiry("12/345")).toBe("12/34");
  });

  it("keeps CVV to three digits", () => {
    expect(formatCvv("12a34")).toBe("123");
    expect(formatCvv("")).toBe("");
  });
});

describe("card brand detection", () => {
  it("detects Visa, Mastercard and RuPay demo ranges", () => {
    expect(detectCardBrand("4111 1111 1111 1111")).toBe("Visa");
    expect(detectCardBrand("5555 5555 5555 4444")).toBe("Mastercard");
    expect(detectCardBrand("2221 0000 0000 0009")).toBe("Mastercard");
    expect(detectCardBrand("2720 9999 9999 9999")).toBe("Mastercard");
    expect(detectCardBrand("6076 9000 0000 0000")).toBe("RuPay");
    expect(detectCardBrand("6521 0000 0000 0000")).toBe("RuPay");
    expect(detectCardBrand("8100 0000 0000 0000")).toBe("RuPay");
    expect(detectCardBrand("8200 0000 0000 0000")).toBe("RuPay");
  });

  it("returns null for unsupported or empty prefixes", () => {
    expect(detectCardBrand("9999 9999 9999 9999")).toBeNull();
    expect(detectCardBrand("2721 0000 0000 0000")).toBeNull();
    expect(detectCardBrand("")).toBeNull();
  });
});

describe("expiry validation", () => {
  it("treats the current month as valid and earlier months as past", () => {
    expect(isExpiryInPast("12/26", NOW)).toBe(false);
    expect(isExpiryInPast("01/27", NOW)).toBe(false);
    expect(isExpiryInPast("11/26", NOW)).toBe(true);
    expect(isExpiryInPast("12/25", NOW)).toBe(true);
  });

  it("returns false for malformed expiry formats", () => {
    expect(isExpiryInPast("13/26", NOW)).toBe(false);
    expect(isExpiryInPast("00/27", NOW)).toBe(false);
    expect(isExpiryInPast("2027-01", NOW)).toBe(false);
  });
});

describe("validatePayment — method selection", () => {
  it("requires a payment method", () => {
    const result = validatePayment(EMPTY_PAYMENT_DRAFT, 1000, NOW);
    expect(result.valid).toBe(false);
    expect(result.method).toBeNull();
    expect(result.methodLabel).toBeNull();
    expect(result.errors.method).toBe("Select a payment method.");
  });
});

describe("validatePayment — UPI", () => {
  it("accepts a selected UPI app with a safe label", () => {
    const result = validatePayment(
      draftWith({ method: "upi", upiAppId: "google-pay" }),
      1000,
      NOW,
    );
    expect(result).toMatchObject({
      valid: true,
      method: "upi",
      methodLabel: "UPI · Google Pay",
      simulatedFailure: false,
      errors: {},
    });
  });

  it("accepts a well-formed UPI ID", () => {
    const result = validatePayment(
      draftWith({ method: "upi", upiId: "  demo@upi  " }),
      1000,
      NOW,
    );
    expect(result).toMatchObject({
      valid: true,
      methodLabel: "UPI · demo@upi",
      simulatedFailure: false,
    });
  });

  it("accepts common UPI handle formats", () => {
    for (const upiId of ["shopper@okaxis", "first.last@ybl", "9876543210@paytm"]) {
      expect(UPI_ID_PATTERN.test(upiId), upiId).toBe(true);
      expect(
        validatePayment(draftWith({ method: "upi", upiId }), 1000, NOW).valid,
      ).toBe(true);
    }
  });

  it("rejects malformed UPI IDs", () => {
    for (const upiId of ["demo", "demo@", "@upi", "de mo@upi", "a@upi", "demo@u"]) {
      expect(UPI_ID_PATTERN.test(upiId), upiId).toBe(false);
      const result = validatePayment(
        draftWith({ method: "upi", upiId }),
        1000,
        NOW,
      );
      expect(result.valid, upiId).toBe(false);
      expect(result.errors.upi).toBe("Enter a valid UPI ID, like demo@upi.");
    }
  });

  it("gives a typed UPI ID precedence over a selected app", () => {
    const result = validatePayment(
      draftWith({ method: "upi", upiAppId: "phonepe", upiId: "bad id" }),
      1000,
      NOW,
    );
    expect(result.valid).toBe(false);
    expect(result.errors.upi).toBeDefined();
  });

  it("requires either an app or a UPI ID", () => {
    const result = validatePayment(
      draftWith({ method: "upi", upiAppId: null, upiId: "  " }),
      1000,
      NOW,
    );
    expect(result.valid).toBe(false);
    expect(result.errors.upi).toBe("Choose a UPI app or enter a UPI ID.");
  });

  it("marks fail@upi as a valid simulated failure", () => {
    const result = validatePayment(
      draftWith({ method: "upi", upiId: "fail@upi" }),
      1000,
      NOW,
    );
    expect(result.valid).toBe(true);
    expect(result.simulatedFailure).toBe(true);
    expect(result.methodLabel).toBe("UPI · fail@upi");
  });

  it("does not treat other IDs that resemble fail@upi as failures", () => {
    const result = validatePayment(
      draftWith({ method: "upi", upiId: "fail@upix" }),
      1000,
      NOW,
    );
    expect(result.valid).toBe(true);
    expect(result.simulatedFailure).toBe(false);
  });
});

describe("validatePayment — card", () => {
  it("accepts a valid Visa demo card and reports only a safe label", () => {
    const result = validatePayment(cardDraft({}), 1000, NOW);
    expect(result).toMatchObject({
      valid: true,
      method: "card",
      methodLabel: "Card · Visa ending 1111",
      simulatedFailure: false,
      errors: {},
    });
    if (result.valid) {
      expect(result.methodLabel).not.toContain("12/34");
      expect(result.methodLabel).not.toContain("123");
      expect(result.methodLabel).not.toContain("Demo Shopper");
    }
  });

  it("labels Mastercard and RuPay demo cards with their brand and last four", () => {
    const mastercard = validatePayment(
      cardDraft({ number: "5555 5555 5555 4444" }),
      1000,
      NOW,
    );
    expect(mastercard).toMatchObject({
      valid: true,
      methodLabel: "Card · Mastercard ending 4444",
    });

    const rupay = validatePayment(
      cardDraft({ number: "6076 9000 0000 0000" }),
      1000,
      NOW,
    );
    expect(rupay).toMatchObject({
      valid: true,
      methodLabel: "Card · RuPay ending 0000",
    });
  });

  it("reports every missing or malformed card field", () => {
    const result = validatePayment(
      cardDraft({ number: "", holder: " ", expiry: "", cvv: "" }),
      1000,
      NOW,
    );
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual({
      cardNumber: "Enter a 16-digit card number.",
      cardHolder: "Enter the cardholder name.",
      cardExpiry: "Enter the expiry as MM/YY.",
      cardCvv: "Enter the 3-digit CVV.",
    });
  });

  it("rejects short numbers and unsupported 16-digit prefixes", () => {
    const short = validatePayment(
      cardDraft({ number: "4111 1111" }),
      1000,
      NOW,
    );
    expect(short.errors.cardNumber).toBe("Enter a 16-digit card number.");

    const unsupported = validatePayment(
      cardDraft({ number: "9999 9999 9999 9999" }),
      1000,
      NOW,
    );
    expect(unsupported.errors.cardNumber).toBe(
      "Use a Visa, Mastercard or RuPay demo card.",
    );
  });

  it("rejects expired cards and invalid months", () => {
    expect(
      validatePayment(cardDraft({ expiry: "11/26" }), 1000, NOW).errors
        .cardExpiry,
    ).toBe("This card has expired.");
    expect(
      validatePayment(cardDraft({ expiry: "12/26" }), 1000, NOW).valid,
    ).toBe(true);
    expect(
      validatePayment(cardDraft({ expiry: "13/28" }), 1000, NOW).errors
        .cardExpiry,
    ).toBe("Enter the expiry as MM/YY.");
    expect(
      validatePayment(cardDraft({ expiry: "00/28" }), 1000, NOW).errors
        .cardExpiry,
    ).toBe("Enter the expiry as MM/YY.");
  });

  it("requires exactly three CVV digits", () => {
    expect(
      validatePayment(cardDraft({ cvv: "12" }), 1000, NOW).errors.cardCvv,
    ).toBe("Enter the 3-digit CVV.");
    expect(
      validatePayment(cardDraft({ cvv: "12a" }), 1000, NOW).valid,
    ).toBe(false);
  });
});

describe("validatePayment — net banking", () => {
  it("requires a known bank", () => {
    const missing = validatePayment(
      draftWith({ method: "netbanking", bankId: null }),
      1000,
      NOW,
    );
    expect(missing.valid).toBe(false);
    expect(missing.errors.bank).toBe("Select a bank to continue.");

    const unknown = validatePayment(
      draftWith({ method: "netbanking", bankId: "not-a-bank" }),
      1000,
      NOW,
    );
    expect(unknown.valid).toBe(false);
  });

  it("accepts popular and additional banks with safe labels", () => {
    expect(
      validatePayment(
        draftWith({ method: "netbanking", bankId: "hdfc" }),
        1000,
        NOW,
      ),
    ).toMatchObject({
      valid: true,
      methodLabel: "Net banking · HDFC Bank",
    });
    expect(
      validatePayment(
        draftWith({ method: "netbanking", bankId: "canara" }),
        1000,
        NOW,
      ),
    ).toMatchObject({
      valid: true,
      methodLabel: "Net banking · Canara Bank",
    });
  });
});

describe("validatePayment — cash on delivery", () => {
  const cod = draftWith({ method: "cod" });

  it("is available strictly below ₹5,000 payable", () => {
    expect(COD_MAX_PAYABLE_EXCLUSIVE).toBe(5000);
    expect(validatePayment(cod, 0, NOW)).toMatchObject({
      valid: true,
      methodLabel: "Cash on delivery",
    });
    expect(validatePayment(cod, 4999, NOW).valid).toBe(true);
  });

  it("is unavailable at exactly ₹5,000 and above", () => {
    for (const payable of [5000, 5001, 12_499]) {
      const result = validatePayment(cod, payable, NOW);
      expect(result.valid, String(payable)).toBe(false);
      expect(result.errors.cod).toBe(
        "Cash on delivery is available only for orders below ₹5,000.",
      );
    }
  });
});
