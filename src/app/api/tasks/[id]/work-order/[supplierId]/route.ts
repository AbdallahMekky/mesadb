import { authed, notFound } from '@/lib/http';
import { taskWorkOrder } from '@/lib/tasks';

export const GET = authed<{ id: string; supplierId: string }>(async ({ params }) =>
  /^\d+$/.test(params.id) ? taskWorkOrder(params.id, decodeURIComponent(params.supplierId)) : notFound());
