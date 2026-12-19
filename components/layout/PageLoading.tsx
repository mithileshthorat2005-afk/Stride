import { Container } from "@/components/layout/Container";

/**
 * Generic page-level skeleton used by the secondary routes while their
 * client views wait for persisted state and while route segments load.
 */
export function PageLoading({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}</span>
      <div
        aria-hidden="true"
        className="animate-pulse motion-reduce:animate-none"
      >
        <Container className="py-10 md:py-14">
          <div className="h-2.5 w-28 bg-surface" />
          <div className="mt-4 h-9 w-56 bg-surface" />
          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="space-y-4">
              <div className="h-28 w-full bg-surface" />
              <div className="h-28 w-full bg-surface" />
              <div className="h-28 w-full bg-surface" />
            </div>
            <div className="h-64 w-full bg-surface" />
          </div>
        </Container>
      </div>
    </div>
  );
}
