import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface Invoice {
  amount: number;
  id: string;
  method: string;
  status: "Paid" | "Pending" | "Unpaid";
}

export const invoices: Invoice[] = [
  { id: "INV-1001", status: "Paid", method: "Credit card", amount: 250 },
  { id: "INV-1002", status: "Pending", method: "PayPal", amount: 150 },
  { id: "INV-1003", status: "Unpaid", method: "Bank transfer", amount: 350 },
  { id: "INV-1004", status: "Paid", method: "Credit card", amount: 450 },
  { id: "INV-1005", status: "Paid", method: "PayPal", amount: 550 },
  { id: "INV-1006", status: "Pending", method: "Bank transfer", amount: 200 },
  { id: "INV-1007", status: "Unpaid", method: "Credit card", amount: 300 },
];

export const formatInvoiceAmount = (amount: number) =>
  new Intl.NumberFormat("en-US", {
    currency: "USD",
    style: "currency",
  }).format(amount);

export function TableDemo() {
  const total = invoices.reduce((sum, invoice) => sum + invoice.amount, 0);

  return (
    <Table>
      <TableCaption>A list of recent invoices.</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead className="w-[100px]">Invoice</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Method</TableHead>
          <TableHead className="text-right">Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {invoices.map((invoice) => (
          <TableRow key={invoice.id}>
            <TableCell className="font-medium">{invoice.id}</TableCell>
            <TableCell>{invoice.status}</TableCell>
            <TableCell>{invoice.method}</TableCell>
            <TableCell className="text-right">
              {formatInvoiceAmount(invoice.amount)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell colSpan={3}>Total</TableCell>
          <TableCell className="text-right">
            {formatInvoiceAmount(total)}
          </TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}
