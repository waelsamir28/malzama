import { db } from "@/db";
import { basketItems, books, bookParts, teachers, customers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSettings, pricingConfig } from "@/lib/settings";
import { BasketClient } from "@/components/BasketClient";

export default async function BasketPage() {
  const [items, custs, s] = await Promise.all([
    db
      .select({
        id: basketItems.id,
        bookId: books.id,
        bookTitle: books.title,
        bookPages: books.pages,
        pdf: books.pdfPath,
        partId: bookParts.id,
        partName: bookParts.name,
        partPages: bookParts.pages,
        qty: basketItems.qty,
        duplex: basketItems.duplex,
        color: basketItems.color,
        teacher: teachers.name,
      })
      .from(basketItems)
      .innerJoin(books, eq(basketItems.bookId, books.id))
      .leftJoin(bookParts, eq(basketItems.partId, bookParts.id))
      .leftJoin(teachers, eq(books.teacherId, teachers.id))
      .orderBy(basketItems.id),
    db.select({ id: customers.id, name: customers.name }).from(customers).orderBy(customers.name),
    getSettings(),
  ]);
  const rows = items.map((i) => ({
    id: i.id,
    bookId: i.bookId,
    title: i.partId ? `${i.bookTitle} — ${i.partName}` : i.bookTitle,
    teacher: i.teacher,
    pages: i.partId ? (i.partPages ?? 0) : i.bookPages,
    qty: i.qty,
    duplex: i.duplex,
    color: i.color,
    hasPdf: !!i.pdf,
  }));
  return <BasketClient rows={rows} customers={custs} cfg={pricingConfig(s)} cur={s.currency} />;
}
