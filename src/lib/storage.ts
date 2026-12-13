import path from "node:path";
import fs from "node:fs";

// مجلد بيانات مستقل عن قاعدة البيانات: لا تُخزَّن ملفات PDF داخل القاعدة
export const DATA_DIR = process.env.MALZAMA_DATA_DIR || path.join(process.cwd(), "MALZAMA-DATA");

export const DIRS = {
  originals: path.join(DATA_DIR, "Documents", "Originals"),
  parts: path.join(DATA_DIR, "Documents", "Parts"),
  covers: path.join(DATA_DIR, "Documents", "Covers"),
  versions: path.join(DATA_DIR, "Documents", "Versions"),
  thumbsBooks: path.join(DATA_DIR, "Thumbnails", "Books"),
  backupsDaily: path.join(DATA_DIR, "Backups", "Daily"),
  backupsManual: path.join(DATA_DIR, "Backups", "Manual"),
  temp: path.join(DATA_DIR, "Temp"),
  logs: path.join(DATA_DIR, "Logs"),
  exports: path.join(DATA_DIR, "Exports"),
};

export function ensureDirs() {
  for (const d of Object.values(DIRS)) fs.mkdirSync(d, { recursive: true });
}

export function resolveInData(rel: string) {
  const full = path.resolve(/*turbopackIgnore: true*/ DATA_DIR, rel);
  if (!full.startsWith(path.resolve(/*turbopackIgnore: true*/ DATA_DIR))) throw new Error("مسار غير مسموح");
  return full;
}
