import type { Metadata } from "next";

import { OrderSuccess } from "@/components/order/OrderSuccess";

export const metadata: Metadata = {
  title: "Order confirmed — STRIDE.",
  description: "Your demo STRIDE order confirmation.",
};

export default function SuccessPage() {
  return <OrderSuccess />;
}
