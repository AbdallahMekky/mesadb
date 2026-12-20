'use client';

import { useState } from 'react';
import { Notice } from '@/components/ui';
import { apiRequest } from '@/lib/upload-client';

export function DocumentExpiryEditor({ documentId, expiryDate, editable }: { documentId: string; expiryDate: string | null; editable: boolean }) {
  const [date, setDate] = useState(expiryDate || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      await apiRequest(`/api/documents/${encodeURIComponent(documentId)}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ expiry_date: date }),
      });
      setSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save expiry date.');
    } finally {
      setBusy(false);
    }
  }

  if (!editable) return <span className="text-sm text-muted"> · {date ? `Expires ${date}` : 'Expiry date not recorded'}</span>;
  return (
    <form onSubmit={save} className="mt-1 flex flex-wrap items-end gap-2">
      <label className="text-xs font-semibold text-muted">
        Expiry date
        <input aria-label="Document expiry date" type="date" className="field mt-1 min-w-40" value={date} onChange={e => setDate(e.target.value)} />
      </label>
      <button className="btn btn-secondary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save date'}</button>
      {saved && <span role="status" className="text-sm text-teal-dark">Saved</span>}
      {error && <Notice tone="error">{error}</Notice>}
    </form>
  );
}
