import type { Metadata } from 'next';
import { PageHeading } from '@/components/ui';
import { PasswordForm } from './password-form';

export const metadata: Metadata = { title: 'Change password' };

export default function PasswordPage() {
  return (
    <div>
      <PageHeading kicker="Your account" title="Change password">Choose a password of at least 14 characters.</PageHeading>
      <section className="card mt-9"><PasswordForm /></section>
    </div>
  );
}
