import { authed } from '@/lib/http';
import { editSupplier, editSupplierContact } from '@/lib/suppliers';

export const PUT = authed<{ id: string }>(async ({ request, actor, params }) => editSupplier(request, actor, decodeURIComponent(params.id)));
export const PATCH = authed<{ id: string }>(async ({ request, actor, params }) => editSupplierContact(request, actor, decodeURIComponent(params.id)));
