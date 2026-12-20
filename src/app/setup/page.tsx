import type { Metadata } from 'next';
import { connection } from 'next/server';
import { AuthShell } from '@/components/auth-shell';
import { hasAnyUser } from '@/lib/accounts';
import { SetupForm } from './setup-form';

export const metadata: Metadata = { title: 'Set up administrator' };

export default async function SetupPage() {
  await connection(); // always evaluated at request time
  const done = await hasAnyUser();
  return (
    <AuthShell>
      <h1 className="mt-1 mb-1 text-3xl">Administrator setup</h1>
      {done ? (
        <p className="text-muted">Setup is complete. <a className="link" href="/login">Sign in</a>.</p>
      ) : (
        <>
          <p className="text-muted">Creates the first admin account and loads the supplier directory snapshot. Requires the SETUP_TOKEN configured on the server.</p>
          {process.env.NODE_ENV === 'development' && (
            <div className="mt-3 rounded-lg bg-teal-soft p-3 text-teal-dark">
              <p>Enter the value of <code>SETUP_TOKEN</code> from your local <code>.env.local</code>. If you change it, restart the dev server.</p>
              <p className="mt-2">Setup also creates a view-only login: username <b>demo</b>, password <b>demo</b>. Use those at sign-in after setup; this account is never created in production.</p>
            </div>
          )}
          <SetupForm />
        </>
      )}
    </AuthShell>
  );
}
