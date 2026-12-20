import { authed, notFound } from '@/lib/http';
import { taskFile } from '@/lib/tasks';

export const GET = authed<{ id: string; fileId: string }>(async ({ params }) =>
  /^\d+$/.test(params.id) ? taskFile(params.id, params.fileId) : notFound());
