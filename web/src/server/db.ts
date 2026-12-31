/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

type Queryable = {
  query: <T>(text: string, params?: unknown[]) => Promise<{ rows: T[] }>;
};

const databaseUrl = () =>
  (process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || "").trim();
const published = () => (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";

const cache = globalThis as unknown as {
  dbPool?: pg.Pool;
  dbLocal?: Promise<PGlite>;
  migrated?: Promise<void>;
};

function migrationsDir(): string {
  return path.join(process.cwd(), "migrations");
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const client = await getClient();
  const result = await client.query<T>(text, params);
  return result.rows;
}

export async function withTransaction<T>(
  fn: (tx: Queryable) => Promise<T>,
): Promise<T> {
  const url = databaseUrl();
  if (url !== "") {
    cache.dbPool ??= new pg.Pool({ connectionString: url, max: 8 });
    const client = await cache.dbPool.connect();
    try {
      await client.query("begin");
      const tx: Queryable = {
        query: async <T>(text: string, params: unknown[] = []) => {
          const result = await client.query(text, params);
          return { rows: result.rows as T[] };
        },
      };
      const result = await fn(tx);
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }
  const db = await startLocal();
  return db.transaction(async (tx) => {
        const wrapped: Queryable = {
          query: async <T>(text: string, params: unknown[] = []) => {
            const result = await tx.query<T>(text, params);
            return { rows: result.rows as T[] };
          },
        };
    return fn(wrapped);
  });
}

async function getClient(): Promise<Queryable> {
  await ensureMigrated();
  const url = databaseUrl();
  if (url !== "") {
    cache.dbPool ??= new pg.Pool({ connectionString: url, max: 8 });
    return {
      query: async <T>(text: string, params: unknown[] = []) => {
        const result = await cache.dbPool!.query(text, params);
        return { rows: result.rows as T[] };
      },
    };
  }
  const db = await startLocal();
  return {
      query: async <T>(text: string, params: unknown[] = []) => {
        const result = await db.query<T>(text, params);
        return { rows: result.rows as T[] };
      },
  };
}

async function ensureMigrated(): Promise<void> {
  cache.migrated ??= runMigrations().catch((error) => {
    cache.migrated = undefined;
    throw error;
  });
  await cache.migrated;
}

async function runMigrations(): Promise<void> {
  const url = databaseUrl();
  const files = (await readdir(migrationsDir()).catch(() => []))
    .filter((file) => file.endsWith(".sql"))
    .sort();
  if (url !== "") {
    const pool = (cache.dbPool ??= new pg.Pool({ connectionString: url, max: 8 }));
    await pool.query(
      "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
    );
    const done = new Set(
      (await pool.query<{ name: string }>("select name from schema_migrations")).rows.map(
        (row) => row.name,
      ),
    );
    for (const file of files.filter((name) => !done.has(name))) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        await client.query(await readFile(path.join(migrationsDir(), file), "utf8"));
        await client.query("insert into schema_migrations (name) values ($1)", [file]);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        client.release();
      }
    }
    return;
  }
  await startLocal();
}

async function startLocal(): Promise<PGlite> {
  const building =
    process.env.npm_lifecycle_event === "build" ||
    process.env.NEXT_PHASE === "phase-production-build";
  if (published() && !building && databaseUrl() === "") {
    throw new Error("DATABASE_URL is not set: declare the database in cursor-app.json and publish again");
  }
  cache.dbLocal ??= (async () => {
    const db = new PGlite(
      process.env.NODE_ENV === "production" || process.env.VITEST ? undefined : ".pglite",
    );
    await db.exec("create table if not exists schema_migrations (name text primary key)");
    const done = new Set(
      (await db.query<{ name: string }>("select name from schema_migrations")).rows.map(
        (row) => row.name,
      ),
    );
    const files = (await readdir(migrationsDir()).catch(() => []))
      .filter((file) => file.endsWith(".sql"))
      .sort();
    for (const file of files.filter((name) => !done.has(name))) {
      await db.transaction(async (tx) => {
        await tx.exec(await readFile(path.join(migrationsDir(), file), "utf8"));
        await tx.query("insert into schema_migrations (name) values ($1)", [file]);
      });
    }
    return db;
  })().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  return cache.dbLocal;
}

export async function migrateForTests(): Promise<void> {
  await ensureMigrated();
}

export async function resetDbForTests(): Promise<void> {
  await ensureMigrated();
  await sql(`
    truncate table
      journal_entries,
      journal_transactions,
      sessions,
      ledger_accounts,
      audit_events,
      rate_limits,
      waitlist_signups,
      users
    restart identity cascade
  `);
}

export async function closeDbForTests(): Promise<void> {
  if (cache.dbPool) {
    await cache.dbPool.end();
    cache.dbPool = undefined;
  }
  if (cache.dbLocal) {
    const db = await cache.dbLocal;
    await db.close();
    cache.dbLocal = undefined;
  }
  cache.migrated = undefined;
}
