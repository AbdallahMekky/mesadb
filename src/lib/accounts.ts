import { first, run } from './db';
import { hashPassword, randomToken, safeEqual } from './crypto';
import type { Actor } from './session';
import { importData } from './suppliers';
import initialData from '@/data/vendor-docs-snapshot.json';

const FAKE_SALT = 'uQPMU2vC1AoQxHA8CjIemw';
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;
export const MIN_PASSWORD_LENGTH = 14;

type UserRow = { id: string; username: string; email: string | null; role: string; salt: string; password_hash: string };

/** Verifies credentials with rate limiting. Returns the user id or a failure reason. */
export async function verifyLogin(username: string, password: string): Promise<{ userId: string } | { error: 'invalid' | 'locked' }> {
  const normalized = username.trim().toLowerCase();
  const recent = await first<{ n: number }>('SELECT COUNT(*) AS n FROM login_attempts WHERE username = ? AND attempted_at > ?', [normalized, Date.now() - LOCKOUT_WINDOW_MS]);
  if ((recent?.n ?? 0) >= MAX_ATTEMPTS) return { error: 'locked' };
  const row = await first<UserRow>('SELECT * FROM users WHERE (username = ? OR lower(email) = ?) AND active = 1', [normalized, normalized]);
  // Always hash, even for unknown users, so response timing does not reveal valid usernames.
  const candidate = await hashPassword(password, row?.salt || FAKE_SALT);
  if (!row || !safeEqual(candidate, row.password_hash)) {
    await run('INSERT INTO login_attempts (username,attempted_at) VALUES (?,?)', [normalized, Date.now()]);
    return { error: 'invalid' };
  }
  await run('DELETE FROM login_attempts WHERE username = ?', [normalized]);
  return { userId: row.id };
}

export async function hasAnyUser() {
  return Boolean(await first('SELECT id FROM users LIMIT 1'));
}

/** One-time bootstrap: creates the first admin and seeds the supplier directory. */
export async function createFirstAdmin(input: { code: string; username: string; email: string; password: string }) {
  if (await hasAnyUser()) return { error: 'Setup is already complete.' };
  const token = process.env.SETUP_TOKEN;
  const username = input.username.trim().toLowerCase();
  if (!token) {
    return { error: process.env.NODE_ENV === 'development' ? 'SETUP_TOKEN is missing from .env.local. Add it and restart the dev server.' : 'Invalid setup details.' };
  }
  if (!safeEqual(input.code, token)) {
    return { error: process.env.NODE_ENV === 'development' ? 'The one-time code must match SETUP_TOKEN in .env.local. demo/demo is for signing in after setup.' : 'Invalid setup details.' };
  }
  if (!/^[a-z][a-z0-9._-]{2,39}$/.test(username)) return { error: 'Choose a username of 3–40 letters, numbers, dots, dashes or underscores.' };
  if (process.env.NODE_ENV === 'development' && username === 'demo') return { error: 'The username "demo" is reserved for the local test account.' };
  if (input.password.length < MIN_PASSWORD_LENGTH) return { error: `Use a password of at least ${MIN_PASSWORD_LENGTH} characters.` };
  const salt = randomToken();
  await run('INSERT INTO users (id,username,email,role,salt,password_hash,active) VALUES (?,?,?,?,?,?,1)', [
    crypto.randomUUID(), username, input.email.trim(), 'admin', salt, await hashPassword(input.password, salt),
  ]);
  await importData(initialData);
  if (process.env.NODE_ENV === 'development') {
    const demoSalt = randomToken();
    await run('INSERT INTO users (id,username,email,role,salt,password_hash,active) VALUES (?,?,?,?,?,?,1)', [
      crypto.randomUUID(), 'demo', '', 'viewer', demoSalt, await hashPassword('demo', demoSalt),
    ]);
  }
  return { ok: true as const };
}

export async function createAccount(body: { username?: unknown; email?: unknown; role?: unknown }) {
  const username = String(body.username || '').trim().toLowerCase();
  if (!/^[a-z][a-z0-9._-]{2,39}$/.test(username) || !['editor', 'viewer'].includes(String(body.role)))
    return { status: 400, body: { error: 'Invalid account' } };
  if (await first('SELECT id FROM users WHERE username = ?', [username])) return { status: 409, body: { error: 'That username is already taken' } };
  const salt = randomToken();
  const temporary = randomToken();
  await run('INSERT INTO users (id,username,email,role,salt,password_hash,active) VALUES (?,?,?,?,?,?,1)', [
    crypto.randomUUID(), username, String(body.email || ''), String(body.role), salt, await hashPassword(temporary, salt),
  ]);
  return { status: 201, body: { username, temporary_password: temporary } };
}

export async function changePassword(actor: Actor, body: { old_password?: unknown; new_password?: unknown }) {
  if (typeof body.old_password !== 'string' || typeof body.new_password !== 'string' || body.new_password.length < MIN_PASSWORD_LENGTH)
    return { status: 400, body: { error: `Use a password of at least ${MIN_PASSWORD_LENGTH} characters` } };
  const row = await first<UserRow>('SELECT salt,password_hash FROM users WHERE id = ?', [actor.id]);
  if (!row || !safeEqual(await hashPassword(body.old_password, row.salt), row.password_hash))
    return { status: 403, body: { error: 'Current password is incorrect' } };
  const salt = randomToken();
  await run('UPDATE users SET salt = ?, password_hash = ? WHERE id = ?', [salt, await hashPassword(body.new_password, salt), actor.id]);
  return { status: 200, body: { ok: true } };
}
