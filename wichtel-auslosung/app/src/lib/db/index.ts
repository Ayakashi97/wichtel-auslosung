import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { env } from '../env';
import * as schema from './schema';

export type DB = BetterSQLite3Database<typeof schema>;

const g = globalThis as unknown as { __wichtelDb?: DB };

/** Lazy, damit `next build` ohne /data auskommt. Migriert beim ersten Zugriff (auch nach Add-on-Updates). */
export function db(): DB {
  if (!g.__wichtelDb) {
    const file = env().database_path;
    fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(path.resolve(file)), { recursive: true });
    const sqlite = new Database(/*turbopackIgnore: true*/ file);
    sqlite.pragma('journal_mode = WAL');
    sqlite.pragma('foreign_keys = ON');
    const instance = drizzle(sqlite, { schema });
    migrate(instance, { migrationsFolder: path.join(process.cwd(), 'drizzle') });
    g.__wichtelDb = instance;
  }
  return g.__wichtelDb;
}

export * as t from './schema';
