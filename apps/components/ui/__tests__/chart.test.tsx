import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Brush,
  ChartContainer,
  ChartLegend,
  ChartTooltip,
  ChartTooltipContent,
  Funnel,
  FunnelChart,
  LabelList,
  Pie,
  PieChart,
  Sankey,
  Treemap,
  XAxis,
  YAxis,
} from "../chart";

describe("charts", () => {
  it("renders accessible bars, formats tooltips, and toggles series from the legend", () => {
    const data = [
      { month: "January", desktop: 186, mobile: 80 },
      { month: "February", desktop: 305, mobile: 200 },
    ];
    const { container } = render(
      <ChartContainer
        config={{
          desktop: { label: "Desktop", color: "red" },
          mobile: { label: "Mobile", color: "blue" },
        }}
      >
        <BarChart
          accessibilityLayer
          aria-label="Monthly visitors"
          data={data}
          height={240}
          responsive={false}
          width={480}
        >
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar dataKey="desktop" />
          <Bar dataKey="mobile" />
          <ChartLegend />
        </BarChart>
      </ChartContainer>
    );

    const chart = container.querySelector("svg");
    expect(chart).toHaveAttribute("aria-label", "Monthly visitors");
    expect(container.querySelectorAll('[data-slot="chart-bar"]')).toHaveLength(
      4
    );

    const firstBar = container.querySelector(
      '[data-slot="chart-bar"][data-index="0"]'
    );
    expect(firstBar).not.toBeNull();
    if (!firstBar) {
      throw new Error("Expected the first bar to be rendered.");
    }
    fireEvent.pointerEnter(firstBar);
    expect(screen.getByRole("tooltip")).toHaveTextContent("186");
    expect(firstBar).toHaveAttribute("fill", "var(--accent, #f4f4f5)");
    expect(firstBar).not.toHaveAttribute("stroke");
    expect(firstBar.getAttribute("style")).toContain("fill 220ms");
    expect(
      container.querySelector('[data-slot="chart-tooltip-layer"] line')
    ).toBeNull();
    expect(chart?.lastElementChild).toHaveAttribute(
      "data-slot",
      "chart-tooltip-layer"
    );
    const tooltipStyle = chart
      ?.querySelector('[data-slot="chart-tooltip-position"]')
      ?.getAttribute("style");
    expect(tooltipStyle).toContain("transform 220ms");

    fireEvent.click(screen.getByRole("button", { name: "Desktop" }));
    expect(container.querySelectorAll('[data-slot="chart-bar"]')).toHaveLength(
      2
    );
    expect(screen.getByRole("button", { name: "Desktop" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
  });

  it("renders Pie and Funnel labels supplied through LabelList", () => {
    const pie = render(
      <ChartContainer config={{ count: { label: "Count" } }}>
        <PieChart
          data={[
            { count: 2, name: "Alpha" },
            { count: 3, name: "Beta" },
          ]}
          height={240}
          responsive={false}
          width={320}
        >
          <Pie dataKey="count" isAnimationActive={false}>
            <LabelList dataKey="name" position="outside" />
          </Pie>
        </PieChart>
      </ChartContainer>
    );

    expect(within(pie.container).getByText("Alpha")).toBeInTheDocument();
    expect(within(pie.container).getByText("Beta")).toBeInTheDocument();

    const funnel = render(
      <ChartContainer config={{ value: { label: "Value" } }}>
        <FunnelChart
          data={[
            { name: "Visitors", value: 100 },
            { name: "Signups", value: 40 },
          ]}
          height={240}
          responsive={false}
          width={320}
        >
          <Funnel dataKey="value" isAnimationActive={false}>
            <LabelList dataKey="name" position="right" />
          </Funnel>
        </FunnelChart>
      </ChartContainer>
    );

    expect(within(funnel.container).getByText("Visitors")).toBeInTheDocument();
    expect(within(funnel.container).getByText("Signups")).toBeInTheDocument();
  });

  it("normalizes stacked series when the chart uses the expand offset", () => {
    const { container } = render(
      <ChartContainer
        config={{
          desktop: { label: "Desktop", color: "red" },
          mobile: { label: "Mobile", color: "blue" },
        }}
      >
        <AreaChart
          data={[
            { desktop: 25, mobile: 75, month: "January" },
            { desktop: 50, mobile: 50, month: "February" },
          ]}
          height={240}
          responsive={false}
          stackOffset="expand"
          width={360}
        >
          <YAxis />
          <Area dataKey="desktop" isAnimationActive={false} stackId="total" />
          <Area dataKey="mobile" isAnimationActive={false} stackId="total" />
        </AreaChart>
      </ChartContainer>
    );

    expect(container.querySelectorAll('[data-slot="chart-area"]')).toHaveLength(
      2
    );
    expect(
      Array.from(container.querySelectorAll('[data-axis="left"] text')).map(
        (tick) => tick.textContent
      )
    ).toContain("1");
  });

  it("lays out hierarchical rectangles and Sankey nodes and links", () => {
    const treemap = render(
      <ChartContainer config={{ value: { label: "Value" } }}>
        <Treemap
          data={[
            { name: "Alpha", value: 6 },
            { name: "Beta", value: 4 },
          ]}
          height={240}
          responsive={false}
          width={360}
        />
      </ChartContainer>
    );

    const cells = treemap.container.querySelectorAll(
      '[data-slot="chart-treemap-cell"]'
    );
    expect(cells).toHaveLength(2);
    expect(
      new Set([...cells].map((cell) => cell.getAttribute("data-index"))).size
    ).toBe(2);

    const sankey = render(
      <ChartContainer config={{ value: { label: "Flow" } }}>
        <Sankey
          data={{
            links: [
              { source: 0, target: 1, value: 8 },
              { source: 0, target: 2, value: 2 },
            ],
            nodes: [{ name: "Source" }, { name: "A" }, { name: "B" }],
          }}
          height={240}
          responsive={false}
          width={360}
        />
      </ChartContainer>
    );

    expect(
      sankey.container.querySelectorAll('[data-slot="chart-sankey-node"]')
    ).toHaveLength(3);
    expect(
      sankey.container.querySelectorAll('[data-slot="chart-sankey-link"]')
    ).toHaveLength(2);
  });

  it("initializes and adjusts the visible range with the Brush sliders", () => {
    const data = [
      { month: "January", value: 10 },
      { month: "February", value: 20 },
      { month: "March", value: 30 },
      { month: "April", value: 40 },
    ];
    const { container } = render(
      <ChartContainer config={{ value: { label: "Value" } }}>
        <BarChart data={data} height={240} responsive={false} width={360}>
          <Bar dataKey="value" />
          <Brush dataKey="month" endIndex={2} startIndex={1} />
        </BarChart>
      </ChartContainer>
    );

    expect(container.querySelectorAll('[data-slot="chart-bar"]')).toHaveLength(
      2
    );
    const endSlider = screen.getByRole("slider", {
      name: "End of chart range",
    });
    fireEvent.keyDown(endSlider, { key: "ArrowRight" });
    expect(container.querySelectorAll('[data-slot="chart-bar"]')).toHaveLength(
      3
    );
    expect(endSlider).toHaveAttribute("aria-valuenow", "3");
  });

  it("distributes crowded axis labels without overlap", () => {
    const data = Array.from({ length: 10 }, (_, index) => ({
      label: `April ${index + 2}`,
      value: index + 1,
    }));
    const { container } = render(
      <ChartContainer config={{ value: { label: "Value" } }}>
        <BarChart data={data} height={200} responsive={false} width={260}>
          <XAxis
            axisLine={false}
            dataKey="label"
            minTickGap={32}
            tickFormatter={(value) => String(value)}
            tickLine={false}
          />
          <Bar dataKey="value" isAnimationActive={false} />
        </BarChart>
      </ChartContainer>
    );

    const ticks = Array.from(
      container.querySelector('[data-axis="bottom"]')?.children ?? []
    );
    const visibleLabels = ticks.flatMap((tick, index) =>
      tick.querySelector("text") ? [index] : []
    );
    expect(visibleLabels.at(-1)).toBe(ticks.length - 1);
    expect(
      visibleLabels.slice(1).every((index, position) => {
        const previous = visibleLabels[position];
        return previous !== undefined && index - previous >= 4;
      })
    ).toBe(true);
  });

  it("animates values from zero to their target after mount", () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});

    try {
      const { container } = render(
        <ChartContainer config={{ value: { label: "Value" } }}>
          <BarChart
            data={[{ value: 100 }]}
            height={240}
            responsive={false}
            width={320}
          >
            <Bar dataKey="value" />
          </BarChart>
        </ChartContainer>
      );

      const bar = container.querySelector('[data-slot="chart-bar"]');
      expect(bar).toHaveAttribute("height", "0");

      act(() => frames.shift()?.(0));
      act(() => frames.shift()?.(350));
      const halfwayHeight = Number(bar?.getAttribute("height"));
      expect(halfwayHeight).toBeGreaterThan(0);

      act(() => frames.shift()?.(700));
      expect(Number(bar?.getAttribute("height"))).toBeGreaterThan(
        halfwayHeight
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("uses Frakment motion for chart timing and supports turning it off", () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});

    try {
      const { container } = render(
        <>
          <ChartContainer config={{ value: { label: "Value" } }}>
            <BarChart
              data={[{ value: 100 }]}
              height={240}
              motion="2s linear"
              responsive={false}
              width={320}
            >
              <Bar dataKey="value" />
            </BarChart>
          </ChartContainer>
          <ChartContainer config={{ value: { label: "Value" } }}>
            <BarChart
              data={[{ value: 100 }]}
              height={240}
              motion="off"
              responsive={false}
              width={320}
            >
              <Bar dataKey="value" />
            </BarChart>
          </ChartContainer>
        </>
      );

      const bars = container.querySelectorAll('[data-slot="chart-bar"]');
      const animatedBar = bars[0];
      const immediateBar = bars[1];
      expect(animatedBar).toHaveAttribute("height", "0");
      expect(Number(immediateBar?.getAttribute("height"))).toBeGreaterThan(0);

      act(() => frames.shift()?.(0));
      act(() => frames.shift()?.(1000));

      expect(Number(animatedBar?.getAttribute("height"))).toBeCloseTo(
        Number(immediateBar?.getAttribute("height")) / 2
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
