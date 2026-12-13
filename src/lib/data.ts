import { db } from "@/db";
import {
  books,
  bookParts,
  teachers,
  subjects,
  grades,
  stages,
  orders,
  materials,
  invoices,
  basketItems,
  activities,
} from "@/db/schema";
import { and, eq, lte, notInArray, sql, desc, type SQL } from "drizzle-orm";

export type BookRow = {
  id: number;
  title: string;
  teacherId: number | null;
  teacherName: string | null;
  subjectId: number | null;
  subjectName: string | null;
  gradeId: number | null;
  gradeName: string | null;
  stageId: number | null;
  stageName: string | null;
  description: string | null;
  coverColor: string;
  hasCover: boolean;
  hasPdf: boolean;
  pages: number;
  partsCount: number;
  price: number;
  printNotes: string | null;
  printCount: number;
  status: string;
  isFavorite: boolean;
  createdAt: string;
  v: number;
};

export async function getBookRows(where?: SQL): Promise<BookRow[]> {
  const rows = await db
    .select({
      id: books.id,
      title: books.title,
      teacherId: books.teacherId,
      teacherName: teachers.name,
      subjectId: books.subjectId,
      subjectName: subjects.name,
      gradeId: books.gradeId,
      gradeName: grades.name,
      stageId: grades.stageId,
      stageName: stages.name,
      description: books.description,
      coverColor: books.coverColor,
      hasCover: sql<boolean>`${books.coverPath} is not null`,
      hasPdf: sql<boolean>`${books.pdfPath} is not null`,
      pages: books.pages,
      partsCount: sql<number>`(select count(*) from ${bookParts} where ${bookParts.bookId} = ${books.id})`,
      price: books.price,
      printNotes: books.printNotes,
      printCount: books.printCount,
      status: books.status,
      isFavorite: books.isFavorite,
      createdAt: books.createdAt,
      updatedAt: books.updatedAt,
    })
    .from(books)
    .leftJoin(teachers, eq(books.teacherId, teachers.id))
    .leftJoin(subjects, eq(books.subjectId, subjects.id))
    .leftJoin(grades, eq(books.gradeId, grades.id))
    .leftJoin(stages, eq(grades.stageId, stages.id))
    .where(where)
    .orderBy(desc(books.id));
  return rows.map(({ updatedAt, createdAt, ...r }) => ({
    ...r,
    createdAt: new Date(createdAt).toISOString(),
    v: new Date(updatedAt).getTime(),
  }));
}

export type Notice = { kind: "stock" | "late" | "unpaid"; text: string; href: string };

export async function getShellData() {
  const one = async (q: Promise<{ c: number }[]>) => (await q)[0]?.c ?? 0;
  const cnt = sql<number>`count(*)`;
  const [bookCount, partCount, openOrders, basketCount, lowStock, lateOrders, unpaid] = await Promise.all([
    one(db.select({ c: cnt }).from(books)),
    one(db.select({ c: cnt }).from(bookParts)),
    one(db.select({ c: cnt }).from(orders).where(notInArray(orders.status, ["delivered", "cancelled"]))),
    one(db.select({ c: cnt }).from(basketItems)),
    one(db.select({ c: cnt }).from(materials).where(lte(materials.quantity, materials.reorderLevel))),
    one(
      db
        .select({ c: cnt })
        .from(orders)
        .where(and(notInArray(orders.status, ["delivered", "cancelled"]), sql`date(${orders.dueDate}) < date('now', 'localtime')`)),
    ),
    one(db.select({ c: cnt }).from(invoices).where(and(eq(invoices.status, "open"), sql`${invoices.paid} < ${invoices.total}`))),
  ]);
  const notices: Notice[] = [];
  if (lowStock) notices.push({ kind: "stock", text: `${lowStock} صنف وصل لحد إعادة الطلب`, href: "/inventory" });
  if (lateOrders) notices.push({ kind: "late", text: `${lateOrders} طلب متأخر عن موعد التسليم`, href: "/orders" });
  if (unpaid) notices.push({ kind: "unpaid", text: `${unpaid} فاتورة بها مبالغ متبقية`, href: "/sales" });
  return { bookCount, partCount, openOrders, basketCount, notices };
}

export async function logActivity(kind: string, text: string) {
  await db.insert(activities).values({ kind, text });
}

export async function getOptions() {
  const [st, gr, su, te] = await Promise.all([
    db.select().from(stages).orderBy(stages.sortOrder, stages.id),
    db.select().from(grades).orderBy(grades.stageId, grades.sortOrder),
    db.select().from(subjects).orderBy(subjects.name),
    db.select().from(teachers).orderBy(teachers.name),
  ]);
  return { stages: st, grades: gr, subjects: su, teachers: te };
}

export const fmtMoney = (n: number, cur = "ج.م") =>
  `${(Math.round(n * 100) / 100).toLocaleString("ar-EG", { maximumFractionDigits: 2 })} ${cur}`;
