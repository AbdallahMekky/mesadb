import { authed } from '@/lib/http';
import { editDocumentExpiry } from '@/lib/suppliers';

export const PATCH = authed<{ id: string }>(async ({ request, actor, params }) =>
  editDocumentExpiry(request, actor, decodeURIComponent(params.id)),
);
