import type { Metadata } from "next";

import { BagView } from "@/components/bag/BagView";

export const metadata: Metadata = {
  title: "Your bag — STRIDE.",
  description: "Review the sneakers in your bag before demo checkout.",
};

export default function BagPage() {
  return <BagView />;
}
