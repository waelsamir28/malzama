import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import fs from "node:fs";
import path from "node:path";

const dataDir = process.env.MALZAMA_DATA_DIR || path.join(process.cwd(), "MALZAMA-DATA");
export const databasePath = process.env.MALZAMA_DB_PATH || path.join(dataDir, "malzama.sqlite");
fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const globalForDb = globalThis as typeof globalThis & {
  __malzamaSqlite?: Database.Database;
};

export const sqlite =
  globalForDb.__malzamaSqlite ??
  new Database(databasePath, {
    timeout: 5_000,
  });

sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");
sqlite.pragma("busy_timeout = 5000");

if (process.env.NODE_ENV !== "production") {
  globalForDb.__malzamaSqlite = sqlite;
}

export const db = drizzle(sqlite);

// Migrations are shipped next to the standalone Next.js server in the Windows installer.
const migrationsFolder = path.join(process.cwd(), "drizzle");
if (!fs.existsSync(path.join(migrationsFolder, "meta", "_journal.json"))) {
  throw new Error(`MALZAMA database migrations were not found: ${migrationsFolder}`);
}
migrate(db, { migrationsFolder });
