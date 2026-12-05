"use client";

import { ArrowUpDown, Check, ChevronDown } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type DataTableDirection = "asc" | "desc";

export interface DataTableSort {
  direction: DataTableDirection;
  id: string;
}

export interface DataTableState {
  columnFilters: Record<string, string>;
  columnVisibility: Record<string, boolean>;
  globalFilter: string;
  pageIndex: number;
  pageSize: number;
  rowSelection: Record<string, boolean>;
  sorting: DataTableSort[];
}

export interface DataTableRow<TData> {
  id: string;
  index: number;
  original: TData;
}

export interface DataTableColumn<TData> {
  accessor?: (row: TData) => unknown;
  align?: "left" | "center" | "right";
  cell?: (row: TData) => React.ReactNode;
  filterable?: boolean;
  filterFn?: (value: unknown, filter: string, row: TData) => boolean;
  header: React.ReactNode;
  headerClassName?: string;
  hideable?: boolean;
  id: string;
  label?: string;
  searchable?: boolean;
  sortable?: boolean;
  sortFn?: (left: unknown, right: unknown) => number;
}

export interface DataTableEngineOptions<TData> {
  columns: DataTableColumn<TData>[];
  data: TData[];
  getRowId?: (row: TData, index: number) => string;
  initialPageSize?: number;
  initialState?: Partial<DataTableState>;
  manualFiltering?: boolean;
  manualPagination?: boolean;
  manualSorting?: boolean;
  onSelectionChange?: (selectedRows: TData[]) => void;
  onStateChange?: (state: DataTableState) => void;
  pageCount?: number;
  state?: DataTableState;
}

export interface DataTableEngine<TData> {
  dataRows: DataTableRow<TData>[];
  filteredRows: DataTableRow<TData>[];
  getCanNextPage: () => boolean;
  getCanPreviousPage: () => boolean;
  getColumnValue: (row: DataTableRow<TData>, columnId: string) => unknown;
  getFilteredSelectedRows: () => DataTableRow<TData>[];
  getIsAllPageRowsSelected: () => boolean;
  getIsSomePageRowsSelected: () => boolean;
  getSelectedRows: () => DataTableRow<TData>[];
  getVisibleColumns: () => DataTableColumn<TData>[];
  pageCount: number;
  rows: DataTableRow<TData>[];
  setColumnFilter: (columnId: string, filter: string) => void;
  setColumnVisibility: (columnId: string, visible: boolean) => void;
  setGlobalFilter: (filter: string) => void;
  setPageIndex: (pageIndex: number) => void;
  setPageSize: (pageSize: number) => void;
  setRowSelected: (rowId: string, selected: boolean) => void;
  setSorting: (sorting: DataTableSort[]) => void;
  state: DataTableState;
  toggleAllPageRowsSelected: (selected: boolean) => void;
  toggleSorting: (columnId: string, multi?: boolean) => void;
}

export interface DataTableProps<TData> extends DataTableEngineOptions<TData> {
  ariaLabel?: string;
  className?: string;
  emptyMessage?: React.ReactNode;
  filterColumn?: string;
  searchPlaceholder?: string;
  selectable?: boolean;
}

const defaultPageSize = 5;

function isSortable<TData>(column: DataTableColumn<TData>) {
  return Boolean(column.accessor) && column.sortable !== false;
}

function isFilterable<TData>(column: DataTableColumn<TData>) {
  return Boolean(column.accessor) && column.filterable !== false;
}

function isHideable<TData>(column: DataTableColumn<TData>) {
  return column.hideable !== false;
}

function validateColumns<TData>(columns: DataTableColumn<TData>[]) {
  const ids = new Set<string>();

  for (const column of columns) {
    if (!column.id.trim()) {
      throw new Error("DataTable column IDs must not be empty.");
    }

    if (ids.has(column.id)) {
      throw new Error(`DataTable column ID "${column.id}" is not unique.`);
    }

    if (column.searchable && !column.accessor) {
      throw new Error(
        `Searchable DataTable column "${column.id}" needs an accessor.`
      );
    }

    if ((column.filterFn || column.filterable === true) && !column.accessor) {
      throw new Error(
        `Filterable DataTable column "${column.id}" needs an accessor.`
      );
    }

    if (column.sortFn && !column.accessor) {
      throw new Error(
        `Sortable DataTable column "${column.id}" needs an accessor.`
      );
    }

    ids.add(column.id);
  }
}

function createInitialState(
  initialState: Partial<DataTableState> | undefined,
  initialPageSize: number
): DataTableState {
  const pageSize = initialState?.pageSize ?? initialPageSize;
  const pageIndex = initialState?.pageIndex ?? 0;

  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new Error("DataTable page size must be a positive integer.");
  }

  if (!Number.isInteger(pageIndex) || pageIndex < 0) {
    throw new Error("DataTable page index must be a non-negative integer.");
  }

  return {
    columnFilters: initialState?.columnFilters ?? {},
    columnVisibility: initialState?.columnVisibility ?? {},
    globalFilter: initialState?.globalFilter ?? "",
    pageIndex,
    pageSize,
    rowSelection: initialState?.rowSelection ?? {},
    sorting: initialState?.sorting ?? [],
  };
}

function validateState<TData>(
  state: DataTableState,
  columns: DataTableColumn<TData>[]
) {
  if (!Number.isInteger(state.pageSize) || state.pageSize < 1) {
    throw new Error("DataTable page size must be a positive integer.");
  }

  if (!Number.isInteger(state.pageIndex) || state.pageIndex < 0) {
    throw new Error("DataTable page index must be a non-negative integer.");
  }

  for (const columnId of Object.keys(state.columnFilters)) {
    const column = columns.find((item) => item.id === columnId);
    if (!(column && isFilterable(column))) {
      throw new Error(`DataTable column "${columnId}" cannot be filtered.`);
    }
  }

  for (const sort of state.sorting) {
    const column = columns.find((item) => item.id === sort.id);
    if (!(column && isSortable(column))) {
      throw new Error(`DataTable column "${sort.id}" cannot be sorted.`);
    }
  }

  for (const columnId of Object.keys(state.columnVisibility)) {
    if (!columns.some((item) => item.id === columnId)) {
      throw new Error(
        `DataTable column "${columnId}" does not exist in visibility state.`
      );
    }
  }
}

function compareValues(left: unknown, right: unknown) {
  const leftIsMissing = left === null || left === undefined;
  const rightIsMissing = right === null || right === undefined;
  if (leftIsMissing || rightIsMissing) {
    if (leftIsMissing && rightIsMissing) {
      return 0;
    }
    return leftIsMissing ? 1 : -1;
  }

  if (left instanceof Date && right instanceof Date) {
    return left.getTime() - right.getTime();
  }

  if (typeof left === "number" && typeof right === "number") {
    return left - right;
  }

  if (typeof left === "boolean" && typeof right === "boolean") {
    return Number(left) - Number(right);
  }

  return String(left).localeCompare(String(right), undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

function includesFilter(value: unknown, filter: string) {
  return String(value ?? "")
    .toLocaleLowerCase()
    .includes(filter.trim().toLocaleLowerCase());
}

export function useDataTableEngine<TData>(
  options: DataTableEngineOptions<TData>
): DataTableEngine<TData> {
  const {
    columns,
    data,
    getRowId = (_row, index) => String(index),
    initialPageSize = defaultPageSize,
    initialState,
    manualFiltering = false,
    manualPagination = false,
    manualSorting = false,
    onSelectionChange,
    onStateChange,
    pageCount: manualPageCount,
    state: controlledState,
  } = options;

  validateColumns(columns);

  if (controlledState && !onStateChange) {
    throw new Error(
      "DataTable requires onStateChange when a controlled state is provided."
    );
  }

  if (manualPagination && manualPageCount === undefined) {
    throw new Error(
      "DataTable requires pageCount when manualPagination is enabled."
    );
  }

  if (
    manualPageCount !== undefined &&
    (!Number.isInteger(manualPageCount) || manualPageCount < 0)
  ) {
    throw new Error("DataTable pageCount must be a non-negative integer.");
  }

  const [uncontrolledState, setUncontrolledState] =
    React.useState<DataTableState>(() =>
      createInitialState(initialState, initialPageSize)
    );
  const state = controlledState ?? uncontrolledState;

  validateState(state, columns);

  const stateRef = React.useRef(state);
  stateRef.current = state;

  const dataRows = React.useMemo(() => {
    const seenIds = new Set<string>();

    return data.map((original, index) => {
      const id = getRowId(original, index);
      if (!id) {
        throw new Error("DataTable row IDs must not be empty.");
      }

      if (seenIds.has(id)) {
        throw new Error(`DataTable row ID "${id}" is not unique.`);
      }

      seenIds.add(id);
      return { id, index, original };
    });
  }, [data, getRowId]);

  const columnsById = React.useMemo(
    () => new Map(columns.map((column) => [column.id, column])),
    [columns]
  );

  const getColumnValue = React.useCallback(
    (row: DataTableRow<TData>, columnId: string) => {
      const column = columnsById.get(columnId);
      return column?.accessor ? column.accessor(row.original) : undefined;
    },
    [columnsById]
  );

  const filteredRows = React.useMemo(() => {
    if (manualFiltering) {
      return dataRows;
    }

    const globalFilter = state.globalFilter.trim();
    const globalColumns = columns.filter(
      (column) => column.searchable && column.accessor
    );

    return dataRows.filter((row) => {
      if (
        globalFilter &&
        !globalColumns.some((column) =>
          includesFilter(column.accessor?.(row.original), globalFilter)
        )
      ) {
        return false;
      }

      return Object.entries(state.columnFilters).every(([columnId, filter]) => {
        if (!filter.trim()) {
          return true;
        }

        const column = columnsById.get(columnId);
        if (!column?.accessor) {
          return false;
        }

        const value = column.accessor(row.original);
        return column.filterFn
          ? column.filterFn(value, filter, row.original)
          : includesFilter(value, filter);
      });
    });
  }, [
    columns,
    columnsById,
    dataRows,
    manualFiltering,
    state.columnFilters,
    state.globalFilter,
  ]);

  const sortedRows = React.useMemo(() => {
    if (manualSorting || state.sorting.length === 0) {
      return filteredRows;
    }

    return [...filteredRows].sort((left, right) => {
      for (const sort of state.sorting) {
        const column = columnsById.get(sort.id);
        if (!column?.accessor) {
          continue;
        }

        const leftValue = column.accessor(left.original);
        const rightValue = column.accessor(right.original);
        const comparison = column.sortFn
          ? column.sortFn(leftValue, rightValue)
          : compareValues(leftValue, rightValue);

        if (comparison !== 0 && Number.isFinite(comparison)) {
          return (sort.direction === "asc" ? 1 : -1) * comparison;
        }
      }

      return left.index - right.index;
    });
  }, [columnsById, filteredRows, manualSorting, state.sorting]);

  const pageCount = manualPagination
    ? (manualPageCount ?? 0)
    : Math.ceil(sortedRows.length / state.pageSize);
  const pageIndex = Math.min(state.pageIndex, Math.max(pageCount - 1, 0));
  const rows = manualPagination
    ? sortedRows
    : sortedRows.slice(
        pageIndex * state.pageSize,
        (pageIndex + 1) * state.pageSize
      );

  const commitState = React.useCallback(
    (patch: Partial<DataTableState>, selectionChanged = false) => {
      const nextState = { ...stateRef.current, ...patch };
      stateRef.current = nextState;
      if (!controlledState) {
        setUncontrolledState(nextState);
      }
      onStateChange?.(nextState);

      if (selectionChanged) {
        onSelectionChange?.(
          dataRows
            .filter((row) => nextState.rowSelection[row.id])
            .map((row) => row.original)
        );
      }
    },
    [controlledState, dataRows, onSelectionChange, onStateChange]
  );

  const setGlobalFilter = React.useCallback(
    (filter: string) => commitState({ globalFilter: filter, pageIndex: 0 }),
    [commitState]
  );

  const setColumnFilter = React.useCallback(
    (columnId: string, filter: string) => {
      const column = columnsById.get(columnId);
      if (!(column && isFilterable(column))) {
        throw new Error(`DataTable column "${columnId}" cannot be filtered.`);
      }

      const columnFilters = { ...stateRef.current.columnFilters };
      if (filter.trim()) {
        columnFilters[columnId] = filter;
      } else {
        delete columnFilters[columnId];
      }

      commitState({ columnFilters, pageIndex: 0 });
    },
    [columnsById, commitState]
  );

  const setSorting = React.useCallback(
    (sorting: DataTableSort[]) => {
      for (const sort of sorting) {
        const column = columnsById.get(sort.id);
        if (!(column && isSortable(column))) {
          throw new Error(`DataTable column "${sort.id}" cannot be sorted.`);
        }
      }
      commitState({ pageIndex: 0, sorting });
    },
    [columnsById, commitState]
  );

  const toggleSorting = React.useCallback(
    (columnId: string, multi = false) => {
      const column = columnsById.get(columnId);
      if (!(column && isSortable(column))) {
        throw new Error(`DataTable column "${columnId}" cannot be sorted.`);
      }

      const sortingState = stateRef.current.sorting;
      const currentIndex = sortingState.findIndex(
        (sort) => sort.id === columnId
      );
      const current = sortingState[currentIndex];
      const nextDirection: DataTableDirection | undefined =
        current?.direction === "asc"
          ? "desc"
          : current?.direction === "desc"
            ? undefined
            : "asc";

      if (!multi) {
        setSorting(
          nextDirection ? [{ id: columnId, direction: nextDirection }] : []
        );
        return;
      }

      const sorting = [...sortingState];
      if (currentIndex >= 0) {
        if (nextDirection) {
          sorting[currentIndex] = { id: columnId, direction: nextDirection };
        } else {
          sorting.splice(currentIndex, 1);
        }
      } else if (nextDirection) {
        sorting.push({ id: columnId, direction: nextDirection });
      }

      setSorting(sorting);
    },
    [columnsById, setSorting]
  );

  const setColumnVisibility = React.useCallback(
    (columnId: string, visible: boolean) => {
      const column = columnsById.get(columnId);
      if (!(column && isHideable(column))) {
        throw new Error(`DataTable column "${columnId}" cannot be hidden.`);
      }

      const columnVisibility = { ...stateRef.current.columnVisibility };
      if (visible) {
        delete columnVisibility[columnId];
      } else {
        columnVisibility[columnId] = false;
      }
      commitState({ columnVisibility });
    },
    [columnsById, commitState]
  );

  const setRowSelected = React.useCallback(
    (rowId: string, selected: boolean) => {
      if (!dataRows.some((row) => row.id === rowId)) {
        throw new Error(`DataTable row "${rowId}" does not exist.`);
      }

      if (Boolean(stateRef.current.rowSelection[rowId]) === selected) {
        return;
      }

      const rowSelection = { ...stateRef.current.rowSelection };
      if (selected) {
        rowSelection[rowId] = true;
      } else {
        delete rowSelection[rowId];
      }
      commitState({ rowSelection }, true);
    },
    [commitState, dataRows]
  );

  const toggleAllPageRowsSelected = React.useCallback(
    (selected: boolean) => {
      const currentSelection = stateRef.current.rowSelection;
      const rowSelection = { ...currentSelection };
      for (const row of rows) {
        if (selected) {
          rowSelection[row.id] = true;
        } else {
          delete rowSelection[row.id];
        }
      }

      if (rows.every((row) => Boolean(currentSelection[row.id]) === selected)) {
        return;
      }

      commitState({ rowSelection }, true);
    },
    [commitState, rows]
  );

  const setPageIndex = React.useCallback(
    (nextPageIndex: number) => {
      if (!Number.isInteger(nextPageIndex)) {
        throw new Error("DataTable page index must be an integer.");
      }

      commitState({
        pageIndex: Math.min(
          Math.max(nextPageIndex, 0),
          Math.max(pageCount - 1, 0)
        ),
      });
    },
    [commitState, pageCount]
  );

  const setPageSize = React.useCallback(
    (pageSize: number) => {
      if (!Number.isInteger(pageSize) || pageSize < 1) {
        throw new Error("DataTable page size must be a positive integer.");
      }
      commitState({ pageIndex: 0, pageSize });
    },
    [commitState]
  );

  const getSelectedRows = React.useCallback(
    () => dataRows.filter((row) => state.rowSelection[row.id]),
    [dataRows, state.rowSelection]
  );

  const getFilteredSelectedRows = React.useCallback(
    () => filteredRows.filter((row) => state.rowSelection[row.id]),
    [filteredRows, state.rowSelection]
  );

  const getVisibleColumns = React.useCallback(
    () =>
      columns.filter((column) => state.columnVisibility[column.id] !== false),
    [columns, state.columnVisibility]
  );

  const getIsAllPageRowsSelected = React.useCallback(
    () => rows.length > 0 && rows.every((row) => state.rowSelection[row.id]),
    [rows, state.rowSelection]
  );

  const getIsSomePageRowsSelected = React.useCallback(
    () => rows.some((row) => state.rowSelection[row.id]),
    [rows, state.rowSelection]
  );

  return {
    dataRows,
    filteredRows,
    pageCount,
    rows,
    state,
    getCanNextPage: () => pageIndex < pageCount - 1,
    getCanPreviousPage: () => pageIndex > 0,
    getColumnValue,
    getFilteredSelectedRows,
    getIsAllPageRowsSelected,
    getIsSomePageRowsSelected,
    getSelectedRows,
    getVisibleColumns,
    setColumnFilter,
    setColumnVisibility,
    setGlobalFilter,
    setPageIndex,
    setPageSize,
    setRowSelected,
    setSorting,
    toggleAllPageRowsSelected,
    toggleSorting,
  };
}

function getColumnLabel<TData>(column: DataTableColumn<TData>) {
  return (
    column.label ??
    (typeof column.header === "string" ? column.header : column.id)
  );
}

export function DataTable<TData>({
  ariaLabel = "Data table",
  className,
  columns,
  data,
  emptyMessage = "No results.",
  filterColumn,
  getRowId,
  initialPageSize,
  initialState,
  manualFiltering,
  manualPagination,
  manualSorting,
  onSelectionChange,
  onStateChange,
  pageCount,
  searchPlaceholder = "Filter rows...",
  selectable = false,
  state,
}: DataTableProps<TData>) {
  const searchInputId = React.useId();
  const filterColumnDefinition = filterColumn
    ? columns.find((column) => column.id === filterColumn)
    : undefined;
  if (
    filterColumn &&
    !(filterColumnDefinition && isFilterable(filterColumnDefinition))
  ) {
    throw new Error(`DataTable column "${filterColumn}" cannot be filtered.`);
  }

  const table = useDataTableEngine({
    columns,
    data,
    getRowId,
    initialPageSize,
    initialState,
    manualFiltering,
    manualPagination,
    manualSorting,
    onSelectionChange,
    onStateChange,
    pageCount,
    state,
  });
  const visibleColumns = table.getVisibleColumns();
  const hideableColumns = columns.filter(isHideable);
  const filterValue = filterColumn
    ? (table.state.columnFilters[filterColumn] ?? "")
    : table.state.globalFilter;

  return (
    <div className={`w-full ${className ?? ""}`}>
      <div className="flex items-center gap-2 py-4">
        <label className="sr-only" htmlFor={searchInputId}>
          Search table
        </label>
        <Input
          aria-label={
            filterColumnDefinition
              ? `Filter ${getColumnLabel(filterColumnDefinition).toLowerCase()}`
              : "Filter table rows"
          }
          className="max-w-sm"
          id={searchInputId}
          onChange={(event) => {
            if (filterColumn) {
              table.setColumnFilter(filterColumn, event.currentTarget.value);
              return;
            }
            table.setGlobalFilter(event.currentTarget.value);
          }}
          placeholder={searchPlaceholder}
          type="text"
          value={filterValue}
        />
        <DropdownMenu>
          <DropdownMenuTrigger
            as={Button}
            className="ml-auto"
            variant="outline"
          >
            Columns
            <ChevronDown />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              {hideableColumns.map((column) => {
                const isVisible =
                  table.state.columnVisibility[column.id] !== false;
                return (
                  <DropdownMenuItem
                    aria-checked={isVisible}
                    disabled={isVisible && visibleColumns.length <= 1}
                    key={column.id}
                    onSelect={() =>
                      table.setColumnVisibility(column.id, !isVisible)
                    }
                    role="menuitemcheckbox"
                  >
                    {getColumnLabel(column)}
                    {isVisible ? (
                      <Check aria-hidden="true" className="ml-auto" />
                    ) : (
                      <span aria-hidden="true" className="ml-auto size-4" />
                    )}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="overflow-hidden rounded-md border">
        <Table aria-label={ariaLabel}>
          <TableHeader>
            <TableRow>
              {selectable ? (
                <TableHead className="w-10 px-4 py-3">
                  <Checkbox
                    aria-label="Select all rows on current page"
                    checked={
                      table.getIsSomePageRowsSelected() &&
                      !table.getIsAllPageRowsSelected()
                        ? "indeterminate"
                        : table.getIsAllPageRowsSelected()
                    }
                    onCheckedChange={(checked) =>
                      table.toggleAllPageRowsSelected(checked === true)
                    }
                  />
                </TableHead>
              ) : null}
              {visibleColumns.map((column) => {
                const sortIndex = table.state.sorting.findIndex(
                  (sort) => sort.id === column.id
                );
                const sort = table.state.sorting[sortIndex];
                const sortable = isSortable(column);
                return (
                  <TableHead
                    aria-sort={
                      sort
                        ? sort.direction === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                    className={`px-4 py-3 ${column.align === "right" ? "text-right" : column.align === "center" ? "text-center" : "text-left"} ${column.headerClassName ?? ""}`}
                    key={column.id}
                  >
                    {sortable ? (
                      <Button
                        className="-ml-4"
                        onClick={(event) =>
                          table.toggleSorting(column.id, event.shiftKey)
                        }
                        title="Shift-click to sort by multiple columns"
                        variant="ghost"
                      >
                        {column.header}
                        <ArrowUpDown />
                      </Button>
                    ) : (
                      column.header
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {table.rows.length > 0 ? (
              table.rows.map((row) => (
                <TableRow
                  data-state={
                    table.state.rowSelection[row.id] ? "selected" : undefined
                  }
                  key={row.id}
                >
                  {selectable ? (
                    <TableCell className="w-10 px-4 py-3">
                      <Checkbox
                        aria-label={`Select row ${row.id}`}
                        checked={Boolean(table.state.rowSelection[row.id])}
                        onCheckedChange={(checked) =>
                          table.setRowSelected(row.id, checked === true)
                        }
                      />
                    </TableCell>
                  ) : null}
                  {visibleColumns.map((column) => (
                    <TableCell
                      className={`px-4 py-3 align-middle ${column.align === "right" ? "text-right" : column.align === "center" ? "text-center" : "text-left"}`}
                      key={`${row.id}:${column.id}`}
                    >
                      {column.cell
                        ? column.cell(row.original)
                        : String(table.getColumnValue(row, column.id) ?? "")}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  className="text-muted-foreground h-24 px-4 text-center"
                  colSpan={Math.max(
                    visibleColumns.length + (selectable ? 1 : 0),
                    1
                  )}
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-end space-x-2 py-4">
        {selectable ? (
          <div
            aria-live="polite"
            className="text-muted-foreground flex-1 text-sm"
          >
            {table.getFilteredSelectedRows().length} of{" "}
            {table.filteredRows.length} row(s) selected.
          </div>
        ) : null}
        <div className="space-x-2">
          <Button
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.setPageIndex(table.state.pageIndex - 1)}
            size="sm"
            variant="outline"
          >
            Previous
          </Button>
          <Button
            disabled={!table.getCanNextPage()}
            onClick={() => table.setPageIndex(table.state.pageIndex + 1)}
            size="sm"
            variant="outline"
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
