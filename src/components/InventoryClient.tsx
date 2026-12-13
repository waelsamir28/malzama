"use client";

import { useState } from "react";
import { Plus, ArrowDownUp, Pencil, Trash2, Boxes, AlertTriangle } from "lucide-react";
import { MATERIAL_CATEGORY, MOVE_KIND } from "@/lib/entities";
import { addMovement, deleteMaterial, saveMaterial } from "@/app/actions/inventory";
import { Badge, Empty, Field, Modal, PageHeader, dateAr, money, useRun } from "./ui";

export type MaterialView = { id: number; name: string; category: string; unit: string; quantity: number; reorderLevel: number; unitCost: number; supplierId: number | null; supplier: string | null };
export type MoveView = { id: number; material: string; kind: string; qty: number; totalCost: number; paid: number; note: string | null; supplier: string | null; createdAt: string };

export function InventoryClient({ materials, moves, suppliers, cur }: { materials: MaterialView[]; moves: MoveView[]; suppliers: { id: number; name: string }[]; cur: string }) {
  const { run, pending } = useRun();
  const [form, setForm] = useState<{ open: boolean; m: MaterialView | null }>({ open: false, m: null });
  const [f, setF] = useState({ name: "", category: "paper", unit: "قطعة", reorderLevel: "0", unitCost: "0", supplierId: "", openingQty: "0" });
  const [mv, setMv] = useState<{ m: MaterialView | null; kind: "purchase" | "issue" | "adjust"; qty: string; supplierId: string; totalCost: string; paid: string; note: string }>({
    m: null,
    kind: "purchase",
    qty: "",
    supplierId: "",
    totalCost: "",
    paid: "",
    note: "",
  });

  const openForm = (m: MaterialView | null) => {
    setF(m ? { name: m.name, category: m.category, unit: m.unit, reorderLevel: String(m.reorderLevel), unitCost: String(m.unitCost), supplierId: m.supplierId ? String(m.supplierId) : "", openingQty: "0" } : { name: "", category: "paper", unit: "قطعة", reorderLevel: "0", unitCost: "0", supplierId: "", openingQty: "0" });
    setForm({ open: true, m });
  };
  const low = materials.filter((m) => m.quantity <= m.reorderLevel);
  const value = materials.reduce((s, m) => s + m.quantity * m.unitCost, 0);

  return (
    <div>
      <PageHeader
        title="المخزون والخامات"
        subtitle="ورق، سلك، أغلفة، كرتون، دبابيس، تغليف — مع سجل كامل للحركة"
        actions={
          <button className="btn btn-primary" onClick={() => openForm(null)}>
            <Plus size={16} /> صنف جديد
          </button>
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs text-muted">عدد الأصناف</p>
          <p className="text-xl font-extrabold text-royal">{materials.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">قيمة المخزون</p>
          <p className="text-xl font-extrabold text-royal">{money(value, cur)}</p>
        </div>
        <div className={`card p-4 ${low.length ? "border-amber-300" : ""}`}>
          <p className="text-xs text-muted">أصناف منخفضة</p>
          <p className={`text-xl font-extrabold ${low.length ? "text-amber-600" : "text-emerald-600"}`}>{low.length}</p>
        </div>
      </div>

      <div className="card mb-6 overflow-x-auto">
        {materials.length === 0 ? (
          <Empty text="لا توجد أصناف." icon={<Boxes size={34} />} />
        ) : (
          <table className="w-full">
            <thead className="border-b border-line bg-soft/60">
              <tr>
                {["الصنف", "التصنيف", "الرصيد", "حد إعادة الطلب", "تكلفة الوحدة", "المورد", "الحالة", "إجراءات"].map((h) => (
                  <th key={h} className="th">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {materials.map((m) => {
                const isLow = m.quantity <= m.reorderLevel;
                return (
                  <tr key={m.id} className="border-b border-line/60 last:border-0">
                    <td className="td font-bold">{m.name}</td>
                    <td className="td">{MATERIAL_CATEGORY[m.category]}</td>
                    <td className="td font-extrabold">
                      {m.quantity} <span className="text-xs font-normal text-muted">{m.unit}</span>
                    </td>
                    <td className="td">{m.reorderLevel}</td>
                    <td className="td">{money(m.unitCost, cur)}</td>
                    <td className="td">{m.supplier ?? "—"}</td>
                    <td className="td">{isLow ? <Badge tone="red"><AlertTriangle size={11} className="ml-1" />منخفض</Badge> : <Badge tone="green">كافٍ</Badge>}</td>
                    <td className="td">
                      <div className="flex gap-1.5">
                        <button className="btn btn-sm" onClick={() => setMv({ m, kind: "purchase", qty: "", supplierId: m.supplierId ? String(m.supplierId) : "", totalCost: "", paid: "", note: "" })}>
                          <ArrowDownUp size={13} /> حركة
                        </button>
                        <button className="btn btn-sm" onClick={() => openForm(m)}>
                          <Pencil size={13} />
                        </button>
                        <button className="btn btn-sm btn-danger" onClick={() => confirm("حذف الصنف وسجل حركته؟") && run(() => deleteMaterial(m.id), "تم الحذف")}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <h3 className="mb-2 font-extrabold">سجل الحركة</h3>
      <div className="card overflow-x-auto">
        {moves.length === 0 ? (
          <Empty text="لا توجد حركات." />
        ) : (
          <table className="w-full">
            <thead className="border-b border-line bg-soft/60">
              <tr>
                {["التاريخ", "الصنف", "النوع", "الكمية", "التكلفة", "المدفوع", "المورد", "ملاحظة"].map((h) => (
                  <th key={h} className="th">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {moves.map((m) => (
                <tr key={m.id} className="border-b border-line/60 last:border-0">
                  <td className="td text-xs">{dateAr(m.createdAt)}</td>
                  <td className="td font-semibold">{m.material}</td>
                  <td className="td">{MOVE_KIND[m.kind]}</td>
                  <td className={`td font-bold ${m.qty < 0 ? "text-red-600" : "text-emerald-600"}`} dir="ltr">
                    {m.qty > 0 ? "+" : ""}
                    {m.qty}
                  </td>
                  <td className="td">{m.totalCost ? money(m.totalCost, cur) : "—"}</td>
                  <td className="td">{m.totalCost ? money(m.paid, cur) : "—"}</td>
                  <td className="td">{m.supplier ?? "—"}</td>
                  <td className="td text-xs text-muted">{m.note ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal open={form.open} onClose={() => setForm({ open: false, m: null })} title={form.m ? "تعديل صنف" : "صنف جديد"}>
        <form
          className="grid grid-cols-2 gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () =>
                saveMaterial(form.m?.id ?? null, {
                  name: f.name,
                  category: f.category,
                  unit: f.unit,
                  reorderLevel: parseFloat(f.reorderLevel) || 0,
                  unitCost: parseFloat(f.unitCost) || 0,
                  supplierId: f.supplierId ? Number(f.supplierId) : null,
                  openingQty: parseFloat(f.openingQty) || 0,
                }),
              "تم الحفظ",
              () => setForm({ open: false, m: null }),
            );
          }}
        >
          <Field label="اسم الصنف *" className="col-span-2">
            <input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="التصنيف">
            <select className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
              {Object.entries(MATERIAL_CATEGORY).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="وحدة القياس">
            <input className="input" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} />
          </Field>
          <Field label="حد إعادة الطلب">
            <input className="input" type="number" min={0} value={f.reorderLevel} onChange={(e) => setF({ ...f, reorderLevel: e.target.value })} />
          </Field>
          <Field label="تكلفة الوحدة">
            <input className="input" type="number" min={0} step="0.01" value={f.unitCost} onChange={(e) => setF({ ...f, unitCost: e.target.value })} />
          </Field>
          <Field label="المورد">
            <select className="input" value={f.supplierId} onChange={(e) => setF({ ...f, supplierId: e.target.value })}>
              <option value="">— بدون —</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          {!form.m && (
            <Field label="الرصيد الافتتاحي">
              <input className="input" type="number" min={0} value={f.openingQty} onChange={(e) => setF({ ...f, openingQty: e.target.value })} />
            </Field>
          )}
          <div className="col-span-2 flex justify-end">
            <button className="btn btn-primary" disabled={pending}>
              حفظ
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!mv.m} onClose={() => setMv({ ...mv, m: null })} title={`حركة مخزون: ${mv.m?.name ?? ""}`}>
        {mv.m && (
          <div className="grid grid-cols-2 gap-3">
            <p className="col-span-2 text-sm">
              الرصيد الحالي: <b>{mv.m.quantity}</b> {mv.m.unit}
            </p>
            <Field label="نوع الحركة" className="col-span-2">
              <select className="input" value={mv.kind} onChange={(e) => setMv({ ...mv, kind: e.target.value as typeof mv.kind })}>
                <option value="purchase">شراء (إضافة)</option>
                <option value="issue">صرف</option>
                <option value="adjust">جرد / تسوية (الرصيد الفعلي)</option>
              </select>
            </Field>
            <Field label={mv.kind === "adjust" ? "الرصيد الفعلي بعد الجرد" : "الكمية"} className="col-span-2">
              <input className="input" type="number" min={0} value={mv.qty} onChange={(e) => setMv({ ...mv, qty: e.target.value })} />
            </Field>
            {mv.kind === "purchase" && (
              <>
                <Field label="المورد" className="col-span-2">
                  <select className="input" value={mv.supplierId} onChange={(e) => setMv({ ...mv, supplierId: e.target.value })}>
                    <option value="">— بدون —</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="إجمالي التكلفة">
                  <input className="input" type="number" min={0} value={mv.totalCost} onChange={(e) => setMv({ ...mv, totalCost: e.target.value })} />
                </Field>
                <Field label="المدفوع للمورد">
                  <input className="input" type="number" min={0} value={mv.paid} onChange={(e) => setMv({ ...mv, paid: e.target.value })} />
                </Field>
              </>
            )}
            <Field label="ملاحظة" className="col-span-2">
              <input className="input" value={mv.note} onChange={(e) => setMv({ ...mv, note: e.target.value })} />
            </Field>
            <div className="col-span-2 flex justify-end">
              <button
                className="btn btn-primary"
                disabled={pending}
                onClick={() =>
                  run(
                    () =>
                      addMovement({
                        materialId: mv.m!.id,
                        kind: mv.kind,
                        qty: parseFloat(mv.qty),
                        supplierId: mv.supplierId ? Number(mv.supplierId) : null,
                        totalCost: parseFloat(mv.totalCost) || 0,
                        paid: parseFloat(mv.paid) || 0,
                        note: mv.note,
                      }),
                    "تم تسجيل الحركة",
                    () => setMv({ ...mv, m: null, qty: "" }),
                  )
                }
              >
                تسجيل
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
