import fs from "node:fs";
import path from "node:path";
import { sqlite } from "@/db";
import { BACKUP_TABLES } from "@/db/schema";
import { DIRS, ensureDirs } from "@/lib/storage";
import { logActivity } from "@/lib/data";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const FORMAT = "malzama-backup-v1";
type BackupRow = Record<string, unknown>;
type ParsedBackup = { format?: string; tables?: Record<string, unknown> };

function readTables(): Record<string, unknown[]> {
  const tables: Record<string, unknown[]> = {};
  for (const table of BACKUP_TABLES) {
    tables[table] = sqlite.prepare(`select * from "${table}"`).all();
  }
  return tables;
}

function validateTables(tables: Record<string, unknown>) {
  for (const table of BACKUP_TABLES) {
    const rows = tables[table];
    if (!Array.isArray(rows)) return `النسخة ناقصة: الجدول ${table} غير موجود`;

    const allowedColumns = new Set(
      (sqlite.pragma(`table_info("${table}")`) as { name: string }[]).map((column) => column.name),
    );
    for (const row of rows) {
      if (!row || typeof row !== "object" || Array.isArray(row)) return `بيانات غير صحيحة في الجدول ${table}`;
      const unknownColumn = Object.keys(row).find((column) => !allowedColumns.has(column));
      if (unknownColumn) return `النسخة تحتوي على عمود غير معروف في ${table}: ${unknownColumn}`;
    }
  }
  return null;
}

function restoreTables(tables: Record<string, unknown[]>) {
  const apply = sqlite.transaction(() => {
    // احذف التابع قبل الأصل حتى تظل قيود العلاقات سليمة.
    for (const table of [...BACKUP_TABLES].reverse()) {
      sqlite.prepare(`delete from "${table}"`).run();
      if (table !== "settings") sqlite.prepare("delete from sqlite_sequence where name = ?").run(table);
    }

    for (const table of BACKUP_TABLES) {
      const rows = tables[table] as BackupRow[];
      for (const row of rows) {
        const columns = Object.keys(row);
        if (!columns.length) continue;
        const quotedColumns = columns.map((column) => `"${column}"`).join(", ");
        const placeholders = columns.map(() => "?").join(", ");
        const insert = sqlite.prepare(`insert into "${table}" (${quotedColumns}) values (${placeholders})`);
        const values = columns.map((column) => {
          const value = row[column];
          return typeof value === "boolean" ? Number(value) : value;
        });
        insert.run(...values);
      }
    }
  });
  apply();
}

export async function GET(req: Request) {
  const save = new URL(req.url).searchParams.get("save") === "1";
  const payload = JSON.stringify({ format: FORMAT, createdAt: new Date().toISOString(), tables: readTables() });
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

// استعادة نسخة: نتحقق من كل الصفوف والأعمدة قبل الاستبدال، ثم ننفذ العملية كوحدة واحدة.
export async function POST(req: Request) {
  let parsed: ParsedBackup;
  try {
    parsed = JSON.parse(await req.text()) as ParsedBackup;
  } catch {
    return Response.json({ ok: false, error: "ملف النسخة الاحتياطية تالف" }, { status: 422 });
  }
  if (parsed.format !== FORMAT || !parsed.tables) {
    return Response.json({ ok: false, error: "هذا الملف ليس نسخة MALZAMA صالحة" }, { status: 422 });
  }
  const validationError = validateTables(parsed.tables);
  if (validationError) return Response.json({ ok: false, error: validationError }, { status: 422 });

  // نسخة أمان قبل الاستبدال.
  try {
    ensureDirs();
    fs.writeFileSync(
      path.join(DIRS.backupsManual, `pre-restore-${Date.now()}.json`),
      JSON.stringify({ format: FORMAT, createdAt: new Date().toISOString(), tables: readTables() }),
    );
  } catch (e) {
    console.error("pre-restore backup failed", e);
  }

  try {
    restoreTables(parsed.tables as Record<string, unknown[]>);
  } catch (e) {
    console.error("restore failed", e);
    return Response.json({ ok: false, error: "فشلت الاستعادة وتم التراجع عن كل التغييرات. بياناتك الحالية سليمة" }, { status: 500 });
  }

  await logActivity("warn", "تمت استعادة نسخة احتياطية");
  return Response.json({ ok: true });
}
