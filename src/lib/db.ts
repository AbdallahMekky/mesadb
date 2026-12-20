import { createClient, type Client, type InArgs, type InStatement, type ResultSet } from '@libsql/client';

/**
 * Thin libSQL (Turso) wrapper. The SQL dialect is SQLite, so every query from
 * the original D1 worker runs unchanged.
 */
let client: Client | undefined;

export function isDbConfigured() {
  return Boolean(process.env.TURSO_DATABASE_URL);
}

export function db(): Client {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url) throw new Error('TURSO_DATABASE_URL is not configured');
    client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN || undefined });
  }
  return client;
}

export type Row = Record<string, unknown>;

function toObjects<T>(rs: ResultSet): T[] {
  return rs.rows.map(row => Object.fromEntries(rs.columns.map((c, i) => [c, row[i]])) as T);
}

export async function all<T = Row>(sql: string, args: InArgs = []): Promise<T[]> {
  return toObjects<T>(await db().execute({ sql, args }));
}

export async function first<T = Row>(sql: string, args: InArgs = []): Promise<T | null> {
  return (await all<T>(sql, args))[0] ?? null;
}

export async function run(sql: string, args: InArgs = []) {
  const rs = await db().execute({ sql, args });
  return { changes: rs.rowsAffected, lastInsertRowid: rs.lastInsertRowid === undefined ? null : Number(rs.lastInsertRowid) };
}

/** Executes statements in a single round trip, atomically. */
export async function batch(statements: InStatement[]) {
  if (statements.length) await db().batch(statements, 'write');
}
