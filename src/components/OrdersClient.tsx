"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Printer, Receipt, ClipboardList } from "lucide-react";
import { ORDER_STATUS } from "@/lib/entities";
import { createInvoice, createPrintJobsFromOrder, setOrderStatus } from "@/app/actions/commerce";
import { Badge, Empty, Field, Modal, PageHeader, dateAr, money, useRun } from "./ui";

export type OrderView = {
  id: number;
  number: string;
  customer: string | null;
  student: string | null;
  status: string;
  dueDate: string | null;
  total: number;
  discount: number;
  cost: number;
  createdAt: string;
  notes: string | null;
  late: boolean;
  invoiceId: number | null;
  hasJobs: boolean;
  items: { id: number; title: string; qty: number; pages: number; duplex: boolean; color: boolean; unitPrice: number; lineTotal: number }[];
};

const tone = (s: string) => (s === "delivered" ? "green" : s === "cancelled" ? "gray" : s === "ready" ? "blue" : s === "in_progress" ? "orange" : "navy");

export function OrdersClient({ orders, cur }: { orders: OrderView[]; cur: string }) {
  const { run, pending } = useRun();
  const [open, setOpen] = useState<number | null>(null);
  const [filter, setFilter] = useState("");
  const [inv, setInv] = useState<OrderView | null>(null);
  const [kind, setKind] = useState<"cash" | "credit">("cash");
  const [paid, setPaid] = useState("0");

  const list = orders.filter((o) => !filter || o.status === filter);

  return (
    <div>
      <PageHeader
        title="الطلبات"
        subtitle="دورة الطلب منفصلة عن الطباعة والبيع والتسليم"
        actions={
          <>
            <select className="input !w-auto" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">كل الحالات</option>
              {Object.entries(ORDER_STATUS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
            <Link href="/basket" className="btn btn-primary">
              طلب جديد (من السلة)
            </Link>
          </>
        }
      />
      {list.length === 0 ? (
        <div className="card">
          <Empty text="لا توجد طلبات." icon={<ClipboardList size={34} />} />
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((o) => (
            <div key={o.id} className="card overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 p-4">
                <button className="btn btn-sm !px-2" onClick={() => setOpen(open === o.id ? null : o.id)} aria-label="تفاصيل">
                  <ChevronDown size={15} className={open === o.id ? "rotate-180" : ""} />
                </button>
                <div className="min-w-32">
                  <b className="text-royal" dir="ltr">
                    {o.number}
                  </b>
                  <p className="text-xs text-muted">{dateAr(o.createdAt)}</p>
                </div>
                <div className="min-w-36 flex-1">
                  <b>{o.student || o.customer || "—"}</b>
                  {o.student && o.customer && <p className="text-xs text-muted">{o.customer}</p>}
                </div>
                <div className="text-xs">
                  <span className="text-muted">الاستلام: </span>
                  <b>{dateAr(o.dueDate)}</b>
                  {o.late && <Badge tone="red">متأخر</Badge>}
                </div>
                <b className="min-w-24 text-royal">{money(o.total, cur)}</b>
                <Badge tone={tone(o.status)}>{ORDER_STATUS[o.status]}</Badge>
                <div className="mr-auto flex flex-wrap gap-1.5">
                  <select className="input !w-auto !py-1.5 text-xs" value={o.status} onChange={(e) => run(() => setOrderStatus(o.id, e.target.value), "تم تحديث الحالة")}>
                    {Object.entries(ORDER_STATUS).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                  <button className="btn btn-sm" disabled={o.hasJobs || o.status === "cancelled"} onClick={() => run(() => createPrintJobsFromOrder(o.id), "تم تجهيز مهام الطباعة")}>
                    <Printer size={14} /> {o.hasJobs ? "جُهّزت للطباعة" : "تجهيز للطباعة"}
                  </button>
                  {o.invoiceId ? (
                    <Link href={`/sales/${o.invoiceId}`} className="btn btn-sm">
                      <Receipt size={14} /> الفاتورة
                    </Link>
                  ) : (
                    <button
                      className="btn btn-sm btn-primary"
                      disabled={o.status === "cancelled"}
                      onClick={() => (setInv(o), setKind("cash"), setPaid(String(o.total)))}
                    >
                      <Receipt size={14} /> إصدار فاتورة
                    </button>
                  )}
                </div>
              </div>
              {open === o.id && (
                <div className="border-t border-line bg-soft/40 p-4">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-xs text-muted">
                        {["الصنف", "الصفحات", "الكمية", "الطباعة", "السعر المسجل", "الإجمالي"].map((h) => (
                          <th key={h} className="px-2 py-1 text-right">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {o.items.map((i) => (
                        <tr key={i.id} className="border-t border-line/60">
                          <td className="px-2 py-1.5 font-semibold">{i.title}</td>
                          <td className="px-2">{i.pages}</td>
                          <td className="px-2">{i.qty}</td>
                          <td className="px-2 text-xs">
                            {i.duplex ? "وجهان" : "وجه"} · {i.color ? "ملوّن" : "أ/س"}
                          </td>
                          <td className="px-2">{money(i.unitPrice, cur)}</td>
                          <td className="px-2 font-bold">{money(i.lineTotal, cur)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-2 text-xs text-muted">
                    الخصم: {money(o.discount, cur)} · التكلفة: {money(o.cost, cur)} · الربح: {money(o.total - o.cost, cur)}
                    {o.notes && ` · ملاحظات: ${o.notes}`}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={!!inv} onClose={() => setInv(null)} title={`إصدار فاتورة للطلب ${inv?.number ?? ""}`}>
        {inv && (
          <div className="grid gap-3">
            <p className="text-sm">
              إجمالي الفاتورة: <b className="text-royal">{money(inv.total, cur)}</b>
            </p>
            <Field label="نوع البيع">
              <select
                className="input"
                value={kind}
                onChange={(e) => {
                  const k = e.target.value as "cash" | "credit";
                  setKind(k);
                  setPaid(k === "cash" ? String(inv.total) : "0");
                }}
              >
                <option value="cash">نقدي</option>
                <option value="credit">آجل</option>
              </select>
            </Field>
            <Field label="المدفوع الآن">
              <input className="input" type="number" min={0} max={inv.total} value={paid} onChange={(e) => setPaid(e.target.value)} />
            </Field>
            <button
              className="btn btn-primary"
              disabled={pending}
              onClick={() =>
                run(() => createInvoice({ orderId: inv.id, customerId: null, kind, paid: parseFloat(paid) || 0, discount: 0, notes: "", items: [] }), "تم إصدار الفاتورة", () => setInv(null))
              }
            >
              إصدار
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
