import { changePassword } from '@/lib/accounts';
import { authed, json } from '@/lib/http';

export const POST = authed(async ({ request, actor }) => {
  const result = await changePassword(actor, await request.json());
  return json(result.body, result.status);
});
