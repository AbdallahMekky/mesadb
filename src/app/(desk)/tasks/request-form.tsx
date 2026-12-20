'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Notice } from '@/components/ui';
import { postJson } from '@/lib/upload-client';
import type { DateRange, Requirement, ServiceRequest, TaskRequest } from '@/lib/types';

const REQUIREMENTS: Requirement[] = ['vehicle', 'driver', 'cpo'];
const blankService = (): ServiceRequest => ({ id: crypto.randomUUID(), name: '', description: '', quantity: 1, requirements: [] });
const localNow = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
const splitList = (v: string) => v.split(',').map(s => s.trim()).filter(Boolean);

type Props =
  | { mode: 'create'; username: string }
  | { mode: 'amend'; taskId: number; version: number; request: TaskRequest };

export function RequestForm(props: Props) {
  const router = useRouter();
  const existing = props.mode === 'amend' ? props.request : null;
  const [client, setClient] = useState(existing?.client ?? '');
  const [receivedAt, setReceivedAt] = useState(existing?.received_at ?? '');
  const [enteredBy, setEnteredBy] = useState(existing?.entered_by ?? (props.mode === 'create' ? props.username : ''));
  const [countries, setCountries] = useState(existing?.countries.join(', ') ?? '');
  const [cities, setCities] = useState(existing?.cities.join(', ') ?? '');
  const [dates, setDates] = useState<DateRange[]>(existing?.dates.length ? structuredClone(existing.dates) : [{ start: '', end: '' }]);
  const [services, setServices] = useState<ServiceRequest[]>(existing?.services.length ? structuredClone(existing.services) : [blankService()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  // Default the received time in the browser (local time zone), after hydration.
  useEffect(() => {
    if (props.mode === 'create') setReceivedAt(r => r || localNow());
  }, [props.mode]);

  const setDate = (i: number, key: keyof DateRange, value: string) => setDates(d => d.map((x, j) => (j === i ? { ...x, [key]: value } : x)));
  const setService = (i: number, patch: Partial<ServiceRequest>) => setServices(s => s.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const request = {
      client, received_at: receivedAt, entered_by: enteredBy,
      countries: splitList(countries), cities: splitList(cities), dates,
      services: services.map(s => ({ ...s, quantity: Number(s.quantity) })),
    };
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      if (props.mode === 'amend') {
        await postJson(`/api/tasks/${props.taskId}/action`, { kind: 'request_update', payload: { request }, version: props.version });
        setSaved(true);
        router.refresh();
      } else {
        const result = await postJson<{ id: number }>('/api/tasks', { request });
        router.push(`/tasks?id=${result.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card my-4">
      <h2 className="mb-3">{existing ? 'Amend initial request' : 'New client request'}</h2>
      {existing && (
        <p className="mb-4 text-muted">
          Changing the request records a revision and clears the previous quotation, approval and work-order progress. Supplier offers remain available for unchanged services.
        </p>
      )}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        <label className="label">Client *<input value={client} onChange={e => setClient(e.target.value)} required className="field" /></label>
        <label className="label">Received date and time *<input type="datetime-local" value={receivedAt} onChange={e => setReceivedAt(e.target.value)} required className="field" /></label>
        <label className="label">Person entering *<input value={enteredBy} onChange={e => setEnteredBy(e.target.value)} required className="field" /></label>
        <label className="label">Countries *
          <input value={countries} onChange={e => setCountries(e.target.value)} placeholder="Egypt, UAE" required className="field" />
          <small className="font-normal text-muted">Separate multiple countries with commas.</small>
        </label>
        <label className="label md:col-span-2">Cities *
          <input value={cities} onChange={e => setCities(e.target.value)} placeholder="Cairo, Dubai" required className="field" />
          <small className="font-normal text-muted">Separate multiple cities with commas.</small>
        </label>
      </div>

      <h3 className="mt-6 mb-2">Task dates</h3>
      {dates.map((d, i) => (
        <div key={i} className="grid grid-cols-1 items-end gap-3.5 border-t border-line-soft py-3 first:border-0 md:grid-cols-[1fr_1fr_auto]">
          <label className="label">From<input type="date" value={d.start} onChange={e => setDate(i, 'start', e.target.value)} required className="field" /></label>
          <label className="label">To<input type="date" value={d.end} onChange={e => setDate(i, 'end', e.target.value)} required className="field" /></label>
          <button type="button" className="btn btn-secondary" disabled={dates.length < 2} onClick={() => setDates(x => x.filter((_, j) => j !== i))}>Remove dates</button>
        </div>
      ))}
      <button type="button" className="btn btn-secondary" onClick={() => setDates(x => [...x, { start: '', end: '' }])}>Add date range</button>

      <h3 className="mt-6 mb-2">Requested services</h3>
      {services.map((s, i) => (
        <div key={s.id} className="my-3 rounded-xl border border-line bg-canvas p-4">
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <label className="label">Service requested *
              <input value={s.name} onChange={e => setService(i, { name: e.target.value })} required placeholder="Secure transport, CPO, meet and assist…" className="field" />
            </label>
            <label className="label">Quantity *
              <input type="number" min={1} max={1000} value={s.quantity} onChange={e => setService(i, { quantity: e.target.value as unknown as number })} required className="field" />
            </label>
            <label className="label md:col-span-2">Scope / requirements
              <textarea value={s.description} onChange={e => setService(i, { description: e.target.value })} placeholder="Vehicle category, hours, routes, personnel, other details" className="field" />
            </label>
            <fieldset className="md:col-span-2">
              <legend className="font-bold">Details required before task start</legend>
              <div className="mt-1 flex flex-wrap gap-2">
                {REQUIREMENTS.map(r => (
                  <label key={r} className="flex items-center gap-1.5 rounded-md bg-surface px-2.5 py-1.5">
                    <input
                      type="checkbox"
                      checked={s.requirements.includes(r)}
                      onChange={e => setService(i, { requirements: e.target.checked ? [...new Set([...s.requirements, r])] : s.requirements.filter(x => x !== r) })}
                    />
                    {r.toUpperCase()}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <button type="button" className="btn btn-secondary mt-3" disabled={services.length < 2} onClick={() => setServices(x => x.filter((_, j) => j !== i))}>Remove service</button>
        </div>
      ))}
      <button type="button" className="btn btn-secondary" onClick={() => setServices(x => [...x, blankService()])}>Add service</button>

      <div className="mt-5"><button disabled={busy} className="btn">{busy ? 'Saving…' : existing ? 'Save request revision' : 'Create task'}</button></div>
      {error && <Notice tone="error">{error}</Notice>}
      {saved && <Notice>Request revision saved. Downstream quotation and approval steps were reset.</Notice>}
    </form>
  );
}
