import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const standalone = path.join(root, ".next", "standalone");

if (process.platform !== "win32") {
  throw new Error("Preparing the Windows installer must run on a Windows machine or GitHub Actions Windows runner.");
}
if (!fs.existsSync(path.join(standalone, "server.js"))) {
  throw new Error("Next.js standalone output was not found. Run npm run build first.");
}

const copyDirectory = (source, destination) => {
  if (fs.existsSync(source)) fs.cpSync(source, destination, { recursive: true, force: true });
};

copyDirectory(path.join(root, ".next", "static"), path.join(standalone, ".next", "static"));
copyDirectory(path.join(root, "public"), path.join(standalone, "public"));
copyDirectory(path.join(root, "drizzle"), path.join(standalone, "drizzle"));
// The packaged app always receives a writable user-data path from Electron.
// Do not ship developer databases or backup files that output tracing may have copied.
fs.rmSync(path.join(standalone, "MALZAMA-DATA"), { recursive: true, force: true });
// Next emits a trace-only symlink here; electron-builder's Windows archiver cannot package it.
fs.rmSync(path.join(standalone, ".next", "node_modules"), { recursive: true, force: true });

// Ensure the native SQLite addon and its runtime dependencies are in the traced server package.
const runtimeModules = ["better-sqlite3", "node-addon-api"];
for (const name of runtimeModules) {
  const source = path.join(root, "node_modules", name);
  const destination = path.join(standalone, "node_modules", name);
  if (!fs.existsSync(source)) throw new Error(`Required runtime package is missing: ${name}`);
  copyDirectory(source, destination);
}

// The standalone server imports Next.js at runtime; fail here rather than ship a broken installer.
if (!fs.existsSync(path.join(standalone, "node_modules", "next", "package.json"))) {
  throw new Error("Next.js runtime package is missing from the standalone output.");
}

const nodeRuntime = path.join(standalone, "node.exe");
fs.copyFileSync(process.execPath, nodeRuntime);
const sqliteBinary = path.join(standalone, "node_modules", "better-sqlite3", "prebuilds", "win32-x64.node");
if (!fs.existsSync(sqliteBinary)) throw new Error("The Windows x64 SQLite native module was not included.");
if (!fs.existsSync(path.join(standalone, "drizzle", "meta", "_journal.json"))) {
  throw new Error("The SQLite migration journal was not included.");
}
console.log(`Standalone server prepared at ${standalone} using ${process.version}.`);
