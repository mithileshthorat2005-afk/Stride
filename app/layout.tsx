import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";

import "./globals.css";
import { BagRuntime } from "@/components/layout/BagRuntime";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

export const metadata: Metadata = {
  title: "STRIDE. — Premium Sneakers",
  description: "Everyday essentials. Extraordinary steps.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body
        className={`${inter.variable} ${spaceGrotesk.variable} flex min-h-screen flex-col`}
      >
        <Header />
        {/* Bottom padding reserves room for the fixed footer. */}
        <main className="flex-1 pb-[calc(3.5rem+env(safe-area-inset-bottom))]">
          {children}
        </main>
        <Footer />
        <BagRuntime />
      </body>
    </html>
  );
}
