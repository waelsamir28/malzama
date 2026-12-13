import { db } from "@/db";
import { customers, invoices } from "@/db/schema";
import { sql } from "drizzle-orm";
import { EntityManager } from "@/components/EntityManager";
import { fmtMoney } from "@/lib/data";

export default async function CustomersPage() {
  const rows = await db
    .select({
      id: customers.id,
      name: customers.name,
      phone: customers.phone,
      address: customers.address,
      notes: customers.notes,
      purchases: sql<number>`(select coalesce(sum(${invoices.total}),0) from ${invoices} where ${invoices.customerId} = ${customers.id} and ${invoices.status} <> 'cancelled')`,
      paid: sql<number>`(select coalesce(sum(${invoices.paid}),0) from ${invoices} where ${invoices.customerId} = ${customers.id} and ${invoices.status} <> 'cancelled')`,
      invoicesCount: sql<number>`(select count(*)::int from ${invoices} where ${invoices.customerId} = ${customers.id})`,
    })
    .from(customers)
    .orderBy(customers.name);
  const view = rows.map((r) => ({
    ...r,
    purchases: fmtMoney(Number(r.purchases)),
    paid: fmtMoney(Number(r.paid)),
    balance: fmtMoney(Number(r.purchases) - Number(r.paid)),
  }));
  return (
    <EntityManager
      entity="customers"
      title="العملاء"
      subtitle="المشتريات والمدفوعات والرصيد المتبقي لكل عميل"
      rows={view}
      columns={[
        { key: "name", label: "الاسم" },
        { key: "phone", label: "الهاتف" },
        { key: "invoicesCount", label: "الفواتير" },
        { key: "purchases", label: "المشتريات" },
        { key: "paid", label: "المدفوع" },
        { key: "balance", label: "الرصيد (عليه)" },
      ]}
    />
  );
}
