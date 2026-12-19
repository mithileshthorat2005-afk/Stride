import { Catalogue } from "@/components/catalogue/Catalogue";
import { CollectionIntro } from "@/components/catalogue/CollectionIntro";
import { products } from "@/data/products";

export default function HomePage() {
  return (
    <>
      <CollectionIntro />
      <Catalogue products={products} />
    </>
  );
}
