import { authed, json } from '@/lib/http';
import { feedbackData, saveFeedback } from '@/lib/suppliers';

export const GET = authed(async () => json(await feedbackData()));
export const POST = authed(async ({ request, actor }) => saveFeedback(request, actor));
