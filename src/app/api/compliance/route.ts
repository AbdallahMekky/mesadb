import { authed, json } from '@/lib/http';
import { complianceData } from '@/lib/suppliers';

export const GET = authed(async () => json(await complianceData()));
