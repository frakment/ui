import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PaginationSkeletonDemo } from "../pagination-skeleton";

describe("PaginationSkeletonDemo", () => {
  it("renders a single link for each page", () => {
    const markup = renderToStaticMarkup(<PaginationSkeletonDemo />);

    expect(markup.match(/<a\b/gu)).toHaveLength(3);
    expect(markup).toContain('aria-current="page"');
  });
});
