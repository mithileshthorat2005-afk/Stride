# STRIDE.

STRIDE is a premium sneaker store UI built as part of the Quickeee internship engineering assignment. The repository currently implements **Phase 1.2**: the static product listing plus product variants and size selection.

## Stack

- Next.js (App Router) with React server components
- TypeScript in strict mode
- Tailwind CSS
- Lucide React icons
- Local typed product data (no backend, database, auth or payments)

## Getting started

```bash
npm install
npm run dev      # http://localhost:3000
```

## Scripts

| Script              | Purpose                          |
| ------------------- | -------------------------------- |
| `npm run dev`       | Start the development server     |
| `npm run build`     | Create a production build        |
| `npm start`         | Serve the production build       |
| `npm run lint`      | Run ESLint                       |
| `npm run typecheck` | Run TypeScript without emitting  |

## Structure

```
app/
  layout.tsx           Root layout: fonts, metadata, header and footer
  page.tsx             Product listing screen
  globals.css          Tailwind entry point and design-token CSS variables
components/
  catalogue/           Collection intro, toolbar, grid, product card and
                       the client-side variant selector
  layout/              Header, persistent footer and shared container
data/products.ts       12 typed products, each with its own variants
lib/currency.ts        Indian currency formatting (Intl.NumberFormat)
lib/pricing.ts         Discount percentage derived from price and MRP
types/product.ts       Product, ProductVariant and category models
public/images/         Locally stored product illustrations + credits
```

## Design notes

- Palette and typography tokens live in `tailwind.config.ts` and `app/globals.css`.
- Space Grotesk is used for display type, Inter for body copy, loaded through `next/font`.
- The catalogue remains server-rendered. Only `ProductVariantSelector` is a client component, because it owns the temporary open/selection state.
- Variant availability is stored once per product; selected-size validity and the discount percentage are both derived rather than duplicated.
- The footer is fixed to the viewport and the layout reserves matching bottom padding (including mobile safe-area insets).
- Product artwork is adapted from public-domain sneaker illustrations and recolored into the STRIDE palette. See `public/images/products/CREDITS.md`.
