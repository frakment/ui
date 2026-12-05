import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "../drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../dropdown-menu";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "../hover-card";
import { Select, SelectContent, SelectItem, SelectTrigger } from "../select";
import { Sheet, SheetContent } from "../sheet";

function enableReducedMotion() {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockImplementation((media: string) => ({
      addEventListener: vi.fn(),
      matches: media === "(prefers-reduced-motion: reduce)",
      media,
      removeEventListener: vi.fn(),
    })),
  });
}

describe("overlay accessibility", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(window, "matchMedia");
  });

  it("allows Tab to leave an open dropdown menu", () => {
    const onOpenChange = vi.fn();
    render(
      <DropdownMenu onOpenChange={onOpenChange} open>
        <DropdownMenuTrigger>Open menu</DropdownMenuTrigger>
        <DropdownMenuContent motion="off">
          <DropdownMenuItem>First item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );

    const menu = screen.getByRole("menu");
    fireEvent.keyDown(menu, { key: "Tab" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("allows Tab to leave an open select listbox", () => {
    const onOpenChange = vi.fn();
    render(
      <Select onOpenChange={onOpenChange} open>
        <SelectTrigger aria-label="Choose a value" />
        <SelectContent>
          <SelectItem value="first">First option</SelectItem>
        </SelectContent>
      </Select>
    );

    const listbox = screen.getByRole("listbox");
    fireEvent.keyDown(listbox, { key: "Tab" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("associates the hover card with its trigger and disables motion when requested", async () => {
    enableReducedMotion();
    vi.stubGlobal("ResizeObserver", function MockResizeObserver() {
      return {
        disconnect: vi.fn(),
        observe: vi.fn(),
      };
    });

    render(
      <HoverCard defaultOpen>
        <HoverCardTrigger aria-describedby="existing-description">
          Details
        </HoverCardTrigger>
        <HoverCardContent>More details</HoverCardContent>
      </HoverCard>
    );

    await waitFor(() => {
      const trigger = screen.getByRole("button", { name: "Details" });
      const content = screen.getByRole("tooltip");
      expect(trigger.getAttribute("aria-describedby")?.split(" ")).toEqual(
        expect.arrayContaining(["existing-description", content.id])
      );
      expect(content).toHaveStyle({ transition: "none" });
    });
  });

  it("disables sheet motion when reduced motion is requested", async () => {
    enableReducedMotion();
    render(
      <Sheet open>
        <SheetContent aria-label="Settings">Settings panel</SheetContent>
      </Sheet>
    );

    await waitFor(() => {
      expect(screen.getByRole("dialog", { name: "Settings" })).toHaveStyle({
        transition: "none",
      });
    });
  });

  it("renders an accessible drawer and closes it from its close control", async () => {
    const onOpenChange = vi.fn();
    render(
      <>
        <p data-testid="page-content">Page content</p>
        <Drawer direction="right" onOpenChange={onOpenChange} open>
          <DrawerContent>
            <DrawerTitle>Account settings</DrawerTitle>
            <DrawerDescription>Manage your account details.</DrawerDescription>
            <DrawerClose>Close drawer</DrawerClose>
          </DrawerContent>
        </Drawer>
      </>
    );

    const drawer = await screen.findByRole("dialog", {
      name: "Account settings",
    });
    expect(drawer).toHaveAttribute("data-slot", "drawer-content");
    expect(drawer).toHaveAttribute("aria-modal", "true");
    expect(
      screen.getByTestId("page-content").closest('[aria-hidden="true"]')
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Close drawer" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("uses Frakment motion for the drawer and its backdrop", async () => {
    render(
      <Drawer defaultOpen motion="240ms ease-in">
        <DrawerContent>
          <DrawerTitle>Timed drawer</DrawerTitle>
          <DrawerClose>Close timed drawer</DrawerClose>
        </DrawerContent>
      </Drawer>
    );

    const drawer = await screen.findByRole("dialog", { name: "Timed drawer" });
    const overlay = document.querySelector('[data-slot="drawer-overlay"]');
    expect(drawer.style.transition).toContain("240ms ease-in");
    expect(overlay?.getAttribute("style")).toContain("240ms ease-in");

    fireEvent.click(screen.getByRole("button", { name: "Close timed drawer" }));
    expect(drawer).toBeInTheDocument();
    await waitFor(
      () =>
        expect(
          screen.queryByRole("dialog", { name: "Timed drawer" })
        ).not.toBeInTheDocument(),
      { timeout: 500 }
    );
  });

  it("closes immediately when drawer motion is off", async () => {
    render(
      <Drawer defaultOpen motion="off">
        <DrawerContent>
          <DrawerTitle>Instant drawer</DrawerTitle>
          <DrawerClose>Close instant drawer</DrawerClose>
        </DrawerContent>
      </Drawer>
    );

    const drawer = await screen.findByRole("dialog", {
      name: "Instant drawer",
    });
    expect(drawer).toHaveStyle({ transition: "none" });
    fireEvent.click(
      screen.getByRole("button", { name: "Close instant drawer" })
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Instant drawer" })
      ).not.toBeInTheDocument()
    );
  });

  it("closes a swipeable drawer from its handle", () => {
    const onOpenChange = vi.fn();
    render(
      <Drawer onOpenChange={onOpenChange} open>
        <DrawerContent direction="right">
          <DrawerTitle>Swipe to close</DrawerTitle>
        </DrawerContent>
      </Drawer>
    );

    const content = screen.getByRole("dialog", { name: "Swipe to close" });
    vi.spyOn(content, "getBoundingClientRect").mockReturnValue({
      bottom: 400,
      height: 400,
      left: 0,
      right: 320,
      top: 0,
      width: 320,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    const handle = content.querySelector('[data-slot="drawer-handle"]');
    expect(handle).not.toBeNull();
    if (!handle) {
      return;
    }

    fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(content, { clientX: 190, pointerId: 1 });
    fireEvent.pointerUp(content, { clientX: 190, pointerId: 1 });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("keeps the backdrop through the drawer exit animation", async () => {
    render(
      <Drawer defaultOpen>
        <DrawerContent>
          <DrawerTitle>Animated drawer</DrawerTitle>
          <DrawerClose>Close animated drawer</DrawerClose>
        </DrawerContent>
      </Drawer>
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Close animated drawer" })
    );
    const drawer = screen.getByRole("dialog", { name: "Animated drawer" });
    const overlay = document.querySelector('[data-slot="drawer-overlay"]');
    expect(drawer).toHaveAttribute("data-state", "closed");
    expect(overlay).toHaveStyle({ opacity: "0" });
    expect(drawer.style.transition).toContain("500ms");
    expect(overlay?.getAttribute("style")).toContain("500ms");

    await waitFor(
      () =>
        expect(
          screen.queryByRole("dialog", { name: "Animated drawer" })
        ).not.toBeInTheDocument(),
      { timeout: 1000 }
    );
  });
});
