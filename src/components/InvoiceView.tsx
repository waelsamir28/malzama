"use client";

import { useState } from "react";
import Link from "next/link";
import { Printer, Ban } from "lucide-react";
import { addPayment, cancelInvoice } from "@/app/actions/commerce";
import { Badge, Field, PageHeader, dateAr, money, useRun } from "./ui";
import { INV_STATUS } from "./SalesClient";

export type InvoiceData = {
  id: number;
  number: string;
  customer: string | null;
  phone: string | null;
  kind: string;
  status: string;
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  notes: string | null;
  createdAt: string;
  items: { id: number; description: string; qty: number; unitPrice: number; total: number }[];
  payments: { id: number; amount: number; method: string; note: string | null; createdAt: string }[];
};

export function InvoiceView({ inv, biz }: { inv: InvoiceData; biz: { name: string; phone: string; address: string; footer: string; cur: string; support: string } }) {
  const { run, pending } = useRun();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const remaining = Math.max(0, inv.total - inv.paid);

  return (
    <div>
      <div className="no-print">
        <PageHeader
          title={`فاتورة ${inv.number}`}
          actions={
            <>
              <Link href="/sales" className="btn">
                السجل
              </Link>
              <button className="btn btn-primary" onClick={() => window.print()}>
                <Printer size={15} /> طباعة / حفظ PDF
              </button>
              {inv.status !== "cancelled" && (
                <button className="btn btn-danger" onClick={() => confirm("إلغاء الفاتورة؟ لن تُحتسب في المبيعات.") && run(() => cancelInvoice(inv.id), "تم الإلغاء")}>
                  <Ban size={15} /> إلغاء
                </button>
              )}
            </>
          }
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="card print-area mx-auto w-full max-w-3xl p-8">
          <div className="flex items-start justify-between border-b-2 border-navy pb-4">
            <div>
              <h2 className="text-2xl font-black text-navy dark:text-blue-300" dir="ltr">
                {biz.name}
              </h2>
              {biz.phone && <p className="text-sm text-muted">{biz.phone}</p>}
              {biz.address && <p className="text-sm text-muted">{biz.address}</p>}
            </div>
            <div className="text-left text-sm">
              <p className="text-lg font-extrabold" dir="ltr">
                {inv.number}
              </p>
              <p className="text-muted">{dateAr(inv.createdAt)}</p>
              <Badge tone={inv.status === "cancelled" ? "gray" : remaining > 0 ? "orange" : "green"}>{INV_STATUS[inv.status]}</Badge>
            </div>
          </div>
          <div className="my-4 text-sm">
            <span className="text-muted">العميل: </span>
            <b>{inv.customer ?? "عميل نقدي"}</b> {inv.phone && <span className="text-muted">({inv.phone})</span>} · <span className="text-muted">النوع: </span>
            <b>{inv.kind === "cash" ? "نقدي" : "آجل"}</b>
          </div>
          <table className="w-full text-sm">
            <thead className="border-y border-line">
              <tr>
                {["#", "الصنف", "الكمية", "السعر", "الإجمالي"].map((h) => (
                  <th key={h} className="th">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {inv.items.map((i, n) => (
                <tr key={i.id} className="border-b border-line/60">
                  <td className="td">{n + 1}</td>
                  <td className="td font-semibold">{i.description}</td>
                  <td className="td">{i.qty}</td>
                  <td className="td">{money(i.unitPrice, biz.cur)}</td>
                  <td className="td font-bold">{money(i.total, biz.cur)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mr-auto mt-4 w-64 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted">المجموع</span>
              <b>{money(inv.subtotal, biz.cur)}</b>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">الخصم</span>
              <b>{money(inv.discount, biz.cur)}</b>
            </div>
            <div className="flex justify-between border-t border-line pt-1 text-base">
              <span className="font-bold">الإجمالي</span>
              <b className="text-royal">{money(inv.total, biz.cur)}</b>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">المدفوع</span>
              <b>{money(inv.paid, biz.cur)}</b>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">المتبقي</span>
              <b className={remaining > 0 ? "text-red-600" : ""}>{money(remaining, biz.cur)}</b>
            </div>
          </div>
          {inv.notes && <p className="mt-4 text-sm text-muted">ملاحظات: {inv.notes}</p>}
          <p className="mt-8 border-t border-line pt-3 text-center text-xs text-muted">
            {biz.footer} — {biz.support}
          </p>
        </div>

        <div className="no-print space-y-4">
          <div className="card p-4">
            <h3 className="mb-2 font-extrabold">الدفعات</h3>
            {inv.payments.length === 0 && <p className="text-sm text-muted">لا توجد دفعات.</p>}
            <ul className="divide-y divide-line/60 text-sm">
              {inv.payments.map((p) => (
                <li key={p.id} className="flex justify-between py-1.5">
                  <span>
                    {dateAr(p.createdAt)} <span className="text-xs text-muted">{p.method === "cash" ? "نقدًا" : p.method === "transfer" ? "تحويل" : "أخرى"}</span>
                  </span>
                  <b>{money(p.amount, biz.cur)}</b>
                </li>
              ))}
            </ul>
          </div>
          {inv.status !== "cancelled" && remaining > 0 && (
            <div className="card space-y-3 p-4">
              <h3 className="font-extrabold">تسجيل دفعة</h3>
              <Field label={`المبلغ (المتبقي ${money(remaining, biz.cur)})`}>
                <input className="input" type="number" min={0} max={remaining} value={amount} onChange={(e) => setAmount(e.target.value)} />
              </Field>
              <Field label="طريقة الدفع">
                <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
                  <option value="cash">نقدًا</option>
                  <option value="transfer">تحويل</option>
                  <option value="other">أخرى</option>
                </select>
              </Field>
              <div className="flex gap-2">
                <button className="btn btn-primary flex-1" disabled={pending} onClick={() => run(() => addPayment(inv.id, parseFloat(amount) || 0, method, ""), "تم تسجيل الدفعة", () => setAmount(""))}>
                  تسجيل
                </button>
                <button className="btn" onClick={() => setAmount(String(remaining))}>
                  سداد كامل
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
