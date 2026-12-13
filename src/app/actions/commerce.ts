"use server";

import { db } from "@/db";
import {
  basketItems,
  books,
  bookParts,
  teachers,
  orders,
  orderItems,
  printJobs,
  invoices,
  invoiceItems,
  payments,
} from "@/db/schema";
import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/data";
import { calcPricing } from "@/lib/pricing";
import { getSettings, pricingConfig } from "@/lib/settings";
import type { Result } from "./entities";

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

function refreshAll() {
  for (const p of ["/basket", "/orders", "/sales", "/print", "/", "/reports", "/customers", "/library"]) revalidatePath(p);
  revalidatePath("/", "layout");
}

/* ───────────── سلة الطالب ───────────── */
export async function updateBasketItem(id: number, patch: { qty?: number; duplex?: boolean; color?: boolean }): Promise<Result> {
  const set: Record<string, number | boolean> = {};
  if (patch.qty !== undefined) set.qty = Math.max(1, Math.min(999, Math.floor(patch.qty) || 1));
  if (patch.duplex !== undefined) set.duplex = patch.duplex;
  if (patch.color !== undefined) set.color = patch.color;
  await db.update(basketItems).set(set).where(eq(basketItems.id, id));
  revalidatePath("/basket");
  return { ok: true };
}

export async function removeBasketItem(id: number): Promise<Result> {
  await db.delete(basketItems).where(eq(basketItems.id, id));
  revalidatePath("/basket");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function clearBasket(): Promise<Result> {
  await db.delete(basketItems);
  revalidatePath("/basket");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function checkoutBasket(input: {
  customerId: number | null;
  studentName: string;
  dueDate: string;
  discount: number;
  notes: string;
}): Promise<Result> {
  const items = await db
    .select({
      id: basketItems.id,
      qty: basketItems.qty,
      duplex: basketItems.duplex,
      color: basketItems.color,
      bookId: books.id,
      bookTitle: books.title,
      bookPages: books.pages,
      partId: bookParts.id,
      partName: bookParts.name,
      partPages: bookParts.pages,
      teacherName: teachers.name,
    })
    .from(basketItems)
    .innerJoin(books, eq(basketItems.bookId, books.id))
    .leftJoin(bookParts, eq(basketItems.partId, bookParts.id))
    .leftJoin(teachers, eq(books.teacherId, teachers.id))
    .orderBy(basketItems.id);
  if (!items.length) return { ok: false, error: "السلة فارغة" };
  const cfg = pricingConfig(await getSettings());

  const lines: { it: (typeof items)[number]; pages: number; title: string; c: ReturnType<typeof calcPricing> }[] = [];
  for (const it of items) {
    const pages = it.partId ? it.partPages ?? 0 : it.bookPages;
    const title = it.partId ? `${it.bookTitle} — ${it.partName}` : it.bookTitle;
    if (pages <= 0) return { ok: false, error: `عدد صفحات "${title}" صفر. حدّث بيانات الكتاب أولًا` };
    const c = calcPricing({ pages, copies: it.qty, duplex: it.duplex, color: it.color }, cfg);
    lines.push({ it, pages, title, c });
  }
  const subtotal = r2(lines.reduce((s, l) => s + l.c.subtotal, 0));
  const cost = r2(lines.reduce((s, l) => s + l.c.totalCost, 0));
  const discount = Math.min(Math.max(0, input.discount || 0), subtotal);
  const total = r2(subtotal - discount);

  const orderId = await db.transaction((tx) => {
    const order = tx
      .insert(orders)
      .values({
        number: "tmp",
        customerId: input.customerId,
        studentName: input.studentName.trim() || null,
        dueDate: input.dueDate || null,
        subtotal,
        discount,
        total,
        cost,
        notes: input.notes.trim() || null,
      })
      .returning({ id: orders.id })
      .get();
    if (!order) throw new Error("تعذر إنشاء الطلب");
    tx.update(orders).set({ number: `ORD-${String(order.id).padStart(5, "0")}` }).where(eq(orders.id, order.id)).run();
    tx.insert(orderItems).values(
      lines.map((l) => ({
        orderId: order.id,
        bookId: l.it.bookId,
        partId: l.it.partId,
        title: l.title,
        teacherName: l.it.teacherName,
        pages: l.pages,
        sheets: l.c.sheetsPerCopy * l.it.qty,
        qty: l.it.qty,
        duplex: l.it.duplex,
        color: l.it.color,
        unitPrice: l.c.unitPrice,
        unitCost: l.c.costPerCopy,
        lineTotal: l.c.subtotal,
      })),
    ).run();
    tx.delete(basketItems).run();
    return order.id;
  });
  await logActivity("success", `طلب جديد ORD-${String(orderId).padStart(5, "0")} بإجمالي ${total}`);
  refreshAll();
  return { ok: true, id: orderId };
}

/* ───────────── الطلبات ───────────── */
export async function setOrderStatus(id: number, status: string): Promise<Result> {
  await db.update(orders).set({ status }).where(eq(orders.id, id));
  await logActivity("info", `تغيير حالة الطلب رقم ${id} إلى ${status}`);
  refreshAll();
  return { ok: true };
}

export async function createPrintJobsFromOrder(orderId: number): Promise<Result> {
  const exists = await db.select({ id: printJobs.id }).from(printJobs).where(eq(printJobs.orderId, orderId)).limit(1);
  if (exists.length) return { ok: false, error: "تم إنشاء مهام الطباعة لهذا الطلب من قبل" };
  const items = await db
    .select({ it: orderItems, from: bookParts.fromPage, to: bookParts.toPage })
    .from(orderItems)
    .leftJoin(bookParts, eq(orderItems.partId, bookParts.id))
    .where(eq(orderItems.orderId, orderId));
  if (!items.length) return { ok: false, error: "لا توجد أصناف في الطلب" };
  const s = await getSettings();
  await db.insert(printJobs).values(
    items.map(({ it, from, to }) => ({
      orderId,
      bookId: it.bookId,
      title: it.title,
      copies: it.qty,
      pageRange: from && to ? `${from}-${to}` : "الكل",
      color: it.color,
      duplex: it.duplex,
      printer: s.defaultPrinter || null,
    })),
  );
  await db.update(orders).set({ status: "in_progress" }).where(and(eq(orders.id, orderId), eq(orders.status, "new")));
  await logActivity("info", `تجهيز مهام طباعة للطلب رقم ${orderId}`);
  refreshAll();
  return { ok: true };
}

/* ───────────── الطباعة ───────────── */
export async function createPrintJob(v: { title: string; copies: number; pageRange: string; printer: string; color: boolean; duplex: boolean; bookId: number | null; notes: string }): Promise<Result> {
  if (!v.title.trim()) return { ok: false, error: "عنوان المهمة مطلوب" };
  await db.insert(printJobs).values({
    title: v.title.trim(),
    copies: Math.max(1, v.copies || 1),
    pageRange: v.pageRange.trim() || "الكل",
    printer: v.printer.trim() || null,
    color: v.color,
    duplex: v.duplex,
    bookId: v.bookId,
    notes: v.notes.trim() || null,
  });
  refreshAll();
  return { ok: true };
}

export async function setPrintStatus(id: number, status: string): Promise<Result> {
  const [job] = await db.select().from(printJobs).where(eq(printJobs.id, id));
  if (!job) return { ok: false, error: "المهمة غير موجودة" };
  await db.transaction((tx) => {
    tx.update(printJobs).set({ status, updatedAt: new Date().toISOString() }).where(eq(printJobs.id, id)).run();
    // لا يُحتسب إلا عند التأكيد اليدوي بالاكتمال، ولا يُحتسب مرتين
    if (status === "completed" && job.status !== "completed" && job.bookId)
      tx.update(books).set({ printCount: sql`${books.printCount} + ${job.copies}` }).where(eq(books.id, job.bookId)).run();
    if (job.status === "completed" && status !== "completed" && job.bookId)
      tx.update(books).set({ printCount: sql`max(${books.printCount} - ${job.copies}, 0)` }).where(eq(books.id, job.bookId)).run();
  });
  await logActivity("info", `طباعة: ${job.title} ← ${status}`);
  refreshAll();
  return { ok: true };
}

export async function deletePrintJob(id: number): Promise<Result> {
  await db.delete(printJobs).where(eq(printJobs.id, id));
  refreshAll();
  return { ok: true };
}

/* ───────────── الفواتير ───────────── */
export async function createInvoice(v: {
  orderId: number | null;
  customerId: number | null;
  kind: "cash" | "credit";
  paid: number;
  discount: number;
  notes: string;
  items: { description: string; qty: number; unitPrice: number }[];
}): Promise<Result> {
  let customerId = v.customerId;
  let lines = v.items.filter((i) => i.description.trim() && i.qty > 0);
  let discount = Math.max(0, v.discount || 0);

  if (v.orderId) {
    const dup = await db.select({ id: invoices.id }).from(invoices).where(and(eq(invoices.orderId, v.orderId), ne(invoices.status, "cancelled"))).limit(1);
    if (dup.length) return { ok: false, error: "يوجد فاتورة فعّالة لهذا الطلب بالفعل" };
    const [o] = await db.select().from(orders).where(eq(orders.id, v.orderId));
    if (!o) return { ok: false, error: "الطلب غير موجود" };
    const its = await db.select().from(orderItems).where(eq(orderItems.orderId, v.orderId));
    lines = its.map((i) => ({ description: i.title, qty: i.qty, unitPrice: i.unitPrice }));
    discount = o.discount;
    customerId = customerId ?? o.customerId;
  }
  if (!lines.length) return { ok: false, error: "أضف صنفًا واحدًا على الأقل" };
  const subtotal = r2(lines.reduce((s, l) => s + l.qty * l.unitPrice, 0));
  discount = Math.min(discount, subtotal);
  const total = r2(subtotal - discount);
  const paid = r2(Math.min(Math.max(0, v.paid || 0), total));
  if (v.kind === "credit" && !customerId) return { ok: false, error: "البيع الآجل يتطلب اختيار عميل" };

  const id = await db.transaction((tx) => {
    const invoice = tx
      .insert(invoices)
      .values({
        number: "tmp",
        customerId,
        orderId: v.orderId,
        kind: v.kind,
        status: paid >= total ? "paid" : "open",
        subtotal,
        discount,
        total,
        paid,
        notes: v.notes.trim() || null,
      })
      .returning({ id: invoices.id })
      .get();
    if (!invoice) throw new Error("تعذر إنشاء الفاتورة");
    tx.update(invoices).set({ number: `INV-${String(invoice.id).padStart(5, "0")}` }).where(eq(invoices.id, invoice.id)).run();
    tx.insert(invoiceItems).values(
      lines.map((l) => ({ invoiceId: invoice.id, description: l.description.trim(), qty: l.qty, unitPrice: l.unitPrice, total: r2(l.qty * l.unitPrice) })),
    ).run();
    if (paid > 0) tx.insert(payments).values({ invoiceId: invoice.id, amount: paid, method: "cash", note: "دفعة عند الإنشاء" }).run();
    return invoice.id;
  });
  await logActivity("success", `فاتورة جديدة INV-${String(id).padStart(5, "0")} بإجمالي ${total}`);
  refreshAll();
  return { ok: true, id };
}

export async function addPayment(invoiceId: number, amount: number, method: string, note: string): Promise<Result> {
  const [inv] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
  if (!inv) return { ok: false, error: "الفاتورة غير موجودة" };
  if (inv.status === "cancelled") return { ok: false, error: "الفاتورة ملغاة" };
  const remaining = r2(inv.total - inv.paid);
  if (!(amount > 0)) return { ok: false, error: "أدخل مبلغًا صحيحًا" };
  if (amount > remaining + 0.001) return { ok: false, error: `المبلغ أكبر من المتبقي (${remaining})` };
  await db.transaction((tx) => {
    tx.insert(payments).values({ invoiceId, amount, method, note: note.trim() || null }).run();
    const paid = r2(inv.paid + amount);
    tx.update(invoices).set({ paid, status: paid >= inv.total ? "paid" : "open" }).where(eq(invoices.id, invoiceId)).run();
  });
  await logActivity("success", `دفعة ${amount} على الفاتورة ${inv.number}`);
  refreshAll();
  revalidatePath(`/sales/${invoiceId}`);
  return { ok: true };
}

export async function cancelInvoice(id: number): Promise<Result> {
  await db.update(invoices).set({ status: "cancelled" }).where(eq(invoices.id, id));
  await logActivity("warn", `إلغاء الفاتورة رقم ${id}`);
  refreshAll();
  revalidatePath(`/sales/${id}`);
  return { ok: true };
}
