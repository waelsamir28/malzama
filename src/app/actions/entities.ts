"use server";

import { db } from "@/db";
import { stages, grades, subjects, teachers, customers, suppliers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { ENTITIES, type EntityKey } from "@/lib/entities";
import { logActivity } from "@/lib/data";

export type Result = { ok: boolean; error?: string; id?: number };

const TABLES = { stages, grades, subjects, teachers, customers, suppliers } as const;
const PATHS: Record<EntityKey, string> = {
  stages: "/stages",
  grades: "/grades",
  subjects: "/subjects",
  teachers: "/teachers",
  customers: "/customers",
  suppliers: "/suppliers",
};

export async function saveEntity(entity: EntityKey, id: number | null, values: Record<string, string>): Promise<Result> {
  const def = ENTITIES[entity];
  if (!def) return { ok: false, error: "كيان غير معروف" };
  const data: Record<string, string | number | null> = {};
  for (const f of def.fields) {
    const raw = (values[f.name] ?? "").trim();
    if (!raw) {
      if (f.required) return { ok: false, error: `الحقل "${f.label}" مطلوب` };
      data[f.name] = f.type === "int" || f.type === "num" || f.type === "select" ? (f.type === "int" ? 0 : null) : null;
      continue;
    }
    if (f.type === "int" || f.type === "select") {
      const n = parseInt(raw, 10);
      if (Number.isNaN(n)) return { ok: false, error: `قيمة غير صحيحة في "${f.label}"` };
      data[f.name] = n;
    } else if (f.type === "num") {
      const n = parseFloat(raw);
      if (Number.isNaN(n)) return { ok: false, error: `قيمة غير صحيحة في "${f.label}"` };
      data[f.name] = n;
    } else data[f.name] = raw;
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const t = TABLES[entity] as any;
  try {
    if (id) await db.update(t).set(data).where(eq(t.id, id));
    else await db.insert(t).values(data);
    await logActivity("info", `${id ? "تعديل" : "إضافة"} ${def.title}: ${data.name ?? ""}`);
  } catch (e) {
    console.error(e);
    return { ok: false, error: "تعذر حفظ البيانات" };
  }
  revalidatePath(PATHS[entity]);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteEntity(entity: EntityKey, id: number): Promise<Result> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const t = TABLES[entity] as any;
  if (!t) return { ok: false, error: "كيان غير معروف" };
  try {
    await db.delete(t).where(eq(t.id, id));
    await logActivity("warn", `حذف ${ENTITIES[entity].title} رقم ${id}`);
  } catch {
    return { ok: false, error: "لا يمكن الحذف لوجود بيانات مرتبطة بهذا العنصر" };
  }
  revalidatePath(PATHS[entity]);
  revalidatePath("/", "layout");
  return { ok: true };
}
