import { first } from '@/lib/db';
import { attachment, authed, notFound } from '@/lib/http';
import { getObject, statObject } from '@/lib/storage';

export const GET = authed<{ id: string }>(async ({ params }) => {
  const row = await first<{ attachment_key: string | null; attachment_name: string }>('SELECT attachment_key,attachment_name FROM supplier_feedback WHERE id=?', [params.id]);
  if (!row?.attachment_key) return notFound();
  const [object, info] = await Promise.all([getObject(row.attachment_key), statObject(row.attachment_key)]);
  if (!object) return notFound();
  return attachment(object as BodyInit, info?.contentType || 'application/octet-stream', row.attachment_name);
});
