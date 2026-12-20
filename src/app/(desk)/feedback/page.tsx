import type { Metadata } from 'next';
import { LocalTime } from '@/components/local-time';
import { Empty, PageHeading } from '@/components/ui';
import { countryName } from '@/lib/format';
import { canEdit, requireActor } from '@/lib/session';
import { storageMode } from '@/lib/storage';
import { feedbackData, supplierData } from '@/lib/suppliers';
import { FeedbackForm } from './feedback-form';

export const metadata: Metadata = { title: 'Supplier feedback' };

export default async function FeedbackPage() {
  const actor = await requireActor();
  const [data, { feedback }] = await Promise.all([supplierData(), feedbackData()]);
  return (
    <div>
      <PageHeading kicker="Operation review" title="Supplier feedback">
        Record feedback after each operation. Describe the driver, cars, CPO and management communication in text; give only the overall experience a star rating.
      </PageHeading>
      {canEdit(actor) && (
        <section className="card mt-9">
          <h2 className="mb-4">Add feedback</h2>
          <FeedbackForm
            suppliers={data.suppliers.map(s => ({ id: s.id, name: s.name }))}
            countries={[...new Set(data.suppliers.map(s => countryName(s.country)))]}
            directUpload={storageMode() === 'blob'}
          />
        </section>
      )}
      <section className="mt-9">
        <h2 className="mb-4">Recent feedback</h2>
        <div className="grid gap-3.5">
          {!feedback.length && <Empty>No feedback has been recorded yet.</Empty>}
          {feedback.map(f => (
            <article key={f.id} className="card break-words">
              <h3>{f.supplier_name}</h3>
              <p className="text-sm text-muted">{countryName(f.country)} · {f.client_name} · {f.task_reference} · {f.service_used}</p>
              <div className="my-2 text-lg tracking-[0.08em] text-brand" aria-label={`${f.overall_rating} out of 5 stars`}>
                {'★'.repeat(f.overall_rating)}{'☆'.repeat(5 - f.overall_rating)}
              </div>
              {([['Driver', f.driver_feedback, f.driver_rating], ['Cars', f.cars_feedback, f.cars_rating], ['CPO', f.cpo_feedback, f.cpo_rating], ['Management communication', f.management_feedback, f.management_rating]] as const).map(
                ([label, value, old]) => (value || old) && <p key={label} className="mt-1 text-sm">{label}: {value || `${old} / 5`}</p>,
              )}
              {f.comments && <p className="mt-2">{f.comments}</p>}
              {f.attachment_name && (
                <a href={`/api/feedback/${encodeURIComponent(f.id)}/attachment`} className="btn btn-secondary mt-3">Download {f.attachment_name}</a>
              )}
              <p className="mt-3 text-sm text-muted"><LocalTime iso={f.created_at} /> · {f.created_by}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
