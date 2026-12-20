import { all, first, run } from './db';
import { attachment, json, jsonError, notFound } from './http';
import { canEdit, type Actor } from './session';
import { deleteObject, getObject, persistUpload, readUpload } from './storage';
import {
  TASK_FILE_TYPES,
  type Requirement, type Stage, type Task, type TaskDetail, type TaskEvent, type TaskFile,
  type TaskRequest, type TaskState, type TaskSummary,
} from './types';

const now = () => new Date().toISOString();
const text = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max);
const REQUIREMENTS: Requirement[] = ['vehicle', 'driver', 'cpo'];
const DATE = /^\d{4}-\d\d-\d\d$/;

type TaskRow = { id: number; reference: string; client: string; stage: Stage; version: number; created_by: string; created_at: string; updated_at: string; state_json: string };

/* eslint-disable @typescript-eslint/no-explicit-any */
export function validRequest(input: any): TaskRequest | null {
  if (!input || typeof input !== 'object') return null;
  const client = text(input.client, 150), received_at = text(input.received_at, 40), entered_by = text(input.entered_by, 100);
  const list = (v: unknown, max: number) => Array.isArray(v) ? [...new Set(v.map(x => text(x, 80)).filter(Boolean))].slice(0, max) : [];
  const countries = list(input.countries, 20), cities = list(input.cities, 40);
  const dates = Array.isArray(input.dates) ? input.dates.slice(0, 30).map((d: any) => ({ start: text(d?.start, 10), end: text(d?.end || d?.start, 10) })) : [];
  const services = Array.isArray(input.services)
    ? input.services.slice(0, 50).map((s: any) => ({
        id: /^[\w-]{1,80}$/.test(s?.id || '') ? s.id : crypto.randomUUID(),
        name: text(s?.name, 150),
        description: text(s?.description, 1000),
        quantity: Number(s?.quantity),
        requirements: Array.isArray(s?.requirements) ? s.requirements.filter((x: any) => REQUIREMENTS.includes(x)) : [],
      }))
    : [];
  if (!client || !entered_by || !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(received_at) || !countries.length || !cities.length || !dates.length || !services.length) return null;
  if (dates.some((d: any) => !DATE.test(d.start) || !DATE.test(d.end) || d.end < d.start)) return null;
  if (services.some((s: any) => !s.name || !Number.isInteger(s.quantity) || s.quantity < 1 || s.quantity > 1000) || new Set(services.map((s: any) => s.id)).size !== services.length) return null;
  return { client, received_at, entered_by, countries, cities, dates, services };
}

export async function listTasks(): Promise<TaskSummary[]> {
  const rows = await all<TaskRow>('SELECT id,reference,client,stage,version,created_by,created_at,updated_at,state_json FROM tasks ORDER BY id DESC LIMIT 300');
  return rows.map(({ state_json, ...r }) => ({ ...r, request: (JSON.parse(state_json) as TaskState).request }));
}

export async function createTask(request: Request, actor: Actor) {
  if (!canEdit(actor)) return jsonError('View-only account', 403);
  const body = (await request.json()) as { request?: unknown };
  const item = validRequest(body.request);
  if (!item) return jsonError('Complete the client, received time, countries, cities, dates and services');
  const state: TaskState = { request: item, supplier_requests: [], offers: [], pricing: [], client_sent_at: null, approval: null, work_orders: [], providers: [], protocol_sent_at: null, task_started_at: null };
  const at = now();
  const result = await run('INSERT INTO tasks (client,state_json,stage,version,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?)', [item.client, JSON.stringify(state), 'intake', 1, actor.username, at, at]);
  const id = result.lastInsertRowid!;
  const reference = `MESA-T-${new Date().getUTCFullYear()}-${String(id).padStart(6, '0')}`;
  await run('UPDATE tasks SET reference=? WHERE id=?', [reference, id]);
  await run('INSERT INTO task_events (task_id,kind,actor,detail_json,created_at) VALUES (?,?,?,?,?)', [id, 'created', actor.username, JSON.stringify(item), at]);
  return json({ id, reference }, 201);
}

export async function getTaskDetail(id: number | string): Promise<TaskDetail | null> {
  const row = await first<TaskRow>('SELECT * FROM tasks WHERE id=?', [id]);
  if (!row) return null;
  const [events, files] = await Promise.all([
    all<Omit<TaskEvent, 'detail'> & { detail_json: string }>('SELECT id,kind,actor,detail_json,created_at FROM task_events WHERE task_id=? ORDER BY id DESC LIMIT 100', [id]),
    all<TaskFile>('SELECT id,category,subject_id,name,mime_type,uploaded_by,created_at FROM task_files WHERE task_id=? ORDER BY created_at DESC', [id]),
  ]);
  const { state_json, ...rest } = row;
  const task: Task = { ...rest, state: JSON.parse(state_json) };
  return { task, events: events.map(({ detail_json, ...e }) => ({ ...e, detail: JSON.parse(detail_json) })), files };
}

function stageOf(s: TaskState): Stage {
  if (s.task_started_at) return 'started';
  if (s.protocol_sent_at) return 'ready';
  if (s.approval?.status === 'approved') return 'fulfillment';
  if (s.approval?.status === 'rejected') return 'revision';
  if (s.client_sent_at) return 'awaiting_client';
  if (s.pricing.length) return 'quote_ready';
  if (s.offers.length) return 'costing';
  if (s.supplier_requests.length) return 'sourcing';
  return 'intake';
}

const selectedSupplierFor = (s: TaskState, serviceId: string) =>
  s.offers.find(o => o.id === s.pricing.find(x => x.service_id === serviceId)?.offer_id)?.supplier_id;

/** Applies one workflow step with optimistic concurrency (version check). */
export async function taskAction(request: Request, actor: Actor, id: string) {
  if (!canEdit(actor)) return jsonError('View-only account', 403);
  const body = (await request.json()) as { kind?: string; payload?: any; version?: number };
  const row = await first<TaskRow>('SELECT * FROM tasks WHERE id=?', [id]);
  if (!row) return jsonError('Task not found', 404);
  if (body.version !== row.version) return jsonError('This task changed in another session. Reload before saving.', 409);
  const state = JSON.parse(row.state_json) as TaskState;
  const p = body.payload || {}, kind = body.kind, services = state.request.services;
  let detail: unknown = {};

  if (kind === 'request_update') {
    const next = validRequest(p.request);
    if (!next) return jsonError('Complete the required request details');
    const previous = state.request;
    state.request = next;
    const valid = new Set(next.services.map(s => s.id));
    state.supplier_requests = state.supplier_requests.map(r => ({ ...r, service_ids: r.service_ids.filter(x => valid.has(x)) })).filter(r => r.service_ids.length);
    state.offers = state.offers.filter(o => valid.has(o.service_id));
    state.pricing = []; state.client_sent_at = null; state.approval = null; state.work_orders = [];
    state.providers = state.providers.filter(v => valid.has(v.service_id));
    state.protocol_sent_at = null; state.task_started_at = null;
    detail = { previous, updated: next, downstream_reset: true };
  } else if (kind === 'supplier_request') {
    const supplier = await first<{ id: string; name: string }>('SELECT id,name FROM suppliers WHERE id=?', [text(p.supplier_id, 80)]);
    const service_ids = Array.isArray(p.service_ids) ? [...new Set<string>(p.service_ids)].filter(x => services.some(s => s.id === x)) : [];
    if (!supplier || !service_ids.length) return jsonError('Choose a supplier and at least one requested service');
    const entry = { id: crypto.randomUUID(), supplier_id: supplier.id, supplier_name: supplier.name, service_ids, sent_at: now(), notes: text(p.notes, 1000) };
    state.supplier_requests.push(entry); detail = entry;
  } else if (kind === 'offer_add') {
    const service_id = text(p.service_id, 80), supplier_id = text(p.supplier_id, 80), cost_usd = Number(p.cost_usd);
    if (!state.supplier_requests.some(r => r.supplier_id === supplier_id && r.service_ids.includes(service_id))) return jsonError('Record the supplier cost request for this service first');
    if (!Number.isFinite(cost_usd) || cost_usd < 0 || cost_usd > 100_000_000 || p.all_inclusive !== true) return jsonError('Enter the all-inclusive supplier cost in USD, including tax');
    const entry = { id: crypto.randomUUID(), supplier_id, service_id, cost_usd, details: text(p.details, 1000), received_at: now() };
    state.offers.push(entry); detail = entry;
  } else if (kind === 'pricing_set') {
    const entries: any[] = Array.isArray(p.pricing) ? p.pricing : [];
    if (entries.length !== services.length) return jsonError('Price every requested service');
    const chosen = [];
    for (const s of services) {
      const x = entries.find(v => v.service_id === s.id), offer = state.offers.find(o => o.id === x?.offer_id && o.service_id === s.id), sell = Number(x?.sell_usd);
      if (!offer || x?.sell_usd === '' || !Number.isFinite(sell) || sell < 0 || sell > 100_000_000) return jsonError('Choose a supplier offer and selling price for every service');
      chosen.push({ service_id: s.id, offer_id: offer.id, sell_usd: sell });
    }
    state.pricing = chosen; state.client_sent_at = null; state.approval = null; state.work_orders = []; state.providers = []; state.protocol_sent_at = null; state.task_started_at = null;
    detail = { pricing: chosen };
  } else if (kind === 'client_sent') {
    if (state.pricing.length !== services.length) return jsonError('Complete the quotation pricing first');
    state.client_sent_at = now(); state.approval = null;
    detail = { sent_at: state.client_sent_at, channel: text(p.channel, 100) };
  } else if (kind === 'approval') {
    if (!state.client_sent_at) return jsonError('Mark the estimate sent to the client first');
    if (!['approved', 'rejected'].includes(p.status)) return jsonError('Choose approved or rejected');
    state.approval = { status: p.status, at: now(), notes: text(p.notes, 1000) }; detail = state.approval;
  } else if (kind === 'work_order_sent') {
    if (state.approval?.status !== 'approved') return jsonError('Client approval is required first');
    const suppliers = new Set(state.pricing.map(x => state.offers.find(o => o.id === x.offer_id)?.supplier_id));
    const supplier_id = text(p.supplier_id, 80);
    if (!suppliers.has(supplier_id)) return jsonError('Choose a supplier selected in the quotation');
    const entry = { id: crypto.randomUUID(), supplier_id, sent_at: now(), notes: text(p.notes, 1000) };
    state.work_orders.push(entry); detail = entry;
  } else if (kind === 'provider_upsert') {
    if (state.approval?.status !== 'approved') return jsonError('Client approval is required first');
    if (!REQUIREMENTS.includes(p.type) || !services.some(s => s.id === p.service_id)) return jsonError('Choose a service and detail type');
    if (selectedSupplierFor(state, p.service_id) !== p.supplier_id) return jsonError('Choose the supplier selected for this service');
    const entry = { id: text(p.id, 80) || crypto.randomUUID(), type: p.type as Requirement, service_id: p.service_id, name: text(p.name, 150), contact: text(p.contact, 100), plate: text(p.plate, 80), supplier_id: text(p.supplier_id, 80) };
    if ((p.type === 'vehicle' && !entry.plate) || (p.type !== 'vehicle' && (!entry.name || !entry.contact))) return jsonError('Enter the plate for a vehicle or name and contact for personnel');
    const index = state.providers.findIndex(x => x.id === entry.id);
    if (index < 0) state.providers.push(entry); else state.providers[index] = entry;
    detail = entry;
  } else if (kind === 'protocol_sent') {
    if (state.approval?.status !== 'approved') return jsonError('Client approval is required first');
    const chosen = new Set(state.pricing.map(x => state.offers.find(o => o.id === x.offer_id)?.supplier_id));
    if ([...chosen].some(s => !state.work_orders.some(w => w.supplier_id === s))) return jsonError('Mark each selected supplier work order sent first');
    const files = await all<{ subject_id: string; category: string }>('SELECT subject_id,category FROM task_files WHERE task_id=?', [id]);
    for (const service of services) {
      for (const type of service.requirements) {
        const supplierId = selectedSupplierFor(state, service.id);
        const records = state.providers.filter(v => v.service_id === service.id && v.type === type && v.supplier_id === supplierId);
        if (!records.length) return jsonError(`Add ${type} details for ${service.name}`);
        const categories = type === 'vehicle' ? ['vehicle_photo', 'vehicle_license'] : type === 'driver' ? ['driver_headshot', 'driver_license'] : ['cpo_headshot'];
        if (records.some(v => categories.some(c => !files.some(f => f.subject_id === v.id && f.category === c)))) return jsonError(`Upload the required ${type} documents for ${service.name}`);
      }
    }
    state.protocol_sent_at = now();
    detail = { sent_at: state.protocol_sent_at, channel: text(p.channel, 100) };
  } else if (kind === 'task_started') {
    if (!state.protocol_sent_at) return jsonError('Mark the operations protocol sent first');
    state.task_started_at = now(); detail = { started_at: state.task_started_at };
  } else return jsonError('Unknown task action');

  const stage = stageOf(state), at = now();
  const result = await run('UPDATE tasks SET client=?,state_json=?,stage=?,version=version+1,updated_at=? WHERE id=? AND version=?', [state.request.client, JSON.stringify(state), stage, at, id, row.version]);
  if (result.changes !== 1) return jsonError('This task changed in another session. Reload before saving.', 409);
  await run('INSERT INTO task_events (task_id,kind,actor,detail_json,created_at) VALUES (?,?,?,?,?)', [id, kind, actor.username, JSON.stringify(detail), at]);
  return json({ ok: true, version: row.version + 1, stage });
}

const FILE_CATEGORIES = ['vehicle_photo', 'vehicle_license', 'driver_headshot', 'driver_license', 'cpo_headshot', 'protocol', 'work_order'];

export async function taskUpload(request: Request, actor: Actor, id: string) {
  if (!canEdit(actor)) return jsonError('View-only account', 403);
  const row = await first<{ state_json: string }>('SELECT state_json FROM tasks WHERE id=?', [id]);
  if (!row) return jsonError('Task not found', 404);
  const upload = await readUpload(request, 'file');
  const category = text(upload.fields.category, 40), subject_id = text(upload.fields.subject_id, 80);
  const state = JSON.parse(row.state_json) as TaskState;
  if (!FILE_CATEGORIES.includes(category) || !subject_id) return jsonError('Choose a document category and subject');
  const provider = state.providers.find(p => p.id === subject_id);
  if (!['protocol', 'work_order'].includes(category) && !provider) return jsonError('Save provider details before uploading documents');
  if (provider && ((category.startsWith('vehicle_') && provider.type !== 'vehicle') || (category.startsWith('driver_') && provider.type !== 'driver') || (category.startsWith('cpo_') && provider.type !== 'cpo')))
    return jsonError('Document type does not match the provider');
  if (upload.kind === 'none') return jsonError('Upload a JPG, PNG or PDF up to 10 MB');
  const fileId = crypto.randomUUID();
  const stored = await persistUpload(upload, { key: `tasks/${id}/${fileId}`, expectedPrefix: `tasks/${id}/`, allowedTypes: TASK_FILE_TYPES });
  if ('error' in stored) return jsonError(stored.error === 'invalid-file' ? 'Upload a JPG, PNG or PDF up to 10 MB' : stored.error, stored.status);
  const at = now();
  try {
    await run('INSERT INTO task_files (id,task_id,category,subject_id,name,mime_type,object_key,uploaded_by,created_at) VALUES (?,?,?,?,?,?,?,?,?)', [fileId, id, category, subject_id, stored.name, stored.contentType, stored.key, actor.username, at]);
  } catch (error) {
    await deleteObject(stored.key);
    throw error;
  }
  await run('INSERT INTO task_events (task_id,kind,actor,detail_json,created_at) VALUES (?,?,?,?,?)', [id, 'file_uploaded', actor.username, JSON.stringify({ category, subject_id, name: stored.name }), at]);
  return json({ ok: true, id: fileId }, 201);
}

export async function taskFile(id: string, fileId: string) {
  const row = await first<{ object_key: string; mime_type: string; name: string }>('SELECT * FROM task_files WHERE task_id=? AND id=?', [id, fileId]);
  if (!row) return notFound();
  const object = await getObject(row.object_key);
  if (!object) return notFound();
  return attachment(object as BodyInit, row.mime_type, row.name);
}

const escapeHtml = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Generates the supplier work order as a Word-compatible HTML document. */
export async function taskWorkOrder(id: string, supplierId: string) {
  const row = await first<{ reference: string; state_json: string }>('SELECT reference,state_json FROM tasks WHERE id=?', [id]);
  if (!row) return notFound();
  const s = JSON.parse(row.state_json) as TaskState;
  const supplier = await first<{ name: string }>('SELECT name FROM suppliers WHERE id=?', [supplierId]);
  const lines = s.pricing
    .map(p => ({ service: s.request.services.find(x => x.id === p.service_id), offer: s.offers.find(x => x.id === p.offer_id) }))
    .filter(x => x.offer?.supplier_id === supplierId && x.service);
  if (!supplier || !lines.length || s.approval?.status !== 'approved') return new Response('Work order unavailable', { status: 400 });
  const e = escapeHtml;
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{font:11pt Arial;color:#233642;margin:38px}h1{color:#b61931}header{border-bottom:3px solid #b61931;padding-bottom:16px}table{border-collapse:collapse;width:100%;margin:22px 0}th{background:#233642;color:white;text-align:left}td,th{padding:10px;border-bottom:1px solid #ccd4d7}.small{color:#66777d}</style></head><body><header><h1>MESA | WORK ORDER</h1><b>${e(row.reference)}</b></header><p><b>To:</b> ${e(supplier.name)}<br><b>Client:</b> ${e(s.request.client)}<br><b>Country:</b> ${e(s.request.countries.join(', '))}<br><b>City:</b> ${e(s.request.cities.join(', '))}<br><b>Dates:</b> ${e(s.request.dates.map(d => d.start + (d.end !== d.start ? ' to ' + d.end : '')).join('; '))}</p><table><tr><th>Service</th><th>Details</th><th>Quantity</th><th>Agreed all-inclusive cost (USD)</th></tr>${lines.map(x => `<tr><td>${e(x.service!.name)}</td><td>${e(x.service!.description)}</td><td>${x.service!.quantity}</td><td>${x.offer!.cost_usd.toFixed(2)}</td></tr>`).join('')}</table><p>Please confirm the assignment and provide applicable vehicle, driver and CPO details and documents before task start.</p><p class="small">Prepared by MESA Operations. Send this document to the selected supplier offline and mark it sent in the task tracker.</p></body></html>`;
  return attachment(html, 'application/msword; charset=utf-8', `${row.reference}-work-order.doc`);
}
