import { Container } from "@/components/layout/Container";

export function CollectionIntro() {
  return (
    <section
      id="collection"
      aria-labelledby="collection-heading"
      className="pb-10 pt-12 md:pb-12 md:pt-16"
    >
      <Container>
        <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted">
          The Everyday Collection / 001
        </p>
        <div className="mt-4 flex flex-col gap-3 md:mt-5 md:flex-row md:items-end md:justify-between md:gap-8">
          <h1
            id="collection-heading"
            className="font-display text-4xl font-medium leading-[0.95] tracking-tight sm:text-5xl lg:text-6xl"
          >
            Made to move.
          </h1>
          <p className="max-w-xs text-sm text-muted md:pb-1 md:text-right">
            Everyday essentials. Extraordinary steps.
          </p>
        </div>
      </Container>
    </section>
  );
}
