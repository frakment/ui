import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AspectRatio } from "../aspect-ratio";

describe("AspectRatio", () => {
  it("uses a square ratio by default", () => {
    render(<AspectRatio data-testid="aspect-ratio" />);

    expect(screen.getByTestId("aspect-ratio")).toHaveStyle({
      aspectRatio: "1 / 1",
    });
  });

  it("applies a custom ratio and forwards div props", () => {
    render(
      <AspectRatio
        className="rounded-lg"
        data-testid="aspect-ratio"
        ratio="16 / 9"
      />
    );

    expect(screen.getByTestId("aspect-ratio")).toHaveStyle({
      aspectRatio: "16 / 9",
    });
    expect(screen.getByTestId("aspect-ratio")).toHaveClass("rounded-lg");
  });
});
