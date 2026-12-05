import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "../table";

describe("Table", () => {
  it("renders semantic table sections, captions, and footer cells", () => {
    render(
      <Table>
        <TableCaption>Recent invoices</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Invoice</TableHead>
            <TableHead>Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>INV-1001</TableCell>
            <TableCell>$250.00</TableCell>
          </TableRow>
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={1}>Total</TableCell>
            <TableCell>$250.00</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    );

    expect(
      screen.getByRole("table", { name: "Recent invoices" })
    ).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Invoice" })).toBeVisible();
    expect(screen.getByRole("columnheader", { name: "Amount" })).toHaveClass(
      "text-left"
    );
    expect(screen.getByRole("cell", { name: "Total" })).toBeVisible();
    expect(screen.getAllByText("$250.00")).toHaveLength(2);
  });

  it("uses a supplied header text alignment instead of the default", () => {
    render(
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
      </Table>
    );

    expect(screen.getByRole("columnheader", { name: "Amount" })).toHaveClass(
      "text-right"
    );
    expect(
      screen.getByRole("columnheader", { name: "Amount" })
    ).not.toHaveClass("text-left");
  });
});
