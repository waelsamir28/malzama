import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { books, bookParts, bookVersions } from "@/db/schema";
import { getBookRows, getOptions } from "@/lib/data";
import { getSettings, pricingConfig } from "@/lib/settings";
import { BookDetail } from "@/components/BookDetail";

export default async function BookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bookId = Number(id);
  if (!Number.isInteger(bookId)) notFound();
  const [rows, parts, versions, opts, s] = await Promise.all([
    getBookRows(eq(books.id, bookId)),
    db.select().from(bookParts).where(eq(bookParts.bookId, bookId)).orderBy(bookParts.partNo),
    db.select().from(bookVersions).where(eq(bookVersions.bookId, bookId)).orderBy(bookVersions.id),
    getOptions(),
    getSettings(),
  ]);
  if (!rows[0]) notFound();
  return (
    <BookDetail
      book={rows[0]}
      parts={parts.map(({ id, partNo, name, fromPage, toPage, pages }) => ({ id, partNo, name, fromPage, toPage, pages }))}
      versions={versions.map((v) => ({ id: v.id, pages: v.pages, note: v.note, createdAt: new Date(v.createdAt).toISOString() })).reverse()}
      opts={opts}
      cfg={pricingConfig(s)}
    />
  );
}
