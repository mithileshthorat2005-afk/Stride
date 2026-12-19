const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** Formats a whole-rupee amount using Indian digit grouping, e.g. ₹1,24,999. */
export function formatINR(amount: number): string {
  return inrFormatter.format(amount);
}
