import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Kbd, KbdGroup } from "../kbd";

describe("keyboard key components", () => {
  it("renders a semantic keyboard element and forwards native props", () => {
    render(
      <Kbd aria-label="Command key" data-testid="command-key">
        ⌘
      </Kbd>
    );

    const key = screen.getByTestId("command-key");
    expect(key.tagName).toBe("KBD");
    expect(key).toHaveAttribute("aria-label", "Command key");
    expect(key).toHaveAttribute("data-slot", "kbd");
    expect(key).toHaveTextContent("⌘");
  });

  it("groups multiple keyboard keys in a semantic keyboard element", () => {
    render(
      <KbdGroup data-testid="shortcut">
        <Kbd>Ctrl</Kbd>
        <Kbd>K</Kbd>
      </KbdGroup>
    );

    const group = screen.getByTestId("shortcut");
    expect(group.tagName).toBe("KBD");
    expect(group).toHaveAttribute("data-slot", "kbd-group");
    expect(within(group).getAllByText(/Ctrl|K/u)).toHaveLength(2);
  });
});
