import { db } from "@/db";
import { books } from "@/db/schema";
import { PdfSplitter } from "@/components/PdfSplitter";

export default async function PdfSplitPage({ searchParams }: { searchParams: Promise<{ book?: string }> }) {
  const sp = await searchParams;
  const rows = await db.select({ id: books.id, title: books.title, hasPdf: books.pdfPath }).from(books).orderBy(books.title);
  const id = Number(sp.book);
  return <PdfSplitter books={rows.map((r) => ({ id: r.id, title: r.title, hasPdf: !!r.hasPdf }))} initialBookId={Number.isInteger(id) && id > 0 ? id : null} />;
}
