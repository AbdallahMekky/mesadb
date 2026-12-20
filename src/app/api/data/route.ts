import { authed, json } from '@/lib/http';
import { supplierData } from '@/lib/suppliers';

export const GET = authed(async () => json(await supplierData()));
