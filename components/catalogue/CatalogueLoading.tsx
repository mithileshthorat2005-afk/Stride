import { Container } from "@/components/layout/Container";

const SKELETON_CARDS = Array.from({ length: 12 }, (_, index) => index);

/**
 * Route-level loading skeleton. It mirrors the intro, toolbar and responsive
 * product grid so the swap to real content causes as little layout shift as
 * possible. `motion-reduce` users get the static skeleton without pulsing.
 */
export function CatalogueLoading() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading sneakers</span>

      <div aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
        <Container>
          <div className="pb-10 pt-12 md:pb-12 md:pt-16">
            <div className="h-2.5 w-44 bg-surface" />
            <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div className="h-10 w-64 max-w-full bg-surface sm:h-12 sm:w-80" />
              <div className="h-3 w-48 bg-surface" />
            </div>
          </div>
        </Container>

        <div className="border-y border-line">
          <Container>
            <div className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between">
              <div className="flex gap-2">
                {Array.from({ length: 4 }, (_, index) => (
                  <div key={index} className="h-7 w-16 bg-surface sm:w-20" />
                ))}
              </div>
              <div className="flex items-center gap-6">
                <div className="h-3 w-16 bg-surface" />
                <div className="h-3 w-24 bg-surface" />
              </div>
            </div>
          </Container>
        </div>

        <Container>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 py-8 sm:gap-x-6 md:grid-cols-3 md:py-12 lg:grid-cols-4 lg:gap-x-8 lg:gap-y-12">
            {SKELETON_CARDS.map((card) => (
              <li key={card}>
                <div className="aspect-[4/3] bg-surface" />
                <div className="mt-3 h-2 w-12 bg-surface sm:mt-4" />
                <div className="mt-2 h-3.5 w-3/4 bg-surface" />
                <div className="mt-3 h-3 w-1/2 bg-surface" />
                <div className="mt-3 h-9 w-full border border-line sm:mt-4" />
              </li>
            ))}
          </ul>
        </Container>
      </div>
    </div>
  );
}
