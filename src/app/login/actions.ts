'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyLogin } from '@/lib/accounts';
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from '@/lib/session';

export type LoginState = { error?: string };

export async function login(_: LoginState, form: FormData): Promise<LoginState> {
  const result = await verifyLogin(String(form.get('username') || ''), String(form.get('password') || ''));
  if ('error' in result) {
    return { error: result.error === 'locked' ? 'Too many attempts. Wait 15 minutes and try again.' : 'Sign in failed. Check your details and try again.' };
  }
  (await cookies()).set(SESSION_COOKIE, await createSessionToken(result.userId), sessionCookieOptions);
  redirect('/');
}
