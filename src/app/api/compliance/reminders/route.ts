import { safeEqual } from '@/lib/crypto';
import { isDbConfigured } from '@/lib/db';
import { sendComplianceReminders } from '@/lib/compliance-reminders';

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!secret) return Response.json({ error: 'Reminder job is not configured' }, { status: 503 });
  if (!given || !safeEqual(given, secret)) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isDbConfigured()) return Response.json({ error: 'Database is not configured' }, { status: 503 });
  try {
    return Response.json(await sendComplianceReminders(), { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    console.error(error);
    return Response.json({ error: 'Could not send compliance reminders' }, { status: 500, headers: { 'cache-control': 'no-store' } });
  }
}
