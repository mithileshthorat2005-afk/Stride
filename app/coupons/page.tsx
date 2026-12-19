import type { Metadata } from "next";

import { CouponsView } from "@/components/coupons/CouponsView";

export const metadata: Metadata = {
  title: "Coupons & offers — STRIDE.",
  description: "Apply a demo coupon to your STRIDE bag.",
};

export default function CouponsPage() {
  return <CouponsView />;
}
