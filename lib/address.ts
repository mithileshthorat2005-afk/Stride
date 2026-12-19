import type {
  AddressDraft,
  AddressErrors,
  DeliveryAddress,
} from "@/types/address";

/** Strips spaces, dashes and an optional +91 / leading 0 from a mobile number. */
export function normalizeMobile(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

/**
 * Validates the mock Indian delivery address. Mobile numbers must be 10 digits
 * starting 6–9; PIN codes must be six digits not starting with 0.
 */
export function validateAddressDraft(draft: AddressDraft): {
  valid: boolean;
  errors: AddressErrors;
} {
  const errors: AddressErrors = {};

  if (draft.fullName.trim().length < 2) {
    errors.fullName = "Enter the recipient’s full name.";
  }
  if (!/^[6-9]\d{9}$/.test(normalizeMobile(draft.mobile))) {
    errors.mobile = "Enter a valid 10-digit Indian mobile number.";
  }
  if (draft.line1.trim().length < 5) {
    errors.line1 = "Enter the house number and street.";
  }
  if (draft.city.trim().length < 2) {
    errors.city = "Enter the city.";
  }
  if (draft.state.trim().length < 2) {
    errors.state = "Enter the state.";
  }
  if (!/^[1-9]\d{5}$/.test(draft.pinCode.trim())) {
    errors.pinCode = "Enter a valid 6-digit PIN code.";
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/** Trims fields and normalizes the mobile number before saving. */
export function normalizeAddressDraft(draft: AddressDraft): AddressDraft {
  return {
    fullName: draft.fullName.trim(),
    mobile: normalizeMobile(draft.mobile),
    line1: draft.line1.trim(),
    city: draft.city.trim(),
    state: draft.state.trim(),
    pinCode: draft.pinCode.trim(),
  };
}

export function isDeliveryAddressValid(address: DeliveryAddress): boolean {
  return validateAddressDraft(address).valid;
}

export function toAddressDraft(address: DeliveryAddress): AddressDraft {
  return {
    fullName: address.fullName,
    mobile: address.mobile,
    line1: address.line1,
    city: address.city,
    state: address.state,
    pinCode: address.pinCode,
  };
}
