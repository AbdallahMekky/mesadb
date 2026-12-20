import { authed, json } from '@/lib/http';
import { createTask, listTasks } from '@/lib/tasks';

export const GET = authed(async () => json({ tasks: await listTasks() }));
export const POST = authed(async ({ request, actor }) => createTask(request, actor));
