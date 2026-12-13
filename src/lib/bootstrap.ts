import { db } from "@/db";
import {
  settings,
  stages,
  grades,
  subjects,
  teachers,
  books,
  bookParts,
  customers,
  suppliers,
  materials,
  stockMovements,
  activities,
} from "@/db/schema";
import { eq } from "drizzle-orm";
import { ensureDirs } from "./storage";
import { SETTING_DEFAULTS } from "./settings";

const g = globalThis as typeof globalThis & { __malzamaBoot?: Promise<void> };

// First Run Bootstrapper: مجلدات البيانات + الإعدادات الافتراضية + بيانات تعريفية أولية (مرة واحدة)
export function ensureBootstrap(): Promise<void> {
  if (!g.__malzamaBoot) {
    g.__malzamaBoot = run().catch((e) => {
      g.__malzamaBoot = undefined;
      throw e;
    });
  }
  return g.__malzamaBoot;
}

async function run() {
  try {
    ensureDirs();
  } catch (e) {
    console.error("[MALZAMA] تعذر إنشاء مجلدات البيانات", e);
  }
  const done = await db.select().from(settings).where(eq(settings.key, "bootstrapped"));
  if (done.length) return;

  await db.insert(settings).values(
    Object.entries(SETTING_DEFAULTS).map(([key, value]) => ({ key, value: String(value) })),
  ).onConflictDoNothing();

  const stageRows = await db
    .insert(stages)
    .values([
      { name: "ابتدائي", sortOrder: 1 },
      { name: "إعدادي", sortOrder: 2 },
      { name: "ثانوي", sortOrder: 3 },
    ])
    .returning();
  const st = (n: string) => stageRows.find((s) => s.name === n)!.id;

  const gradeRows = await db
    .insert(grades)
    .values([
      { stageId: st("ابتدائي"), name: "الصف الرابع الابتدائي", sortOrder: 4 },
      { stageId: st("ابتدائي"), name: "الصف الخامس الابتدائي", sortOrder: 5 },
      { stageId: st("ابتدائي"), name: "الصف السادس الابتدائي", sortOrder: 6 },
      { stageId: st("إعدادي"), name: "الصف الأول الإعدادي", sortOrder: 1 },
      { stageId: st("إعدادي"), name: "الصف الثاني الإعدادي", sortOrder: 2 },
      { stageId: st("إعدادي"), name: "الصف الثالث الإعدادي", sortOrder: 3 },
      { stageId: st("ثانوي"), name: "الصف الأول الثانوي", sortOrder: 1 },
      { stageId: st("ثانوي"), name: "الصف الثاني الثانوي", sortOrder: 2 },
      { stageId: st("ثانوي"), name: "الصف الثالث الثانوي", sortOrder: 3 },
    ])
    .returning();
  const gr = (n: string) => gradeRows.find((s) => s.name === n)!.id;

  const teacherRows = await db
    .insert(teachers)
    .values([
      { name: "أ. محمود السيد", specialty: "اللغة العربية", phone: "01000000001" },
      { name: "أ. هدى عبد الله", specialty: "الرياضيات", phone: "01000000002" },
      { name: "أ. كريم فؤاد", specialty: "اللغة الإنجليزية", phone: "01000000003" },
      { name: "د. سامح رشدي", specialty: "الفيزياء", phone: "01000000004" },
      { name: "أ. منى حسين", specialty: "العلوم", phone: "01000000005" },
    ])
    .returning();
  const tc = (i: number) => teacherRows[i].id;

  const subjectDefs = [
    { g: "الصف الخامس الابتدائي", n: "لغة عربية", t: 0 },
    { g: "الصف الخامس الابتدائي", n: "رياضيات", t: 1 },
    { g: "الصف السادس الابتدائي", n: "علوم", t: 4 },
    { g: "الصف الأول الإعدادي", n: "لغة إنجليزية", t: 2 },
    { g: "الصف الثالث الإعدادي", n: "رياضيات", t: 1 },
    { g: "الصف الثالث الإعدادي", n: "علوم", t: 4 },
    { g: "الصف الثالث الثانوي", n: "فيزياء", t: 3 },
    { g: "الصف الثالث الثانوي", n: "لغة عربية", t: 0 },
    { g: "الصف الثاني الثانوي", n: "لغة إنجليزية", t: 2 },
  ];
  const subjectRows = await db
    .insert(subjects)
    .values(subjectDefs.map((s) => ({ gradeId: gr(s.g), name: s.n, teacherId: tc(s.t) })))
    .returning();

  const colors = ["#172554", "#2563EB", "#F59E0B", "#0F766E", "#7C3AED", "#BE123C"];
  const bookDefs = [
    { t: "مذكرة النحو والبلاغة", s: 0, p: 120, price: 55, parts: [40, 40, 40] },
    { t: "مذكرة الرياضيات الشاملة", s: 1, p: 96, price: 48, parts: [48, 48] },
    { t: "مذكرة العلوم المبسطة", s: 2, p: 80, price: 40, parts: [40, 40] },
    { t: "Grammar Master", s: 3, p: 110, price: 52, parts: [55, 55] },
    { t: "الجبر والإحصاء", s: 4, p: 140, price: 65, parts: [70, 70] },
    { t: "علوم الشهادة الإعدادية", s: 5, p: 100, price: 50, parts: [50, 50] },
    { t: "الفيزياء — الكهرباء والمغناطيسية", s: 6, p: 180, price: 85, parts: [60, 60, 60] },
    { t: "اللغة العربية للثانوية العامة", s: 7, p: 160, price: 75, parts: [80, 80] },
    { t: "Reading & Writing Pack", s: 8, p: 90, price: 45, parts: [45, 45] },
    { t: "مراجعة الفيزياء النهائية", s: 6, p: 70, price: 38, parts: [70] },
  ];
  for (let i = 0; i < bookDefs.length; i++) {
    const d = bookDefs[i];
    const sub = subjectRows[d.s];
    const [b] = await db
      .insert(books)
      .values({
        title: d.t,
        subjectId: sub.id,
        gradeId: sub.gradeId,
        teacherId: sub.teacherId,
        pages: d.p,
        price: d.price,
        coverColor: colors[i % colors.length],
        description: "كتاب تجريبي — يمكنك تعديله أو حذفه من المكتبة.",
        printCount: (i * 7) % 23,
        isFavorite: i === 0 || i === 6,
      })
      .returning();
    let from = 1;
    await db.insert(bookParts).values(
      d.parts.map((n, k) => {
        const row = { bookId: b.id, partNo: k + 1, name: `الجزء ${k + 1}`, fromPage: from, toPage: from + n - 1, pages: n };
        from += n;
        return row;
      }),
    );
  }

  await db.insert(customers).values([
    { name: "أحمد علي", phone: "01100000001" },
    { name: "مدرسة النور", phone: "01100000002", address: "المنطقة التعليمية" },
  ]);
  const supplierRows = await db
    .insert(suppliers)
    .values([
      { name: "شركة الورق الحديث", phone: "01200000001" },
      { name: "مستلزمات التجليد", phone: "01200000002" },
    ])
    .returning();
  const matRows = await db
    .insert(materials)
    .values([
      { name: "ورق A4 (رزمة 500)", category: "paper", unit: "رزمة", quantity: 40, reorderLevel: 10, unitCost: 150, supplierId: supplierRows[0].id },
      { name: "سلك تجليد", category: "wire", unit: "علبة", quantity: 6, reorderLevel: 8, unitCost: 120, supplierId: supplierRows[1].id },
      { name: "أغلفة بلاستيك", category: "cover", unit: "علبة", quantity: 15, reorderLevel: 5, unitCost: 90, supplierId: supplierRows[1].id },
      { name: "أكياس تغليف", category: "packaging", unit: "كيس", quantity: 300, reorderLevel: 100, unitCost: 1, supplierId: supplierRows[1].id },
    ])
    .returning();
  await db.insert(stockMovements).values(
    matRows.map((m) => ({ materialId: m.id, kind: "opening", qty: m.quantity, totalCost: m.quantity * m.unitCost, paid: m.quantity * m.unitCost, note: "رصيد افتتاحي" })),
  );

  await db.insert(activities).values({ kind: "system", text: "تم تجهيز MALZAMA وإنشاء البيانات الأولية" });
  await db.insert(settings).values({ key: "bootstrapped", value: new Date().toISOString() }).onConflictDoNothing();
}
