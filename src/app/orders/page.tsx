import { db } from "@/db";
import { orders, orderItems, customers, invoices, printJobs } from "@/db/schema";
import { desc, eq, inArray, ne, and } from "drizzle-orm";
import { getSettings } from "@/lib/settings";
import { OrdersClient, type OrderView } from "@/components/OrdersClient";

export default async function OrdersPage() {
  const [rows, s] = await Promise.all([
    db
      .select({ o: orders, customer: customers.name })
      .from(orders)
      .leftJoin(customers, eq(orders.customerId, customers.id))
      .orderBy(desc(orders.id))
      .limit(300),
    getSettings(),
  ]);
  const ids = rows.map((r) => r.o.id);
  const [items, invs, jobs] = ids.length
    ? await Promise.all([
        db.select().from(orderItems).where(inArray(orderItems.orderId, ids)).orderBy(orderItems.id),
        db.select({ id: invoices.id, orderId: invoices.orderId }).from(invoices).where(and(inArray(invoices.orderId, ids), ne(invoices.status, "cancelled"))),
        db.select({ orderId: printJobs.orderId }).from(printJobs).where(inArray(printJobs.orderId, ids)),
      ])
    : [[], [], []];
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const view: OrderView[] = rows.map(({ o, customer }) => ({
    id: o.id,
    number: o.number,
    customer,
    student: o.studentName,
    status: o.status,
    dueDate: o.dueDate,
    total: o.total,
    discount: o.discount,
    cost: o.cost,
    createdAt: new Date(o.createdAt).toISOString(),
    notes: o.notes,
    late: !!o.dueDate && o.dueDate < today && !["delivered", "cancelled"].includes(o.status),
    invoiceId: invs.find((i) => i.orderId === o.id)?.id ?? null,
    hasJobs: jobs.some((j) => j.orderId === o.id),
    items: items
      .filter((i) => i.orderId === o.id)
      .map((i) => ({ id: i.id, title: i.title, qty: i.qty, pages: i.pages, duplex: i.duplex, color: i.color, unitPrice: i.unitPrice, lineTotal: i.lineTotal })),
  }));
  return <OrdersClient orders={view} cur={s.currency} />;
}
