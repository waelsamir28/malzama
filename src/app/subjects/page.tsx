import { db } from "@/db";
import { grades, subjects, teachers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { EntityManager } from "@/components/EntityManager";

export default async function SubjectsPage() {
  const [rows, gr, te] = await Promise.all([
    db
      .select({ id: subjects.id, name: subjects.name, gradeId: subjects.gradeId, gradeName: grades.name, teacherId: subjects.teacherId, teacherName: teachers.name })
      .from(subjects)
      .leftJoin(grades, eq(subjects.gradeId, grades.id))
      .leftJoin(teachers, eq(subjects.teacherId, teachers.id))
      .orderBy(subjects.name),
    db.select().from(grades).orderBy(grades.stageId, grades.sortOrder),
    db.select().from(teachers).orderBy(teachers.name),
  ]);
  return (
    <EntityManager
      entity="subjects"
      title="المواد الدراسية"
      subtitle="اربط كل مادة بالصف والمدرس"
      rows={rows}
      columns={[
        { key: "name", label: "المادة" },
        { key: "gradeName", label: "الصف" },
        { key: "teacherName", label: "المدرس" },
      ]}
      options={{
        grades: gr.map((g) => ({ value: g.id, label: g.name })),
        teachers: te.map((t) => ({ value: t.id, label: t.name })),
      }}
    />
  );
}
