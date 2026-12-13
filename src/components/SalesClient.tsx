"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Receipt, Trash2 } from "lucide-react";
import { createInvoice } from "@/app/actions/commerce";
import { Badge, Empty, Field, Modal, PageHeader, dateAr, money, useRun } from "./ui";

export type InvoiceListRow = { id: number; number: string; customer: string | null; kind: string; status: string; total: number; paid: number; createdAt: string };

export const INV_STATUS: Record<string, string> = { open: "مفتوحة", paid: "مدفوعة", cancelled: "ملغاة" };
const tone = (s: string, remaining: number) => (s === "cancelled" ? "gray" : remaining <= 0 ? "green" : "orange");

export function SalesClient({ rows, customers, cur, openNew }: { rows: InvoiceListRow[]; customers: { id: number; name: string }[]; cur: string; openNew: boolean }) {
  const router = useRouter();
  const { run, pending } = useRun();
  const [open, setOpen] = useState(openNew);
  const [filter, setFilter] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [kind, setKind] = useState<"cash" | "credit">("cash");
  const [items, setItems] = useState([{ description: "", qty: "1", price: "" }]);
  const [discount, setDiscount] = useState("0");
  const [paid, setPaid] = useState("");
  const [notes, setNotes] = useState("");

  const subtotal = items.reduce((s, i) => s + (parseInt(i.qty, 10) || 0) * (parseFloat(i.price) || 0), 0);
  const total = Math.max(0, subtotal - (parseFloat(discount) || 0));

  const filtered = rows.filter((r) => {
    if (!filter) return true;
    if (filter === "unpaid") return r.status === "open" && r.paid < r.total;
    return r.status === filter;
  });
  const today = new Date().toDateString();
  const todaySales = rows.filter((r) => r.status !== "cancelled" && new Date(r.createdAt).toDateString() === today).reduce((s, r) => s + r.total, 0);
  const receivable = rows.filter((r) => r.status !== "cancelled").reduce((s, r) => s + (r.total - r.paid), 0);

  return (
    <div>
      <PageHeader
        title="المبيعات والفواتير"
        subtitle="الفواتير والمدفوعات والمتبقي — نقدي وآجل"
        actions={
          <>
            <select className="input !w-auto" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">كل الفواتير</option>
              <option value="unpaid">بها متبقٍ</option>
              <option value="paid">مدفوعة</option>
              <option value="cancelled">ملغاة</option>
            </select>
            <button className="btn btn-primary" onClick={() => setOpen(true)}>
              <Plus size={16} /> فاتورة جديدة
            </button>
          </>
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        {[
          ["مبيعات اليوم", money(todaySales, cur)],
          ["إجمالي المتبقي لدى العملاء", money(receivable, cur)],
          ["عدد الفواتير", rows.length],
        ].map(([k, v]) => (
          <div key={String(k)} className="card p-4">
            <p className="text-xs text-muted">{k}</p>
            <p className="text-xl font-extrabold text-royal">{v}</p>
          </div>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <Empty text="لا توجد فواتير." icon={<Receipt size={34} />} />
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-line bg-soft/60">
              <tr>
                {["الرقم", "التاريخ", "العميل", "النوع", "الإجمالي", "المدفوع", "المتبقي", "الحالة", ""].map((h) => (
                  <th key={h} className="th">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const rem = r.total - r.paid;
                return (
                  <tr key={r.id} className="border-b border-line/60 last:border-0 hover:bg-soft/40">
                    <td className="td font-bold text-royal" dir="ltr">
                      {r.number}
                    </td>
                    <td className="td text-xs">{dateAr(r.createdAt)}</td>
                    <td className="td">{r.customer ?? "نقدي"}</td>
                    <td className="td">{r.kind === "cash" ? "نقدي" : "آجل"}</td>
                    <td className="td font-bold">{money(r.total, cur)}</td>
                    <td className="td">{money(r.paid, cur)}</td>
                    <td className={`td font-bold ${rem > 0 && r.status !== "cancelled" ? "text-red-600" : ""}`}>{money(Math.max(0, rem), cur)}</td>
                    <td className="td">
                      <Badge tone={tone(r.status, rem)}>{INV_STATUS[r.status]}</Badge>
                    </td>
                    <td className="td">
                      <Link href={`/sales/${r.id}`} className="btn btn-sm">
                        فتح
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="فاتورة جديدة" wide>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="العميل">
            <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">— عميل نقدي —</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="نوع البيع">
            <select className="input" value={kind} onChange={(e) => setKind(e.target.value as "cash" | "credit")}>
              <option value="cash">نقدي</option>
              <option value="credit">آجل (يتطلب عميلًا)</option>
            </select>
          </Field>
          <div className="space-y-2 md:col-span-2">
            <p className="label">الأصناف</p>
            {items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_80px_110px_auto] gap-2">
                <input className="input" placeholder="الوصف" value={it.description} onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))} />
                <input className="input" type="number" min={1} value={it.qty} onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, qty: e.target.value } : x)))} />
                <input className="input" type="number" min={0} step="0.25" placeholder="السعر" value={it.price} onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, price: e.target.value } : x)))} />
                <button className="btn btn-sm btn-danger" disabled={items.length === 1} onClick={() => setItems(items.filter((_, i) => i !== idx))}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <button className="btn btn-sm" onClick={() => setItems([...items, { description: "", qty: "1", price: "" }])}>
              <Plus size={14} /> صنف
            </button>
          </div>
          <Field label="الخصم">
            <input className="input" type="number" min={0} value={discount} onChange={(e) => setDiscount(e.target.value)} />
          </Field>
          <Field label={`المدفوع الآن (الإجمالي ${money(total, cur)})`}>
            <input className="input" type="number" min={0} value={paid} placeholder={kind === "cash" ? String(total) : "0"} onChange={(e) => setPaid(e.target.value)} />
          </Field>
          <Field label="ملاحظات" className="md:col-span-2">
            <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <div className="flex justify-end md:col-span-2">
            <button
              className="btn btn-primary"
              disabled={pending}
              onClick={() =>
                run(
                  () =>
                    createInvoice({
                      orderId: null,
                      customerId: customerId ? Number(customerId) : null,
                      kind,
                      paid: paid === "" ? (kind === "cash" ? total : 0) : parseFloat(paid) || 0,
                      discount: parseFloat(discount) || 0,
                      notes,
                      items: items.map((i) => ({ description: i.description, qty: parseInt(i.qty, 10) || 0, unitPrice: parseFloat(i.price) || 0 })),
                    }),
                  "تم إنشاء الفاتورة",
                  (r) => {
                    setOpen(false);
                    if (r.id) router.push(`/sales/${r.id}`);
                  },
                )
              }
            >
              إنشاء الفاتورة
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
