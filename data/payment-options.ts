export interface UpiApp {
  id: string;
  label: string;
}

export const UPI_APPS: readonly UpiApp[] = [
  { id: "google-pay", label: "Google Pay" },
  { id: "phonepe", label: "PhonePe" },
  { id: "paytm", label: "Paytm" },
];

export interface Bank {
  id: string;
  name: string;
  popular: boolean;
}

export const BANKS: readonly Bank[] = [
  { id: "sbi", name: "SBI", popular: true },
  { id: "hdfc", name: "HDFC Bank", popular: true },
  { id: "icici", name: "ICICI Bank", popular: true },
  { id: "axis", name: "Axis Bank", popular: true },
  { id: "kotak", name: "Kotak Mahindra Bank", popular: true },
  { id: "pnb", name: "Punjab National Bank", popular: false },
  { id: "bob", name: "Bank of Baroda", popular: false },
  { id: "canara", name: "Canara Bank", popular: false },
  { id: "indusind", name: "IndusInd Bank", popular: false },
  { id: "yes", name: "Yes Bank", popular: false },
  { id: "idbi", name: "IDBI Bank", popular: false },
];

export interface DemoCard {
  brand: "Visa" | "Mastercard" | "RuPay";
  number: string;
}

/**
 * Fictional test numbers for the mock card form. They follow each brand's
 * public test-range prefixes so brand detection can be demonstrated; no
 * network request or real authorization is ever made.
 */
export const DEMO_CARDS: readonly DemoCard[] = [
  { brand: "Visa", number: "4111 1111 1111 1111" },
  { brand: "Mastercard", number: "5555 5555 5555 4444" },
  { brand: "RuPay", number: "6076 9000 0000 0000" },
];

export const UPI_FAILURE_ID = "fail@upi";
