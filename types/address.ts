export interface DeliveryAddress {
  id: string;
  label: string;
  fullName: string;
  mobile: string;
  line1: string;
  city: string;
  state: string;
  pinCode: string;
}

/** The fields a user can edit in the address form. */
export interface AddressDraft {
  fullName: string;
  mobile: string;
  line1: string;
  city: string;
  state: string;
  pinCode: string;
}

export type AddressField = keyof AddressDraft;

export type AddressErrors = Partial<Record<AddressField, string>>;
