import type { Metadata } from 'next';
import { PageHeading } from '@/components/ui';
import { requireActor } from '@/lib/session';
import { AccountForm } from './account-form';

export const metadata: Metadata = { title: 'Accounts' };

export default async function AccountsPage() {
  const actor = await requireActor();
  if (actor.role !== 'admin') return <PageHeading kicker="Access" title="Accounts">Only administrators can manage MESA accounts.</PageHeading>;
  return (
    <div>
      <PageHeading kicker="Administration" title="MESA accounts">
        Create separate usernames for editors and view-only users. Copy each temporary password immediately and share it privately.
      </PageHeading>
      <section className="card mt-9">
        <h2 className="mb-4">Create account</h2>
        <AccountForm />
      </section>
    </div>
  );
}
