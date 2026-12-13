import { db } from "@/db";
import { suppliers, stockMovements, materials } from "@/db/schema";
import { sql } from "drizzle-orm";
import { EntityManager } from "@/components/EntityManager";
import { fmtMoney } from "@/lib/data";

export default async function SuppliersPage() {
  const rows = await db
    .select({
      id: suppliers.id,
      name: suppliers.name,
      phone: suppliers.phone,
      address: suppliers.address,
      notes: suppliers.notes,
      itemsCount: sql<number>`(select count(*)::int from ${materials} where ${materials.supplierId} = ${suppliers.id})`,
      purchases: sql<number>`(select coalesce(sum(${stockMovements.totalCost}),0) from ${stockMovements} where ${stockMovements.supplierId} = ${suppliers.id} and ${stockMovements.kind} = 'purchase')`,
      paid: sql<number>`(select coalesce(sum(${stockMovements.paid}),0) from ${stockMovements} where ${stockMovements.supplierId} = ${suppliers.id} and ${stockMovements.kind} = 'purchase')`,
    })
    .from(suppliers)
    .orderBy(suppliers.name);
  const view = rows.map((r) => ({
    ...r,
    purchases: fmtMoney(Number(r.purchases)),
    paid: fmtMoney(Number(r.paid)),
    balance: fmtMoney(Number(r.purchases) - Number(r.paid)),
  }));
  return (
    <EntityManager
      entity="suppliers"
      title="الموردون"
      subtitle="الأصناف وفواتير الشراء والمدفوعات والرصيد المستحق للمورد"
      rows={view}
      columns={[
        { key: "name", label: "الاسم" },
        { key: "phone", label: "الهاتف" },
        { key: "itemsCount", label: "الأصناف" },
        { key: "purchases", label: "المشتريات" },
        { key: "paid", label: "المدفوع" },
        { key: "balance", label: "المستحق له" },
      ]}
    />
  );
}
