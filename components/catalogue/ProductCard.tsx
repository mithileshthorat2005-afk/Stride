import Image from "next/image";

import { ProductVariantSelector } from "@/components/catalogue/ProductVariantSelector";
import { formatINR } from "@/lib/currency";
import { calculateDiscountPercent } from "@/lib/pricing";
import type { Product } from "@/types/product";

export function ProductCard({ product }: { product: Product }) {
  const discountPercent = calculateDiscountPercent(product.price, product.mrp);

  return (
    <article className="group flex h-full flex-col">
      <div className="relative aspect-[4/3] overflow-hidden bg-surface">
        <Image
          src={product.image}
          alt={product.imageAlt}
          fill
          sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
          unoptimized
          className="object-contain p-2 transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none sm:p-4"
        />
      </div>

      <div className="flex flex-1 flex-col pt-3 sm:pt-4">
        <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted sm:text-[11px]">
          {product.brand}
        </p>
        <h3 className="mt-1 font-display text-sm font-medium leading-snug sm:text-base">
          {product.name}
        </h3>

        <div className="mb-3 mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 sm:mb-4">
          <span className="text-sm font-semibold sm:text-[15px]">
            {formatINR(product.price)}
          </span>
          <span className="text-xs text-muted line-through">
            {formatINR(product.mrp)}
          </span>
          <span className="text-xs font-medium text-success">
            {discountPercent}% off
          </span>
        </div>

        <div className="mt-auto">
          <ProductVariantSelector product={product} />
        </div>
      </div>
    </article>
  );
}
