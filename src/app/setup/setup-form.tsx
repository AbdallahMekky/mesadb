'use client';

import { useActionState } from 'react';
import { setup, type SetupState } from './actions';

export function SetupForm() {
  const [state, action, pending] = useActionState<SetupState, FormData>(setup, {});
  return (
    <form action={action} className="mt-2 space-y-4">
      {state.error && <p role="alert" className="text-brand-dark">{state.error}</p>}
      <label className="block">One-time setup code<input name="code" type="password" required className="field" /></label>
      <label className="block">Admin username<input name="username" required defaultValue="omar.azmy" className="field" /></label>
      <label className="block">Admin email<input name="email" type="email" defaultValue="omar.azmy@mesa-risk.com" className="field" /></label>
      <label className="block">New password<input name="password" type="password" minLength={14} required autoComplete="new-password" className="field" /></label>
      <button disabled={pending} className="btn w-full bg-navy-900 hover:bg-navy-800">{pending ? 'Setting up…' : 'Create administrator'}</button>
    </form>
  );
}
