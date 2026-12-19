export const PRODUCT_CATEGORIES = ["Running", "Casual", "Training"] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

/** UK sizes offered across the catalogue. */
export const UK_SIZES = [6, 7, 8, 9, 10, 11] as const;

export type UkSize = (typeof UK_SIZES)[number];

export interface ProductVariant {
  /** Stable, unique identifier, e.g. "vayu-drift-low-uk-8". */
  id: string;
  /** UK shoe size. */
  size: UkSize;
  inStock: boolean;
}

export interface Product {
  /** Stable, unique identifier used as the React key. */
  id: string;
  brand: string;
  name: string;
  category: ProductCategory;
  /** Selling price in whole Indian rupees. */
  price: number;
  /** Original maximum retail price in whole Indian rupees. */
  mrp: number;
  /** Path to a locally stored product image. */
  image: string;
  imageAlt: string;
  /** Every size this product is made in, with its stock state. */
  variants: readonly ProductVariant[];
}
