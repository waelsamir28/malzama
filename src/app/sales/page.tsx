import { db } from "@/db";
import { invoices, customers } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getSettings } from "@/lib/settings";
import { SalesClient } from "@/components/SalesClient";

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const sp = await searchParams;
  const [rows, custs, s] = await Promise.all([
    db
      .select({ i: invoices, customer: customers.name })
      .from(invoices)
      .leftJoin(customers, eq(invoices.customerId, customers.id))
      .orderBy(desc(invoices.id))
      .limit(500),
    db.select({ id: customers.id, name: customers.name }).from(customers).orderBy(customers.name),
    getSettings(),
  ]);
  return (
    <SalesClient
      rows={rows.map(({ i, customer }) => ({ id: i.id, number: i.number, customer, kind: i.kind, status: i.status, total: i.total, paid: i.paid, createdAt: new Date(i.createdAt).toISOString() }))}
      customers={custs}
      cur={s.currency}
      openNew={sp.new === "1"}
    />
  );
}
