"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Scissors, ShoppingBasket, Star, Pencil, Trash2, Upload, ImagePlus, History, Plus, FileText, Printer } from "lucide-react";
import type { BookRow } from "@/lib/data";
import { BOOK_STATUS } from "@/lib/entities";
import { calcPricing, type PricingConfig } from "@/lib/pricing";
import { addToBasket, deleteBook, deletePart, restoreVersion, savePart, toggleFavorite } from "@/app/actions/books";
import { createPrintJob } from "@/app/actions/commerce";
import { BookCover } from "./BookCover";
import { BookForm } from "./BookForm";
import { Badge, Empty, Field, Modal, PageHeader, dateAr, money, useRun } from "./ui";
import { useToast } from "./Toast";

type Part = { id: number; partNo: number; name: string; fromPage: number; toPage: number; pages: number };
type Version = { id: number; pages: number; note: string | null; createdAt: string };
type Opts = React.ComponentProps<typeof BookForm>["opts"];

export function BookDetail({ book, parts, versions, opts, cfg }: { book: BookRow; parts: Part[]; versions: Version[]; opts: Opts; cfg: PricingConfig }) {
  const router = useRouter();
  const toast = useToast();
  const { run } = useRun();
  const [edit, setEdit] = useState(false);
  const [partForm, setPartForm] = useState<{ open: boolean; id: number | null; name: string; from: string; to: string }>({ open: false, id: null, name: "", from: "1", to: "1" });
  const [busy, setBusy] = useState(false);
  const pdfRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  const upload = async (kind: "pdf" | "cover", file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/books/${book.id}/files?kind=${kind}`, { method: "POST", body: fd });
      const j = await res.json();
      if (j.ok) {
        toast(kind === "pdf" ? `تم ربط الملف (${j.pages} صفحة)` : "تم تحديث الغلاف");
        router.refresh();
      } else toast(j.error || "فشل الرفع", "err");
    } catch {
      toast("تعذر رفع الملف", "err");
    } finally {
      setBusy(false);
    }
  };

  const total = parts.reduce((s, p) => s + p.pages, 0);
  const priceOf = (pages: number) => calcPricing({ pages, copies: 1, duplex: true, color: false }, cfg).unitPrice;

  return (
    <div>
      <PageHeader
        title={book.title}
        subtitle={[book.stageName, book.gradeName, book.subjectName].filter(Boolean).join(" ‹ ")}
        actions={
          <>
            <Link href="/library" className="btn">
              العودة للمكتبة
            </Link>
            <button className="btn" onClick={() => setEdit(true)}>
              <Pencil size={15} /> تعديل
            </button>
            <button
              className="btn btn-danger"
              onClick={() => confirm("حذف الكتاب وأجزائه نهائيًا؟") && run(() => deleteBook(book.id), "تم الحذف", () => router.push("/library"))}
            >
              <Trash2 size={15} /> حذف
            </button>
          </>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <div className="card space-y-3 p-5">
          <BookCover book={book} className="mx-auto w-48" />
          <div className="flex flex-wrap justify-center gap-2">
            <input ref={coverRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => upload("cover", e.target.files?.[0])} />
            <button className="btn btn-sm" disabled={busy} onClick={() => coverRef.current?.click()}>
              <ImagePlus size={14} /> {book.hasCover ? "استبدال الغلاف" : "إضافة غلاف"}
            </button>
            {book.hasCover && (
              <button
                className="btn btn-sm btn-danger"
                onClick={async () => {
                  await fetch(`/api/books/${book.id}/files?kind=cover`, { method: "DELETE" });
                  router.refresh();
                }}
              >
                إزالة
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 text-center">
            {[
              ["السعر", money(book.price)],
              ["الصفحات", book.pages],
              ["الأجزاء", parts.length],
              ["مرات الطباعة", book.printCount],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded-xl bg-soft p-2">
                <div className="text-[11px] text-muted">{k}</div>
                <div className="font-extrabold">{v}</div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Badge tone={book.status === "available" ? "green" : "orange"}>{BOOK_STATUS[book.status]}</Badge>
            <button className="btn btn-sm" onClick={() => run(() => toggleFavorite(book.id))}>
              <Star size={14} className={book.isFavorite ? "fill-accent text-accent" : ""} /> مفضلة
            </button>
          </div>
        </div>

        <div className="space-y-5">
          <div className="card p-5">
            <div className="grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <span className="text-xs text-muted">المدرس</span>
                <p className="font-bold">{book.teacherName ?? "—"}</p>
              </div>
              <div>
                <span className="text-xs text-muted">تاريخ الإضافة</span>
                <p className="font-bold">{dateAr(book.createdAt)}</p>
              </div>
              <div>
                <span className="text-xs text-muted">ملف PDF</span>
                <p className="font-bold">{book.hasPdf ? "مرتبط ✓" : "غير مرتبط"}</p>
              </div>
            </div>
            {book.description && <p className="mt-3 text-sm text-muted">{book.description}</p>}
            {book.printNotes && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">ملاحظات الطباعة: {book.printNotes}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <input ref={pdfRef} type="file" accept="application/pdf" hidden onChange={(e) => upload("pdf", e.target.files?.[0])} />
              <button className="btn btn-primary" disabled={busy} onClick={() => pdfRef.current?.click()}>
                <Upload size={15} /> {busy ? "جارٍ الرفع…" : book.hasPdf ? "استبدال ملف PDF (مع حفظ النسخة السابقة)" : "رفع ملف PDF"}
              </button>
              {book.hasPdf && (
                <>
                  <a className="btn" href={`/api/books/${book.id}/files?kind=pdf`} target="_blank">
                    <FileText size={15} /> فتح الملف
                  </a>
                  <Link className="btn btn-accent" href={`/pdf-split?book=${book.id}`}>
                    <Scissors size={15} /> تقسيم
                  </Link>
                </>
              )}
              <button className="btn" onClick={() => run(() => addToBasket(book.id, null), "أُضيف إلى سلة الطالب")}>
                <ShoppingBasket size={15} /> الكتاب كاملًا للسلة
              </button>
              <button
                className="btn"
                onClick={() =>
                  run(
                    () => createPrintJob({ title: book.title, copies: 1, pageRange: "الكل", printer: "", color: false, duplex: true, bookId: book.id, notes: "" }),
                    "تم تجهيز مهمة طباعة",
                  )
                }
              >
                <Printer size={15} /> تجهيز طباعة
              </button>
            </div>
            {book.hasPdf && <iframe title="PDF" src={`/api/books/${book.id}/files?kind=pdf`} className="mt-4 h-[460px] w-full rounded-xl border border-line" />}
          </div>

          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <h3 className="font-extrabold">أجزاء الكتاب</h3>
              <button className="btn btn-sm btn-primary" onClick={() => setPartForm({ open: true, id: null, name: `الجزء ${parts.length + 1}`, from: String((parts.at(-1)?.toPage ?? 0) + 1), to: String(book.pages || (parts.at(-1)?.toPage ?? 0) + 1) })}>
                <Plus size={14} /> إضافة جزء
              </button>
            </div>
            {parts.length === 0 ? (
              <Empty text="لا توجد أجزاء. أضف جزءًا أو استخدم أداة تقسيم PDF." />
            ) : (
              <table className="w-full">
                <thead className="bg-soft/60">
                  <tr>
                    {["#", "الاسم", "من", "إلى", "الصفحات", "سعر النسخة*", ""].map((h) => (
                      <th key={h} className="th">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {parts.map((p) => (
                    <tr key={p.id} className="border-t border-line/60">
                      <td className="td">{p.partNo}</td>
                      <td className="td font-bold">{p.name}</td>
                      <td className="td">{p.fromPage}</td>
                      <td className="td">{p.toPage}</td>
                      <td className="td">{p.pages}</td>
                      <td className="td text-royal">{money(priceOf(p.pages))}</td>
                      <td className="td">
                        <div className="flex gap-1.5">
                          <button className="btn btn-sm" title="للسلة" onClick={() => run(() => addToBasket(book.id, p.id), "أُضيف الجزء إلى السلة")}>
                            <ShoppingBasket size={14} />
                          </button>
                          <button className="btn btn-sm" title="تعديل" onClick={() => setPartForm({ open: true, id: p.id, name: p.name, from: String(p.fromPage), to: String(p.toPage) })}>
                            <Pencil size={14} />
                          </button>
                          <button className="btn btn-sm btn-danger" title="حذف" onClick={() => confirm("حذف الجزء؟") && run(() => deletePart(book.id, p.id), "تم حذف الجزء")}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="border-t border-line px-5 py-2 text-xs text-muted">
              * تقدير بوجهين أبيض وأسود من محرك التسعير. إجمالي صفحات الأجزاء: {total}
              {book.pages > 0 && total !== book.pages && <b className="text-amber-600"> — يختلف عن عدد صفحات الكتاب ({book.pages})</b>}
            </p>
          </div>

          <div className="card overflow-hidden">
            <div className="flex items-center gap-2 border-b border-line px-5 py-3">
              <History size={16} />
              <h3 className="font-extrabold">إصدارات ملف PDF</h3>
            </div>
            {versions.length === 0 ? (
              <Empty text="لا توجد إصدارات سابقة. تُحفظ النسخة القديمة تلقائيًا عند استبدال الملف." />
            ) : (
              <ul className="divide-y divide-line/60">
                {versions.map((v) => (
                  <li key={v.id} className="flex items-center justify-between px-5 py-2.5 text-sm">
                    <span>
                      {dateAr(v.createdAt)} · {v.pages} صفحة {v.note && <span className="text-muted">({v.note})</span>}
                    </span>
                    <span className="flex gap-1.5">
                      <a className="btn btn-sm" href={`/api/books/${book.id}/files?kind=pdf&version=${v.id}`} target="_blank">
                        عرض
                      </a>
                      <button className="btn btn-sm" onClick={() => confirm("استعادة هذا الإصدار كملف حالي؟") && run(() => restoreVersion(book.id, v.id), "تمت الاستعادة")}>
                        استعادة
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <BookForm open={edit} onClose={() => setEdit(false)} book={book} opts={opts} />

      <Modal open={partForm.open} onClose={() => setPartForm({ ...partForm, open: false })} title={partForm.id ? "تعديل الجزء" : "إضافة جزء"}>
        <form
          className="grid grid-cols-2 gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => savePart(book.id, partForm.id, { name: partForm.name, from: parseInt(partForm.from, 10), to: parseInt(partForm.to, 10) }), "تم حفظ الجزء", () => setPartForm({ ...partForm, open: false }));
          }}
        >
          <Field label="اسم الجزء" className="col-span-2">
            <input className="input" required value={partForm.name} onChange={(e) => setPartForm({ ...partForm, name: e.target.value })} />
          </Field>
          <Field label="من صفحة">
            <input className="input" type="number" min={1} required value={partForm.from} onChange={(e) => setPartForm({ ...partForm, from: e.target.value })} />
          </Field>
          <Field label="إلى صفحة">
            <input className="input" type="number" min={1} required value={partForm.to} onChange={(e) => setPartForm({ ...partForm, to: e.target.value })} />
          </Field>
          <div className="col-span-2 flex justify-end">
            <button className="btn btn-primary">حفظ</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
