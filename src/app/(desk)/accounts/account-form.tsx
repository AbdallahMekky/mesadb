'use client';

import { useState } from 'react';
import { Notice } from '@/components/ui';
import { postJson } from '@/lib/upload-client';

export function AccountForm() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    try {
      const d = await postJson<{ username: string; temporary_password: string }>('/api/users', Object.fromEntries(new FormData(form)));
      setNotice({ tone: 'ok', text: `Username: ${d.username}\nTemporary password: ${d.temporary_password}` });
      form.reset();
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Could not create account.' });
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <form onSubmit={onSubmit} className="grid max-w-[680px] grid-cols-1 items-end gap-3.5 sm:grid-cols-2">
        <label className="label">Username<input name="username" required pattern="[a-z][a-z0-9._\-]{2,39}" title="3–40 lowercase letters, numbers, dots, dashes or underscores" className="field" /></label>
        <label className="label">Email<input name="email" type="email" className="field" /></label>
        <label className="label">Role
          <select name="role" className="field"><option value="editor">Editor</option><option value="viewer">View only</option></select>
        </label>
        <div><button disabled={busy} className="btn">Create account</button></div>
      </form>
      {notice && <Notice tone={notice.tone}><span className="font-mono">{notice.text}</span></Notice>}
    </>
  );
}
