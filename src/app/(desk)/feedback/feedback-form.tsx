'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Notice } from '@/components/ui';
import { apiRequest, postJson, uploadDirect } from '@/lib/upload-client';

type Option = { id: string; name: string };

const TEXT_FIELDS: [string, string][] = [
  ['driver_feedback', 'Driver feedback'],
  ['cars_feedback', 'Cars feedback'],
  ['cpo_feedback', 'CPO feedback'],
  ['management_feedback', 'Management communication feedback'],
];

export function FeedbackForm({ suppliers, countries, directUpload }: { suppliers: Option[]; countries: string[]; directUpload: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get('attachment');
    setBusy(true);
    setNotice(null);
    try {
      if (directUpload) {
        const fields: Record<string, string> = {};
        for (const [k, v] of data.entries()) if (typeof v === 'string') fields[k] = v;
        if (file instanceof File && file.size) {
          fields.attachment_pathname = await uploadDirect(file, 'feedback');
          fields.attachment_name = file.name;
        }
        await postJson('/api/feedback', fields);
      } else {
        await apiRequest('/api/feedback', { method: 'POST', body: data });
      }
      form.reset();
      setNotice({ tone: 'ok', text: 'Feedback saved.' });
      router.refresh();
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Could not save feedback.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid max-w-[680px] grid-cols-1 gap-3.5 sm:grid-cols-2">
      <label className="label">Supplier name *
        <select name="supplier_id" required className="field" defaultValue="">
          <option value="">Select supplier</option>
          {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <label className="label">Country of operations *
        <input name="country" required list="feedback-countries" placeholder="Choose or enter a country" className="field" />
        <datalist id="feedback-countries">{countries.map(c => <option key={c} value={c} />)}</datalist>
      </label>
      <label className="label">Client name *<input name="client_name" required maxLength={150} className="field" /></label>
      <label className="label">Task reference *<input name="task_reference" required maxLength={100} className="field" /></label>
      <label className="label">Service used *<input name="service_used" required maxLength={120} className="field" /></label>
      {TEXT_FIELDS.map(([name, label]) => (
        <label key={name} className="label sm:col-span-2">{label}<textarea name={name} maxLength={2000} className="field" /></label>
      ))}
      <label className="label">Overall feedback *
        <select name="overall_rating" required className="field" defaultValue="">
          <option value="">Select stars</option>
          {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{'★'.repeat(n)}</option>)}
        </select>
      </label>
      <label className="label sm:col-span-2">Additional comments<textarea name="comments" maxLength={5000} className="field" /></label>
      <label className="label sm:col-span-2">Attach feedback document (optional: PDF, Word, Excel or text; 10 MB max)
        <input name="attachment" type="file" accept=".pdf,.docx,.xlsx,.txt" className="field" />
      </label>
      <div><button disabled={busy} className="btn">{busy ? 'Saving…' : 'Save feedback'}</button></div>
      {notice && <Notice tone={notice.tone} className="sm:col-span-2">{notice.text}</Notice>}
    </form>
  );
}
