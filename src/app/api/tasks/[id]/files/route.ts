import { authed, jsonError } from '@/lib/http';
import { taskUpload } from '@/lib/tasks';

export const POST = authed<{ id: string }>(async ({ request, actor, params }) =>
  /^\d+$/.test(params.id) ? taskUpload(request, actor, params.id) : jsonError('Task not found', 404));
