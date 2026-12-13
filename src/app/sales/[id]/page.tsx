import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { invoices, invoiceItems, payments, customers } from "@/db/schema";
import { getSettings } from "@/lib/settings";
import { InvoiceView } from "@/components/InvoiceView";

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const invId = Number(id);
  if (!Number.isInteger(invId)) notFound();
  const [row] = await db.select({ i: invoices, customer: customers.name, phone: customers.phone }).from(invoices).leftJoin(customers, eq(invoices.customerId, customers.id)).where(eq(invoices.id, invId));
  if (!row) notFound();
  const [items, pays, s] = await Promise.all([
    db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, invId)).orderBy(invoiceItems.id),
    db.select().from(payments).where(eq(payments.invoiceId, invId)).orderBy(payments.id),
    getSettings(),
  ]);
  const { i } = row;
  return (
    <InvoiceView
      inv={{
        id: i.id,
        number: i.number,
        customer: row.customer,
        phone: row.phone,
        kind: i.kind,
        status: i.status,
        subtotal: i.subtotal,
        discount: i.discount,
        total: i.total,
        paid: i.paid,
        notes: i.notes,
        createdAt: new Date(i.createdAt).toISOString(),
        items: items.map((x) => ({ id: x.id, description: x.description, qty: x.qty, unitPrice: x.unitPrice, total: x.total })),
        payments: pays.map((p) => ({ id: p.id, amount: p.amount, method: p.method, note: p.note, createdAt: new Date(p.createdAt).toISOString() })),
      }}
      biz={{ name: s.businessName, phone: s.businessPhone, address: s.businessAddress, footer: s.invoiceFooter, cur: s.currency, support: `الدعم الفني: ${s.supportName} ${s.supportPhone}` }}
    />
  );
}
