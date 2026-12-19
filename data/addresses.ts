import type { DeliveryAddress } from "@/types/address";

/**
 * Clearly fictional sample addresses for the demo checkout. They are kept in
 * component state only and are never sent anywhere.
 */
export const savedAddresses: readonly DeliveryAddress[] = [
  {
    id: "address-home",
    label: "Home",
    fullName: "Aarav Sharma",
    mobile: "9876543210",
    line1: "14, Lotus Residency, MG Road",
    city: "Pune",
    state: "Maharashtra",
    pinCode: "411001",
  },
  {
    id: "address-office",
    label: "Office",
    fullName: "Aarav Sharma",
    mobile: "9876543210",
    line1: "5th Floor, Orion Business Park, Baner Road",
    city: "Pune",
    state: "Maharashtra",
    pinCode: "411045",
  },
];
