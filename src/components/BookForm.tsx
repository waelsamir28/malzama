"use client";

import { useState } from "react";
import { saveBook } from "@/app/actions/books";
import type { BookRow } from "@/lib/data";
import { BOOK_STATUS } from "@/lib/entities";
import { Field, Modal, useRun } from "./ui";

type Opts = {
  stages: { id: number; name: string }[];
  grades: { id: number; name: string; stageId: number | null }[];
  subjects: { id: number; name: string; gradeId: number | null; teacherId: number | null }[];
  teachers: { id: number; name: string }[];
};

const COLORS = ["#172554", "#2563EB", "#F59E0B", "#0F766E", "#7C3AED", "#BE123C", "#334155"];

export function BookForm({ open, onClose, book, opts, onSaved }: { open: boolean; onClose: () => void; book: BookRow | null; opts: Opts; onSaved?: (id: number) => void }) {
  const { run, pending } = useRun();
  const init = () => ({
    title: book?.title ?? "",
    teacherId: book?.teacherId?.toString() ?? "",
    subjectId: book?.subjectId?.toString() ?? "",
    gradeId: book?.gradeId?.toString() ?? "",
    price: book?.price?.toString() ?? "",
    pages: book?.pages?.toString() ?? "",
    status: book?.status ?? "available",
    coverColor: book?.coverColor ?? "#2563EB",
    description: book?.description ?? "",
    printNotes: book?.printNotes ?? "",
  });
  const [v, setV] = useState(init);
  const [seenKey, setSeenKey] = useState(`${open}-${book?.id}`);
  const key = `${open}-${book?.id}`;
  if (key !== seenKey) {
    setSeenKey(key);
    setV(init());
  }
  const set = (k: string, val: string) => setV((s) => ({ ...s, [k]: val }));

  const onSubject = (id: string) => {
    const s = opts.subjects.find((x) => String(x.id) === id);
    setV((p) => ({ ...p, subjectId: id, gradeId: s?.gradeId ? String(s.gradeId) : p.gradeId, teacherId: s?.teacherId && !p.teacherId ? String(s.teacherId) : p.teacherId }));
  };

  return (
    <Modal open={open} onClose={onClose} title={book ? "تعديل الكتاب" : "إضافة كتاب جديد"} wide>
      <form
        className="grid gap-3 md:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveBook(book?.id ?? null, v), "تم حفظ الكتاب", (r) => {
            onClose();
            if (r.id) onSaved?.(r.id);
          });
        }}
      >
        <Field label="اسم الكتاب *" className="md:col-span-2">
          <input className="input" required value={v.title} onChange={(e) => set("title", e.target.value)} autoFocus />
        </Field>
        <Field label="المادة">
          <select className="input" value={v.subjectId} onChange={(e) => onSubject(e.target.value)}>
            <option value="">— اختر —</option>
            {opts.subjects.map((s) => {
              const g = opts.grades.find((x) => x.id === s.gradeId);
              return (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {g ? ` — ${g.name}` : ""}
                </option>
              );
            })}
          </select>
        </Field>
        <Field label="الصف">
          <select className="input" value={v.gradeId} onChange={(e) => set("gradeId", e.target.value)}>
            <option value="">— اختر —</option>
            {opts.grades.map((g) => (
              <option key={g.id} value={g.id}>
                {opts.stages.find((s) => s.id === g.stageId)?.name} — {g.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="المدرس">
          <select className="input" value={v.teacherId} onChange={(e) => set("teacherId", e.target.value)}>
            <option value="">— اختر —</option>
            {opts.teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="الحالة">
          <select className="input" value={v.status} onChange={(e) => set("status", e.target.value)}>
            {Object.entries(BOOK_STATUS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <Field label="السعر">
          <input className="input" type="number" min="0" step="0.25" value={v.price} onChange={(e) => set("price", e.target.value)} />
        </Field>
        <Field label="عدد الصفحات (يُحدَّث تلقائيًا عند رفع PDF)">
          <input className="input" type="number" min="0" value={v.pages} onChange={(e) => set("pages", e.target.value)} />
        </Field>
        <Field label="لون الغلاف (عند عدم وجود صورة)" className="md:col-span-2">
          <div className="flex flex-wrap items-center gap-2">
            {COLORS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => set("coverColor", c)}
                className={`h-8 w-8 rounded-lg ring-offset-2 ring-offset-surface transition ${v.coverColor === c ? "ring-2 ring-royal" : ""}`}
                style={{ background: c }}
                aria-label={c}
              />
            ))}
            <input type="color" value={v.coverColor} onChange={(e) => set("coverColor", e.target.value)} className="h-8 w-10 cursor-pointer rounded-lg border border-line bg-transparent" />
          </div>
        </Field>
        <Field label="الوصف" className="md:col-span-2">
          <textarea className="input min-h-16" value={v.description} onChange={(e) => set("description", e.target.value)} />
        </Field>
        <Field label="ملاحظات الطباعة" className="md:col-span-2">
          <textarea className="input min-h-14" value={v.printNotes} onChange={(e) => set("printNotes", e.target.value)} />
        </Field>
        {book && <p className="text-xs text-muted md:col-span-2">لرفع الغلاف أو ملف PDF افتح «عرض التفاصيل» للكتاب.</p>}
        <div className="flex justify-end gap-2 md:col-span-2">
          <button type="button" className="btn" onClick={onClose}>
            إلغاء
          </button>
          <button className="btn btn-primary" disabled={pending}>
            {pending ? "جارٍ الحفظ…" : "حفظ الكتاب"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
