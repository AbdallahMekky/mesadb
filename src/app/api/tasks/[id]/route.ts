import { authed, json, jsonError } from '@/lib/http';
import { getTaskDetail } from '@/lib/tasks';

export const GET = authed<{ id: string }>(async ({ params }) => {
  if (!/^\d+$/.test(params.id)) return jsonError('Task not found', 404);
  const detail = await getTaskDetail(params.id);
  return detail ? json(detail) : jsonError('Task not found', 404);
});
