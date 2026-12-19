import { CatalogueLoading } from "@/components/catalogue/CatalogueLoading";

/**
 * Route-level fallback. This page is currently statically prerendered, so the
 * boundary is not shown during normal production navigation; it becomes active
 * if the route suspends (for example once catalogue data is fetched at request
 * time) or while a dynamic segment loads.
 */
export default function Loading() {
  return <CatalogueLoading />;
}
