import { BANKS, UPI_APPS, UPI_FAILURE_ID } from "@/data/payment-options";
import { formatINR } from "@/lib/currency";
import type {
  PaymentDraft,
  PaymentMethodId,
  PaymentValidationErrors,
  PaymentValidationResult,
} from "@/types/payment";

/** Cash on delivery is available strictly below this payable amount. */
export const COD_MAX_PAYABLE_EXCLUSIVE = 5000;

/** Demo UPI ID shape: a handle, an @ and a provider such as "upi" or "okaxis". */
export const UPI_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{1,}@[a-z]{2,}$/i;

export type CardBrand = "Visa" | "Mastercard" | "RuPay";

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

/** Formats a card number in groups of four digits, up to 16 digits. */
export function formatCardNumber(input: string): string {
  const digits = digitsOnly(input).slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

/**
 * Best-effort brand detection from public test-range prefixes. This is not a
 * real BIN lookup and is only used for mock validation and display.
 */
export function detectCardBrand(cardNumber: string): CardBrand | null {
  const digits = digitsOnly(cardNumber);
  if (!digits) {
    return null;
  }
  if (digits.startsWith("4")) {
    return "Visa";
  }
  if (/^5[1-5]/.test(digits)) {
    return "Mastercard";
  }
  if (digits.length >= 4) {
    const prefix = Number(digits.slice(0, 4));
    if (prefix >= 2221 && prefix <= 2720) {
      return "Mastercard";
    }
  }
  if (/^(60|65|81|82)/.test(digits)) {
    return "RuPay";
  }
  return null;
}

/**
 * Formats expiry input as MM/YY. A first digit above 1 is treated as a
 * single-digit month and prefixed with 0 while typing.
 */
export function formatExpiry(input: string): string {
  const digits = digitsOnly(input).slice(0, 4);
  if (digits.length <= 2) {
    return digits;
  }

  const firstDigit = digits.charAt(0);
  const month = firstDigit > "1" ? `0${firstDigit}` : digits.slice(0, 2);
  const rest = firstDigit > "1" ? digits.slice(1) : digits.slice(2);
  return `${month}/${rest}`;
}

export function formatCvv(input: string): string {
  return digitsOnly(input).slice(0, 3);
}

interface ParsedExpiry {
  month: number;
  year: number;
}

function parseExpiry(expiry: string): ParsedExpiry | null {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry.trim());
  if (!match) {
    return null;
  }

  return { month: Number(match[1]), year: 2000 + Number(match[2]) };
}

/** True when a well-formed MM/YY expiry is before the current month. */
export function isExpiryInPast(expiry: string, now: Date = new Date()): boolean {
  const parsed = parseExpiry(expiry);
  if (!parsed) {
    return false;
  }

  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return (
    parsed.year < currentYear ||
    (parsed.year === currentYear && parsed.month < currentMonth)
  );
}

/**
 * Pure validation for the mock payment form. Returns field-level errors plus a
 * safe method label for the order snapshot. No network request is made and no
 * real payment credential is verified.
 */
export function validatePayment(
  draft: PaymentDraft,
  payable: number,
  now: Date = new Date(),
): PaymentValidationResult {
  const errors: PaymentValidationErrors = {};

  if (!draft.method) {
    errors.method = "Select a payment method.";
    return {
      valid: false,
      method: null,
      methodLabel: null,
      simulatedFailure: false,
      errors,
    };
  }

  const method: PaymentMethodId = draft.method;
  let methodLabel: string | null = null;
  let simulatedFailure = false;

  switch (method) {
    case "upi": {
      const upiId = draft.upiId.trim();
      const app =
        UPI_APPS.find((candidate) => candidate.id === draft.upiAppId) ?? null;

      if (upiId) {
        if (!UPI_ID_PATTERN.test(upiId)) {
          errors.upi = "Enter a valid UPI ID, like demo@upi.";
        } else {
          methodLabel = `UPI · ${upiId.toLowerCase()}`;
          simulatedFailure = upiId.toLowerCase() === UPI_FAILURE_ID;
        }
      } else if (app) {
        methodLabel = `UPI · ${app.label}`;
      } else {
        errors.upi = "Choose a UPI app or enter a UPI ID.";
      }
      break;
    }
    case "card": {
      const digits = digitsOnly(draft.card.number);
      const brand = detectCardBrand(digits);

      if (digits.length !== 16) {
        errors.cardNumber = "Enter a 16-digit card number.";
      } else if (!brand) {
        errors.cardNumber = "Use a Visa, Mastercard or RuPay demo card.";
      }
      if (draft.card.holder.trim().length < 2) {
        errors.cardHolder = "Enter the cardholder name.";
      }

      const expiry = draft.card.expiry.trim();
      if (!parseExpiry(expiry)) {
        errors.cardExpiry = "Enter the expiry as MM/YY.";
      } else if (isExpiryInPast(expiry, now)) {
        errors.cardExpiry = "This card has expired.";
      }

      if (!/^\d{3}$/.test(draft.card.cvv.trim())) {
        errors.cardCvv = "Enter the 3-digit CVV.";
      }

      if (brand && digits.length === 16) {
        methodLabel = `Card · ${brand} ending ${digits.slice(-4)}`;
      }
      break;
    }
    case "netbanking": {
      const bank =
        BANKS.find((candidate) => candidate.id === draft.bankId) ?? null;
      if (!bank) {
        errors.bank = "Select a bank to continue.";
      } else {
        methodLabel = `Net banking · ${bank.name}`;
      }
      break;
    }
    case "cod": {
      if (payable >= COD_MAX_PAYABLE_EXCLUSIVE) {
        errors.cod = `Cash on delivery is available only for orders below ${formatINR(COD_MAX_PAYABLE_EXCLUSIVE)}.`;
      } else {
        methodLabel = "Cash on delivery";
      }
      break;
    }
  }

  const valid = Object.keys(errors).length === 0 && methodLabel !== null;
  if (!valid || methodLabel === null) {
    return {
      valid: false,
      method,
      methodLabel: null,
      simulatedFailure,
      errors,
    };
  }

  return {
    valid: true,
    method,
    methodLabel,
    simulatedFailure,
    errors,
  };
}
