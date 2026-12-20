'use client';

import { useState } from 'react';
import { Notice } from '@/components/ui';
import { apiRequest } from '@/lib/upload-client';

type Contact = { contact_name: string | null; contact_email: string | null; contact_phone: string | null };

export function SupplierContactEditor({ supplierId, contact, editable }: { supplierId: string; contact: Contact; editable: boolean }) {
  const [values, setValues] = useState(contact);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const saved = await apiRequest<Contact>(`/api/suppliers/${encodeURIComponent(supplierId)}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(values),
      });
      setValues(saved);
      setEditing(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save supplier contact.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="my-4 border-t border-line-soft pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-bold">Supplier contact</h4>
        {editable && <button className="btn btn-secondary btn-sm" type="button" onClick={() => setEditing(x => !x)}>{editing ? 'Cancel' : 'Edit contact'}</button>}
      </div>
      {editing ? (
        <form onSubmit={save} className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          <label className="label">Contact name<input className="field" value={values.contact_name || ''} onChange={e => setValues(v => ({ ...v, contact_name: e.target.value }))} /></label>
          <label className="label">Email<input className="field" type="email" value={values.contact_email || ''} onChange={e => setValues(v => ({ ...v, contact_email: e.target.value }))} /></label>
          <label className="label">Phone<input className="field" type="tel" value={values.contact_phone || ''} onChange={e => setValues(v => ({ ...v, contact_phone: e.target.value }))} /></label>
          <div className="md:col-span-3"><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save contact'}</button></div>
          {error && <Notice tone="error" className="md:col-span-3">{error}</Notice>}
        </form>
      ) : (
        <p className="mt-1 text-sm text-muted">
          {values.contact_name || 'Name not recorded'}
          {values.contact_email && <> · <a className="link" href={`mailto:${values.contact_email}`}>{values.contact_email}</a></>}
          {values.contact_phone && <> · <a className="link" href={`tel:${values.contact_phone}`}>{values.contact_phone}</a></>}
          {!values.contact_name && !values.contact_email && !values.contact_phone && ' — add a contact before sending a request.'}
        </p>
      )}
    </section>
  );
}
