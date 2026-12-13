"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";
import { ArrowDown, ArrowUp, Download, FileUp, Plus, Save, Scissors, Trash2, Wand2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { checkRanges, compressPages } from "@/lib/ranges";
import { saveSplitParts } from "@/app/actions/books";
import { useToast } from "./Toast";
import { PageHeader, Field, useRun } from "./ui";

type R = { key: number; name: string; from: string; to: string };
let seq = 1;

export function PdfSplitter({ books, initialBookId }: { books: { id: number; title: string; hasPdf: boolean }[]; initialBookId: number | null }) {
  const toast = useToast();
  const { run, pending } = useRun();
  const [bookId, setBookId] = useState<number | null>(initialBookId);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState("");
  const [total, setTotal] = useState(0);
  const [url, setUrl] = useState("");
  const [page, setPage] = useState(1);
  const [ranges, setRanges] = useState<R[]>([]);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [replace, setReplace] = useState(true);
  const [step, setStep] = useState("30");
  const inputRef = useRef<HTMLInputElement>(null);

  const loadBytes = useCallback(
    async (data: Uint8Array, name: string) => {
      setBusy(true);
      try {
        const doc = await PDFDocument.load(data);
        const n = doc.getPageCount();
        setBytes(data);
        setFileName(name);
        setTotal(n);
        setPage(1);
        setRanges([{ key: seq++, name: "الجزء 1", from: "1", to: String(n) }]);
        setUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(new Blob([data as BlobPart], { type: "application/pdf" }));
        });
      } catch {
        toast("الملف تالف أو محمي بكلمة مرور أو ليس PDF صالحًا", "err");
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );

  const loadBook = useCallback(
    async (id: number) => {
      setBusy(true);
      try {
        const res = await fetch(`/api/books/${id}/files?kind=pdf`);
        if (!res.ok) throw new Error();
        const buf = new Uint8Array(await res.arrayBuffer());
        await loadBytes(buf, books.find((b) => b.id === id)?.title ?? "كتاب");
      } catch {
        toast("لا يوجد ملف PDF مرتبط بهذا الكتاب. ارفعه من صفحة التفاصيل أو اختر ملفًا من جهازك", "err");
        setBusy(false);
      }
    },
    [books, loadBytes, toast],
  );

  useEffect(() => {
    if (initialBookId && books.find((b) => b.id === initialBookId)?.hasPdf) loadBook(initialBookId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickFile = async (f?: File) => {
    if (!f) return;
    if (!/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name)) return toast("اختر ملف PDF فقط", "err");
    await loadBytes(new Uint8Array(await f.arrayBuffer()), f.name);
  };

  const parsed = ranges.map((r) => ({ name: r.name, from: parseInt(r.from, 10), to: parseInt(r.to, 10) }));
  const chk = checkRanges(parsed, total);

  const upd = (key: number, patch: Partial<R>) => setRanges((s) => s.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const move = (i: number, d: number) =>
    setRanges((s) => {
      const a = [...s];
      const j = i + d;
      if (j < 0 || j >= a.length) return s;
      [a[i], a[j]] = [a[j], a[i]];
      return a;
    });
  const addRange = () => {
    const last = parsed.at(-1);
    const from = last && Number.isInteger(last.to) ? Math.min(last.to + 1, total) : 1;
    setRanges((s) => [...s, { key: seq++, name: `الجزء ${s.length + 1}`, from: String(from), to: String(total) }]);
  };
  const autoSplit = () => {
    const n = Math.max(1, parseInt(step, 10) || 1);
    const out: R[] = [];
    for (let f = 1, i = 1; f <= total; f += n, i++) out.push({ key: seq++, name: `الجزء ${i}`, from: String(f), to: String(Math.min(f + n - 1, total)) });
    setRanges(out);
  };

  const download = (blob: Blob, name: string) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  const split = async () => {
    if (!bytes || !chk.ok) return;
    if ((chk.warnings.length || chk.missing.length) && !confirm(`${chk.warnings.length ? "يوجد تداخل بين بعض الأجزاء. " : ""}${chk.missing.length ? `الصفحات غير المغطاة: ${compressPages(chk.missing)}. ` : ""}هل تريد المتابعة؟`)) return;
    setBusy(true);
    try {
      const src = await PDFDocument.load(bytes);
      const base = fileName.replace(/\.pdf$/i, "");
      for (let i = 0; i < parsed.length; i++) {
        const r = parsed[i];
        const out = await PDFDocument.create();
        const idx = Array.from({ length: r.to - r.from + 1 }, (_, k) => r.from - 1 + k);
        const pages = await out.copyPages(src, idx);
        pages.forEach((p) => out.addPage(p));
        const data = await out.save();
        if (out.getPageCount() !== idx.length) throw new Error("mismatch");
        download(new Blob([data as BlobPart], { type: "application/pdf" }), `${base} - ${r.name || `جزء ${i + 1}`} (${r.from}-${r.to}).pdf`);
        await new Promise((res) => setTimeout(res, 250));
      }
      toast(`تم إنشاء ${parsed.length} ملف. الملف الأصلي لم يتغير`);
    } catch (e) {
      console.error(e);
      toast("فشل التقسيم. تأكد من سلامة الملف", "err");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="تقسيم PDF" subtitle="حدّد نطاقات الصفحات، راجعها، ثم قسّم الملف دون المساس بالأصل" />
      <div className="grid gap-5 xl:grid-cols-[1fr_420px]">
        <div className="space-y-4">
          <div
            className={`card grid place-items-center gap-2 border-2 border-dashed p-6 text-center transition ${drag ? "border-royal bg-soft" : ""}`}
            onDragOver={(e) => (e.preventDefault(), setDrag(true))}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              pickFile(e.dataTransfer.files?.[0]);
            }}
          >
            <FileUp size={30} className="text-royal" />
            <p className="text-sm font-bold">اسحب ملف PDF هنا أو</p>
            <div className="flex flex-wrap justify-center gap-2">
              <input ref={inputRef} type="file" accept="application/pdf" hidden onChange={(e) => pickFile(e.target.files?.[0])} />
              <button className="btn btn-primary" onClick={() => inputRef.current?.click()} disabled={busy}>
                اختر ملفًا من الجهاز
              </button>
              <select
                className="input !w-auto"
                value={bookId ?? ""}
                onChange={(e) => {
                  const id = e.target.value ? Number(e.target.value) : null;
                  setBookId(id);
                  if (id) loadBook(id);
                }}
              >
                <option value="">أو اختر كتابًا من المكتبة…</option>
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                    {b.hasPdf ? "" : " (بدون PDF)"}
                  </option>
                ))}
              </select>
            </div>
            {fileName && (
              <p className="text-xs text-muted">
                {fileName} — <b>{total}</b> صفحة
              </p>
            )}
          </div>

          {url ? (
            <div className="card p-3">
              <div className="mb-2 flex items-center gap-2 text-sm">
                <b>معاينة</b>
                <span className="text-muted">انتقل إلى صفحة:</span>
                <input className="input !w-20" type="number" min={1} max={total} value={page} onChange={(e) => setPage(Math.min(total, Math.max(1, Number(e.target.value) || 1)))} />
                <span className="text-muted">من {total}</span>
              </div>
              <iframe key={`${url}-${page}`} title="معاينة" src={`${url}#page=${page}&zoom=page-width`} className="h-[560px] w-full rounded-xl border border-line" />
            </div>
          ) : (
            <div className="card grid h-60 place-items-center text-sm text-muted">لم يتم اختيار ملف بعد</div>
          )}
        </div>

        <div className="card h-fit space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold">أجزاء التقسيم</h3>
            <button className="btn btn-sm" onClick={addRange} disabled={!total}>
              <Plus size={14} /> جزء
            </button>
          </div>
          <div className="flex items-end gap-2 rounded-xl bg-soft p-2">
            <Field label="تقسيم تلقائي كل (صفحة)" className="flex-1">
              <input className="input" type="number" min={1} value={step} onChange={(e) => setStep(e.target.value)} />
            </Field>
            <button className="btn btn-sm" onClick={autoSplit} disabled={!total}>
              <Wand2 size={14} /> توليد
            </button>
          </div>

          <div className="space-y-2">
            {ranges.map((r, i) => (
              <div key={r.key} className="grid grid-cols-[1fr_64px_64px_auto] items-center gap-1.5">
                <input className="input" value={r.name} onChange={(e) => upd(r.key, { name: e.target.value })} />
                <input className="input !px-2 text-center" type="number" min={1} max={total} value={r.from} onChange={(e) => upd(r.key, { from: e.target.value })} onFocus={() => setPage(parseInt(r.from, 10) || 1)} />
                <input className="input !px-2 text-center" type="number" min={1} max={total} value={r.to} onChange={(e) => upd(r.key, { to: e.target.value })} onFocus={() => setPage(parseInt(r.to, 10) || 1)} />
                <div className="flex">
                  <button className="btn btn-sm !px-1.5" onClick={() => move(i, -1)} aria-label="أعلى">
                    <ArrowUp size={13} />
                  </button>
                  <button className="btn btn-sm !px-1.5" onClick={() => move(i, 1)} aria-label="أسفل">
                    <ArrowDown size={13} />
                  </button>
                  <button className="btn btn-sm btn-danger !px-1.5" onClick={() => setRanges((s) => s.filter((x) => x.key !== r.key))} aria-label="حذف">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {total > 0 && (
            <div className="space-y-1.5 text-xs">
              {chk.errors.map((e) => (
                <p key={e} className="flex items-start gap-1.5 font-semibold text-red-600">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {e}
                </p>
              ))}
              {chk.warnings.map((e) => (
                <p key={e} className="flex items-start gap-1.5 font-semibold text-amber-600">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {e}
                </p>
              ))}
              {chk.missing.length > 0 && chk.errors.length === 0 && (
                <p className="flex items-start gap-1.5 font-semibold text-amber-600">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" /> صفحات غير مغطاة: {compressPages(chk.missing)}
                </p>
              )}
              {chk.ok && chk.warnings.length === 0 && chk.missing.length === 0 && (
                <p className="flex items-center gap-1.5 font-semibold text-emerald-600">
                  <CheckCircle2 size={14} /> كل الصفحات ({total}) مغطاة دون فقد أو تداخل
                </p>
              )}
            </div>
          )}

          <button className="btn btn-primary w-full" onClick={split} disabled={!bytes || !chk.ok || busy}>
            <Scissors size={16} /> {busy ? "جارٍ المعالجة…" : "تقسيم وتنزيل الأجزاء"}
          </button>

          {bookId && total > 0 && (
            <div className="space-y-2 border-t border-line pt-3">
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
                استبدال أجزاء الكتاب الحالية
              </label>
              <button
                className="btn w-full"
                disabled={!chk.ok || pending}
                onClick={() => run(() => saveSplitParts(bookId, parsed, total, replace), "تم حفظ الأجزاء في الكتاب")}
              >
                <Save size={15} /> حفظ النطاقات كأجزاء للكتاب
              </button>
            </div>
          )}
          <p className="flex items-start gap-1.5 text-[11px] text-muted">
            <Download size={12} className="mt-0.5 shrink-0" /> يتم التقسيم داخل المتصفح على جهازك، ويُحتفظ بالملف الأصلي كما هو.
          </p>
        </div>
      </div>
    </div>
  );
}
