import { createAccount } from '@/lib/accounts';
import { authed, json, notFound } from '@/lib/http';

export const POST = authed(async ({ request, actor }) => {
  if (actor.role !== 'admin') return notFound();
  const result = await createAccount(await request.json());
  return json(result.body, result.status);
});
