"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Trash2, Minus, Plus, ShoppingBasket, FileText, Save } from "lucide-react";
import { calcPricing, type PricingConfig } from "@/lib/pricing";
import { checkoutBasket, clearBasket, removeBasketItem, updateBasketItem } from "@/app/actions/commerce";
import { Empty, Field, PageHeader, money, useRun } from "./ui";

export type BasketRow = { id: number; bookId: number; title: string; teacher: string | null; pages: number; qty: number; duplex: boolean; color: boolean; hasPdf: boolean };

export function BasketClient({ rows, customers, cfg, cur }: { rows: BasketRow[]; customers: { id: number; name: string }[]; cfg: PricingConfig; cur: string }) {
  const router = useRouter();
  const { run, pending } = useRun();
  const [items, setItems] = useState(rows);
  const [customerId, setCustomerId] = useState("");
  const [student, setStudent] = useState("");
  const [due, setDue] = useState("");
  const [discount, setDiscount] = useState("0");
  const [notes, setNotes] = useState("");
  useEffect(() => setItems(rows), [rows]);

  const patch = (id: number, p: Partial<BasketRow>) => {
    setItems((s) => s.map((i) => (i.id === id ? { ...i, ...p } : i)));
    updateBasketItem(id, p);
  };

  const lines = items.map((i) => ({ i, c: calcPricing({ pages: i.pages, copies: i.qty, duplex: i.duplex, color: i.color }, cfg) }));
  const sum = (f: (l: (typeof lines)[number]) => number) => lines.reduce((s, l) => s + f(l), 0);
  const subtotal = sum((l) => l.c.subtotal);
  const disc = Math.min(Math.max(0, parseFloat(discount) || 0), subtotal);
  const total = subtotal - disc;
  const cost = sum((l) => l.c.totalCost);

  return (
    <div>
      <PageHeader
        title="سلة الطالب"
        subtitle="اجمع أجزاء من كتب متعددة واحسب التكلفة ثم احفظها كطلب"
        actions={
          items.length > 0 && (
            <button className="btn btn-danger" onClick={() => confirm("تفريغ السلة؟") && run(() => clearBasket(), "تم تفريغ السلة")}>
              <Trash2 size={15} /> تفريغ
            </button>
          )
        }
      />
      {items.length === 0 ? (
        <div className="card">
          <Empty text="السلة فارغة. أضف كتبًا أو أجزاء من المكتبة." icon={<ShoppingBasket size={36} />} />
          <div className="pb-8 text-center">
            <Link href="/library" className="btn btn-primary">
              تصفح المكتبة
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
          <div className="card overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-line bg-soft/60">
                <tr>
                  {["الصنف", "الصفحات", "الكمية", "الطباعة", "الأوراق", "سعر النسخة", "الإجمالي", ""].map((h) => (
                    <th key={h} className="th">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lines.map(({ i, c }) => (
                  <tr key={i.id} className="border-b border-line/60 last:border-0">
                    <td className="td min-w-48">
                      <b>{i.title}</b>
                      <p className="text-xs text-muted">{i.teacher ?? ""}</p>
                      {i.pages === 0 && <p className="text-xs font-bold text-red-600">عدد الصفحات صفر! حدّث بيانات الكتاب</p>}
                    </td>
                    <td className="td">{i.pages}</td>
                    <td className="td">
                      <div className="flex items-center gap-1">
                        <button className="btn btn-sm !px-1.5" onClick={() => patch(i.id, { qty: Math.max(1, i.qty - 1) })}>
                          <Minus size={12} />
                        </button>
                        <input className="input !w-14 !px-1 text-center" type="number" min={1} value={i.qty} onChange={(e) => patch(i.id, { qty: Math.max(1, parseInt(e.target.value, 10) || 1) })} />
                        <button className="btn btn-sm !px-1.5" onClick={() => patch(i.id, { qty: i.qty + 1 })}>
                          <Plus size={12} />
                        </button>
                      </div>
                    </td>
                    <td className="td">
                      <div className="flex flex-col gap-1 text-xs">
                        <select className="input !py-1" value={i.duplex ? "2" : "1"} onChange={(e) => patch(i.id, { duplex: e.target.value === "2" })}>
                          <option value="2">وجهان</option>
                          <option value="1">وجه واحد</option>
                        </select>
                        <select className="input !py-1" value={i.color ? "c" : "b"} onChange={(e) => patch(i.id, { color: e.target.value === "c" })}>
                          <option value="b">أبيض وأسود</option>
                          <option value="c">ملوّن</option>
                        </select>
                      </div>
                    </td>
                    <td className="td">{c.sheetsPerCopy * i.qty}</td>
                    <td className="td">{money(c.unitPrice, cur)}</td>
                    <td className="td font-extrabold text-royal">{money(c.subtotal, cur)}</td>
                    <td className="td">
                      <button className="btn btn-sm btn-danger" onClick={() => run(() => removeBasketItem(i.id))}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex flex-wrap gap-2 border-t border-line p-3">
              <button
                className="btn btn-sm"
                onClick={() => items.filter((i) => i.hasPdf).forEach((i) => window.open(`/api/books/${i.bookId}/files?kind=pdf`, "_blank"))}
              >
                <FileText size={14} /> فتح ملفات PDF المحددة
              </button>
            </div>
          </div>

          <div className="card h-fit space-y-3 p-5">
            <h3 className="font-extrabold">ملخص الطلب</h3>
            <dl className="space-y-1.5 text-sm">
              {[
                ["إجمالي الصفحات", sum((l) => l.i.pages * l.i.qty)],
                ["إجمالي الأوراق", sum((l) => l.c.sheetsPerCopy * l.i.qty)],
                ["تكلفة الورق", money(sum((l) => l.c.paperCost * l.i.qty), cur)],
                ["تكلفة الطباعة", money(sum((l) => l.c.printCost * l.i.qty), cur)],
                ["التجليد والأغلفة", money(sum((l) => l.c.extrasCost * l.i.qty), cur)],
                ["المجموع", money(subtotal, cur)],
              ].map(([k, v]) => (
                <div key={String(k)} className="flex justify-between">
                  <dt className="text-muted">{k}</dt>
                  <dd className="font-bold">{v}</dd>
                </div>
              ))}
            </dl>
            <Field label="الخصم">
              <input className="input" type="number" min={0} value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </Field>
            <div className="flex items-center justify-between rounded-xl bg-navy p-3 text-white">
              <span className="font-bold">الإجمالي</span>
              <span className="text-xl font-black">{money(total, cur)}</span>
            </div>
            <p className="text-center text-[11px] text-muted">
              التكلفة {money(cost, cur)} · هامش الربح {money(total - cost, cur)}
            </p>
            <hr className="border-line" />
            <Field label="العميل">
              <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">— بدون عميل —</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="اسم الطالب">
              <input className="input" value={student} onChange={(e) => setStudent(e.target.value)} />
            </Field>
            <Field label="موعد الاستلام">
              <input className="input" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </Field>
            <Field label="ملاحظات">
              <textarea className="input min-h-14" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
            <button
              className="btn btn-accent w-full !py-2.5"
              disabled={pending || items.some((i) => i.pages === 0)}
              onClick={() =>
                run(
                  () => checkoutBasket({ customerId: customerId ? Number(customerId) : null, studentName: student, dueDate: due, discount: disc, notes }),
                  "تم حفظ الطلب",
                  () => router.push("/orders"),
                )
              }
            >
              <Save size={16} /> حفظ كطلب
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
