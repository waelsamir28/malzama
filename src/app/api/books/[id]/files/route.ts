import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { PDFDocument } from "pdf-lib";
import { db } from "@/db";
import { books, bookVersions } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { DIRS, ensureDirs, resolveInData } from "@/lib/storage";
import { logActivity } from "@/lib/data";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".pdf": "application/pdf" };

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const kind = url.searchParams.get("kind");
  const bookId = Number(id);
  const [book] = await db.select().from(books).where(eq(books.id, bookId));
  if (!book) return new Response("غير موجود", { status: 404 });
  let rel: string | null = null;
  if (kind === "cover") rel = book.coverPath;
  else if (kind === "pdf") {
    const ver = url.searchParams.get("version");
    if (ver) {
      const [v] = await db.select().from(bookVersions).where(and(eq(bookVersions.id, Number(ver)), eq(bookVersions.bookId, bookId)));
      rel = v?.path ?? null;
    } else rel = book.pdfPath;
  }
  if (!rel) return new Response("لا يوجد ملف", { status: 404 });
  try {
    const full = resolveInData(rel);
    const stat = await fs.promises.stat(full);
    const stream = Readable.toWeb(fs.createReadStream(full)) as unknown as ReadableStream;
    return new Response(stream, {
      headers: {
        "Content-Type": MIME[path.extname(full).toLowerCase()] ?? "application/octet-stream",
        "Content-Length": String(stat.size),
        "Cache-Control": "private, max-age=60",
        "Content-Disposition": "inline",
      },
    });
  } catch {
    return new Response("الملف غير موجود على القرص", { status: 404 });
  }
}

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const bookId = Number(id);
  const kind = new URL(req.url).searchParams.get("kind");
  const [book] = await db.select().from(books).where(eq(books.id, bookId));
  if (!book) return Response.json({ ok: false, error: "الكتاب غير موجود" }, { status: 404 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return Response.json({ ok: false, error: "اختر ملفًا أولًا" }, { status: 400 });
  const buf = Buffer.from(await file.arrayBuffer());
  try {
    ensureDirs();
  } catch {
    return Response.json({ ok: false, error: "تعذر الوصول إلى مجلد البيانات. تحقق من الصلاحيات" }, { status: 500 });
  }
  const stamp = Date.now();

  if (kind === "pdf") {
    let pages = 0;
    try {
      const doc = await PDFDocument.load(buf, { ignoreEncryption: false });
      pages = doc.getPageCount();
    } catch {
      return Response.json({ ok: false, error: "الملف تالف أو ليس PDF صالحًا أو محمي بكلمة مرور" }, { status: 422 });
    }
    const rel = path.join("Documents", "Originals", `book-${bookId}-${stamp}.pdf`);
    await fs.promises.writeFile(path.join(DIRS.originals, `book-${bookId}-${stamp}.pdf`), buf);
    // الاحتفاظ بالنسخة السابقة كإصدار قابل للاستعادة
    if (book.pdfPath) await db.insert(bookVersions).values({ bookId, path: book.pdfPath, pages: book.pages, note: "نسخة سابقة" });
    await db.update(books).set({ pdfPath: rel, pages, updatedAt: new Date().toISOString() }).where(eq(books.id, bookId));
    await logActivity("success", `${book.pdfPath ? "استبدال" : "ربط"} ملف PDF للكتاب: ${book.title} (${pages} صفحة)`);
    revalidatePath("/library");
    revalidatePath(`/library/${bookId}`);
    return Response.json({ ok: true, pages });
  }

  if (kind === "cover") {
    const ext = path.extname(file.name).toLowerCase();
    if (![".png", ".jpg", ".jpeg", ".webp"].includes(ext)) return Response.json({ ok: false, error: "صيغة الصورة غير مدعومة (PNG / JPG / WEBP)" }, { status: 422 });
    if (file.size > 8 * 1024 * 1024) return Response.json({ ok: false, error: "حجم الصورة أكبر من 8MB" }, { status: 422 });
    const name = `book-${bookId}-${stamp}${ext}`;
    await fs.promises.writeFile(path.join(DIRS.covers, name), buf);
    if (book.coverPath) fs.promises.unlink(resolveInData(book.coverPath)).catch(() => {});
    await db.update(books).set({ coverPath: path.join("Documents", "Covers", name), updatedAt: new Date().toISOString() }).where(eq(books.id, bookId));
    revalidatePath("/library");
    revalidatePath(`/library/${bookId}`);
    return Response.json({ ok: true });
  }
  return Response.json({ ok: false, error: "نوع غير معروف" }, { status: 400 });
}

export async function DELETE(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const bookId = Number(id);
  const kind = new URL(req.url).searchParams.get("kind");
  const [book] = await db.select().from(books).where(eq(books.id, bookId));
  if (!book) return Response.json({ ok: false }, { status: 404 });
  if (kind === "cover" && book.coverPath) {
    fs.promises.unlink(resolveInData(book.coverPath)).catch(() => {});
    await db.update(books).set({ coverPath: null, updatedAt: new Date().toISOString() }).where(eq(books.id, bookId));
  }
  revalidatePath("/library");
  revalidatePath(`/library/${bookId}`);
  return Response.json({ ok: true });
}
