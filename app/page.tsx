import { CatalogueToolbar } from "@/components/catalogue/CatalogueToolbar";
import { CollectionIntro } from "@/components/catalogue/CollectionIntro";
import { ProductGrid } from "@/components/catalogue/ProductGrid";
import { Container } from "@/components/layout/Container";
import { products } from "@/data/products";

export default function HomePage() {
  return (
    <>
      <CollectionIntro />
      <CatalogueToolbar productCount={products.length} />
      <section aria-labelledby="catalogue-heading" className="py-8 md:py-12">
        <Container>
          <h2 id="catalogue-heading" className="sr-only">
            Sneaker catalogue
          </h2>
          <ProductGrid products={products} />
        </Container>
      </section>
    </>
  );
}
