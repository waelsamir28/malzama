"use server";

import { db } from "@/db";
import { materials, stockMovements, settings } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/data";
import { SETTING_DEFAULTS } from "@/lib/settings";
import type { Result } from "./entities";

function refresh() {
  revalidatePath("/inventory");
  revalidatePath("/suppliers");
  revalidatePath("/reports");
  revalidatePath("/", "layout");
}

export async function saveMaterial(
  id: number | null,
  v: { name: string; category: string; unit: string; reorderLevel: number; unitCost: number; supplierId: number | null; openingQty: number },
): Promise<Result> {
  if (!v.name.trim()) return { ok: false, error: "اسم الصنف مطلوب" };
  const data = {
    name: v.name.trim(),
    category: v.category,
    unit: v.unit.trim() || "قطعة",
    reorderLevel: Math.max(0, v.reorderLevel || 0),
    unitCost: Math.max(0, v.unitCost || 0),
    supplierId: v.supplierId,
  };
  if (id) {
    await db.update(materials).set(data).where(eq(materials.id, id));
  } else {
    const qty = Math.max(0, v.openingQty || 0);
    await db.transaction(async (tx) => {
      const [m] = await tx.insert(materials).values({ ...data, quantity: qty }).returning({ id: materials.id });
      if (qty > 0)
        await tx.insert(stockMovements).values({ materialId: m.id, kind: "opening", qty, totalCost: qty * data.unitCost, paid: qty * data.unitCost, note: "رصيد افتتاحي" });
    });
  }
  await logActivity("info", `${id ? "تعديل" : "إضافة"} صنف مخزون: ${data.name}`);
  refresh();
  return { ok: true };
}

export async function deleteMaterial(id: number): Promise<Result> {
  await db.delete(materials).where(eq(materials.id, id));
  refresh();
  return { ok: true };
}

export async function addMovement(v: {
  materialId: number;
  kind: "purchase" | "issue" | "adjust";
  qty: number;
  supplierId: number | null;
  totalCost: number;
  paid: number;
  note: string;
}): Promise<Result> {
  const [m] = await db.select().from(materials).where(eq(materials.id, v.materialId));
  if (!m) return { ok: false, error: "الصنف غير موجود" };
  if (!Number.isFinite(v.qty) || v.qty < 0) return { ok: false, error: "الكمية غير صحيحة" };
  let delta = 0;
  if (v.kind === "purchase") {
    if (v.qty <= 0) return { ok: false, error: "أدخل كمية أكبر من صفر" };
    delta = v.qty;
  } else if (v.kind === "issue") {
    if (v.qty <= 0) return { ok: false, error: "أدخل كمية أكبر من صفر" };
    if (v.qty > m.quantity) return { ok: false, error: `الرصيد الحالي (${m.quantity}) لا يكفي` };
    delta = -v.qty;
  } else {
    delta = v.qty - m.quantity; // الجرد: الكمية المُدخلة هي الرصيد الفعلي
    if (delta === 0) return { ok: false, error: "الرصيد الفعلي مطابق للرصيد الدفتري" };
  }
  await db.transaction(async (tx) => {
    await tx.insert(stockMovements).values({
      materialId: m.id,
      supplierId: v.kind === "purchase" ? v.supplierId ?? m.supplierId : null,
      kind: v.kind,
      qty: delta,
      totalCost: v.kind === "purchase" ? Math.max(0, v.totalCost) : 0,
      paid: v.kind === "purchase" ? Math.min(Math.max(0, v.paid), Math.max(0, v.totalCost)) : 0,
      note: v.note.trim() || null,
    });
    await tx
      .update(materials)
      .set({
        quantity: sql`${materials.quantity} + ${delta}`,
        ...(v.kind === "purchase" && v.totalCost > 0 ? { unitCost: Math.round((v.totalCost / v.qty) * 100) / 100 } : {}),
      })
      .where(eq(materials.id, m.id));
  });
  await logActivity("info", `حركة مخزون (${v.kind}) على ${m.name}`);
  refresh();
  return { ok: true };
}

export async function saveSettings(values: Record<string, string>): Promise<Result> {
  const rows = Object.entries(values)
    .filter(([k]) => k in SETTING_DEFAULTS)
    .map(([key, value]) => ({ key, value: String(value) }));
  if (!rows.length) return { ok: true };
  await db
    .insert(settings)
    .values(rows)
    .onConflictDoUpdate({ target: settings.key, set: { value: sql`excluded.value` } });
  revalidatePath("/", "layout");
  return { ok: true };
}
