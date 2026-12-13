import { db } from "@/db";
import { printJobs, orders, books } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getSettings } from "@/lib/settings";
import { PrintClient } from "@/components/PrintClient";

export default async function PrintPage() {
  const [rows, bk, s] = await Promise.all([
    db
      .select({ j: printJobs, orderNumber: orders.number, pdf: books.pdfPath })
      .from(printJobs)
      .leftJoin(orders, eq(printJobs.orderId, orders.id))
      .leftJoin(books, eq(printJobs.bookId, books.id))
      .orderBy(desc(printJobs.id))
      .limit(300),
    db.select({ id: books.id, title: books.title }).from(books).orderBy(books.title),
    getSettings(),
  ]);
  return (
    <PrintClient
      jobs={rows.map(({ j, orderNumber, pdf }) => ({
        id: j.id,
        title: j.title,
        orderNumber,
        bookId: j.bookId,
        hasPdf: !!pdf,
        copies: j.copies,
        pageRange: j.pageRange,
        printer: j.printer,
        color: j.color,
        duplex: j.duplex,
        status: j.status,
        notes: j.notes,
        createdAt: new Date(j.createdAt).toISOString(),
      }))}
      books={bk}
      defaultPrinter={s.defaultPrinter}
    />
  );
}
