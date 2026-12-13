import { db } from "@/db";
import { books, teachers, orderItems } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { EntityManager } from "@/components/EntityManager";

export default async function TeachersPage() {
  const rows = await db
    .select({
      id: teachers.id,
      name: teachers.name,
      phone: teachers.phone,
      specialty: teachers.specialty,
      notes: teachers.notes,
      booksCount: sql<number>`(select count(*)::int from ${books} where ${books.teacherId} = ${teachers.id})`,
      printCount: sql<number>`(select coalesce(sum(${books.printCount}),0)::int from ${books} where ${books.teacherId} = ${teachers.id})`,
      ordersCount: sql<number>`(select count(distinct ${orderItems.orderId})::int from ${orderItems} where ${orderItems.teacherName} = ${teachers.name})`,
    })
    .from(teachers)
    .orderBy(teachers.name);
  return (
    <EntityManager
      entity="teachers"
      title="المدرسون"
      subtitle="بيانات المدرسين وإحصائيات كتبهم وطباعتهم وطلباتهم"
      rows={rows}
      columns={[
        { key: "name", label: "الاسم" },
        { key: "specialty", label: "المادة" },
        { key: "phone", label: "الهاتف" },
        { key: "booksCount", label: "الكتب" },
        { key: "printCount", label: "مرات الطباعة" },
        { key: "ordersCount", label: "الطلبات" },
      ]}
    />
  );
}
