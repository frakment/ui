import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";

import { axeOptions } from "@/tests/utils/axe-options";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "../command";

describe("Command", () => {
  it("filters items and groups, and shows the empty state when nothing matches", async () => {
    const user = userEvent.setup();
    render(
      <Command>
        <CommandInput />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Suggestions">
            <CommandItem>Calendar</CommandItem>
            <CommandItem>Calculator</CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Settings">
            <CommandItem>Profile</CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    );

    await user.type(screen.getByRole("combobox"), "cal");

    expect(
      screen.getByRole("option", { name: "Calendar" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Calculator" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Settings" })).toBeNull();
    expect(screen.queryByRole("separator")).toBeNull();

    await user.clear(screen.getByRole("combobox"));
    await user.type(screen.getByRole("combobox"), "missing");

    expect(
      screen.getByRole("option", { name: "No results found." })
    ).toHaveAttribute("aria-disabled", "true");
  });

  it("moves through enabled items with the keyboard and selects the active item", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onHighlightFirst = vi.fn();
    const onHighlightLast = vi.fn();
    render(
      <Command>
        <CommandInput />
        <CommandList>
          <CommandItem
            onHighlight={onHighlightFirst}
            onSelect={onSelect}
            value="first"
          >
            First
          </CommandItem>
          <CommandItem disabled>Unavailable</CommandItem>
          <CommandItem
            onHighlight={onHighlightLast}
            onSelect={onSelect}
            value="last"
          >
            Last
          </CommandItem>
        </CommandList>
      </Command>
    );

    const input = screen.getByRole("combobox");
    const firstItem = screen.getByRole("option", { name: "First" });
    expect(firstItem).toHaveAttribute("aria-selected", "true");
    expect(firstItem).toHaveClass("data-[selected=true]:bg-muted");
    expect(firstItem).toHaveClass("data-[selected=true]:text-foreground");
    expect(onHighlightFirst).toHaveBeenCalled();

    fireEvent.keyDown(input, { isComposing: true, key: "Enter" });
    expect(onSelect).not.toHaveBeenCalled();
    await user.type(input, "{ArrowDown}");
    expect(screen.getByRole("option", { name: "Last" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(onHighlightLast).toHaveBeenCalled();

    await user.type(input, "{Enter}");
    expect(onSelect).toHaveBeenCalledWith("last");
  });

  it("supports searching keywords and selecting an item by pointer", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <Command>
        <CommandInput />
        <CommandList>
          <CommandItem keywords={["account", "billing"]} onSelect={onSelect}>
            Manage plan
          </CommandItem>
        </CommandList>
      </Command>
    );

    await user.type(screen.getByRole("combobox"), "billing");
    const item = screen.getByRole("option", { name: "Manage plan" });
    await user.click(item);

    expect(onSelect).toHaveBeenCalledWith("Manage plan");
  });

  it("registers items rendered through custom wrappers", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    function WrappedItem() {
      return (
        <CommandItem onSelect={onSelect} value="wrapped-result">
          Wrapped result
        </CommandItem>
      );
    }

    render(
      <Command>
        <CommandInput />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Wrapped">
            <WrappedItem />
          </CommandGroup>
        </CommandList>
      </Command>
    );

    await user.type(screen.getByRole("combobox"), "wrapped");
    expect(
      screen.getByRole("option", { name: "Wrapped result" })
    ).toBeInTheDocument();

    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith("wrapped-result");
  });

  it("provides an accessible name for the command dialog", async () => {
    render(
      <CommandDialog onOpenChange={vi.fn()} open title="Quick actions">
        <Command>
          <CommandInput />
          <CommandList>
            <CommandItem>Save</CommandItem>
          </CommandList>
        </Command>
      </CommandDialog>
    );

    const dialog = await screen.findByRole("dialog", { name: "Quick actions" });
    expect(within(dialog).getByRole("combobox")).toBeInTheDocument();
  });

  it("has no accessibility violations with matching items or an empty result", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Command>
        <CommandInput />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Actions">
            <CommandItem>Save</CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    );

    expect(await axe(container, axeOptions)).toHaveNoViolations();

    await user.type(screen.getByRole("combobox"), "missing");
    expect(await axe(container, axeOptions)).toHaveNoViolations();
  });
});
