import { db } from "@/db";
import { stages, grades } from "@/db/schema";
import { sql, eq } from "drizzle-orm";
import { EntityManager } from "@/components/EntityManager";

export default async function StagesPage() {
  const rows = await db
    .select({ id: stages.id, name: stages.name, sortOrder: stages.sortOrder, gradesCount: sql<number>`count(${grades.id})::int` })
    .from(stages)
    .leftJoin(grades, eq(grades.stageId, stages.id))
    .groupBy(stages.id)
    .orderBy(stages.sortOrder, stages.id);
  return (
    <EntityManager
      entity="stages"
      title="المراحل التعليمية"
      subtitle="ابتدائي، إعدادي، ثانوي أو أي مراحل أخرى تضيفها"
      rows={rows}
      columns={[
        { key: "name", label: "المرحلة" },
        { key: "gradesCount", label: "عدد الصفوف" },
        { key: "sortOrder", label: "الترتيب" },
      ]}
    />
  );
}
