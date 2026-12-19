export const PAYMENT_METHOD_IDS = ["upi", "card", "netbanking", "cod"] as const;

export type PaymentMethodId = (typeof PAYMENT_METHOD_IDS)[number];

export interface CardDraft {
  number: string;
  holder: string;
  expiry: string;
  cvv: string;
}

/**
 * Transient payment form state. Card and UPI fields live only in component
 * memory for the current checkout visit and are never persisted.
 */
export interface PaymentDraft {
  method: PaymentMethodId | null;
  upiAppId: string | null;
  upiId: string;
  card: CardDraft;
  bankId: string | null;
}

export const EMPTY_CARD_DRAFT: CardDraft = {
  number: "",
  holder: "",
  expiry: "",
  cvv: "",
};

export const EMPTY_PAYMENT_DRAFT: PaymentDraft = {
  method: null,
  upiAppId: null,
  upiId: "",
  card: EMPTY_CARD_DRAFT,
  bankId: null,
};

export type PaymentField =
  | "method"
  | "upi"
  | "cardNumber"
  | "cardHolder"
  | "cardExpiry"
  | "cardCvv"
  | "bank"
  | "cod";

export type PaymentValidationErrors = Partial<Record<PaymentField, string>>;

export type PaymentValidationResult =
  | {
      valid: true;
      method: PaymentMethodId;
      /** Safe, human-readable label stored on the order. Never card data. */
      methodLabel: string;
      /** True only for the documented fail@upi demo path. */
      simulatedFailure: boolean;
      errors: PaymentValidationErrors;
    }
  | {
      valid: false;
      method: PaymentMethodId | null;
      methodLabel: null;
      simulatedFailure: boolean;
      errors: PaymentValidationErrors;
    };

export type PaymentStatus =
  | { status: "idle" }
  | { status: "processing" }
  | { status: "success" }
  | { status: "failed"; message: string };
