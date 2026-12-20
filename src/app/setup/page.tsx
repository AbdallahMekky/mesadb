import type { Metadata } from 'next';
import { connection } from 'next/server';
import { AuthShell } from '@/components/auth-shell';
import { hasAnyUser } from '@/lib/accounts';
import { getDbConfigurationIssue } from '@/lib/db';
import { isSessionConfigured } from '@/lib/session';
import { SetupForm } from './setup-form';

export const metadata: Metadata = { title: 'Set up administrator' };

export default async function SetupPage() {
  await connection(); // always evaluated at request time
  let done = false;
  let unavailable: string | null = null;
  const dbConfigurationIssue = getDbConfigurationIssue();

  if (dbConfigurationIssue === 'stable-required') {
    unavailable = 'Production must use a stable Turso database, not a deployment-specific dpl-* branch. Add MESA_TURSO_DATABASE_URL and MESA_TURSO_AUTH_TOKEN in Vercel, pointing to the database that contains your existing users, then redeploy.';
  } else if (dbConfigurationIssue === 'missing') {
    unavailable = 'TURSO_DATABASE_URL is missing. Add the Turso database environment variables to this Vercel project and redeploy.';
  } else if (dbConfigurationIssue === 'not-remote') {
    unavailable = 'TURSO_DATABASE_URL must point to a persistent remote database (libsql:// or https://) in production. Local file databases are temporary on Vercel and lose accounts between deployments.';
  } else {
    try {
      done = await hasAnyUser();
    } catch (error) {
      console.error('Unable to read the administrator setup state from the database.', error);
      unavailable = 'MESA could not read the database. Check the Turso connection and confirm that npm run db:migrate has been run against this database.';
    }
  }
  if (!unavailable && !isSessionConfigured()) {
    unavailable = 'SESSION_SECRET is missing. Add it to this Vercel project and redeploy before signing in.';
  }
  if (!unavailable && !done && !process.env.SETUP_TOKEN) {
    unavailable = 'SETUP_TOKEN is missing. Add it to this Vercel project and redeploy before creating the administrator.';
  }

  return (
    <AuthShell>
      <h1 className="mt-1 mb-1 text-3xl">Administrator setup</h1>
      {unavailable ? (
        <div role="alert" className="mt-4 rounded-lg border border-brand/20 bg-brand-soft p-4 text-brand-ink">
          <h2 className="mb-2 text-lg">Setup unavailable</h2>
          <p>{unavailable}</p>
        </div>
      ) : done ? (
        <p className="text-muted">Setup is complete. <a className="link" href="/login">Sign in</a>.</p>
      ) : (
        <>
          <p className="text-muted">No administrator account was found in the database connected to this deployment. Creates the first admin account and loads the supplier directory snapshot.</p>
          <div role="note" className="mt-4 rounded-lg border border-amber/25 bg-amber-soft p-3.5 text-sm text-amber">
            <p className="font-bold">Already completed setup before?</p>
            <p className="mt-1">Stop here and verify this deployment uses your original persistent Turso database. A code deployment should not erase accounts or require a new SETUP_TOKEN.</p>
          </div>
          <p className="mt-3 text-xs text-muted">For a first-time setup, enter the stable SETUP_TOKEN configured in Vercel Project Settings. Keep the same value across deployments.</p>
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
