import { authed, json, notFound } from '@/lib/http';
import { canEdit } from '@/lib/session';
import { importData } from '@/lib/suppliers';

export const POST = authed(async ({ request, actor }) => {
  if (!canEdit(actor)) return notFound();
  const result = await importData(await request.json());
  return json(result.body, result.status);
});
