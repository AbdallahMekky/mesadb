import type { Metadata } from 'next';
import { connection } from 'next/server';
import { ButtonLink, PageHeading, Stat } from '@/components/ui';
import { countryName, docsFor } from '@/lib/format';
import { supplierData } from '@/lib/suppliers';

export const metadata: Metadata = { title: 'Compliance' };

const REQUIRED: [string, RegExp][] = [
  ['Onboarding form', /onboard|vendor form|supplier form/i],
  ['Service agreement', /service agreement|msa|contract/i],
  ['Insurance', /insur|liability policy/i],
  ['Licence or registration', /licen[cs]e|trade licen[cs]e|commercial registration/i],
];

function Flag({ tone, children }: { tone: 'warn' | 'expired' | 'ok'; children: React.ReactNode }) {
  const styles = { warn: 'bg-amber-soft text-amber', expired: 'bg-brand-soft text-[#9b1830]', ok: 'bg-teal-soft text-teal-dark' }[tone];
  return <span className={`inline-block rounded-full px-2.5 py-1 text-sm font-bold ${styles}`}>{children}</span>;
}

export default async function CompliancePage() {
  await connection(); // evaluated per request: flags depend on today's date
  const data = await supplierData();
  const now = new Date();
  const soon = new Date(now.getTime() + 90 * 86_400_000);
  const remindersConfigured = Boolean(
    process.env.RESEND_API_KEY &&
    process.env.COMPLIANCE_FROM_EMAIL &&
    process.env.COMPLIANCE_NOTIFY_EMAIL &&
    process.env.CRON_SECRET,
  );
  const end = (d: string) => new Date(d + 'T23:59:59Z');
  let missing = 0, expired = 0, upcoming = 0;

  const rows = data.suppliers.map(s => {
    const docs = docsFor(data, s);
    const absent = REQUIRED.filter(([, re]) => !docs.some(d => re.test(d.name)));
    const past = docs.filter(d => d.expiry_date && end(d.expiry_date) < now);
    const due = docs.filter(d => d.expiry_date && end(d.expiry_date) >= now && end(d.expiry_date) <= soon);
    const unknown = docs.filter(d => !d.expiry_date).length;
    missing += absent.length; expired += past.length; upcoming += due.length;
    return { s, docs, absent, past, due, unknown };
  });

  return (
    <div>
      <PageHeading kicker="Document review" title="Supplier compliance">
        Record expiry dates from the source documents in each supplier profile. The daily email digest includes reminders at 90, 60, 30 and 10 days, with a ready-to-review renewal email for each supplier.
      </PageHeading>
      <p className={`mt-4 text-sm ${remindersConfigured ? 'text-teal-dark' : 'text-amber'}`}>
        Email reminders {remindersConfigured ? `are configured for ${process.env.COMPLIANCE_NOTIFY_EMAIL}.` : 'are not configured; set up Resend and the reminder environment variables before relying on notifications.'}
      </p>
      <section className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat value={data.suppliers.length} label="Suppliers" />
        <Stat value={missing} label="Missing document flags" />
        <Stat value={expired} label="Expired documents" />
        <Stat value={upcoming} label="Upcoming expiries (90 days)" />
      </section>
      <p className="mt-4 text-sm text-muted">
        Document dates are not extracted from the linked files automatically. Missing means no matching file name is linked; it does not prove the supplier lacks a document. Documents without a recorded expiry date are counted separately and cannot trigger renewal reminders.
      </p>
      <section className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(({ s, docs, absent, past, due, unknown }) => (
          <article key={s.id} className="card">
            <h3>{s.name}</h3>
            <p className="text-sm text-muted">{countryName(s.country)} · {s.service}</p>
            <div className="my-3.5 flex flex-wrap gap-2">
              {absent.map(([label]) => <Flag key={label} tone="warn">No linked {label}</Flag>)}
              {past.map((d, i) => <Flag key={'p' + i} tone="expired">Expired: {d.name} ({d.expiry_date})</Flag>)}
              {due.map((d, i) => <Flag key={'d' + i} tone="warn">Due soon: {d.name} ({d.expiry_date})</Flag>)}
              {!absent.length && !past.length && !due.length && <Flag tone="ok">No missing or expired flags</Flag>}
            </div>
            <p className="text-sm text-muted">{unknown} of {docs.length} linked documents have no recorded expiry date.</p>
            <ButtonLink href={`/countries/${encodeURIComponent(s.country)}`} variant="secondary" className="mt-3">Review supplier</ButtonLink>
          </article>
        ))}
      </section>
    </div>
  );
}
