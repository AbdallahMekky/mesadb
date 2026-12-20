'use client';

import { useActionState } from 'react';
import { login, type LoginState } from './actions';

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="mt-2">
      {state.error && <p role="alert" className="text-brand-dark">{state.error}</p>}
      <label htmlFor="username" className="mt-5 block">Username or email</label>
      <input id="username" name="username" autoComplete="username" required className="field" />
      <label htmlFor="password" className="mt-5 block">Password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
      <button disabled={pending} className="btn mt-6 w-full bg-navy-900 hover:bg-navy-800">
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
