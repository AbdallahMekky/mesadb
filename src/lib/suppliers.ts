import type { InStatement } from '@libsql/client';
import { all, batch, first, run } from './db';
import { json, jsonError } from './http';
import type { Actor } from './session';
import { canEdit } from './session';
import { deleteObject, persistUpload, readUpload } from './storage';
import { FEEDBACK_FILE_TYPES, type DirectoryData, type Feedback, type Supplier, type SupplierDocument } from './types';

type SupplierRow = Omit<Supplier, 'facts'> & { facts_json: string | null };

export async function supplierData(): Promise<DirectoryData> {
  const [rows, documents, edits] = await Promise.all([
    all<SupplierRow>('SELECT id,name,country,service,source_folder,updated_at,contact_name,contact_email,contact_phone,facts_json FROM suppliers ORDER BY country,name'),
    all<SupplierDocument>('SELECT id,supplier_id,name,file_type,source_url,modified_at,expiry_date FROM documents ORDER BY name'),
    all<{ supplier_id: string; notes: string | null; rate_summary: string | null; updated_at: string | null }>(
      'SELECT supplier_id,notes,rate_summary,updated_at FROM supplier_overrides',
    ),
  ]);
  const byId = new Map(edits.map(e => [e.supplier_id, e]));
  const suppliers = rows.map(({ facts_json, ...s }) => {
    const edit = byId.get(s.id);
    return { ...s, facts: facts_json ? JSON.parse(facts_json) : {}, ...(edit ? { notes: edit.notes, rate_summary: edit.rate_summary, updated_at: edit.updated_at } : {}) };
  });
  return { suppliers, documents };
}

export async function complianceData() {
  const [documents, suppliers] = await Promise.all([
    all('SELECT d.id,d.supplier_id,d.name,d.source_url,d.expiry_date,s.name AS supplier_name,s.country,s.service FROM documents d JOIN suppliers s ON s.id=d.supplier_id ORDER BY s.name,d.name'),
    all('SELECT id,name,country,service FROM suppliers ORDER BY country,name'),
  ]);
  return { suppliers, documents };
}

export async function feedbackData(): Promise<{ feedback: Feedback[] }> {
  const feedback = await all<Feedback>(
    'SELECT id,supplier_id,supplier_name,country,client_name,task_reference,service_used,driver_rating,cars_rating,cpo_rating,management_rating,driver_feedback,cars_feedback,cpo_feedback,management_feedback,overall_rating,comments,attachment_name,created_at,created_by FROM supplier_feedback ORDER BY created_at DESC',
  );
  return { feedback };
}

export async function saveFeedback(request: Request, actor: Actor) {
  if (!canEdit(actor)) return jsonError('Forbidden', 403);
  const upload = await readUpload(request, 'attachment');
  const field = (key: string) => String(upload.fields[key] || '').trim();
  const supplierId = field('supplier_id'), country = field('country'), client = field('client_name'),
    reference = field('task_reference'), service = field('service_used');
  if (!supplierId || !country || !client || !reference || !service || country.length > 80 || client.length > 150 || reference.length > 100 || service.length > 120)
    return jsonError('Complete all required fields');
  const supplier = await first<{ id: string; name: string }>('SELECT id,name,country FROM suppliers WHERE id=?', [supplierId]);
  if (!supplier) return jsonError('Select a supplier');
  const overall = Number(field('overall_rating'));
  if (!Number.isInteger(overall) || overall < 1 || overall > 5) return jsonError('Overall rating must be 1 to 5 stars');
  const feedback = ['driver_feedback', 'cars_feedback', 'cpo_feedback', 'management_feedback'].map(field);
  if (feedback.some(v => v.length > 2000)) return jsonError('Feedback text is too long');
  const comments = field('comments');
  if (comments.length > 5000) return jsonError('Comments are too long');

  let attachmentKey: string | null = null, attachmentName: string | null = null;
  if (upload.kind !== 'none') {
    const stored = await persistUpload(upload, { key: `feedback/${crypto.randomUUID()}`, expectedPrefix: 'feedback/', allowedTypes: FEEDBACK_FILE_TYPES });
    if ('error' in stored) return jsonError(stored.error === 'invalid-file' ? 'Upload a PDF, Word, Excel or text file up to 10 MB' : stored.error, stored.status);
    attachmentKey = stored.key;
    attachmentName = stored.name || 'Feedback document';
  }
  const id = crypto.randomUUID();
  try {
    await run(
      'INSERT INTO supplier_feedback (id,supplier_id,supplier_name,country,client_name,task_reference,service_used,driver_feedback,cars_feedback,cpo_feedback,management_feedback,overall_rating,comments,attachment_key,attachment_name,created_at,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      [id, supplier.id, supplier.name, country, client, reference, service, ...feedback, overall, comments, attachmentKey, attachmentName, new Date().toISOString(), actor.username],
    );
  } catch (error) {
    if (attachmentKey) await deleteObject(attachmentKey);
    throw error;
  }
  return json({ ok: true, id }, 201);
}

export async function editSupplier(request: Request, actor: Actor, id: string) {
  if (!canEdit(actor)) return jsonError('Forbidden', 403);
  const supplier = await first('SELECT id FROM suppliers WHERE id = ?', [id]);
  if (!supplier) return jsonError('Supplier not found', 404);
  const value = (await request.json()) as { notes?: unknown; rate_summary?: unknown };
  if (typeof value.notes !== 'string' || typeof value.rate_summary !== 'string' || value.notes.length > 5000 || value.rate_summary.length > 5000)
    return jsonError('Invalid fields');
  await run(
    'INSERT INTO supplier_overrides (supplier_id,notes,rate_summary,updated_at,updated_by) VALUES (?,?,?,?,?) ON CONFLICT(supplier_id) DO UPDATE SET notes=excluded.notes,rate_summary=excluded.rate_summary,updated_at=excluded.updated_at,updated_by=excluded.updated_by',
    [id, value.notes, value.rate_summary, new Date().toISOString(), actor.username],
  );
  return json({ ok: true });
}

export async function editSupplierContact(request: Request, actor: Actor, id: string) {
  if (!canEdit(actor)) return jsonError('Forbidden', 403);
  const supplier = await first('SELECT id FROM suppliers WHERE id = ?', [id]);
  if (!supplier) return jsonError('Supplier not found', 404);
  const value = (await request.json()) as { contact_name?: unknown; contact_email?: unknown; contact_phone?: unknown } | null;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return jsonError('Invalid supplier contact');
  const contact_name = typeof value.contact_name === 'string' ? value.contact_name.trim() : null;
  const contact_email = typeof value.contact_email === 'string' ? value.contact_email.trim().toLowerCase() : null;
  const contact_phone = typeof value.contact_phone === 'string' ? value.contact_phone.trim() : null;
  if (
    contact_name === null || contact_email === null || contact_phone === null ||
    contact_name.length > 150 || contact_email.length > 254 || contact_phone.length > 80 ||
    (contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact_email))
  ) return jsonError('Enter valid supplier contact details');
  await run('UPDATE suppliers SET contact_name=?,contact_email=?,contact_phone=? WHERE id=?', [contact_name || null, contact_email || null, contact_phone || null, id]);
  return json({ ok: true, contact_name: contact_name || null, contact_email: contact_email || null, contact_phone: contact_phone || null });
}

export async function editDocumentExpiry(request: Request, actor: Actor, id: string) {
  if (!canEdit(actor)) return jsonError('Forbidden', 403);
  const document = await first('SELECT id FROM documents WHERE id = ?', [id]);
  if (!document) return jsonError('Document not found', 404);
  const value = (await request.json()) as { expiry_date?: unknown } | null;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return jsonError('Invalid expiry date');
  const parsedDate = typeof value.expiry_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.expiry_date)
    ? new Date(`${value.expiry_date}T00:00:00.000Z`)
    : null;
  if (
    typeof value.expiry_date !== 'string' ||
    (value.expiry_date && (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== value.expiry_date))
  ) {
    return jsonError('Enter a valid expiry date');
  }
  await run('UPDATE documents SET expiry_date=? WHERE id=?', [value.expiry_date || null, id]);
  return json({ ok: true });
}

type ImportDoc = { id: string; name: string; file_type?: string; source_url?: string; modified_at?: string; expiry_date?: string | null };
type ImportSupplier = {
  id: string;
  name: string;
  country?: string;
  service?: string;
  source_folder?: string;
  contact_name?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  facts?: unknown;
  documents: ImportDoc[];
};

/**
 * Replaces the supplier directory with the given snapshot. Validation happens
 * up front and all writes run as one atomic batch (one round trip to Turso).
 */
export async function importData(data: unknown): Promise<{ status: number; body: Record<string, unknown> }> {
  const input = data as { suppliers?: unknown };
  if (!input || !Array.isArray(input.suppliers) || input.suppliers.length > 100 || JSON.stringify(data).length > 200_000)
    return { status: 400, body: { error: 'Invalid import' } };
  const suppliers = input.suppliers as ImportSupplier[];
  for (const s of suppliers) {
    if (!/^[\w.-]{1,80}$/.test(s?.id) || !String(s.name || '').trim()) return { status: 400, body: { error: 'Invalid supplier' } };
    if (s.facts !== undefined && (typeof s.facts !== 'object' || s.facts === null || Array.isArray(s.facts) || JSON.stringify(s.facts).length > 12_000))
      return { status: 400, body: { error: 'Invalid supplier facts' } };
    for (const field of [s.contact_name, s.contact_email, s.contact_phone]) {
      if (field !== undefined && field !== null && typeof field !== 'string') return { status: 400, body: { error: 'Invalid supplier contact' } };
    }
    if (s.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.contact_email.trim())) return { status: 400, body: { error: 'Invalid supplier contact email' } };
    if ((s.contact_name?.length || 0) > 150 || (s.contact_email?.length || 0) > 254 || (s.contact_phone?.length || 0) > 80) {
      return { status: 400, body: { error: 'Supplier contact is too long' } };
    }
    if (!Array.isArray(s.documents) || s.documents.length > 300) return { status: 400, body: { error: 'Invalid documents' } };
    for (const d of s.documents) {
      if (!/^[\w.-]{1,120}$/.test(d?.id) || !String(d.name || '').trim()) return { status: 400, body: { error: 'Invalid document' } };
      if (d.expiry_date !== undefined && d.expiry_date !== null) {
        const parsed = typeof d.expiry_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.expiry_date)
          ? new Date(`${d.expiry_date}T00:00:00.000Z`)
          : null;
        if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== d.expiry_date) {
          return { status: 400, body: { error: 'Invalid document expiry date' } };
        }
      }
    }
  }
  const now = new Date().toISOString();
  const statements: InStatement[] = [];
  for (const s of suppliers) {
    statements.push({
      sql: 'INSERT INTO suppliers (id,name,country,service,source_folder,updated_at,facts_json,contact_name,contact_email,contact_phone) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,country=excluded.country,service=excluded.service,source_folder=excluded.source_folder,updated_at=excluded.updated_at,facts_json=excluded.facts_json,contact_name=COALESCE(excluded.contact_name,suppliers.contact_name),contact_email=COALESCE(excluded.contact_email,suppliers.contact_email),contact_phone=COALESCE(excluded.contact_phone,suppliers.contact_phone)',
      args: [
        s.id, String(s.name).slice(0, 150), String(s.country || '').slice(0, 80), String(s.service || '').slice(0, 80),
        String(s.source_folder || '').slice(0, 400), now, JSON.stringify(s.facts || {}),
        s.contact_name?.trim().slice(0, 150) || null, s.contact_email?.trim().toLowerCase().slice(0, 254) || null, s.contact_phone?.trim().slice(0, 80) || null,
      ],
    });
    for (const d of s.documents) {
      statements.push({
        sql: 'INSERT INTO documents (id,supplier_id,name,file_type,source_url,modified_at,expiry_date) VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET supplier_id=excluded.supplier_id,name=excluded.name,file_type=excluded.file_type,source_url=excluded.source_url,modified_at=excluded.modified_at,expiry_date=COALESCE(excluded.expiry_date,documents.expiry_date)',
        args: [d.id, s.id, String(d.name).slice(0, 250), String(d.file_type || '').slice(0, 30), String(d.source_url || '').slice(0, 1000), String(d.modified_at || ''), d.expiry_date || null],
      });
    }
    if (s.documents.length) {
      const params = s.documents.map(() => '?').join(',');
      statements.push({ sql: `DELETE FROM documents WHERE supplier_id = ? AND id NOT IN (${params})`, args: [s.id, ...s.documents.map(d => d.id)] });
    } else statements.push({ sql: 'DELETE FROM documents WHERE supplier_id = ?', args: [s.id] });
  }
  if (suppliers.length) {
    const params = suppliers.map(() => '?').join(',');
    const ids = suppliers.map(s => s.id);
    statements.push({ sql: `DELETE FROM documents WHERE supplier_id NOT IN (${params})`, args: ids });
    statements.push({ sql: `DELETE FROM suppliers WHERE id NOT IN (${params})`, args: ids });
  }
  await batch(statements);
  return { status: 200, body: { ok: true, imported: suppliers.length } };
}
