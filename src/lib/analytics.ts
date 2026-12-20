import { all } from './db';
import { countryName } from './format';
import { MENA_MAP_COUNTRIES } from './mena-map';
import { STAGE_NAMES, type Stage } from './types';

type SupplierRow = {
  id: string;
  name: string;
  country: string | null;
  service: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
};
type DocumentRow = { expiry_date: string | null };
type TaskRow = { stage: string; created_at: string };
type FeedbackRow = { supplier_name: string; overall_rating: number };
type TaskEventRow = { task_id: number; kind: string; detail_json: string };
type ServiceGroup = { label: string; value: number };
type MarketGroup = { label: string; value: number; services: ServiceGroup[] };
type MarketSupplier = {
  id: string;
  name: string;
  service: string;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
};
type MarketDetail = {
  code: string | null;
  name: string;
  countryPath: string;
  supplierCount: number;
  services: ServiceGroup[];
  suppliers: MarketSupplier[];
};

export type AnalyticsData = {
  supplierCount: number;
  countryCount: number;
  taskCount: number;
  feedbackCount: number;
  averageRating: number | null;
  countries: { label: string; value: number }[];
  services: { label: string; value: number }[];
  supplierHierarchy: MarketGroup[];
  marketDetails: MarketDetail[];
  mappedMarkets: { label: string; value: number; latitude: number; longitude: number }[];
  unmappedMarkets: { label: string; value: number }[];
  stages: { label: string; value: number }[];
  monthlyTasks: { label: string; value: number }[];
  stageFlows: { from: string; to: string; value: number }[];
  documentHealth: { label: string; value: number }[];
  expiryBuckets: { label: string; value: number }[];
  ratingDistribution: { label: string; value: number }[];
  supplierPerformance: { name: string; average: number; count: number }[];
  topSuppliers: { name: string; average: number; count: number }[];
  compliance: { expired: number; dueSoon: number; valid: number; missingDate: number };
};

const increment = <K,>(map: Map<K, number>, key: K) => map.set(key, (map.get(key) || 0) + 1);
const STAGE_ORDER: Stage[] = ['intake', 'sourcing', 'costing', 'quote_ready', 'awaiting_client', 'revision', 'fulfillment', 'ready', 'started'];
const MARKET_COORDINATES: Record<string, { latitude: number; longitude: number }> = {
  UAE: { latitude: 24.45, longitude: 54.65 },
  'United Arab Emirates': { latitude: 24.45, longitude: 54.65 },
  KSA: { latitude: 23.89, longitude: 45.08 },
  'Saudi Arabia': { latitude: 23.89, longitude: 45.08 },
  Jordan: { latitude: 31.24, longitude: 36.51 },
  Algeria: { latitude: 28.03, longitude: 1.66 },
};
const MARKET_CODE_ALIASES: Record<string, string> = {
  UAE: 'ARE',
  'United Arab Emirates': 'ARE',
  KSA: 'SAU',
  'Saudi Arabia': 'SAU',
};

function mapCodeFor(rawCountry: string, label: string) {
  const alias = MARKET_CODE_ALIASES[rawCountry] || MARKET_CODE_ALIASES[label];
  if (alias) return alias;
  const found = MENA_MAP_COUNTRIES.find(country => country.code === rawCountry)
    || MENA_MAP_COUNTRIES.find(country => country.name.toLowerCase() === label.toLowerCase());
  return found && found.code !== '-99' ? found.code : null;
}

function stageAfterEvent(event: TaskEventRow): Stage | null {
  switch (event.kind) {
    case 'created':
    case 'request_update':
      return 'intake';
    case 'supplier_request':
      return 'sourcing';
    case 'offer_add':
      return 'costing';
    case 'pricing_set':
      return 'quote_ready';
    case 'client_sent':
      return 'awaiting_client';
    case 'approval': {
      const detail = JSON.parse(event.detail_json) as { status?: string };
      return detail.status === 'approved' ? 'fulfillment' : detail.status === 'rejected' ? 'revision' : null;
    }
    case 'work_order_sent':
    case 'provider_upsert':
      return 'fulfillment';
    case 'protocol_sent':
      return 'ready';
    case 'task_started':
      return 'started';
    default:
      return null;
  }
}

export async function analyticsData(): Promise<AnalyticsData> {
  const [suppliers, documents, tasks, feedback, taskEvents] = await Promise.all([
    all<SupplierRow>('SELECT country,service FROM suppliers'),
    all<DocumentRow>('SELECT expiry_date FROM documents'),
    all<TaskRow>('SELECT stage,created_at FROM tasks'),
    all<FeedbackRow>('SELECT supplier_name,overall_rating FROM supplier_feedback'),
    all<TaskEventRow>('SELECT task_id,kind,detail_json FROM task_events ORDER BY task_id,id'),
  ]);

  const countries = new Map<string, number>();
  const services = new Map<string, number>();
  const stages = new Map<string, number>();
  const hierarchy = new Map<string, Map<string, number>>();
  const marketDetails = new Map<string, {
    code: string | null;
    countryPath: string;
    services: Map<string, number>;
    suppliers: MarketSupplier[];
  }>();
  const mappedMarkets = new Map<string, { value: number; latitude: number; longitude: number }>();
  const unmappedMarkets = new Map<string, number>();
  for (const supplier of suppliers) {
    const rawCountry = supplier.country?.trim() || 'Unspecified';
    const market = countryName(rawCountry);
    const service = supplier.service?.trim() || 'Unspecified';
    increment(countries, market);
    increment(services, service);
    let marketServices = hierarchy.get(market);
    if (!marketServices) {
      marketServices = new Map<string, number>();
      hierarchy.set(market, marketServices);
    }
    increment(marketServices, service);
    let detail = marketDetails.get(market);
    if (!detail) {
      detail = { code: mapCodeFor(rawCountry, market), countryPath: rawCountry, services: new Map(), suppliers: [] };
      marketDetails.set(market, detail);
    }
    increment(detail.services, service);
    detail.suppliers.push({
      id: supplier.id,
      name: supplier.name,
      service,
      contactName: supplier.contact_name,
      contactEmail: supplier.contact_email,
      contactPhone: supplier.contact_phone,
    });
    const coordinates = MARKET_COORDINATES[rawCountry];
    if (coordinates) {
      const current = mappedMarkets.get(market) || { value: 0, ...coordinates };
      current.value++;
      mappedMarkets.set(market, current);
    } else increment(unmappedMarkets, market);
  }
  for (const task of tasks) {
    const stage = STAGE_NAMES[task.stage as Stage] || task.stage;
    increment(stages, stage);
  }

  const now = new Date();
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const monthBuckets = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + index, 1));
    return {
      key: date.toISOString().slice(0, 7),
      label: date.toLocaleDateString('en', { month: 'short', timeZone: 'UTC' }),
      value: 0,
    };
  });
  const monthByKey = new Map(monthBuckets.map(month => [month.key, month]));
  for (const task of tasks) {
    const date = new Date(task.created_at);
    const month = Number.isNaN(date.getTime()) ? undefined : monthByKey.get(date.toISOString().slice(0, 7));
    if (month) month.value++;
  }

  const compliance = { expired: 0, dueSoon: 0, valid: 0, missingDate: 0 };
  const expiryBuckets = new Map([
    ['Expired', 0],
    ['0-30 days', 0],
    ['31-60 days', 0],
    ['61-90 days', 0],
    ['91-180 days', 0],
    ['181+ days', 0],
  ]);
  for (const document of documents) {
    const value = document.expiry_date;
    const expiry = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00.000Z`) : null;
    if (!expiry || Number.isNaN(expiry.getTime()) || expiry.toISOString().slice(0, 10) !== value) {
      compliance.missingDate++;
      continue;
    }
    const daysLeft = Math.floor((expiry.getTime() - todayStart) / 86_400_000);
    if (daysLeft < 0) {
      compliance.expired++;
      increment(expiryBuckets, 'Expired');
    } else if (daysLeft <= 30) {
      compliance.dueSoon++;
      increment(expiryBuckets, '0-30 days');
    } else if (daysLeft <= 60) {
      compliance.dueSoon++;
      increment(expiryBuckets, '31-60 days');
    } else if (daysLeft <= 90) {
      compliance.dueSoon++;
      increment(expiryBuckets, '61-90 days');
    } else if (daysLeft <= 180) {
      compliance.valid++;
      increment(expiryBuckets, '91-180 days');
    } else {
      compliance.valid++;
      increment(expiryBuckets, '181+ days');
    }
  }

  const ratingCounts = new Map<number, number>();
  const supplierScores = new Map<string, { total: number; count: number }>();
  let ratingTotal = 0, validRatingCount = 0;
  for (const item of feedback) {
    const rating = Number(item.overall_rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) continue;
    ratingTotal += rating;
    validRatingCount++;
    increment(ratingCounts, rating);
    const score = supplierScores.get(item.supplier_name) || { total: 0, count: 0 };
    score.total += rating;
    score.count++;
    supplierScores.set(item.supplier_name, score);
  }

  const countryData = [...countries].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  const serviceData = [...services].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  const stageData = [...stages].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  const hierarchyData = [...hierarchy]
    .map(([label, marketServices]) => {
      const children = [...marketServices].map(([service, value]) => ({ label: service, value })).sort((a, b) => b.value - a.value);
      return { label, value: children.reduce((sum, item) => sum + item.value, 0), services: children };
    })
    .sort((a, b) => b.value - a.value);
  const marketDetailData = [...marketDetails]
    .map(([name, detail]) => ({
      code: detail.code,
      name,
      countryPath: detail.countryPath,
      supplierCount: detail.suppliers.length,
      services: [...detail.services].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
      suppliers: detail.suppliers.sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const flowCounts = new Map<string, { from: string; to: string; value: number }>();
  const lastStageByTask = new Map<number, Stage>();
  for (const event of taskEvents) {
    const currentStage = stageAfterEvent(event);
    if (!currentStage) continue;
    const previousStage = lastStageByTask.get(event.task_id);
    if (previousStage && previousStage !== currentStage) {
      const key = `${previousStage}:${currentStage}`;
      const flow = flowCounts.get(key) || {
        from: STAGE_NAMES[previousStage],
        to: STAGE_NAMES[currentStage],
        value: 0,
      };
      flow.value++;
      flowCounts.set(key, flow);
    }
    lastStageByTask.set(event.task_id, currentStage);
  }
  const orderedFlows = [...flowCounts.values()].sort((a, b) => {
    const from = STAGE_ORDER.findIndex(stage => STAGE_NAMES[stage] === a.from) - STAGE_ORDER.findIndex(stage => STAGE_NAMES[stage] === b.from);
    return from || STAGE_ORDER.findIndex(stage => STAGE_NAMES[stage] === a.to) - STAGE_ORDER.findIndex(stage => STAGE_NAMES[stage] === b.to);
  });
  const mappedMarketData = [...mappedMarkets].map(([label, point]) => ({ label, ...point })).sort((a, b) => a.label.localeCompare(b.label));
  const unmappedMarketData = [...unmappedMarkets].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  const ratingDistribution = [5, 4, 3, 2, 1].map(rating => ({
    label: `${rating} ${rating === 1 ? 'star' : 'stars'}`,
    value: ratingCounts.get(rating) || 0,
  }));
  const supplierPerformance = [...supplierScores]
    .map(([name, score]) => ({ name, average: score.total / score.count, count: score.count }))
    .sort((a, b) => b.average - a.average || b.count - a.count || a.name.localeCompare(b.name))
  const topSuppliers = supplierPerformance.slice(0, 5);

  return {
    supplierCount: suppliers.length,
    countryCount: countries.size,
    taskCount: tasks.length,
    feedbackCount: feedback.length,
    averageRating: validRatingCount ? ratingTotal / validRatingCount : null,
    countries: countryData,
    services: serviceData,
    supplierHierarchy: hierarchyData,
    marketDetails: marketDetailData,
    mappedMarkets: mappedMarketData,
    unmappedMarkets: unmappedMarketData,
    stages: stageData,
    monthlyTasks: monthBuckets.map(({ label, value }) => ({ label, value })),
    stageFlows: orderedFlows,
    documentHealth: [
      { label: 'Valid · 90+ days', value: compliance.valid },
      { label: 'Due in 90 days', value: compliance.dueSoon },
      { label: 'Expired', value: compliance.expired },
      { label: 'No expiry date', value: compliance.missingDate },
    ],
    expiryBuckets: [...expiryBuckets].map(([label, value]) => ({ label, value })),
    ratingDistribution,
    supplierPerformance,
    topSuppliers,
    compliance,
  };
}
