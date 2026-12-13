import { db } from "@/db";
import { stages, grades } from "@/db/schema";
import { eq } from "drizzle-orm";
import { EntityManager } from "@/components/EntityManager";

export default async function GradesPage() {
  const [rows, st] = await Promise.all([
    db
      .select({ id: grades.id, name: grades.name, stageId: grades.stageId, stageName: stages.name, sortOrder: grades.sortOrder })
      .from(grades)
      .leftJoin(stages, eq(grades.stageId, stages.id))
      .orderBy(stages.sortOrder, grades.sortOrder),
    db.select().from(stages).orderBy(stages.sortOrder),
  ]);
  return (
    <EntityManager
      entity="grades"
      title="الصفوف الدراسية"
      subtitle="اربط كل صف بمرحلته التعليمية"
      rows={rows}
      columns={[
        { key: "name", label: "الصف" },
        { key: "stageName", label: "المرحلة" },
        { key: "sortOrder", label: "الترتيب" },
      ]}
      options={{ stages: st.map((s) => ({ value: s.id, label: s.name })) }}
    />
  );
}
