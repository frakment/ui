import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DataTableColumn } from "@/examples/data-table";
import { DataTable, useDataTableEngine } from "@/examples/data-table";
import { DataTableDemo } from "@/examples/data-table-demo";

interface Row {
  amount: number;
  email: string;
  id: string;
}

const rows: Row[] = [
  { id: "a", email: "zara@example.com", amount: 30 },
  { id: "b", email: "ava@example.com", amount: 10 },
  { id: "c", email: "milo@example.com", amount: 20 },
];

const columns: DataTableColumn<Row>[] = [
  {
    id: "email",
    header: "Email",
    accessor: (row) => row.email,
    searchable: true,
  },
  {
    id: "amount",
    header: "Amount",
    accessor: (row) => row.amount,
  },
];

function getVisibleEmails() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).queryByText(/@example\.com/u)?.textContent)
    .filter((email): email is string => Boolean(email));
}

function mockWebAnimations() {
  const original = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "animate"
  );
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value: () => ({ cancel: vi.fn(), onfinish: null }),
  });

  return () => {
    if (original) {
      Object.defineProperty(HTMLElement.prototype, "animate", original);
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, "animate");
    }
  };
}

describe("DataTable", () => {
  it("sorts rows and cycles through ascending, descending, and unsorted", () => {
    render(
      <DataTable columns={columns} data={rows} getRowId={(row) => row.id} />
    );

    expect(screen.getByRole("table", { name: "Data table" })).not.toHaveClass(
      "min-w-[800px]"
    );
    const sortButton = screen.getByRole("button", { name: "Amount" });
    expect(sortButton).toHaveClass("-ml-4");
    fireEvent.click(sortButton);
    expect(getVisibleEmails()).toEqual([
      "ava@example.com",
      "milo@example.com",
      "zara@example.com",
    ]);

    fireEvent.click(sortButton);
    expect(getVisibleEmails()).toEqual([
      "zara@example.com",
      "milo@example.com",
      "ava@example.com",
    ]);

    fireEvent.click(sortButton);
    expect(getVisibleEmails()).toEqual([
      "zara@example.com",
      "ava@example.com",
      "milo@example.com",
    ]);
  });

  it("filters searchable columns and resets pagination", () => {
    render(
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        initialPageSize={1}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(getVisibleEmails()).toEqual(["ava@example.com"]);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(getVisibleEmails()).toEqual(["milo@example.com"]);
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(getVisibleEmails()).toEqual(["ava@example.com"]);

    fireEvent.change(
      screen.getByRole("textbox", { name: "Filter table rows" }),
      {
        target: { value: "milo" },
      }
    );

    expect(getVisibleEmails()).toEqual(["milo@example.com"]);
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("selects visible rows and reports the selected records", () => {
    const onSelectionChange = vi.fn();
    render(
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        initialPageSize={2}
        onSelectionChange={onSelectionChange}
        selectable
      />
    );

    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Select all rows on current page",
      })
    );

    expect(screen.getByText("2 of 3 row(s) selected.")).toBeInTheDocument();
    expect(onSelectionChange).toHaveBeenLastCalledWith([rows[0], rows[1]]);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select row c" }));

    expect(screen.getByText("3 of 3 row(s) selected.")).toBeInTheDocument();
    expect(onSelectionChange).toHaveBeenLastCalledWith(rows);
  });

  it("toggles column visibility without hiding the last visible column", () => {
    const restoreWebAnimations = mockWebAnimations();
    try {
      render(
        <DataTable columns={columns} data={rows} getRowId={(row) => row.id} />
      );

      fireEvent.pointerDown(screen.getByRole("button", { name: "Columns" }), {
        button: 0,
        ctrlKey: false,
      });
      const amountMenuItem = screen.getByRole("menuitemcheckbox", {
        name: "Amount",
      });
      expect(amountMenuItem).toHaveAttribute("aria-checked", "true");
      expect(amountMenuItem.querySelector("svg")).toHaveClass("ml-auto");
      expect(amountMenuItem).not.toHaveClass("pl-8");
      fireEvent.click(amountMenuItem);
      expect(
        screen.queryByRole("columnheader", { name: /Amount/u })
      ).toBeNull();

      fireEvent.pointerDown(screen.getByRole("button", { name: "Columns" }), {
        button: 0,
        ctrlKey: false,
      });
      fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Email" }));
      expect(
        screen.getByRole("menuitemcheckbox", { name: "Email" })
      ).toHaveAttribute("aria-disabled", "true");
    } finally {
      restoreWebAnimations();
    }
  });

  it("aligns Data Table row actions and their menu icons to the right", () => {
    const restoreWebAnimations = mockWebAnimations();
    try {
      render(<DataTableDemo />);

      const statusHeader = screen.getByRole("columnheader", {
        name: "Status",
      });
      expect(within(statusHeader).queryByRole("button")).toBeNull();

      const actionTrigger = screen.getByRole("button", {
        name: "Actions for ava@example.com",
      });
      expect(actionTrigger.closest("td")).toHaveClass("text-right");
      fireEvent.pointerDown(actionTrigger, { button: 0, ctrlKey: false });

      const actionItems = screen.getAllByRole("menuitem");
      expect(actionItems).toHaveLength(3);
      for (const item of actionItems) {
        expect(item.querySelector("svg")).toHaveClass("ml-auto");
      }
    } finally {
      restoreWebAnimations();
    }
  });

  it("can bind the toolbar input to a specific column filter", () => {
    render(
      <DataTable
        columns={columns}
        data={rows}
        filterColumn="email"
        getRowId={(row) => row.id}
      />
    );

    fireEvent.change(screen.getByRole("textbox", { name: "Filter email" }), {
      target: { value: "milo" },
    });

    expect(getVisibleEmails()).toEqual(["milo@example.com"]);
  });

  it("supports multi-column sorting with stable priority", () => {
    const sortableRows = [
      { group: "b", id: "b-2", rank: 2 },
      { group: "a", id: "a-2", rank: 2 },
      { group: "a", id: "a-1", rank: 1 },
    ];
    const sortableColumns: DataTableColumn<(typeof sortableRows)[number]>[] = [
      {
        id: "group",
        header: "Group",
        accessor: (row) => row.group,
      },
      {
        id: "rank",
        header: "Rank",
        accessor: (row) => row.rank,
      },
    ];
    const { result } = renderHook(() =>
      useDataTableEngine({
        columns: sortableColumns,
        data: sortableRows,
        getRowId: (row) => row.id,
      })
    );

    act(() => {
      result.current.toggleSorting("group");
      result.current.toggleSorting("rank", true);
    });

    expect(result.current.state.sorting).toEqual([
      { id: "group", direction: "asc" },
      { id: "rank", direction: "asc" },
    ]);
    expect(result.current.rows.map((row) => row.id)).toEqual([
      "a-1",
      "a-2",
      "b-2",
    ]);
  });

  it("supports column-specific filter functions", () => {
    const filterableColumns: DataTableColumn<Row>[] = [
      {
        id: "email",
        header: "Email",
        accessor: (row) => row.email,
      },
      {
        id: "amount",
        header: "Amount",
        accessor: (row) => row.amount,
        filterFn: (value, filter) => Number(value) >= Number(filter),
      },
    ];
    const { result } = renderHook(() =>
      useDataTableEngine({
        columns: filterableColumns,
        data: rows,
        getRowId: (row) => row.id,
      })
    );

    act(() => result.current.setColumnFilter("amount", "20"));

    expect(result.current.filteredRows.map((row) => row.original.id)).toEqual([
      "a",
      "c",
    ]);
    expect(result.current.state.pageIndex).toBe(0);
  });

  it("leaves row processing to the caller in manual server-side modes", () => {
    const { result } = renderHook(() =>
      useDataTableEngine({
        columns,
        data: rows.slice(0, 2),
        getRowId: (row) => row.id,
        initialState: { pageIndex: 2, pageSize: 2 },
        manualFiltering: true,
        manualPagination: true,
        manualSorting: true,
        pageCount: 4,
      })
    );

    expect(result.current.rows.map((row) => row.id)).toEqual(["a", "b"]);
    expect(result.current.getCanNextPage()).toBe(true);

    act(() => {
      result.current.setGlobalFilter("not applied locally");
      result.current.setSorting([{ id: "amount", direction: "desc" }]);
      result.current.setPageIndex(3);
    });

    expect(result.current.filteredRows).toHaveLength(2);
    expect(result.current.rows.map((row) => row.id)).toEqual(["a", "b"]);
    expect(result.current.getCanNextPage()).toBe(false);
    expect(result.current.state.globalFilter).toBe("not applied locally");
  });
});
