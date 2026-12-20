import { all, batch } from './db';
import type { InStatement } from '@libsql/client';

const REMINDER_DAYS = [90, 60, 30, 10] as const;
type ReminderDay = (typeof REMINDER_DAYS)[number];

type ExpiringDocument = {
  id: string;
  name: string;
  expiry_date: string;
  source_url: string | null;
  supplier_id: string;
  supplier_name: string;
  contact_name: string | null;
  contact_email: string | null;
};

type SentReminder = { document_id: string; expiry_date: string; days_before: number };

function daysUntil(date: string, today: Date) {
  const target = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(target.getTime()) || target.toISOString().slice(0, 10) !== date) return null;
  const utcToday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.round((target.getTime() - utcToday) / 86_400_000);
}

function reminderEmail(documents: Array<ExpiringDocument & { days_before: ReminderDay }>) {
  const lines = [
    'MESA supplier compliance reminders',
    '',
    'The following supplier documents reach their recorded expiry date on the dates below.',
    'Please verify the dates against the source documents. Each vendor email below is a draft for you to review and send.',
    '',
  ];
  for (const doc of documents) {
    const subject = `Renewal request: ${doc.name} - ${doc.supplier_name}`;
    const body = [
      `Hello${doc.contact_name ? ` ${doc.contact_name}` : ''},`,
      '',
      `Our records show that ${doc.name} for ${doc.supplier_name} expires on ${doc.expiry_date}.`,
      'Please send us the renewed document before this date and confirm once it is available.',
      '',
      'Thank you,',
      'MESA Operations',
    ].join('\n');
    lines.push(
      `${doc.days_before}-day reminder: ${doc.supplier_name} — ${doc.name}`,
      `Expiry date: ${doc.expiry_date}`,
      `Supplier contact: ${doc.contact_email || 'Not recorded — add an email in the supplier directory'}`,
      `Source document: ${doc.source_url || 'Not linked'}`,
      `Draft subject: ${subject}`,
      'Draft body:',
      body,
      '',
      '---',
      '',
    );
  }
  return lines.join('\n');
}

export async function sendComplianceReminders(today = new Date()) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.COMPLIANCE_FROM_EMAIL;
  const to = process.env.COMPLIANCE_NOTIFY_EMAIL;
  if (!apiKey || !from || !to) throw new Error('Email reminders require RESEND_API_KEY, COMPLIANCE_FROM_EMAIL, and COMPLIANCE_NOTIFY_EMAIL');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    throw new Error('COMPLIANCE_FROM_EMAIL and COMPLIANCE_NOTIFY_EMAIL must be valid email addresses');
  }

  const [documents, sent] = await Promise.all([
    all<ExpiringDocument>(
      'SELECT d.id,d.name,d.expiry_date,d.source_url,d.supplier_id,s.name AS supplier_name,s.contact_name,s.contact_email FROM documents d JOIN suppliers s ON s.id=d.supplier_id WHERE d.expiry_date IS NOT NULL ORDER BY d.expiry_date,s.name,d.name',
    ),
    all<SentReminder>('SELECT document_id,expiry_date,days_before FROM compliance_reminders'),
  ]);
  const sentKeys = new Set(sent.map(x => `${x.document_id}|${x.expiry_date}|${x.days_before}`));
  const reminders = documents.flatMap(doc => {
    const days = daysUntil(doc.expiry_date, today);
    if (!REMINDER_DAYS.includes(days as ReminderDay)) return [];
    if (sentKeys.has(`${doc.id}|${doc.expiry_date}|${days}`)) return [];
    return [{ ...doc, days_before: days as ReminderDay }];
  });
  if (!reminders.length) return { sent: 0 };

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [to],
      subject: `MESA compliance: ${reminders.length} document renewal ${reminders.length === 1 ? 'reminder' : 'reminders'}`,
      text: reminderEmail(reminders),
    }),
  });
  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Email provider rejected the reminder digest (${response.status}): ${details.slice(0, 500)}`);
  }

  const sentAt = new Date().toISOString();
  const statements: InStatement[] = reminders.map(doc => ({
    sql: 'INSERT OR IGNORE INTO compliance_reminders (document_id,expiry_date,days_before,sent_at) VALUES (?,?,?,?)',
    args: [doc.id, doc.expiry_date, doc.days_before, sentAt],
  }));
  await batch(statements);
  return { sent: reminders.length };
}
