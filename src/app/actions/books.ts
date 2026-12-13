"use server";

import { db } from "@/db";
import { books, bookParts, basketItems, bookVersions, subjects } from "@/db/schema";
import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/data";
import { checkRanges, type Range } from "@/lib/ranges";
import type { Result } from "./entities";

const toInt = (v: string | undefined) => {
  const n = parseInt((v ?? "").trim(), 10);
  return Number.isNaN(n) ? null : n;
};

function refresh(id?: number) {
  revalidatePath("/library");
  revalidatePath("/favorites");
  revalidatePath("/", "layout");
  if (id) revalidatePath(`/library/${id}`);
}

export async function saveBook(id: number | null, v: Record<string, string>): Promise<Result> {
  const title = (v.title ?? "").trim();
  if (!title) return { ok: false, error: "اسم الكتاب مطلوب" };
  const price = parseFloat(v.price || "0");
  const pages = parseInt(v.pages || "0", 10);
  if (Number.isNaN(price) || price < 0) return { ok: false, error: "السعر غير صحيح" };
  if (Number.isNaN(pages) || pages < 0) return { ok: false, error: "عدد الصفحات غير صحيح" };
  let gradeId = toInt(v.gradeId);
  const subjectId = toInt(v.subjectId);
  if (subjectId && !gradeId) {
    const [s] = await db.select().from(subjects).where(eq(subjects.id, subjectId));
    gradeId = s?.gradeId ?? null;
  }
  const data = {
    title,
    teacherId: toInt(v.teacherId),
    subjectId,
    gradeId,
    description: (v.description ?? "").trim() || null,
    price,
    pages,
    printNotes: (v.printNotes ?? "").trim() || null,
    status: v.status || "available",
    coverColor: v.coverColor || "#2563EB",
    updatedAt: new Date().toISOString(),
  };
  try {
    if (id) {
      await db.update(books).set(data).where(eq(books.id, id));
      await logActivity("info", `تعديل الكتاب: ${title}`);
    } else {
      const [b] = await db.insert(books).values(data).returning({ id: books.id });
      id = b.id;
      await logActivity("success", `إضافة كتاب جديد: ${title}`);
    }
  } catch (e) {
    console.error(e);
    return { ok: false, error: "تعذر حفظ الكتاب" };
  }
  refresh(id);
  return { ok: true, id };
}

export async function deleteBook(id: number): Promise<Result> {
  try {
    const [b] = await db.delete(books).where(eq(books.id, id)).returning();
    if (b) await logActivity("warn", `حذف الكتاب: ${b.title}`);
  } catch {
    return { ok: false, error: "تعذر حذف الكتاب" };
  }
  refresh();
  return { ok: true };
}

export async function toggleFavorite(id: number): Promise<Result> {
  await db.update(books).set({ isFavorite: sql`not ${books.isFavorite}` }).where(eq(books.id, id));
  refresh(id);
  return { ok: true };
}

export async function savePart(bookId: number, partId: number | null, v: { name: string; from: number; to: number }): Promise<Result> {
  const { errors } = checkRanges([{ name: v.name, from: v.from, to: v.to }], 0);
  if (errors.length) return { ok: false, error: errors[0].replace("الجزء 1: ", "") };
  const pages = v.to - v.from + 1;
  if (!v.name.trim()) return { ok: false, error: "اسم الجزء مطلوب" };
  if (partId) {
    await db.update(bookParts).set({ name: v.name.trim(), fromPage: v.from, toPage: v.to, pages }).where(eq(bookParts.id, partId));
  } else {
    const [m] = await db.select({ n: sql<number>`coalesce(max(${bookParts.partNo}),0)` }).from(bookParts).where(eq(bookParts.bookId, bookId));
    await db.insert(bookParts).values({ bookId, partNo: m.n + 1, name: v.name.trim(), fromPage: v.from, toPage: v.to, pages });
  }
  refresh(bookId);
  return { ok: true };
}

export async function deletePart(bookId: number, partId: number): Promise<Result> {
  await db.delete(bookParts).where(eq(bookParts.id, partId));
  refresh(bookId);
  return { ok: true };
}

// حفظ نتيجة التقسيم كأجزاء للكتاب (مع التحقق من النطاقات على الخادم)
export async function saveSplitParts(bookId: number, ranges: Range[], total: number, replace: boolean): Promise<Result> {
  const chk = checkRanges(ranges, total);
  if (!chk.ok) return { ok: false, error: chk.errors[0] };
  await db.transaction((tx) => {
    if (replace) tx.delete(bookParts).where(eq(bookParts.bookId, bookId)).run();
    const maxPartNo = tx.select({ n: sql<number>`coalesce(max(${bookParts.partNo}), 0)` }).from(bookParts).where(eq(bookParts.bookId, bookId)).get()?.n ?? 0;
    if (ranges.length) {
      tx.insert(bookParts).values(
        ranges.map((r, i) => ({
          bookId,
          partNo: maxPartNo + i + 1,
          name: r.name || `الجزء ${maxPartNo + i + 1}`,
          fromPage: r.from,
          toPage: r.to,
          pages: r.to - r.from + 1,
        })),
      ).run();
    }
    if (total) tx.update(books).set({ pages: total, updatedAt: new Date().toISOString() }).where(eq(books.id, bookId)).run();
  });
  await logActivity("info", `تقسيم PDF وحفظ ${ranges.length} جزء للكتاب رقم ${bookId}`);
  refresh(bookId);
  return { ok: true };
}

export async function restoreVersion(bookId: number, versionId: number): Promise<Result> {
  const [ver] = await db.select().from(bookVersions).where(and(eq(bookVersions.id, versionId), eq(bookVersions.bookId, bookId)));
  const [book] = await db.select().from(books).where(eq(books.id, bookId));
  if (!ver || !book) return { ok: false, error: "الإصدار غير موجود" };
  await db.transaction((tx) => {
    if (book.pdfPath) tx.insert(bookVersions).values({ bookId, path: book.pdfPath, pages: book.pages, note: "نسخة قبل الاستعادة" }).run();
    tx.delete(bookVersions).where(eq(bookVersions.id, versionId)).run();
    tx.update(books).set({ pdfPath: ver.path, pages: ver.pages || book.pages, updatedAt: new Date().toISOString() }).where(eq(books.id, bookId)).run();
  });
  await logActivity("info", `استعادة إصدار سابق من ملف: ${book.title}`);
  refresh(bookId);
  return { ok: true };
}

export async function addToBasket(bookId: number, partId: number | null): Promise<Result> {
  const cond = and(eq(basketItems.bookId, bookId), partId ? eq(basketItems.partId, partId) : isNull(basketItems.partId));
  const [ex] = await db.select().from(basketItems).where(cond);
  // منع التكرار غير المقصود: نفس العنصر يزيد كميته بدل إنشاء سطر مكرر
  if (ex) await db.update(basketItems).set({ qty: ex.qty + 1 }).where(eq(basketItems.id, ex.id));
  else await db.insert(basketItems).values({ bookId, partId });
  revalidatePath("/basket");
  revalidatePath("/", "layout");
  return { ok: true };
}
