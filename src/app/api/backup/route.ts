import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { db, pool } from "@/db";
import { BACKUP_TABLES } from "@/db/schema";
import { DIRS, ensureDirs } from "@/lib/storage";
import { logActivity } from "@/lib/data";

export const dynamic = "force-dynamic";

const FORMAT = "malzama-backup-v1";

export async function GET(req: Request) {
  const save = new URL(req.url).searchParams.get("save") === "1";
  const data: Record<string, unknown[]> = {};
  for (const t of BACKUP_TABLES) {
    const res = await pool.query(`select * from "${t}"`);
    data[t] = res.rows;
  }
  const payload = JSON.stringify({ format: FORMAT, createdAt: new Date().toISOString(), tables: data });
  const name = `MALZAMA-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  if (save) {
    try {
      ensureDirs();
      fs.writeFileSync(path.join(DIRS.backupsManual, name), payload);
    } catch (e) {
      console.error("backup save failed", e);
    }
  }
  await logActivity("info", "إنشاء نسخة احتياطية");
  return new Response(payload, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
    },
  });
}

// استعادة نسخة: تحقق كامل ثم استبدال داخل Transaction واحدة (تُلغى كلها عند أي خطأ)
export async function POST(req: Request) {
  let parsed: { format?: string; tables?: Record<string, unknown[]> };
  try {
    parsed = JSON.parse(await req.text());
  } catch {
    return Response.json({ ok: false, error: "ملف النسخة الاحتياطية تالف" }, { status: 422 });
  }
  if (parsed.format !== FORMAT || !parsed.tables) return Response.json({ ok: false, error: "هذا الملف ليس نسخة MALZAMA صالحة" }, { status: 422 });
  for (const t of BACKUP_TABLES) if (!Array.isArray(parsed.tables[t])) return Response.json({ ok: false, error: `النسخة ناقصة: الجدول ${t} غير موجود` }, { status: 422 });

  // نسخة أمان قبل الاستبدال
  try {
    ensureDirs();
    const safety: Record<string, unknown[]> = {};
    for (const t of BACKUP_TABLES) safety[t] = (await pool.query(`select * from "${t}"`)).rows;
    fs.writeFileSync(
      path.join(DIRS.backupsManual, `pre-restore-${Date.now()}.json`),
      JSON.stringify({ format: FORMAT, createdAt: new Date().toISOString(), tables: safety }),
    );
  } catch (e) {
    console.error("pre-restore backup failed", e);
  }

  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query(`truncate ${BACKUP_TABLES.map((t) => `"${t}"`).join(", ")} restart identity cascade`);
    for (const t of BACKUP_TABLES) {
      const rows = parsed.tables[t];
      if (rows.length) await client.query(`insert into "${t}" select * from json_populate_recordset(null::"${t}", $1::json)`, [JSON.stringify(rows)]);
      if (t !== "settings") await client.query(`select setval(pg_get_serial_sequence('"${t}"','id'), greatest((select coalesce(max(id),1) from "${t}"),1), (select count(*) > 0 from "${t}"))`);
    }
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    console.error("restore failed", e);
    return Response.json({ ok: false, error: "فشلت الاستعادة وتم التراجع عن كل التغييرات. بياناتك الحالية سليمة" }, { status: 500 });
  } finally {
    client.release();
  }
  await db.execute(sql`select 1`);
  await logActivity("warn", "تمت استعادة نسخة احتياطية");
  return Response.json({ ok: true });
}
