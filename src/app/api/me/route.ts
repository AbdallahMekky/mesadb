import { authed, json } from '@/lib/http';

export const GET = authed(async ({ actor }) => json({ username: actor.username, role: actor.role }));
