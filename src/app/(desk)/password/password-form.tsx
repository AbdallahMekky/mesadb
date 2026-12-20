'use client';

import { useState } from 'react';
import { Notice } from '@/components/ui';
import { postJson } from '@/lib/upload-client';

export function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    try {
      await postJson('/api/password', Object.fromEntries(new FormData(form)));
      setNotice({ tone: 'ok', text: 'Password changed.' });
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Could not change password.' });
    } finally {
      form.reset();
      setBusy(false);
    }
  }
  return (
    <>
      <form onSubmit={onSubmit} className="grid max-w-[680px] grid-cols-1 items-end gap-3.5 sm:grid-cols-2">
        <label className="label">Current password<input name="old_password" type="password" required autoComplete="current-password" className="field" /></label>
        <label className="label">New password<input name="new_password" type="password" required minLength={14} autoComplete="new-password" className="field" /></label>
        <div><button disabled={busy} className="btn">Save new password</button></div>
      </form>
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
    </>
  );
}
