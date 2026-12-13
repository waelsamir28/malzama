"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2, Search } from "lucide-react";
import { ENTITIES, type EntityKey } from "@/lib/entities";
import { saveEntity, deleteEntity } from "@/app/actions/entities";
import { Empty, Field, Modal, PageHeader, useRun } from "./ui";

export type Row = Record<string, string | number | null>;
export type Option = { value: number; label: string };

export function EntityManager({
  entity,
  title,
  subtitle,
  rows,
  columns,
  options = {},
}: {
  entity: EntityKey;
  title: string;
  subtitle?: string;
  rows: Row[];
  columns: { key: string; label: string }[];
  options?: Record<string, Option[]>;
}) {
  const def = ENTITIES[entity];
  const { run, pending } = useRun();
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [q, setQ] = useState("");

  const openForm = (row?: Row) => {
    const v: Record<string, string> = {};
    for (const f of def.fields) v[f.name] = row?.[f.name] != null ? String(row[f.name]) : "";
    setVals(v);
    setEditId(row ? Number(row.id) : null);
    setOpen(true);
  };

  const filtered = rows.filter((r) => !q || Object.values(r).some((x) => String(x ?? "").toLowerCase().includes(q.toLowerCase())));

  return (
    <div>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          <>
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
              <input className="input !pr-9" placeholder="بحث…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <button className="btn btn-primary" onClick={() => openForm()}>
              <Plus size={16} /> إضافة {def.title}
            </button>
          </>
        }
      />
      <div className="card overflow-x-auto">
        {filtered.length === 0 ? (
          <Empty text="لا توجد بيانات بعد. ابدأ بالإضافة." />
        ) : (
          <table className="w-full">
            <thead className="border-b border-line bg-soft/60">
              <tr>
                {columns.map((c) => (
                  <th key={c.key} className="th">
                    {c.label}
                  </th>
                ))}
                <th className="th w-28">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={String(r.id)} className="border-b border-line/60 last:border-0 hover:bg-soft/40">
                  {columns.map((c) => (
                    <td key={c.key} className="td">
                      {r[c.key] ?? "—"}
                    </td>
                  ))}
                  <td className="td">
                    <div className="flex gap-1.5">
                      <button className="btn btn-sm" onClick={() => openForm(r)} aria-label="تعديل">
                        <Pencil size={14} />
                      </button>
                      <button
                        className="btn btn-sm btn-danger"
                        aria-label="حذف"
                        onClick={() => confirm("تأكيد الحذف؟") && run(() => deleteEntity(entity, Number(r.id)), "تم الحذف")}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={`${editId ? "تعديل" : "إضافة"} ${def.title}`}>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => saveEntity(entity, editId, vals), "تم الحفظ", () => setOpen(false));
          }}
        >
          {def.fields.map((f) => (
            <Field key={f.name} label={f.label + (f.required ? " *" : "")}>
              {f.type === "select" ? (
                <select className="input" value={vals[f.name] ?? ""} onChange={(e) => setVals({ ...vals, [f.name]: e.target.value })}>
                  <option value="">— اختر —</option>
                  {(options[f.options ?? ""] ?? []).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : f.type === "textarea" ? (
                <textarea className="input min-h-20" value={vals[f.name] ?? ""} onChange={(e) => setVals({ ...vals, [f.name]: e.target.value })} />
              ) : (
                <input
                  className="input"
                  type={f.type === "int" || f.type === "num" ? "number" : "text"}
                  value={vals[f.name] ?? ""}
                  onChange={(e) => setVals({ ...vals, [f.name]: e.target.value })}
                  required={f.required}
                />
              )}
            </Field>
          ))}
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              إلغاء
            </button>
            <button className="btn btn-primary" disabled={pending}>
              {pending ? "جارٍ الحفظ…" : "حفظ"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
