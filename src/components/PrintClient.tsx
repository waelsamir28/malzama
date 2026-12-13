"use client";

import { useState } from "react";
import { Plus, Printer, ExternalLink, Trash2, Info } from "lucide-react";
import { PRINT_STATUS } from "@/lib/entities";
import { createPrintJob, deletePrintJob, setPrintStatus } from "@/app/actions/commerce";
import { Badge, Empty, Field, Modal, PageHeader, dateAr, useRun } from "./ui";

export type JobView = {
  id: number;
  title: string;
  orderNumber: string | null;
  bookId: number | null;
  hasPdf: boolean;
  copies: number;
  pageRange: string | null;
  printer: string | null;
  color: boolean;
  duplex: boolean;
  status: string;
  notes: string | null;
  createdAt: string;
};

const tone = (s: string) => (s === "completed" ? "green" : s === "failed" ? "red" : s === "cancelled" ? "gray" : s === "prepared" ? "navy" : "orange");

export function PrintClient({ jobs, books, defaultPrinter }: { jobs: JobView[]; books: { id: number; title: string }[]; defaultPrinter: string }) {
  const { run, pending } = useRun();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [v, setV] = useState({ title: "", bookId: "", copies: "1", pageRange: "", printer: defaultPrinter, color: false, duplex: true, notes: "" });
  const list = jobs.filter((j) => !filter || j.status === filter);
  const counts = Object.keys(PRINT_STATUS).map((k) => [k, jobs.filter((j) => j.status === k).length] as const);

  return (
    <div>
      <PageHeader
        title="مركز الطباعة"
        subtitle="تتبّع كل مهمة طباعة من التجهيز حتى التأكيد اليدوي لخروج الورق"
        actions={
          <button className="btn btn-primary" onClick={() => setOpen(true)}>
            <Plus size={16} /> مهمة طباعة
          </button>
        }
      />
      <div className="card mb-4 flex items-start gap-2 p-3 text-xs text-muted">
        <Info size={16} className="mt-0.5 shrink-0 text-royal" />
        <p>
          فتح الملف أو إرساله للطابعة <b>لا يثبت</b> خروج الورق. لذلك الحالة «مكتمل» تُسجَّل يدويًا بعد مراجعتك للمطبوع، وعندها فقط يُحتسب عدد مرات طباعة الكتاب. في هذه النسخة يُفتح PDF في عارض المتصفح للطباعة منه؛
          تشغيل Foxit مباشرة متاح في نسخة سطح المكتب فقط.
        </p>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <button onClick={() => setFilter("")} className={`btn btn-sm ${!filter ? "btn-primary" : ""}`}>
          الكل ({jobs.length})
        </button>
        {counts.map(([k, n]) => (
          <button key={k} onClick={() => setFilter(k)} className={`btn btn-sm ${filter === k ? "btn-primary" : ""}`}>
            {PRINT_STATUS[k]} ({n})
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <div className="card">
          <Empty text="لا توجد مهام طباعة." icon={<Printer size={34} />} />
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-line bg-soft/60">
              <tr>
                {["المهمة", "الطلب", "النسخ", "الصفحات", "الإعدادات", "التاريخ", "الحالة", "إجراءات"].map((h) => (
                  <th key={h} className="th">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((j) => (
                <tr key={j.id} className="border-b border-line/60 last:border-0">
                  <td className="td min-w-48 font-bold">
                    {j.title}
                    {j.printer && <p className="text-xs font-normal text-muted">🖨 {j.printer}</p>}
                  </td>
                  <td className="td" dir="ltr">
                    {j.orderNumber ?? "—"}
                  </td>
                  <td className="td">{j.copies}</td>
                  <td className="td">{j.pageRange ?? "الكل"}</td>
                  <td className="td text-xs">
                    {j.duplex ? "وجهان" : "وجه"} · {j.color ? "ملوّن" : "أ/س"}
                  </td>
                  <td className="td text-xs">{dateAr(j.createdAt)}</td>
                  <td className="td">
                    <Badge tone={tone(j.status)}>{PRINT_STATUS[j.status]}</Badge>
                  </td>
                  <td className="td">
                    <div className="flex items-center gap-1.5">
                      {j.hasPdf && j.bookId && (
                        <a
                          className="btn btn-sm"
                          href={`/api/books/${j.bookId}/files?kind=pdf`}
                          target="_blank"
                          onClick={() => j.status === "prepared" && run(() => setPrintStatus(j.id, "opened"))}
                        >
                          <ExternalLink size={13} /> فتح
                        </a>
                      )}
                      <select className="input !w-auto !py-1 text-xs" value={j.status} onChange={(e) => run(() => setPrintStatus(j.id, e.target.value), "تم تحديث الحالة")}>
                        {Object.entries(PRINT_STATUS).map(([k, l]) => (
                          <option key={k} value={k}>
                            {l}
                          </option>
                        ))}
                      </select>
                      <button className="btn btn-sm btn-danger !px-2" onClick={() => confirm("حذف المهمة؟") && run(() => deletePrintJob(j.id))}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="مهمة طباعة جديدة">
        <form
          className="grid grid-cols-2 gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const book = books.find((b) => String(b.id) === v.bookId);
            run(
              () =>
                createPrintJob({
                  title: v.title || book?.title || "",
                  bookId: book?.id ?? null,
                  copies: parseInt(v.copies, 10) || 1,
                  pageRange: v.pageRange,
                  printer: v.printer,
                  color: v.color,
                  duplex: v.duplex,
                  notes: v.notes,
                }),
              "تمت إضافة المهمة",
              () => setOpen(false),
            );
          }}
        >
          <Field label="الكتاب (اختياري)" className="col-span-2">
            <select className="input" value={v.bookId} onChange={(e) => setV({ ...v, bookId: e.target.value })}>
              <option value="">— بدون —</option>
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="عنوان المهمة" className="col-span-2">
            <input className="input" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} placeholder="يؤخذ من الكتاب إن تُرك فارغًا" />
          </Field>
          <Field label="عدد النسخ">
            <input className="input" type="number" min={1} value={v.copies} onChange={(e) => setV({ ...v, copies: e.target.value })} />
          </Field>
          <Field label="الصفحات (مثال 1-30)">
            <input className="input" value={v.pageRange} onChange={(e) => setV({ ...v, pageRange: e.target.value })} />
          </Field>
          <Field label="الطابعة" className="col-span-2">
            <input className="input" value={v.printer} onChange={(e) => setV({ ...v, printer: e.target.value })} />
          </Field>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={v.duplex} onChange={(e) => setV({ ...v, duplex: e.target.checked })} /> وجهان
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={v.color} onChange={(e) => setV({ ...v, color: e.target.checked })} /> ملوّن
          </label>
          <div className="col-span-2 flex justify-end">
            <button className="btn btn-primary" disabled={pending}>
              إضافة
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
