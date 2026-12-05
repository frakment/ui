import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CarouselApi } from "@/components/ui/carousel";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";

const originalDescriptors = new Map<string, PropertyDescriptor | undefined>();
const originalGetBoundingClientRect =
  HTMLElement.prototype.getBoundingClientRect;
let mockViewportSize = 320;
let mockItemSize = 336;
let mockScrollSize = 1664;
let mockTrackStart = -16;

function setPrototypeProperty(name: string, descriptor: PropertyDescriptor) {
  if (!originalDescriptors.has(name)) {
    originalDescriptors.set(
      name,
      Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)
    );
  }
  Object.defineProperty(HTMLElement.prototype, name, descriptor);
}

beforeEach(() => {
  setPrototypeProperty("clientWidth", {
    configurable: true,
    get(this: HTMLElement) {
      return this.getAttribute("data-slot") === "carousel-viewport"
        ? mockViewportSize
        : 0;
    },
  });
  setPrototypeProperty("clientHeight", {
    configurable: true,
    get(this: HTMLElement) {
      return this.getAttribute("data-slot") === "carousel-viewport"
        ? mockViewportSize
        : 0;
    },
  });
  setPrototypeProperty("scrollWidth", {
    configurable: true,
    get(this: HTMLElement) {
      const slideCount =
        this.querySelector('[data-slot="carousel-content"]')?.children.length ??
        0;
      return this.getAttribute("data-slot") === "carousel-viewport"
        ? slideCount > 5
          ? slideCount * mockItemSize + mockTrackStart
          : mockScrollSize
        : 0;
    },
  });
  setPrototypeProperty("scrollHeight", {
    configurable: true,
    get(this: HTMLElement) {
      const slideCount =
        this.querySelector('[data-slot="carousel-content"]')?.children.length ??
        0;
      return this.getAttribute("data-slot") === "carousel-viewport"
        ? slideCount > 5
          ? slideCount * mockItemSize + mockTrackStart
          : mockScrollSize
        : 0;
    },
  });
  setPrototypeProperty("scrollTo", {
    configurable: true,
    value(this: HTMLElement, options: ScrollToOptions) {
      if (options.left !== undefined) {
        this.scrollLeft = options.left;
      }
      if (options.top !== undefined) {
        this.scrollTop = options.top;
      }
      this.dispatchEvent(new Event("scroll"));
    },
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      if (this.getAttribute("data-slot") === "carousel-viewport") {
        return {
          bottom: mockViewportSize,
          height: mockViewportSize,
          left: 0,
          right: mockViewportSize,
          top: 0,
          width: mockViewportSize,
          x: 0,
          y: 0,
          toJSON: () => ({}),
        };
      }

      if (
        this.hasAttribute("data-carousel-item") ||
        this.hasAttribute("data-carousel-snap")
      ) {
        const slide = this.hasAttribute("data-carousel-snap")
          ? this.parentElement
          : this;
        const index = Array.from(slide?.parentElement?.children ?? []).indexOf(
          slide ?? this
        );
        const vertical =
          this.closest("[data-orientation]")?.getAttribute(
            "data-orientation"
          ) === "vertical";
        const viewport = this.closest(
          '[data-slot="carousel-viewport"]'
        ) as HTMLDivElement | null;
        const offset = mockTrackStart + index * mockItemSize;
        const style = slide ? getComputedStyle(slide) : null;
        const leadingPadding = style
          ? Number.parseFloat(vertical ? style.paddingTop : style.paddingLeft)
          : 0;
        const trailingPadding = style
          ? Number.parseFloat(
              vertical ? style.paddingBottom : style.paddingRight
            )
          : 0;
        const start = offset + (leadingPadding || 0);
        const size =
          mockItemSize - (leadingPadding || 0) - (trailingPadding || 0);
        const left = vertical ? 0 : start - (viewport?.scrollLeft ?? 0);
        const top = vertical ? start - (viewport?.scrollTop ?? 0) : 0;

        return {
          bottom: top + size,
          height: size,
          left,
          right: left + size,
          top,
          width: size,
          x: left,
          y: top,
          toJSON: () => ({}),
        };
      }

      return originalGetBoundingClientRect.call(this);
    }
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  mockViewportSize = 320;
  mockItemSize = 336;
  mockScrollSize = 1664;
  mockTrackStart = -16;
  for (const [name, descriptor] of originalDescriptors) {
    if (descriptor) {
      Object.defineProperty(HTMLElement.prototype, name, descriptor);
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, name);
    }
  }
  originalDescriptors.clear();
});

function CarouselFixture({
  motion,
  onSelect,
  opts,
  orientation = "horizontal",
  setApi,
}: {
  motion?: string;
  onSelect?: (index: number) => void;
  opts?: ComponentProps<typeof Carousel>["opts"];
  orientation?: "horizontal" | "vertical";
  setApi?: (api: CarouselApi | undefined) => void;
}) {
  return (
    <Carousel
      motion={motion}
      onSelect={onSelect}
      opts={opts}
      orientation={orientation}
      setApi={setApi}
    >
      <CarouselContent>
        {Array.from({ length: 5 }, (_, index) => (
          <CarouselItem key={index} style={{ paddingLeft: 16, paddingTop: 16 }}>
            {index + 1}
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious />
      <CarouselNext />
    </Carousel>
  );
}

describe("Carousel", () => {
  it("navigates between snaps and reports selection changes", async () => {
    let api: CarouselApi | undefined;
    const onSelect = vi.fn();
    render(
      <CarouselFixture
        onSelect={onSelect}
        setApi={(value) => {
          api = value;
        }}
      />
    );
    await waitFor(() => expect(api).toBeDefined());

    expect(api?.scrollSnapList()).toHaveLength(5);
    expect(
      screen.getByRole("button", { name: "Previous slide" })
    ).toBeDisabled();
    const viewport = screen.getByRole("group", { name: "Slides" });
    const scrollTo = vi.spyOn(viewport, "scrollTo");
    fireEvent.click(screen.getByRole("button", { name: "Next slide" }));

    expect(api?.selectedScrollSnap()).toBe(1);
    expect(scrollTo).toHaveBeenCalledWith({
      behavior: "smooth",
      left: 336,
    });
    expect(onSelect).toHaveBeenCalledWith(1);
    expect(
      screen.getByRole("button", { name: "Previous slide" })
    ).toBeEnabled();

    act(() => {
      (viewport as HTMLDivElement).scrollLeft =
        mockScrollSize - mockViewportSize + 100;
      fireEvent.scroll(viewport);
    });
    expect((viewport as HTMLDivElement).scrollLeft).toBe(1344);
    expect(api?.selectedScrollSnap()).toBe(4);
  });

  it("uses Frakment motion duration and easing for navigation", async () => {
    const callbacks: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callbacks.push(callback);
      return callbacks.length;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => 0);
    let api: CarouselApi | undefined;
    render(
      <CarouselFixture
        motion="200ms ease-out"
        setApi={(value) => {
          api = value;
        }}
      />
    );
    await waitFor(() => expect(api).toBeDefined());

    const viewport = screen.getByRole("group", { name: "Slides" });
    const scrollTo = vi.spyOn(viewport, "scrollTo");
    fireEvent.click(screen.getByRole("button", { name: "Next slide" }));

    expect(scrollTo).not.toHaveBeenCalled();
    expect((viewport as HTMLDivElement).scrollLeft).toBe(0);
    act(() => callbacks.shift()?.(0));
    act(() => callbacks.shift()?.(100));
    expect((viewport as HTMLDivElement).scrollLeft).toBeGreaterThan(0);
    expect((viewport as HTMLDivElement).scrollLeft).toBeLessThan(mockItemSize);
    act(() => callbacks.shift()?.(200));
    expect((viewport as HTMLDivElement).scrollLeft).toBe(mockItemSize);
  });

  it("disables navigation animation when motion is off", async () => {
    let api: CarouselApi | undefined;
    render(
      <CarouselFixture
        motion="off"
        setApi={(value) => {
          api = value;
        }}
      />
    );
    await waitFor(() => expect(api).toBeDefined());

    const viewport = screen.getByRole("group", { name: "Slides" });
    const nativeScrollTo = viewport.scrollTo.bind(viewport);
    const scrollTo = vi
      .spyOn(viewport, "scrollTo")
      .mockImplementation((options) => {
        expect((viewport as HTMLDivElement).style.scrollBehavior).toBe("auto");
        expect((viewport as HTMLDivElement).style.scrollSnapType).toBe("none");
        if (typeof options === "number") {
          nativeScrollTo(options, 0);
        } else {
          nativeScrollTo(options);
        }
      });
    fireEvent.click(screen.getByRole("button", { name: "Next slide" }));

    expect(scrollTo).toHaveBeenCalledWith({
      behavior: "auto",
      left: mockItemSize,
    });
    expect(api?.selectedScrollSnap()).toBe(1);
  });

  it("groups slides, supports keyboard navigation, and wraps when looping", async () => {
    let api: CarouselApi | undefined;
    render(
      <CarouselFixture
        opts={{ align: "start", loop: true, slidesToScroll: 2 }}
        setApi={(value) => {
          api = value;
        }}
      />
    );
    await waitFor(() => expect(api).toBeDefined());

    expect(api?.scrollSnapList()).toHaveLength(3);
    const viewport = screen.getByRole("group", { name: "Slides" });
    const scrollTo = vi.spyOn(viewport, "scrollTo");
    fireEvent.keyDown(viewport, { key: "ArrowRight" });
    expect(api?.selectedScrollSnap()).toBe(1);
    act(() => api?.scrollTo(2));
    const lastSlidePosition = (viewport as HTMLDivElement).scrollLeft;
    act(() => api?.scrollNext());
    expect(api?.selectedScrollSnap()).toBe(0);
    expect((viewport as HTMLDivElement).scrollLeft - lastSlidePosition).toBe(
      mockItemSize
    );
    expect(scrollTo).toHaveBeenLastCalledWith({
      behavior: "smooth",
      left: lastSlidePosition + mockItemSize,
    });
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 130));
    });
    expect((viewport as HTMLDivElement).scrollLeft).toBe(5 * mockItemSize);
    expect(api?.selectedScrollSnap()).toBe(0);
    act(() => api?.scrollPrev());
    expect(api?.selectedScrollSnap()).toBe(2);
    expect(5 * mockItemSize - (viewport as HTMLDivElement).scrollLeft).toBe(
      mockItemSize
    );
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 130));
    });
    expect((viewport as HTMLDivElement).scrollLeft).toBe(9 * mockItemSize);
    expect(api?.selectedScrollSnap()).toBe(2);
  });

  it("supports vertical orientation and exposes carousel slide semantics", async () => {
    let api: CarouselApi | undefined;
    render(
      <CarouselFixture
        opts={{ align: "start" }}
        orientation="vertical"
        setApi={(value) => {
          api = value;
        }}
      />
    );
    await waitFor(() => expect(api).toBeDefined());

    expect(screen.getByRole("region", { name: "Carousel" })).toHaveAttribute(
      "data-orientation",
      "vertical"
    );
    expect(screen.getAllByRole("group", { name: "" })).toHaveLength(5);
    fireEvent.keyDown(screen.getByRole("group", { name: "Slides" }), {
      key: "ArrowDown",
    });
    expect(api?.selectedScrollSnap()).toBe(1);
  });

  it("groups visible slides when slidesToScroll is auto", async () => {
    mockItemSize = 160;
    mockScrollSize = 800;
    let api: CarouselApi | undefined;
    render(
      <CarouselFixture
        opts={{ align: "start", slidesToScroll: "auto" }}
        setApi={(value) => {
          api = value;
        }}
      />
    );
    await waitFor(() => expect(api).toBeDefined());

    expect(api?.scrollSnapList()).toHaveLength(3);
  });
});
