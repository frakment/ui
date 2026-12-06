import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";

import { axeOptions } from "@/tests/utils/axe-options";
import { Progress } from "../progress";

describe("Progress (a11y)", () => {
  it("allows customizing the indicator class", () => {
    const { container } = render(
      <Progress
        aria-label="Upload progress"
        indicatorClassName="bg-emerald-500"
        value={50}
      />
    );

    expect(
      container.querySelector('[data-slot="progress-indicator"]')
    ).toHaveClass("bg-emerald-500");
  });

  it("applies indicatorColor as the fill color", () => {
    const { container } = render(
      <Progress
        aria-label="Upload progress"
        indicatorColor="#0ea5e9"
        value={50}
      />
    );
    const indicator = container.querySelector(
      '[data-slot="progress-indicator"]'
    );
    expect(indicator).toHaveStyle("background-color: #0ea5e9");
  });

  it("exposes progressbar role with accessible name", () => {
    render(<Progress aria-label="Upload progress" value={50} />);
    expect(
      screen.getByRole("progressbar", { name: "Upload progress" })
    ).toBeInTheDocument();
  });

  it("has no axe violations (with value)", async () => {
    const { container } = render(
      <Progress aria-label="Upload progress" value={50} />
    );
    const results = await axe(container, axeOptions);
    expect(results).toHaveNoViolations();
  });

  it("has no axe violations (zero)", async () => {
    const { container } = render(
      <Progress aria-label="Upload progress" value={0} />
    );
    const results = await axe(container, axeOptions);
    expect(results).toHaveNoViolations();
  });
});
