import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { config, dbPath } from "../config";
import * as schema from "./schema";

export type Db = BetterSQLite3Database<typeof schema>;

// Cache on globalThis so Next.js dev hot reloads don't open multiple handles.
const g = globalThis as unknown as { __socialPulseDb?: Db };

export function getDb(): Db {
  if (g.__socialPulseDb) return g.__socialPulseDb;
  fs.mkdirSync(config.dataDir, { recursive: true, mode: 0o700 });
  const sqlite = new Database(dbPath());
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.resolve(process.cwd(), "drizzle") });
  g.__socialPulseDb = db;
  return db;
}
