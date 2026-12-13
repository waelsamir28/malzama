import { db } from "@/db";
import { materials, stockMovements, suppliers } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getSettings } from "@/lib/settings";
import { InventoryClient } from "@/components/InventoryClient";

export default async function InventoryPage() {
  const [mats, moves, sups, s] = await Promise.all([
    db
      .select({ m: materials, supplier: suppliers.name })
      .from(materials)
      .leftJoin(suppliers, eq(materials.supplierId, suppliers.id))
      .orderBy(materials.name),
    db
      .select({ mv: stockMovements, material: materials.name, supplier: suppliers.name })
      .from(stockMovements)
      .innerJoin(materials, eq(stockMovements.materialId, materials.id))
      .leftJoin(suppliers, eq(stockMovements.supplierId, suppliers.id))
      .orderBy(desc(stockMovements.id))
      .limit(60),
    db.select({ id: suppliers.id, name: suppliers.name }).from(suppliers).orderBy(suppliers.name),
    getSettings(),
  ]);
  return (
    <InventoryClient
      materials={mats.map(({ m, supplier }) => ({ id: m.id, name: m.name, category: m.category, unit: m.unit, quantity: m.quantity, reorderLevel: m.reorderLevel, unitCost: m.unitCost, supplierId: m.supplierId, supplier }))}
      moves={moves.map(({ mv, material, supplier }) => ({ id: mv.id, material, kind: mv.kind, qty: mv.qty, totalCost: mv.totalCost, paid: mv.paid, note: mv.note, supplier, createdAt: new Date(mv.createdAt).toISOString() }))}
      suppliers={sups}
      cur={s.currency}
    />
  );
}
