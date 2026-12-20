import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { first } from './db';
import { safeEqual, sign } from './crypto';

export type Role = 'admin' | 'editor' | 'viewer';
export type Actor = { id: string; username: string; role: Role };

export const SESSION_COOKIE = 'mesa_session';
export const SESSION_TTL_SECONDS = 8 * 3600;

export const canEdit = (actor: Pick<Actor, 'role'>) => actor.role === 'admin' || actor.role === 'editor';

export function isSessionConfigured() {
  return Boolean(process.env.SESSION_SECRET);
}

export async function createSessionToken(userId: string) {
  const expires = Date.now() + SESSION_TTL_SECONDS * 1000;
  const payload = `${userId}.${expires}`;
  return `${payload}.${await sign(payload, process.env.SESSION_SECRET!)}`;
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: SESSION_TTL_SECONDS,
};

async function actorFromToken(value: string | undefined): Promise<Actor | null> {
  const secret = process.env.SESSION_SECRET;
  if (!value || !secret) return null;
  const [id, expires, sig] = value.split('.');
  if (!id || !expires || !sig || Number(expires) < Date.now()) return null;
  if (!safeEqual(sig, await sign(`${id}.${expires}`, secret))) return null;
  return first<Actor>('SELECT id, username, role FROM users WHERE id = ? AND active = 1', [id]);
}

/** For route handlers: read the session straight from the request. */
export function actorFromRequest(request: Request) {
  const value = request.headers.get('cookie')?.match(/(?:^|;\s*)mesa_session=([^;]+)/)?.[1];
  return actorFromToken(value);
}

/** For server components and server actions. */
export async function getActor() {
  return actorFromToken((await cookies()).get(SESSION_COOKIE)?.value);
}

/** For pages: redirect to the sign-in screen when there is no valid session. */
export async function requireActor(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect('/login');
  return actor;
}
