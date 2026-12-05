"use client";

import { Copy, MoreHorizontal, ReceiptText, UserRound } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { DataTableColumn } from "@/examples/data-table";
import { DataTable } from "@/examples/data-table";

type PaymentStatus = "failed" | "pending" | "processing" | "success";

interface Payment {
  amount: number;
  email: string;
  id: string;
  status: PaymentStatus;
}

const payments: Payment[] = [
  { id: "pay-1042", status: "success", email: "ava@example.com", amount: 316 },
  { id: "pay-1043", status: "success", email: "noah@example.com", amount: 242 },
  {
    id: "pay-1044",
    status: "processing",
    email: "mia@example.com",
    amount: 837,
  },
  { id: "pay-1045", status: "success", email: "liam@example.com", amount: 874 },
  { id: "pay-1046", status: "failed", email: "ella@example.com", amount: 721 },
  {
    id: "pay-1047",
    status: "pending",
    email: "oliver@example.com",
    amount: 189,
  },
  {
    id: "pay-1048",
    status: "processing",
    email: "sophia@example.com",
    amount: 462,
  },
  { id: "pay-1049", status: "success", email: "ezra@example.com", amount: 95 },
  {
    id: "pay-1050",
    status: "failed",
    email: "isla@example.com",
    amount: 534,
  },
  {
    id: "pay-1051",
    status: "success",
    email: "lucas@example.com",
    amount: 680,
  },
  {
    id: "pay-1052",
    status: "pending",
    email: "amelia@example.com",
    amount: 128,
  },
  {
    id: "pay-1053",
    status: "success",
    email: "henry@example.com",
    amount: 958,
  },
];

const currency = new Intl.NumberFormat("en-US", {
  currency: "USD",
  style: "currency",
});

export function DataTableDemo() {
  const [announcement, setAnnouncement] = React.useState("");
  const copyPaymentId = React.useCallback(async (paymentId: string) => {
    if (!navigator.clipboard?.writeText) {
      setAnnouncement("Clipboard access is unavailable.");
      return;
    }

    try {
      await navigator.clipboard.writeText(paymentId);
      setAnnouncement(`Copied payment ID ${paymentId}.`);
    } catch {
      setAnnouncement("Could not copy the payment ID.");
    }
  }, []);
  const columns = React.useMemo<DataTableColumn<Payment>[]>(
    () => [
      {
        id: "status",
        header: "Status",
        accessor: (payment) => payment.status,
        searchable: true,
        sortable: false,
        cell: (payment) => <div className="capitalize">{payment.status}</div>,
      },
      {
        id: "email",
        header: "Email",
        accessor: (payment) => payment.email,
        searchable: true,
        cell: (payment) => <div className="lowercase">{payment.email}</div>,
      },
      {
        id: "amount",
        header: <div className="text-right">Amount</div>,
        accessor: (payment) => payment.amount,
        align: "right",
        sortable: false,
        cell: (payment) => (
          <span className="font-medium">{currency.format(payment.amount)}</span>
        ),
      },
      {
        id: "actions",
        header: "",
        label: "Actions",
        align: "right",
        hideable: false,
        sortable: false,
        cell: (payment) => (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Actions for ${payment.email}`}
              as={Button}
              size="icon-xs"
              variant="ghost"
            >
              <MoreHorizontal />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                <DropdownMenuItem
                  onSelect={() => {
                    void copyPaymentId(payment.id);
                  }}
                >
                  Copy payment ID
                  <Copy className="ml-auto" />
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  View customer
                  <UserRound className="ml-auto" />
                </DropdownMenuItem>
                <DropdownMenuItem>
                  View payment details
                  <ReceiptText className="ml-auto" />
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [copyPaymentId]
  );

  return (
    <div className="space-y-2">
      <DataTable
        ariaLabel="Recent payments"
        columns={columns}
        data={payments}
        filterColumn="email"
        getRowId={(payment) => payment.id}
        initialPageSize={5}
        searchPlaceholder="Filter emails..."
        selectable
      />
      <p aria-live="polite" className="text-muted-foreground min-h-5 text-sm">
        {announcement}
      </p>
    </div>
  );
}
