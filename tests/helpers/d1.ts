import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { DatabaseSync } from 'node:sqlite';

// Vite does not know node:sqlite yet, so it is loaded through Node itself.
const sqlite = createRequire(import.meta.url)('node:sqlite') as { DatabaseSync: typeof DatabaseSync };

/** An in-memory database with the real migrations and the small part of the D1 API the Worker uses. */
export function createTestDb() {
  const db = new sqlite.DatabaseSync(':memory:');
  const dir = new URL('../../migrations/', import.meta.url);
  for (const file of readdirSync(dir).sort()) db.exec(readFileSync(new URL(file, dir), 'utf8'));

  const prepare = (sql: string, args: unknown[] = []) => {
    const values = args as Array<string | number | null>;
    return {
      bind: (...next: unknown[]) => prepare(sql, next),
      first: async () => db.prepare(sql).get(...values) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...values) }),
      run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
    };
  };
  const DB = {
    prepare: (sql: string) => prepare(sql),
    batch: async (statements: Array<ReturnType<typeof prepare>>) => {
      const out = [];
      for (const s of statements) out.push(await s.run());
      return out;
    },
  } as unknown as D1Database;

  const addUser = (id: string, fields: Partial<{ name: string; role: string; status: string; chat: string | null }> = {}) =>
    db
      .prepare(
        `INSERT INTO users (id, email, name, password_hash, role, status, plan_tier, telegram_chat_id, created_at, updated_at)
         VALUES (?, ?, ?, 'x', ?, ?, 'family_free', ?, '2026-12-01', '2026-12-01')`,
      )
      .run(
        id,
        `${id}@example.com`,
        fields.name ?? id,
        fields.role ?? 'family',
        fields.status ?? 'approved',
        fields.chat ?? null,
      );

  return { DB, sql: db, addUser };
}
