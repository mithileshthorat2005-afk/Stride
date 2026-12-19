"use client";

import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";

import { savedAddresses } from "@/data/addresses";
import {
  normalizeAddressDraft,
  toAddressDraft,
  validateAddressDraft,
} from "@/lib/address";
import type {
  AddressDraft,
  AddressErrors,
  AddressField,
  DeliveryAddress,
} from "@/types/address";

interface AddressSectionProps {
  selectedAddress: DeliveryAddress | null;
  onSelectedAddressChange: (address: DeliveryAddress | null) => void;
  disabled?: boolean;
}

interface EditingState {
  mode: "edit" | "new";
  previousSelectedId: string | null;
  addressId: string | null;
  label: string;
  draft: AddressDraft;
}

const EMPTY_DRAFT: AddressDraft = {
  fullName: "",
  mobile: "",
  line1: "",
  city: "",
  state: "",
  pinCode: "",
};

interface AddressInputProps {
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  autoComplete: string;
  inputMode?: "text" | "numeric" | "tel";
  placeholder?: string;
  className?: string;
  maxLength?: number;
}

function AddressInput({
  id,
  label,
  value,
  error,
  onChange,
  autoComplete,
  inputMode = "text",
  placeholder,
  className,
  maxLength,
}: AddressInputProps) {
  const errorId = `${id}-error`;

  return (
    <div className={className}>
      <label htmlFor={id} className="block text-xs font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        inputMode={inputMode}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`mt-1.5 h-11 w-full border bg-transparent px-3 text-sm placeholder:text-muted focus:border-ink ${
          error ? "border-danger" : "border-line"
        }`}
      />
      {error ? (
        <p id={errorId} className="mt-1 text-xs leading-relaxed text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Saved delivery addresses, selection, editing and adding a new mock address.
 * Addresses live in component state only for this demo and are validated
 * before they can be saved or used for payment.
 */
export function AddressSection({
  selectedAddress,
  onSelectedAddressChange,
  disabled = false,
}: AddressSectionProps) {
  const [addresses, setAddresses] =
    useState<readonly DeliveryAddress[]>(savedAddresses);
  const [editing, setEditing] = useState<EditingState | null>(null);
  const [errors, setErrors] = useState<AddressErrors>({});

  function startEditing(address: DeliveryAddress) {
    setErrors({});
    setEditing({
      mode: "edit",
      previousSelectedId: address.id,
      addressId: address.id,
      label: address.label,
      draft: toAddressDraft(address),
    });
    onSelectedAddressChange(null);
  }

  function startNew() {
    setErrors({});
    setEditing({
      mode: "new",
      previousSelectedId: selectedAddress?.id ?? null,
      addressId: null,
      label: "Saved address",
      draft: { ...EMPTY_DRAFT },
    });
    onSelectedAddressChange(null);
  }

  function cancelEditing() {
    const previous = editing?.previousSelectedId
      ? (addresses.find((address) => address.id === editing.previousSelectedId) ??
        null)
      : null;
    setEditing(null);
    setErrors({});
    onSelectedAddressChange(previous);
  }

  function updateField(field: AddressField, value: string) {
    if (!editing) {
      return;
    }

    setEditing({ ...editing, draft: { ...editing.draft, [field]: value } });
    if (errors[field]) {
      const nextErrors = { ...errors };
      delete nextErrors[field];
      setErrors(nextErrors);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) {
      return;
    }

    const result = validateAddressDraft(editing.draft);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    const normalized = normalizeAddressDraft(editing.draft);
    const saved: DeliveryAddress =
      editing.mode === "edit" && editing.addressId
        ? { id: editing.addressId, label: editing.label, ...normalized }
        : { id: `address-${Date.now()}`, label: editing.label, ...normalized };

    setAddresses(
      editing.mode === "edit"
        ? addresses.map((address) => (address.id === saved.id ? saved : address))
        : [...addresses, saved],
    );
    setEditing(null);
    setErrors({});
    onSelectedAddressChange(saved);
  }

  const draft = editing?.draft ?? EMPTY_DRAFT;

  return (
    <section
      aria-labelledby="address-heading"
      className="border border-line p-5 sm:p-6"
    >
      <div className="flex items-baseline gap-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-muted">
          01
        </span>
        <h2 id="address-heading" className="font-display text-xl font-medium">
          Delivery address
        </h2>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        Fictional sample addresses for this demo. They stay in this page only
        and are never sent anywhere.
      </p>

      {editing ? (
        <form onSubmit={handleSubmit} noValidate className="mt-5">
          <p className="text-xs font-medium text-ink">
            {editing.mode === "edit"
              ? "Edit delivery address"
              : "Add a new delivery address"}
          </p>
          <fieldset disabled={disabled} className="mt-3 grid gap-4 sm:grid-cols-6">
            <legend className="sr-only">
              {editing.mode === "edit"
                ? "Edit delivery address"
                : "New delivery address"}
            </legend>
            <AddressInput
              id="address-full-name"
              label="Full name"
              value={draft.fullName}
              error={errors.fullName}
              onChange={(value) => updateField("fullName", value)}
              autoComplete="name"
              className="sm:col-span-3"
            />
            <AddressInput
              id="address-mobile"
              label="Mobile number"
              value={draft.mobile}
              error={errors.mobile}
              onChange={(value) => updateField("mobile", value)}
              autoComplete="tel"
              inputMode="tel"
              placeholder="10-digit mobile number"
              className="sm:col-span-3"
            />
            <AddressInput
              id="address-line1"
              label="Address line"
              value={draft.line1}
              error={errors.line1}
              onChange={(value) => updateField("line1", value)}
              autoComplete="address-line1"
              placeholder="House / flat, building, street"
              className="sm:col-span-6"
            />
            <AddressInput
              id="address-city"
              label="City"
              value={draft.city}
              error={errors.city}
              onChange={(value) => updateField("city", value)}
              autoComplete="address-level2"
              className="sm:col-span-2"
            />
            <AddressInput
              id="address-state"
              label="State"
              value={draft.state}
              error={errors.state}
              onChange={(value) => updateField("state", value)}
              autoComplete="address-level1"
              className="sm:col-span-2"
            />
            <AddressInput
              id="address-pin"
              label="PIN code"
              value={draft.pinCode}
              error={errors.pinCode}
              onChange={(value) => updateField("pinCode", value)}
              autoComplete="postal-code"
              inputMode="numeric"
              maxLength={6}
              placeholder="6 digits"
              className="sm:col-span-2"
            />
          </fieldset>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={disabled}
              className="inline-flex min-h-11 items-center justify-center border border-ink bg-ink px-5 text-sm font-medium text-canvas transition-colors hover:bg-transparent hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
            >
              Save address
            </button>
            <button
              type="button"
              onClick={cancelEditing}
              disabled={disabled}
              className="inline-flex min-h-11 items-center justify-center border border-line px-5 text-sm text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <fieldset disabled={disabled} className="mt-5">
            <legend className="sr-only">Saved delivery addresses</legend>
            <div className="grid gap-3">
              {addresses.map((address) => {
                const isSelected = selectedAddress?.id === address.id;

                return (
                  <label
                    key={address.id}
                    className={`flex cursor-pointer items-start gap-3 border p-4 transition-colors ${
                      isSelected
                        ? "border-ink bg-surface/60"
                        : "border-line hover:border-ink/60"
                    } ${disabled ? "cursor-not-allowed opacity-70" : ""}`}
                  >
                    <input
                      type="radio"
                      name="delivery-address"
                      value={address.id}
                      checked={isSelected}
                      onChange={() => onSelectedAddressChange(address)}
                      className="mt-1 h-4 w-4 shrink-0 accent-ink"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted">
                          {address.label}
                        </span>
                        {isSelected ? (
                          <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-success">
                            Selected
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-1 block text-sm font-medium">
                        {address.fullName}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                        {address.line1}, {address.city}, {address.state}{" "}
                        {address.pinCode}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">
                        Mobile {address.mobile}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1">
            <button
              type="button"
              disabled={disabled || !selectedAddress}
              onClick={() => selectedAddress && startEditing(selectedAddress)}
              className="inline-flex min-h-11 items-center text-xs font-medium underline decoration-line underline-offset-4 transition-colors hover:decoration-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              Change selected address
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={startNew}
              className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium underline decoration-line underline-offset-4 transition-colors hover:decoration-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
              Add new address
            </button>
          </div>
        </>
      )}
    </section>
  );
}
