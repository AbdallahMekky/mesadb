import Link from 'next/link';
import { countryName, flatten, clean } from '@/lib/format';
import type { Feedback, Supplier, SupplierDocument } from '@/lib/types';
import { ButtonLink, ExternalLink } from './ui';
import { LocalTime } from './local-time';
import { SupplierContactEditor } from './supplier-contact-editor';
import { DocumentExpiryEditor } from './document-expiry-editor';

export function SupplierFacts({ supplier: s }: { supplier: Supplier }) {
  const facts = s.facts && typeof s.facts === 'object' ? s.facts : {};
  const values = ([['Service', s.service], ['Country', countryName(s.country)], ...Object.entries(facts), ['Rate summary', s.rate_summary], ['Notes', s.notes]] as [string, unknown][])
    .filter(([, v]) => clean(flatten(v)));
  if (!values.length) return null;
  return (
    <dl className="my-4 grid grid-cols-1 gap-x-5 gap-y-2 md:grid-cols-2">
      {values.map(([key, value]) => (
        <div key={key} className="border-t border-line-soft pt-2 break-words">
          <dt className="mb-0.5 text-xs font-bold tracking-[0.05em] text-muted uppercase">{key}</dt>
          <dd>{flatten(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function SupplierFeedback({ rows }: { rows: Feedback[] }) {
  if (!rows.length)
    return (
      <section className="mt-8">
        <h3 className="mb-2">Operation feedback (0)</h3>
        <p className="text-sm text-muted">No operation feedback has been recorded for this supplier.</p>
      </section>
    );
  const average = rows.reduce((sum, f) => sum + Number(f.overall_rating || 0), 0) / rows.length;
  return (
    <section className="mt-8">
      <h3 className="mb-2">Operation feedback ({rows.length})</h3>
      <p className="text-lg tracking-[0.08em] text-brand">★ {average.toFixed(1)} / 5 average · {rows.length} {rows.length === 1 ? 'review' : 'reviews'}</p>
      {rows.slice(0, 3).map(f => (
        <div key={f.id} className="mt-3 border-t border-line-soft pt-2 break-words">
          <b className="mb-0.5 block text-xs tracking-[0.05em] text-muted uppercase">
            <LocalTime iso={f.created_at} mode="date" /> · {f.service_used} · {f.country}
          </b>
          <span>{f.overall_rating} / 5 stars · {f.client_name} · {f.task_reference}</span>
          {([['Driver', f.driver_feedback], ['Cars', f.cars_feedback], ['CPO', f.cpo_feedback], ['Management communication', f.management_feedback]] as const).map(
            ([label, value]) => value && <p key={label} className="mt-1 text-sm">{label}: {value}</p>,
          )}
          {f.comments && <p className="mt-1 text-sm">Comments: {f.comments}</p>}
        </div>
      ))}
      {rows.length > 3 && <ButtonLink href="/feedback" variant="secondary" className="mt-3">View all feedback</ButtonLink>}
    </section>
  );
}

export function SupplierCard({ supplier: s, documents, feedback, editable = false }: { supplier: Supplier; documents: SupplierDocument[]; feedback: Feedback[]; editable?: boolean }) {
  return (
    <article className="card">
      <header className="flex items-center justify-between gap-3">
        <h3>{s.name}</h3>
        <span className="pill">{s.service}</span>
      </header>
      <SupplierFacts supplier={s} />
      <SupplierContactEditor
        supplierId={s.id}
        contact={{ contact_name: s.contact_name, contact_email: s.contact_email, contact_phone: s.contact_phone }}
        editable={editable}
      />
      <h3 className="mb-1">Documents ({documents.length})</h3>
      {documents.length ? (
        <ul className="mt-3">
          {documents.map(d => (
            <li key={d.id} className="border-t border-line-soft py-2 break-words">
              <ExternalLink href={d.source_url}>{d.name}</ExternalLink>
              <DocumentExpiryEditor documentId={d.id} expiryDate={d.expiry_date} editable={editable} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">No documents linked.</p>
      )}
      {s.source_folder && <ExternalLink href={s.source_folder} className="btn btn-secondary mt-3">Open OneDrive folder</ExternalLink>}
      <SupplierFeedback rows={feedback} />
    </article>
  );
}

export function CountryGrid({ suppliers, countries }: { suppliers: Supplier[]; countries: string[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {countries.map(c => {
        const count = suppliers.filter(s => s.country === c).length;
        return (
          <Link key={c} href={`/countries/${encodeURIComponent(c)}`} className="card block no-underline transition-shadow hover:border-line-strong hover:shadow-lift">
            <div className="eyebrow">{c}</div>
            <div className="mt-3.5 mb-0.5 text-3xl font-extrabold">{count}</div>
            <div className="text-muted">{count === 1 ? 'supplier' : 'suppliers'}</div>
            <h3 className="mt-2">{countryName(c)}</h3>
          </Link>
        );
      })}
    </div>
  );
}
