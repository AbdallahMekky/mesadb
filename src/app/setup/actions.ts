'use server';

import { redirect } from 'next/navigation';
import { createFirstAdmin } from '@/lib/accounts';

export type SetupState = { error?: string };

export async function setup(_: SetupState, form: FormData): Promise<SetupState> {
  const result = await createFirstAdmin({
    code: String(form.get('code') || ''),
    username: String(form.get('username') || ''),
    email: String(form.get('email') || ''),
    password: String(form.get('password') || ''),
  });
  if ('error' in result) return { error: result.error };
  redirect('/login');
}
