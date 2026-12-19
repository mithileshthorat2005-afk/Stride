import { PackageOpen } from "lucide-react";

export function CatalogueEmptyState({
  onClearFilters,
}: {
  onClearFilters: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center border border-line px-6 py-16 text-center">
      <PackageOpen
        aria-hidden="true"
        className="h-6 w-6 text-muted"
        strokeWidth={1.5}
      />
      <h3 className="mt-4 font-display text-lg font-medium">
        No sneakers found
      </h3>
      <p className="mt-1 text-sm text-muted">Try a different category.</p>
      <button
        type="button"
        onClick={onClearFilters}
        className="mt-6 border border-line px-5 py-2.5 text-xs font-medium tracking-wide transition-colors hover:border-ink hover:bg-ink hover:text-canvas"
      >
        Clear filters
      </button>
    </div>
  );
}
