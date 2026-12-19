import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CatalogueEmptyState } from "@/components/catalogue/CatalogueEmptyState";

describe("CatalogueEmptyState", () => {
  it("renders the empty-state copy, icon and clear action for an empty catalogue", () => {
    const html = renderToStaticMarkup(
      createElement(CatalogueEmptyState, { onClearFilters: () => undefined }),
    );

    expect(html).toContain("No sneakers found");
    expect(html).toContain("Try a different category.");
    expect(html).toContain("Clear filters");
    expect(html).toContain("<svg");
  });
});
