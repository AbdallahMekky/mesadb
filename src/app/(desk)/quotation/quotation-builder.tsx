'use client';

import { useMemo, useState } from 'react';
import {
  BANK_DETAILS, CANCELLATION_PRESETS, COUNTRY_LIST, FIELD_SPECS, PAYMENT_PRESETS, REGIONS,
  daysFor, initialQuote, money, newLine, parseDraft, type FieldKey, type Line, type Quote,
} from './model';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

const Chip = ({ children, onRemove }: { children: React.ReactNode; onRemove: () => void }) => (
  <span className="inline-flex items-center gap-1 rounded-full bg-soft px-2.5 py-1 text-sm">
    {children}
    <button type="button" aria-label="Remove" onClick={onRemove} className="px-1 leading-none text-navy-900 hover:text-brand">×</button>
  </span>
);

function LineEditor({ line, index, onChange, onRemove }: { line: Line; index: number; onChange: (l: Line) => void; onRemove: () => void }) {
  const [country, setCountry] = useState(line.countries[0] || COUNTRY_LIST[0]);
  const [city, setCity] = useState('');
  const [customCity, setCustomCity] = useState('');
  const set = (patch: Partial<Line>) => onChange({ ...line, ...patch });
  const cities = REGIONS[country] || [];
  const NUMERIC: [keyof Line, string, string][] = [['qty', 'Quantity', '1'], ['rate', 'Daily / service rate · USD', '0.01'], ['hours', 'Hours included in rate', '0.01'], ['extraHour', 'Extra hour rate · USD', '0.01'], ['extraKm', 'Extra km rate · USD', '0.01']];

  return (
    <div className="my-3 rounded-lg border border-line p-3">
      <b>Service {index + 1}</b>
      <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
        {([['category', 'Vehicle category / type'], ['description', 'Service description'], ['detail', 'Service detail / route']] as const).map(([k, label]) => (
          <label key={k} className="label text-[0.85rem]">{label}<input value={line[k]} onChange={e => set({ [k]: e.target.value })} className="field" /></label>
        ))}
        {NUMERIC.map(([k, label, step]) => (
          <label key={k} className="label text-[0.85rem]">{label}
            <input type="number" min={0} step={step} value={line[k] as string | number} onChange={e => set({ [k]: e.target.value })} className="field" />
          </label>
        ))}
        <div className="md:col-span-2">
          <b>Countries and cities</b>
          <div className="mt-1 flex flex-wrap gap-2">
            <select value={country} onChange={e => { setCountry(e.target.value); setCity(''); }} className="field mt-0 w-auto flex-1">
              {COUNTRY_LIST.map(c => <option key={c}>{c}</option>)}
            </select>
            <button type="button" className="btn btn-sm" onClick={() => !line.countries.includes(country) && set({ countries: [...line.countries, country] })}>Add country</button>
          </div>
          <div className="my-2 flex flex-wrap gap-1.5">
            {line.countries.map(c => <Chip key={c} onRemove={() => set({ countries: line.countries.filter(x => x !== c), cities: line.cities.filter(x => x.country !== c) })}>{c}</Chip>)}
          </div>
          <div className="flex flex-wrap gap-2">
            <select value={city} onChange={e => setCity(e.target.value)} className="field mt-0 w-auto flex-1">
              <option value="">Choose city</option>
              {cities.map(c => <option key={c}>{c}</option>)}
              <option value="Other">Other city (type below)</option>
            </select>
            {city === 'Other' && <input value={customCity} onChange={e => setCustomCity(e.target.value)} placeholder="Other city name" className="field mt-0 w-auto flex-1" />}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                const name = (city === 'Other' ? customCity : city).trim();
                if (!name) return;
                set({
                  countries: line.countries.includes(country) ? line.countries : [...line.countries, country],
                  cities: line.cities.some(x => x.country === country && x.city === name) ? line.cities : [...line.cities, { country, city: name }],
                });
                setCustomCity('');
              }}
            >Add city</button>
          </div>
          <div className="my-2 flex flex-wrap gap-1.5">
            {line.cities.map(x => <Chip key={x.country + x.city} onRemove={() => set({ cities: line.cities.filter(y => y !== x) })}>{x.city} · {x.country}</Chip>)}
          </div>
        </div>
        <div className="md:col-span-2">
          <b>Dates · add a single day or a date range</b>
          {line.periods.map((p, j) => (
            <div key={j} className="mt-2 grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <label className="label text-[0.85rem]">From<input type="date" value={p.start} onChange={e => set({ periods: line.periods.map((x, k) => (k === j ? { ...x, start: e.target.value } : x)) })} className="field" /></label>
              <label className="label text-[0.85rem]">To (same date for one day)<input type="date" value={p.end} onChange={e => set({ periods: line.periods.map((x, k) => (k === j ? { ...x, end: e.target.value } : x)) })} className="field" /></label>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => set({ periods: line.periods.filter((_, k) => k !== j) })}>Remove dates</button>
            </div>
          ))}
          <div className="mt-2 flex items-center gap-3">
            <button type="button" className="btn btn-sm" onClick={() => set({ periods: [...line.periods, { start: '', end: '' }] })}>Add day / range</button>
            <span className="text-sm text-muted">{daysFor(line)} unique days selected</span>
          </div>
        </div>
      </div>
      <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={onRemove}>Remove service</button>
    </div>
  );
}

function Preview({ q }: { q: Quote }) {
  const m = q.fields;
  const { rows, total, missionDates } = useMemo(() => {
    let total = 0;
    const all: string[] = [];
    const rows = q.lines.map(l => {
      const days = daysFor(l), rate = Number(l.rate), qty = Number(l.qty), amount = rate * qty * days;
      if (Number.isFinite(amount)) total += amount;
      for (const p of l.periods) if (p.start) all.push(p.start, p.end || p.start);
      return {
        dates: l.periods.filter(p => p.start).map(p => p.start + (p.end && p.end !== p.start ? ' to ' + p.end : '')).join('; '),
        places: [...l.countries, ...l.cities.map(x => `${x.city} (${x.country})`)].join(', '),
        title: [l.category, l.description].filter(Boolean).join(' · '),
        detail: l.detail,
        notes: [l.hours ? 'Hours included: ' + l.hours : '', l.extraHour ? 'Extra hour: USD ' + Number(l.extraHour).toFixed(2) : '', l.extraKm ? 'Extra km: USD ' + Number(l.extraKm).toFixed(2) : ''].filter(Boolean).join(' · '),
        qty: l.qty, days, rate: (rate || 0).toFixed(2), amount: (Number.isFinite(amount) ? amount : 0).toFixed(2),
      };
    });
    all.sort();
    return { rows, total, missionDates: all.length ? `${all[0]} – ${all.at(-1)}` : 'Dates to confirm' };
  }, [q.lines]);
  const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="mt-6 mb-2 border-b border-line pb-2 text-base tracking-[0.08em]">{children}</h2>;

  return (
    <article className="rounded-xl border border-line bg-surface p-6 font-[Arial,sans-serif] text-sm leading-relaxed print:border-0 print:p-0">
      <div className="flex justify-between gap-5">
        <div className="font-extrabold tracking-[0.22em]">MESA<br /><span className="text-xs font-normal tracking-normal text-muted">MIDDLE EAST SECURITY ADVISORY L.L.C-FZ</span></div>
        <div className="text-right text-xs text-muted">Meydan Grandstand, Dubai, U.A.E.<br />info@mesa-risk.com<br />www.mesa-risk.com</div>
      </div>
      <H2>COMMERCIAL PROPOSAL · USD</H2>
      <div className="flex justify-between gap-5">
        <h1 className="text-2xl">{m.title}</h1>
        <p className="text-right">{m.number}<br />Issued {m.issued}<br />Valid until {m.valid}</p>
      </div>
      <div className="my-7 grid grid-cols-2 gap-5">
        <div><b>PREPARED FOR</b><p className="whitespace-pre-wrap">{m.client}<br />Attn: {m.attention}</p></div>
        <div><b>MISSION DETAILS</b><p className="whitespace-pre-wrap">{m.mission}<br />{missionDates}</p></div>
      </div>
      <H2>01 · SERVICE SCHEDULE</H2>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[0.85rem]">
          <thead className="bg-navy-900 text-left text-white">
            <tr>{['DATES / LOCATION', 'SERVICE DESCRIPTION', 'QTY', 'DAYS', 'UNIT · USD', 'AMOUNT · USD'].map((h, i) => <th key={h} className={`p-2 ${i > 3 ? 'text-right' : ''}`}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-line align-top">
                <td className="p-2">{r.dates}<br />{r.places}</td>
                <td className="p-2">{r.title}<br /><span className="text-xs text-muted">{r.detail}<br />{r.notes}</span></td>
                <td className="p-2">{r.qty}</td>
                <td className="p-2">{r.days}</td>
                <td className="p-2 text-right">{r.rate}</td>
                <td className="p-2 text-right">{r.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 border-t-2 border-navy-900 pt-4 text-right text-xl font-extrabold">Total quotation · USD {money(total)}</p>
      <H2>SERVICE NOTES</H2><p className="whitespace-pre-wrap">{q.notes}</p>
      <H2>TERMS &amp; CONDITIONS</H2><p className="whitespace-pre-wrap">{q.terms}</p>
      <p><b>Cancellation.</b> {q.cancellation}</p>
      <H2>PAYMENT TERMS</H2><p className="whitespace-pre-wrap">{q.payment}</p>
      {q.includeBank && <><H2>PAYMENT DETAILS</H2><p className="whitespace-pre-wrap">{BANK_DETAILS}</p></>}
      <div className="mt-11 grid grid-cols-2 gap-5">
        <div><b>PREPARED BY</b><p>{m.prepared}</p></div>
        <div><b>CLIENT ACCEPTANCE</b><p>Name / signature / date</p></div>
      </div>
    </article>
  );
}

export function QuotationBuilder({ initial, loadError }: { initial: Quote | null; loadError?: string }) {
  const [q, setQ] = useState<Quote>(() => initial ?? initialQuote());
  const [pdfBusy, setPdfBusy] = useState(false);
  const [error, setError] = useState(loadError || '');
  const setField = (k: FieldKey, v: string) => setQ(x => ({ ...x, fields: { ...x.fields, [k]: v } }));
  const setLine = (i: number, l: Line) => setQ(x => ({ ...x, lines: x.lines.map((y, j) => (j === i ? l : y)) }));

  async function downloadPdf() {
    setPdfBusy(true);
    setError('');
    try {
      const { buildQuotationPdf } = await import('./pdf');
      const { bytes, filename } = await buildQuotationPdf(q);
      downloadBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), filename);
    } catch (e) {
      console.error(e);
      setError('PDF could not be created. Please try again.');
    } finally {
      setPdfBusy(false);
    }
  }

  async function loadDraft(file: File | undefined) {
    if (!file) return;
    try {
      setQ(parseDraft(JSON.parse(await file.text())));
      setError('');
    } catch {
      setError('Could not load this quotation draft.');
    }
  }

  return (
    <div>
      <p className="mb-5 text-muted print:hidden">Build a quotation using the MESA commercial proposal format. Enter verified prices manually, then download a branded PDF.</p>
      {error && <div role="alert" className="mb-4 rounded-lg bg-brand-soft px-3.5 py-3 text-brand-ink print:hidden">{error}</div>}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[420px_1fr] print:block">
        <div className="self-start rounded-xl border border-line bg-surface p-6 print:hidden">
          <h1 className="text-[1.7rem]">Quotation details</h1>
          <div className="mt-3 grid gap-3">
            {FIELD_SPECS.map(([key, label]) => (
              <label key={key} className="label">{label}
                {key === 'mission'
                  ? <textarea value={q.fields[key]} onChange={e => setField(key, e.target.value)} className="field" />
                  : <input type={key === 'issued' || key === 'valid' ? 'date' : 'text'} value={q.fields[key]} onChange={e => setField(key, e.target.value)} className="field" />}
              </label>
            ))}
          </div>

          <h2 className="mt-6 border-b border-line pb-2 text-lg">Service schedule</h2>
          {q.lines.map((l, i) => (
            <LineEditor key={i} line={l} index={i} onChange={x => setLine(i, x)} onRemove={() => setQ(x => ({ ...x, lines: x.lines.filter((_, j) => j !== i) }))} />
          ))}
          <button type="button" className="btn" onClick={() => setQ(x => ({ ...x, lines: [...x.lines, newLine()] }))}>Add service</button>

          <h2 className="mt-6 border-b border-line pb-2 text-lg">Notes and terms</h2>
          <div className="mt-3 grid gap-3">
            <label className="label">Service notes<textarea value={q.notes} onChange={e => setQ(x => ({ ...x, notes: e.target.value }))} className="field" /></label>
            <label className="label">General terms &amp; conditions<textarea value={q.terms} onChange={e => setQ(x => ({ ...x, terms: e.target.value }))} className="field min-h-40" /></label>
            <label className="label">Cancellation policy preset
              <select className="field" defaultValue="" onChange={e => e.target.value && setQ(x => ({ ...x, cancellation: CANCELLATION_PRESETS[e.target.value as keyof typeof CANCELLATION_PRESETS].text }))}>
                <option value="" disabled>Choose a preset…</option>
                {Object.entries(CANCELLATION_PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
            <label className="label">Cancellation policy text<textarea value={q.cancellation} onChange={e => setQ(x => ({ ...x, cancellation: e.target.value }))} className="field" /></label>
            <label className="label">Payment terms preset
              <select className="field" defaultValue="" onChange={e => e.target.value && setQ(x => ({ ...x, payment: PAYMENT_PRESETS[e.target.value as keyof typeof PAYMENT_PRESETS].text }))}>
                <option value="" disabled>Choose a preset…</option>
                {Object.entries(PAYMENT_PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
            <label className="label">Payment terms text<textarea value={q.payment} onChange={e => setQ(x => ({ ...x, payment: e.target.value }))} className="field" /></label>
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={q.includeBank} onChange={e => setQ(x => ({ ...x, includeBank: e.target.checked }))} />Include fixed MESA bank details</label>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className="btn" disabled={pdfBusy} onClick={downloadPdf}>{pdfBusy ? 'Creating PDF…' : 'Download PDF'}</button>
            <button type="button" className="btn btn-secondary" onClick={() => downloadBlob(new Blob([JSON.stringify(q, null, 2)], { type: 'application/json' }), (q.fields.number || 'MESA-quotation') + '.json')}>Download draft</button>
          </div>
          <label className="label mt-4">Load draft<input type="file" accept="application/json,.json" onChange={e => { loadDraft(e.target.files?.[0]); e.target.value = ''; }} className="field" /></label>
        </div>
        <Preview q={q} />
      </div>
    </div>
  );
}
