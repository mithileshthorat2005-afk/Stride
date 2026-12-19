/**
 * Derives the discount percentage from MRP and selling price so the value
 * is never stored twice in the product data.
 */
export function calculateDiscountPercent(price: number, mrp: number): number {
  if (mrp <= 0 || price < 0 || price > mrp) {
    return 0;
  }

  return Math.round(((mrp - price) / mrp) * 100);
}
