"use client";

import {
  Banknote,
  CreditCard,
  Landmark,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

import { BANKS, DEMO_CARDS, UPI_APPS } from "@/data/payment-options";
import { formatINR } from "@/lib/currency";
import {
  COD_MAX_PAYABLE_EXCLUSIVE,
  detectCardBrand,
  formatCardNumber,
  formatCvv,
  formatExpiry,
  validatePayment,
} from "@/lib/payment-validation";
import {
  EMPTY_CARD_DRAFT,
  EMPTY_PAYMENT_DRAFT,
  type CardDraft,
  type PaymentDraft,
  type PaymentField,
  type PaymentMethodId,
} from "@/types/payment";

interface PaymentSectionProps {
  payment: PaymentDraft;
  onChange: (next: PaymentDraft) => void;
  payable: number;
  disabled?: boolean;
  /** True when cash on delivery was selected but the order is now ₹5,000+. */
  invalidatedCod?: boolean;
}

interface MethodOption {
  id: PaymentMethodId;
  title: string;
  description: string;
  icon: LucideIcon;
}

const METHOD_OPTIONS: readonly MethodOption[] = [
  {
    id: "upi",
    title: "UPI",
    description: "Google Pay, PhonePe, Paytm or a demo UPI ID",
    icon: Smartphone,
  },
  {
    id: "card",
    title: "Card",
    description: "Visa, Mastercard or RuPay demo cards",
    icon: CreditCard,
  },
  {
    id: "netbanking",
    title: "Net banking",
    description: "Popular Indian banks",
    icon: Landmark,
  },
  {
    id: "cod",
    title: "Cash on delivery",
    description: "Pay when your order arrives",
    icon: Banknote,
  },
];

/** Shared classes for the mock payment inputs. */
function inputClasses(hasError: boolean): string {
  return `mt-1.5 h-11 w-full border bg-transparent px-3 text-sm placeholder:text-muted focus:border-ink ${
    hasError ? "border-danger" : "border-line"
  }`;
}

/**
 * Mock payment method picker. All validation comes from the pure
 * `validatePayment` function; this component only formats input and shows
 * field-level messages once a field has been touched.
 */
export function PaymentSection({
  payment,
  onChange,
  payable,
  disabled = false,
  invalidatedCod = false,
}: PaymentSectionProps) {
  const [touched, setTouched] = useState<readonly PaymentField[]>([]);

  const validation = validatePayment(payment, payable, new Date());
  const codAvailable = payable < COD_MAX_PAYABLE_EXCLUSIVE;

  function markTouched(field: PaymentField) {
    setTouched((previous) =>
      previous.includes(field) ? previous : [...previous, field],
    );
  }

  function clearTouched(field: PaymentField) {
    setTouched((previous) => previous.filter((entry) => entry !== field));
  }

  function showError(field: PaymentField): string | undefined {
    return touched.includes(field) ? validation.errors[field] : undefined;
  }

  function selectMethod(method: PaymentMethodId) {
    if (disabled || payment.method === method) {
      return;
    }

    // Switching methods clears every method-specific value, including any
    // card fields kept in memory.
    setTouched([]);
    onChange({ ...EMPTY_PAYMENT_DRAFT, method, card: { ...EMPTY_CARD_DRAFT } });
  }

  function updateCard(field: keyof CardDraft, value: string) {
    onChange({ ...payment, card: { ...payment.card, [field]: value } });
  }

  const brand = detectCardBrand(payment.card.number);
  const upiError = showError("upi");
  const cardNumberError = showError("cardNumber");
  const cardHolderError = showError("cardHolder");
  const cardExpiryError = showError("cardExpiry");
  const cardCvvError = showError("cardCvv");

  return (
    <section
      aria-labelledby="payment-heading"
      className="border border-line p-5 sm:p-6"
    >
      <div className="flex items-baseline gap-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-muted">
          02
        </span>
        <h2 id="payment-heading" className="font-display text-xl font-medium">
          Payment method
        </h2>
      </div>

      <p className="mt-3 border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-ink">
        Demo payment — no real money will be charged. Use fictional payment
        details only.
      </p>

      <fieldset disabled={disabled} className="mt-5">
        <legend className="sr-only">Payment method</legend>
        <div className="grid gap-3">
          {METHOD_OPTIONS.map((option) => {
            const Icon = option.icon;
            const isCod = option.id === "cod";
            const unavailable = isCod && !codAvailable;
            const isSelected = payment.method === option.id;

            return (
              <label
                key={option.id}
                className={`flex items-start gap-3 border p-4 transition-colors ${
                  unavailable
                    ? "cursor-not-allowed border-line/70 text-muted"
                    : isSelected
                      ? "cursor-pointer border-ink bg-surface/60"
                      : "cursor-pointer border-line hover:border-ink/60"
                } ${disabled ? "cursor-not-allowed opacity-70" : ""}`}
              >
                <input
                  type="radio"
                  name="payment-method"
                  value={option.id}
                  checked={isSelected}
                  disabled={unavailable}
                  onChange={() => selectMethod(option.id)}
                  className="mt-1 h-4 w-4 shrink-0 accent-ink"
                />
                <Icon
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0"
                  strokeWidth={1.6}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {option.title}
                    {isSelected ? (
                      <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-success">
                        Selected
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                    {unavailable
                      ? "Available only for orders below ₹5,000"
                      : option.description}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {invalidatedCod ? (
        <p
          role="status"
          className="mt-3 border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-ink"
        >
          Cash on delivery was removed because your order is no longer below
          ₹5,000. Choose another payment method to continue.
        </p>
      ) : null}

      {payment.method === "upi" ? (
        <div className="mt-4 border border-line p-4 sm:p-5">
          <fieldset disabled={disabled}>
            <legend className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
              Choose a UPI app
            </legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {UPI_APPS.map((app) => {
                const isSelected = payment.upiAppId === app.id;

                return (
                  <button
                    key={app.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      clearTouched("upi");
                      onChange({
                        ...payment,
                        upiAppId: app.id,
                        upiId: "",
                      });
                    }}
                    className={`min-h-11 border px-4 text-sm transition-colors ${
                      isSelected
                        ? "border-ink bg-ink text-canvas"
                        : "border-line hover:border-ink"
                    }`}
                  >
                    {app.label}
                  </button>
                );
              })}
            </div>

            <label
              htmlFor="upi-id"
              className="mt-4 block text-xs font-medium text-ink"
            >
              UPI ID
            </label>
            <input
              id="upi-id"
              type="text"
              value={payment.upiId}
              onChange={(event) => {
                onChange({
                  ...payment,
                  upiId: event.target.value,
                  upiAppId: null,
                });
              }}
              onBlur={() => markTouched("upi")}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="demo@upi"
              aria-invalid={upiError ? true : undefined}
              aria-describedby={
                upiError ? "upi-id-hint upi-id-error" : "upi-id-hint"
              }
              className={inputClasses(Boolean(upiError))}
            />
            <p id="upi-id-hint" className="mt-1 text-xs leading-relaxed text-muted">
              Demo only. Selecting an app clears this field; typing an ID clears
              the app. Use fail@upi to preview a failed payment.
            </p>
            {upiError ? (
              <p
                id="upi-id-error"
                role="alert"
                className="mt-1 text-xs leading-relaxed text-danger"
              >
                {upiError}
              </p>
            ) : null}
          </fieldset>
        </div>
      ) : null}

      {payment.method === "card" ? (
        <div className="mt-4 border border-line p-4 sm:p-5">
          <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-6">
            <legend className="sr-only">Card details</legend>

            <div className="sm:col-span-6">
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="card-number"
                  className="text-xs font-medium text-ink"
                >
                  Card number
                </label>
                {brand ? (
                  <span className="border border-line px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
                    {brand}
                  </span>
                ) : null}
              </div>
              <input
                id="card-number"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={payment.card.number}
                onChange={(event) =>
                  updateCard("number", formatCardNumber(event.target.value))
                }
                onBlur={() => markTouched("cardNumber")}
                placeholder="1234 5678 9012 3456"
                aria-invalid={cardNumberError ? true : undefined}
                aria-describedby={
                  cardNumberError ? "card-number-error" : undefined
                }
                className={inputClasses(Boolean(cardNumberError))}
              />
              {cardNumberError ? (
                <p
                  id="card-number-error"
                  className="mt-1 text-xs leading-relaxed text-danger"
                >
                  {cardNumberError}
                </p>
              ) : null}
            </div>

            <div className="sm:col-span-6">
              <label
                htmlFor="card-holder"
                className="text-xs font-medium text-ink"
              >
                Cardholder name
              </label>
              <input
                id="card-holder"
                type="text"
                autoComplete="off"
                value={payment.card.holder}
                onChange={(event) => updateCard("holder", event.target.value)}
                onBlur={() => markTouched("cardHolder")}
                placeholder="Name on card"
                aria-invalid={cardHolderError ? true : undefined}
                aria-describedby={
                  cardHolderError ? "card-holder-error" : undefined
                }
                className={inputClasses(Boolean(cardHolderError))}
              />
              {cardHolderError ? (
                <p
                  id="card-holder-error"
                  className="mt-1 text-xs leading-relaxed text-danger"
                >
                  {cardHolderError}
                </p>
              ) : null}
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="card-expiry"
                className="text-xs font-medium text-ink"
              >
                Expiry (MM/YY)
              </label>
              <input
                id="card-expiry"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={payment.card.expiry}
                onChange={(event) =>
                  updateCard("expiry", formatExpiry(event.target.value))
                }
                onBlur={() => markTouched("cardExpiry")}
                placeholder="MM/YY"
                aria-invalid={cardExpiryError ? true : undefined}
                aria-describedby={
                  cardExpiryError ? "card-expiry-error" : undefined
                }
                className={inputClasses(Boolean(cardExpiryError))}
              />
              {cardExpiryError ? (
                <p
                  id="card-expiry-error"
                  className="mt-1 text-xs leading-relaxed text-danger"
                >
                  {cardExpiryError}
                </p>
              ) : null}
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="card-cvv"
                className="text-xs font-medium text-ink"
              >
                CVV
              </label>
              <input
                id="card-cvv"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={payment.card.cvv}
                onChange={(event) =>
                  updateCard("cvv", formatCvv(event.target.value))
                }
                onBlur={() => markTouched("cardCvv")}
                placeholder="3 digits"
                maxLength={3}
                aria-invalid={cardCvvError ? true : undefined}
                aria-describedby={cardCvvError ? "card-cvv-error" : undefined}
                className={inputClasses(Boolean(cardCvvError))}
              />
              {cardCvvError ? (
                <p
                  id="card-cvv-error"
                  className="mt-1 text-xs leading-relaxed text-danger"
                >
                  {cardCvvError}
                </p>
              ) : null}
            </div>
          </fieldset>

          <div className="mt-4 border-t border-line pt-4">
            <p className="text-xs font-medium text-ink">Demo cards</p>
            <ul className="mt-2 space-y-1.5">
              {DEMO_CARDS.map((card) => (
                <li
                  key={card.brand}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <span className="text-muted">
                    <span className="font-medium text-ink">{card.brand}</span> ·{" "}
                    {card.number}
                  </span>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      clearTouched("cardNumber");
                      updateCard("number", formatCardNumber(card.number));
                    }}
                    className="inline-flex min-h-11 items-center border border-line px-3 text-xs transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Use number
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Use any future MM/YY (for example 12/34) and any 3-digit CVV.
              Demo only — never enter a real card.
            </p>
          </div>
        </div>
      ) : null}

      {payment.method === "netbanking" ? (
        <div className="mt-4 border border-line p-4 sm:p-5">
          <fieldset disabled={disabled}>
            <legend className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
              Popular banks
            </legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {BANKS.filter((bank) => bank.popular).map((bank) => {
                const isSelected = payment.bankId === bank.id;

                return (
                  <button
                    key={bank.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      clearTouched("bank");
                      onChange({ ...payment, bankId: bank.id });
                    }}
                    className={`min-h-11 border px-4 text-sm transition-colors ${
                      isSelected
                        ? "border-ink bg-ink text-canvas"
                        : "border-line hover:border-ink"
                    }`}
                  >
                    {bank.name}
                  </button>
                );
              })}
            </div>

            <label
              htmlFor="bank-select"
              className="mt-4 block text-xs font-medium text-ink"
            >
              All banks
            </label>
            <select
              id="bank-select"
              value={payment.bankId ?? ""}
              onChange={(event) => {
                clearTouched("bank");
                onChange({
                  ...payment,
                  bankId: event.target.value || null,
                });
              }}
              aria-describedby="bank-select-hint"
              className="mt-1.5 h-11 w-full border border-line bg-transparent px-3 text-sm focus:border-ink sm:max-w-xs"
            >
              <option value="">Choose a bank</option>
              {BANKS.map((bank) => (
                <option key={bank.id} value={bank.id}>
                  {bank.name}
                </option>
              ))}
            </select>
            <p id="bank-select-hint" className="mt-2 text-xs leading-relaxed text-muted">
              Mock selection only — no bank is contacted and no account is
              verified.
            </p>
          </fieldset>
        </div>
      ) : null}

      {payment.method === "cod" && codAvailable ? (
        <div className="mt-4 border border-line p-4 text-sm leading-relaxed text-muted sm:p-5">
          Pay in cash or by UPI when your order arrives. Keep{" "}
          <span className="font-medium text-ink">{formatINR(payable)}</span>{" "}
          ready for the delivery partner. Cash on delivery is available for
          orders below {formatINR(COD_MAX_PAYABLE_EXCLUSIVE)}.
        </div>
      ) : null}
    </section>
  );
}
