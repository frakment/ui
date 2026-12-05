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
import { formatInvoiceAmount, invoices } from "@/examples/table-demo";

export function TableFooterDemo() {
  const visibleInvoices = invoices.slice(0, 3);
  const total = visibleInvoices.reduce(
    (sum, invoice) => sum + invoice.amount,
    0
  );

  return (
    <Table>
      <TableCaption>A summary of the first three invoices.</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead className="w-[100px]">Invoice</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Method</TableHead>
          <TableHead className="text-right">Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {visibleInvoices.map((invoice) => (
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
