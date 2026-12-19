import type { Metadata } from "next";

import { CheckoutView } from "@/components/checkout/CheckoutView";

export const metadata: Metadata = {
  title: "Checkout — STRIDE.",
  description: "Demo checkout with saved addresses and mock payment methods.",
};

export default function CheckoutPage() {
  return <CheckoutView />;
}
