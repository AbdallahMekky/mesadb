// Applies db/migrations/*.sql in order and records them in _migrations.
// Usage:  npm run db:migrate              apply pending migrations
//         npm run db:migrate -- --baseline  mark all as applied (after importing an existing dump)
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@libsql/client';

const url = process.env.MESA_TURSO_DATABASE_URL || process.env.TURSO_DATABASE_URL;
const authToken = process.env.MESA_TURSO_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN;
if (!url) {
  console.error('MESA_TURSO_DATABASE_URL or TURSO_DATABASE_URL is not set. Copy .env.example to .env.local or run `vercel env pull .env.local`.');
  process.exit(1);
}
const db = createClient({ url, authToken: authToken || undefined });
const baseline = process.argv.includes('--baseline');
const dir = resolve(import.meta.dirname, '..', 'db', 'migrations');

await db.execute('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
const done = new Set((await db.execute('SELECT name FROM _migrations')).rows.map(r => String(r.name)));
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();

let applied = 0;
for (const file of files) {
  if (done.has(file)) continue;
  if (!baseline) {
    const sql = readFileSync(resolve(dir, file), 'utf8').replaceAll('--> statement-breakpoint', '');
    await db.executeMultiple(sql);
  }
  await db.execute({ sql: 'INSERT INTO _migrations (name, applied_at) VALUES (?, ?)', args: [file, new Date().toISOString()] });
  console.log(`${baseline ? 'baselined' : 'applied'}  ${file}`);
  applied++;
}
console.log(applied ? `Done: ${applied} migration(s).` : 'Database is up to date.');
db.close();
