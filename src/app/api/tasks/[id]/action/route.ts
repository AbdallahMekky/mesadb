import { authed, jsonError } from '@/lib/http';
import { taskAction } from '@/lib/tasks';

export const POST = authed<{ id: string }>(async ({ request, actor, params }) =>
  /^\d+$/.test(params.id) ? taskAction(request, actor, params.id) : jsonError('Task not found', 404));
