'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LocalTime } from '@/components/local-time';
import { Notice } from '@/components/ui';
import { usd } from '@/lib/format';
import { STAGE_NAMES, type Requirement, type Stage, type TaskDetail } from '@/lib/types';
import { apiRequest, postJson, uploadDirect } from '@/lib/upload-client';
import { RequestForm } from './request-form';

const FLOW: Stage[] = ['intake', 'sourcing', 'costing', 'quote_ready', 'awaiting_client', 'fulfillment', 'ready', 'started'];
const DOC_CATEGORIES: Record<Requirement, [string, string][]> = {
  vehicle: [['vehicle_photo', 'Vehicle pictures'], ['vehicle_license', 'Vehicle licence picture']],
  driver: [['driver_headshot', 'Professional headshot'], ['driver_license', 'Driving licence picture']],
  cpo: [['cpo_headshot', 'Professional headshot']],
};

type Props = {
  detail: TaskDetail;
  suppliers: { id: string; name: string; contact_name: string | null; contact_email: string | null; contact_phone: string | null }[];
  editable: boolean;
  directUpload: boolean;
};

function Section({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section className="card my-4">
      <h2 className="mb-3 text-xl">{title}</h2>
      {intro && <p className="mb-3 text-muted">{intro}</p>}
      {children}
    </section>
  );
}

const Item = ({ children }: { children: React.ReactNode }) => <div className="border-t border-line-soft py-3.5 first:border-0">{children}</div>;
const Muted = ({ children }: { children: React.ReactNode }) => <p className="text-muted">{children}</p>;

export function TaskDetailView({ detail, suppliers, editable, directUpload }: Props) {
  const router = useRouter();
  const { task, events, files } = detail;
  const s = task.state, r = s.request;
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [draftSupplierId, setDraftSupplierId] = useState('');
  const [draftServiceIds, setDraftServiceIds] = useState<string[]>([]);

  const serviceLabel = (id: string) => r.services.find(x => x.id === id)?.name || 'Service';
  const supplierLabel = (id: string) => suppliers.find(x => x.id === id)?.name || s.supplier_requests.find(x => x.supplier_id === id)?.supplier_name || id;
  const selected = [...new Set(s.pricing.map(p => s.offers.find(o => o.id === p.offer_id)?.supplier_id).filter((x): x is string => Boolean(x)))];
  const approved = s.approval?.status === 'approved';
  const priced = s.pricing.length === r.services.length;
  const draftSupplier = suppliers.find(x => x.id === draftSupplierId);
  const draftServices = r.services.filter(x => draftServiceIds.includes(x.id));
  const draftSubject = `Request for quotation - ${task.reference} - ${r.client}`;
  const draftBody = [
    `Hello${draftSupplier?.contact_name ? ` ${draftSupplier.contact_name}` : ''},`,
    '',
    `Please provide availability and an all-inclusive quotation for the following MESA request.`,
    `MESA reference: ${task.reference}`,
    `Client: ${r.client}`,
    `Countries: ${r.countries.join(', ')}`,
    `Cities: ${r.cities.join(', ')}`,
    `Dates: ${r.dates.map(d => d.start + (d.end !== d.start ? ` to ${d.end}` : '')).join('; ')}`,
    '',
    ...draftServices.flatMap(service => [
      `${service.name} (quantity: ${service.quantity})`,
      ...(service.description ? [`Scope: ${service.description}`] : []),
      ...(service.requirements.length ? [`Details required: ${service.requirements.join(', ').toUpperCase()}`] : []),
      '',
    ]),
    'Please include all applicable charges and taxes in the quotation.',
    '',
    'Thank you,',
    'MESA Operations',
  ].join('\n');
  const emailDraftHref = `mailto:${encodeURIComponent(draftSupplier?.contact_email || '')}?subject=${encodeURIComponent(draftSubject)}&body=${encodeURIComponent(draftBody)}`;

  async function run(work: () => Promise<unknown>, success: string, form?: HTMLFormElement) {
    setBusy(true);
    setNotice(null);
    try {
      await work();
      form?.reset();
      setNotice({ tone: 'ok', text: success });
      router.refresh();
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Request failed' });
    } finally {
      setBusy(false);
    }
  }
  const action = (kind: string, payload: Record<string, unknown> = {}, form?: HTMLFormElement) =>
    run(async () => {
      return postJson<{ stage: Stage }>(`/api/tasks/${task.id}/action`, { kind, payload, version: task.version });
    }, 'Saved.', form);

  async function upload(category: string, subjectId: string, file: File) {
    await run(async () => {
      if (directUpload) {
        const pathname = await uploadDirect(file, `tasks/${task.id}`);
        await postJson(`/api/tasks/${task.id}/files`, { category, subject_id: subjectId, file_pathname: pathname, file_name: file.name });
      } else {
        const fd = new FormData();
        fd.set('category', category);
        fd.set('subject_id', subjectId);
        fd.set('file', file);
        await apiRequest(`/api/tasks/${task.id}/files`, { method: 'POST', body: fd });
      }
    }, 'Document uploaded.');
  }

  // ── Pricing (local edits until saved) ────────────────────────────
  const savedPricing = () =>
    Object.fromEntries(r.services.map(v => {
      const chosen = s.pricing.find(p => p.service_id === v.id);
      return [v.id, { offer_id: chosen?.offer_id ?? '', sell_usd: chosen ? String(chosen.sell_usd) : '' }];
    }));
  const [pricing, setPricing] = useState(savedPricing);
  // When a refresh brings a new task version, re-sync local edits with saved data.
  const [syncedVersion, setSyncedVersion] = useState(task.version);
  if (syncedVersion !== task.version) {
    setSyncedVersion(task.version);
    setPricing(savedPricing());
  }

  return (
    <div>
      <Link href="/tasks" className="link">← All tasks</Link>
      <div className="eyebrow mt-5 text-brand">{task.reference}</div>
      <h1 className="my-1.5">{r.client}</h1>
      <p className="text-muted">
        Received <LocalTime iso={r.received_at} /> · Entered by {r.entered_by} · {r.countries.join(', ')} / {r.cities.join(', ')}
      </p>
      <ol className="my-4 flex flex-wrap gap-2" aria-label="Workflow stage">
        {FLOW.map(x => (
          <li key={x} aria-current={task.stage === x ? 'step' : undefined} className="rounded-full bg-[#e8eff0] px-3 py-1.5 text-xs aria-[current=step]:bg-brand aria-[current=step]:text-white">
            {STAGE_NAMES[x]}
          </li>
        ))}
        {task.stage === 'revision' && <li aria-current="step" className="rounded-full bg-brand px-3 py-1.5 text-xs text-white">{STAGE_NAMES.revision}</li>}
      </ol>
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      {editable ? (
        <RequestForm mode="amend" taskId={task.id} version={task.version} request={r} />
      ) : (
        <Section title="Request"><p>{r.services.map(v => v.name).join(', ')}</p></Section>
      )}

      {/* 1 · Supplier cost requests */}
      <Section title="1 · Supplier cost requests" intro="Choose a supplier and services to prepare an email draft. Send it from your email app, then record the request here.">
        {s.supplier_requests.length ? s.supplier_requests.map(x => (
          <Item key={x.id}>
            <strong>{x.supplier_name}</strong> · {x.service_ids.map(serviceLabel).join(', ')}
            <div className="text-sm text-muted">Cost request sent offline: <LocalTime iso={x.sent_at} />{x.notes && ` · ${x.notes}`}</div>
          </Item>
        )) : <Muted>No suppliers contacted yet.</Muted>}
        {editable && (
          <form
            className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2"
            onSubmit={e => { e.preventDefault(); const fd = new FormData(e.currentTarget); action('supplier_request', { supplier_id: fd.get('supplier_id'), service_ids: fd.getAll('service_ids'), notes: fd.get('notes') }, e.currentTarget); }}
          >
            <label className="label">Supplier
              <select
                name="supplier_id"
                required
                className="field"
                value={draftSupplierId}
                onChange={e => setDraftSupplierId(e.target.value)}
              >
                <option value="">Choose</option>
                {suppliers.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
              <span className="mt-1 block text-sm text-muted">
                {draftSupplier
                  ? [draftSupplier.contact_name, draftSupplier.contact_email, draftSupplier.contact_phone].filter(Boolean).join(' · ') || 'No contact recorded; update it in the supplier directory.'
                  : 'Select a supplier to see its contact.'}
              </span>
            </label>
            <label className="label">Notes<input name="notes" placeholder="Email, contact, timing…" className="field" /></label>
            <fieldset className="md:col-span-2">
              <legend className="font-bold">Requested services</legend>
              <div className="mt-1 flex flex-wrap gap-2">
                {r.services.map(v => (
                  <label key={v.id} className="flex items-center gap-1.5 rounded-md bg-canvas px-2.5 py-1.5">
                    <input
                      type="checkbox"
                      name="service_ids"
                      value={v.id}
                      checked={draftServiceIds.includes(v.id)}
                      onChange={e => setDraftServiceIds(ids => e.target.checked ? [...ids, v.id] : ids.filter(id => id !== v.id))}
                    />
                    {v.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-wrap gap-3 md:col-span-2">
              <a className="btn btn-secondary" href={emailDraftHref} onClick={e => {
                if (!draftSupplierId || !draftServiceIds.length) {
                  e.preventDefault();
                  setNotice({ tone: 'error', text: 'Choose a supplier and at least one requested service to draft the email.' });
                }
              }}>Draft email</a>
              <button disabled={busy} className="btn">Mark request sent</button>
            </div>
            <details className="md:col-span-2">
              <summary className="link cursor-pointer">Preview email</summary>
              <p className="mt-2 text-sm"><b>To:</b> {draftSupplier?.contact_email || 'No supplier email recorded'}</p>
              <p className="text-sm"><b>Subject:</b> {draftSubject}</p>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-canvas p-3 text-sm">{draftBody}</pre>
            </details>
          </form>
        )}
      </Section>

      {/* 2 · Supplier costs */}
      <Section title="2 · Supplier costs" intro="Enter each received offer manually for this task. The amount is the total in USD, including every cost and tax. Rate sheets do not populate this field.">
        {s.offers.length ? s.offers.map(o => (
          <Item key={o.id}>
            <strong>{serviceLabel(o.service_id)}</strong> · {supplierLabel(o.supplier_id)} · <span className="font-extrabold tabular-nums">{usd(o.cost_usd)}</span>
            <div className="text-sm text-muted">All costs and tax included · Received <LocalTime iso={o.received_at} />{o.details && ` · ${o.details}`}</div>
          </Item>
        )) : <Muted>No costs received yet.</Muted>}
        {editable && (
          <form
            className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3"
            onSubmit={e => { e.preventDefault(); const fd = new FormData(e.currentTarget); action('offer_add', { supplier_id: fd.get('supplier_id'), service_id: fd.get('service_id'), cost_usd: fd.get('cost_usd'), details: fd.get('details'), all_inclusive: fd.has('all_inclusive') }, e.currentTarget); }}
          >
            <label className="label">Supplier contacted
              <select name="supplier_id" required className="field" defaultValue="">
                <option value="">Choose</option>
                {[...new Set(s.supplier_requests.map(x => x.supplier_id))].map(id => <option key={id} value={id}>{supplierLabel(id)}</option>)}
              </select>
            </label>
            <label className="label">Service from request
              <select name="service_id" required className="field" defaultValue="">
                <option value="">Choose</option>
                {r.services.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </label>
            <label className="label">All-inclusive cost in USD *<input name="cost_usd" type="number" min={0} step="0.01" required className="field" /></label>
            <label className="label md:col-span-3">Included scope / notes<textarea name="details" className="field" /></label>
            <label className="flex items-center gap-2 md:col-span-3"><input type="checkbox" name="all_inclusive" required /> I confirm this cost includes all charges and applicable tax.</label>
            <div><button disabled={busy} className="btn">Add supplier offer</button></div>
          </form>
        )}
      </Section>

      {/* 3 · Pricing */}
      <Section title="3 · Client quotation and margin" intro="Choose one received supplier offer per service. Selling prices are total USD amounts; gross margin = (selling price − supplier cost) ÷ selling price.">
        {r.services.map(v => {
          const row = pricing[v.id];
          const offer = s.offers.find(o => o.id === row.offer_id);
          const sell = Number(row.sell_usd);
          const margin = offer && sell > 0 ? ((sell - offer.cost_usd) / sell) * 100 : null;
          return (
            <div key={v.id} className="my-3 rounded-xl border border-line bg-canvas p-4">
              <strong>{v.name} · Qty {v.quantity}</strong>
              <div className="mt-2 grid grid-cols-1 gap-3.5 md:grid-cols-3">
                <label className="label">Supplier offer
                  <select disabled={!editable} value={row.offer_id} onChange={e => setPricing(p => ({ ...p, [v.id]: { ...p[v.id], offer_id: e.target.value } }))} className="field">
                    <option value="">Choose offer</option>
                    {s.offers.filter(o => o.service_id === v.id).map(o => <option key={o.id} value={o.id}>{supplierLabel(o.supplier_id)} · {usd(o.cost_usd)}</option>)}
                  </select>
                </label>
                <label className="label">All-in supplier cost<input readOnly value={offer ? usd(offer.cost_usd) : ''} className="field" /></label>
                <label className="label">Selling price (USD, total)
                  <input type="number" min={0} step="0.01" readOnly={!editable} value={row.sell_usd} onChange={e => setPricing(p => ({ ...p, [v.id]: { ...p[v.id], sell_usd: e.target.value } }))} className="field" />
                </label>
              </div>
              <p className={`mt-2 font-extrabold ${margin !== null && margin < 0 ? 'text-brand' : 'text-teal-dark'}`}>
                Gross margin: {margin === null ? '—' : `${margin.toFixed(1)}%`}
              </p>
            </div>
          );
        })}
        {editable && (
          <div className="flex flex-wrap gap-3">
            <button disabled={busy} className="btn" onClick={() => action('pricing_set', { pricing: r.services.map(v => ({ service_id: v.id, ...pricing[v.id] })) })}>Save selected prices</button>
            {priced && <Link className="btn btn-secondary" href={`/quotation?task=${task.id}`} target="_blank">Build branded quotation</Link>}
          </div>
        )}
        <div className="mt-4 rounded-xl border border-line bg-canvas p-3.5">
          <b>Client estimate:</b> {s.client_sent_at ? <>Sent offline <LocalTime iso={s.client_sent_at} /></> : 'Not marked sent'}
          {editable && priced && (
            <button disabled={busy} className="btn btn-secondary btn-sm ml-3" onClick={() => confirm('You have sent the cost estimate to the client offline?') && action('client_sent')}>Mark sent to client</button>
          )}
        </div>
      </Section>

      {/* 4 · Client decision */}
      <Section title="4 · Client decision">
        <p>Current status: <strong>{s.approval ? s.approval.status : s.client_sent_at ? 'Awaiting approval' : 'Estimate has not been sent'}</strong>
          {s.approval?.notes && <span className="text-muted"> · {s.approval.notes}</span>}</p>
        {editable && s.client_sent_at && (
          rejecting ? (
            <form className="mt-3 max-w-[640px]" onSubmit={e => { e.preventDefault(); action('approval', { status: 'rejected', notes: new FormData(e.currentTarget).get('notes') }); setRejecting(false); }}>
              <label className="label">Client’s requested changes or rejection reason<textarea name="notes" className="field" autoFocus /></label>
              <div className="mt-3 flex gap-3"><button disabled={busy} className="btn">Record changes / rejection</button><button type="button" className="btn btn-secondary" onClick={() => setRejecting(false)}>Cancel</button></div>
            </form>
          ) : (
            <div className="mt-3 flex flex-wrap gap-3">
              <button disabled={busy} className="btn" onClick={() => action('approval', { status: 'approved' })}>Record approval</button>
              <button disabled={busy} className="btn btn-secondary" onClick={() => setRejecting(true)}>Record changes / rejection</button>
            </div>
          )
        )}
      </Section>

      {/* 5 · Work orders */}
      <Section title="5 · Supplier work orders" intro="Download a work-order document for each selected supplier, send it offline, then mark the handoff.">
        {selected.length ? selected.map(id => {
          const sent = s.work_orders.filter(w => w.supplier_id === id).at(-1);
          return (
            <Item key={id}>
              <b>{supplierLabel(id)}</b> ·{' '}
              {approved ? <a className="link" href={`/api/tasks/${task.id}/work-order/${encodeURIComponent(id)}`}>Download work order (.doc)</a> : 'Awaiting client approval'} ·{' '}
              {sent ? <>Marked sent <LocalTime iso={sent.sent_at} /></> : (
                <button disabled={!editable || busy} className="btn btn-secondary btn-sm" onClick={() => confirm(`Confirm the work order was sent to ${supplierLabel(id)} offline.`) && action('work_order_sent', { supplier_id: id })}>Mark sent offline</button>
              )}
            </Item>
          );
        }) : <Muted>Available after supplier selection and client approval.</Muted>}
      </Section>

      {/* 6 · Providers */}
      <Section title="6 · Vehicle and personnel details" intro="Save the provider details and upload the relevant pictures and licences. Required types are set on each requested service.">
        {s.providers.length ? s.providers.map(p => {
          const related = files.filter(f => f.subject_id === p.id);
          return (
            <div key={p.id} className="my-2.5 rounded-xl border border-line p-4">
              <strong>{p.type.toUpperCase()} · {serviceLabel(p.service_id)}</strong>
              <p>{p.name || p.plate}{p.contact && ` · ${p.contact}`}{p.plate && ` · Plate ${p.plate}`}</p>
              <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
                {DOC_CATEGORIES[p.type].map(([key, label]) => (
                  <label key={key} className="label">
                    {label} {related.some(f => f.category === key) ? '✓' : '*'}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.pdf"
                      disabled={!editable || busy}
                      className="field"
                      onChange={e => { const file = e.target.files?.[0]; if (file) upload(key, p.id, file); e.target.value = ''; }}
                    />
                  </label>
                ))}
              </div>
              {related.length > 0 && (
                <div className="mt-2">
                  {related.map(f => <a key={f.id} className="link my-1 block" href={`/api/tasks/${task.id}/files/${f.id}`}>{f.name}</a>)}
                </div>
              )}
            </div>
          );
        }) : <Muted>No provider details yet.</Muted>}
        {editable && approved && (
          <form
            className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3"
            onSubmit={e => { e.preventDefault(); action('provider_upsert', Object.fromEntries(new FormData(e.currentTarget)), e.currentTarget); }}
          >
            <label className="label">Type<select name="type" className="field"><option value="vehicle">Vehicle</option><option value="driver">Driver</option><option value="cpo">CPO</option></select></label>
            <label className="label">Service<select name="service_id" className="field" defaultValue=""><option value="">Choose</option>{r.services.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
            <label className="label">Supplier<select name="supplier_id" className="field" defaultValue=""><option value="">Choose</option>{selected.map(id => <option key={id} value={id}>{supplierLabel(id)}</option>)}</select></label>
            <label className="label">Name (driver/CPO)<input name="name" className="field" /></label>
            <label className="label">Contact number (driver/CPO)<input name="contact" type="tel" className="field" /></label>
            <label className="label">Licence plate (vehicle)<input name="plate" className="field" /></label>
            <div><button disabled={busy} className="btn">Save provider details</button></div>
          </form>
        )}
      </Section>

      {/* 7 · Protocol & start */}
      <Section title="7 · Operations protocol and task start">
        <p>Protocol to client: <b>{s.protocol_sent_at ? <>Sent <LocalTime iso={s.protocol_sent_at} /></> : 'Not sent'}</b></p>
        <p>Task start: <b><LocalTime iso={s.task_started_at} fallback="Not marked" /></b></p>
        {editable && (
          <div className="mt-3 flex flex-wrap gap-3">
            <button className="btn" disabled={busy || !approved || Boolean(s.protocol_sent_at)} onClick={() => confirm('Confirm the operations protocol was prepared and sent to the client offline.') && action('protocol_sent')}>Mark protocol sent offline</button>
            <button className="btn" disabled={busy || !s.protocol_sent_at || Boolean(s.task_started_at)} onClick={() => action('task_started')}>Mark task started</button>
          </div>
        )}
      </Section>

      <Section title="Activity history">
        {events.length ? events.map(ev => (
          <Item key={ev.id}><span className="text-sm"><strong>{ev.kind.replaceAll('_', ' ')}</strong> · {ev.actor} · <LocalTime iso={ev.created_at} /></span></Item>
        )) : <Muted>No activity yet.</Muted>}
      </Section>
    </div>
  );
}
