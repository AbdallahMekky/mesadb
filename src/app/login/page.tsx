import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth-shell';
import { getActor } from '@/lib/session';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage() {
  if (await getActor()) redirect('/');
  return (
    <AuthShell>
      <h1 className="mt-1 mb-1 text-3xl">Supplier Desk</h1>
      <p className="text-muted">Sign in with your MESA account.</p>
      <LoginForm />
    </AuthShell>
  );
}
