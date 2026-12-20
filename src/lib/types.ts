// Shared types used by both server code and client components.
export type Role = 'admin' | 'editor' | 'viewer';

export type Supplier = {
  id: string;
  name: string;
  country: string;
  service: string;
  source_folder: string | null;
  updated_at: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  facts: Record<string, unknown>;
  notes?: string | null;
  rate_summary?: string | null;
};

export type SupplierDocument = {
  id: string;
  supplier_id: string;
  name: string;
  file_type: string | null;
  source_url: string | null;
  modified_at: string | null;
  expiry_date: string | null;
};

export type DirectoryData = { suppliers: Supplier[]; documents: SupplierDocument[] };

export type Feedback = {
  id: string;
  supplier_id: string;
  supplier_name: string;
  country: string;
  client_name: string;
  task_reference: string;
  service_used: string;
  driver_rating: number | null;
  cars_rating: number | null;
  cpo_rating: number | null;
  management_rating: number | null;
  driver_feedback: string | null;
  cars_feedback: string | null;
  cpo_feedback: string | null;
  management_feedback: string | null;
  overall_rating: number;
  comments: string | null;
  attachment_name: string | null;
  created_at: string;
  created_by: string;
};

// ── Task tracker ─────────────────────────────────────────────────────
export type Requirement = 'vehicle' | 'driver' | 'cpo';
export type ServiceRequest = { id: string; name: string; description: string; quantity: number; requirements: Requirement[] };
export type DateRange = { start: string; end: string };
export type TaskRequest = {
  client: string;
  received_at: string;
  entered_by: string;
  countries: string[];
  cities: string[];
  dates: DateRange[];
  services: ServiceRequest[];
};
export type SupplierRequestEntry = { id: string; supplier_id: string; supplier_name: string; service_ids: string[]; sent_at: string; notes: string };
export type Offer = { id: string; supplier_id: string; service_id: string; cost_usd: number; details: string; received_at: string };
export type Pricing = { service_id: string; offer_id: string; sell_usd: number };
export type Provider = { id: string; type: Requirement; service_id: string; name: string; contact: string; plate: string; supplier_id: string };
export type TaskState = {
  request: TaskRequest;
  supplier_requests: SupplierRequestEntry[];
  offers: Offer[];
  pricing: Pricing[];
  client_sent_at: string | null;
  approval: { status: 'approved' | 'rejected'; at: string; notes: string } | null;
  work_orders: { id: string; supplier_id: string; sent_at: string; notes: string }[];
  providers: Provider[];
  protocol_sent_at: string | null;
  task_started_at: string | null;
};
export type Stage =
  | 'intake' | 'sourcing' | 'costing' | 'quote_ready' | 'awaiting_client'
  | 'revision' | 'fulfillment' | 'ready' | 'started';
export type TaskSummary = {
  id: number; reference: string; client: string; stage: Stage; version: number;
  created_by: string; created_at: string; updated_at: string; request: TaskRequest;
};
export type Task = Omit<TaskSummary, 'request'> & { state: TaskState };
export type TaskEvent = { id: number; kind: string; actor: string; detail: unknown; created_at: string };
export type TaskFile = { id: string; category: string; subject_id: string; name: string; mime_type: string; uploaded_by: string; created_at: string };
export type TaskDetail = { task: Task; events: TaskEvent[]; files: TaskFile[] };

export const STAGE_NAMES: Record<Stage, string> = {
  intake: 'Request received',
  sourcing: 'Supplier requests',
  costing: 'Supplier costs',
  quote_ready: 'Quotation ready',
  awaiting_client: 'Awaiting client',
  revision: 'Client revision',
  fulfillment: 'Work orders and details',
  ready: 'Protocol sent',
  started: 'Task started',
};

export const FEEDBACK_FILE_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
];
export const TASK_FILE_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];
