import type { Metadata } from 'next';
import { PageHeading } from '@/components/ui';
import { canEdit, requireActor } from '@/lib/session';
import { getTaskDetail } from '@/lib/tasks';
import { daysFor, initialQuote, newLine, type Quote } from './model';
import { QuotationBuilder } from './quotation-builder';

export const metadata: Metadata = { title: 'Quotation builder' };

/** Pre-fills the quotation from a priced task (`/quotation?task=<id>`). */
async function quoteFromTask(id: string): Promise<{ quote: Quote | null; error?: string }> {
  const detail = await getTaskDetail(id);
  if (!detail) return { quote: null, error: 'Could not load task quotation: Task unavailable' };
  const { task } = detail, request = task.state.request, pricing = task.state.pricing;
  if (pricing.length !== request.services.length) return { quote: null, error: 'Could not load task quotation: Complete task pricing first' };
  const quote = initialQuote();
  Object.assign(quote.fields, {
    number: task.reference,
    issued: new Date().toISOString().slice(0, 10),
    client: request.client,
    title: 'Services Proposal',
    mission: `${request.countries.join(', ')} · ${request.cities.join(', ')}`,
    prepared: request.entered_by,
  });
  quote.lines = request.services.map(service => {
    const price = pricing.find(p => p.service_id === service.id)!;
    const line = newLine();
    line.category = service.name;
    line.description = service.description;
    line.detail = `Task ${task.reference}`;
    line.countries = [...request.countries];
    line.cities = request.cities.map(city => ({ city, country: request.countries[0] }));
    line.periods = request.dates.map(d => ({ ...d }));
    line.qty = service.quantity;
    const days = daysFor(line) || 1;
    // Unit rate is derived from the agreed total (unrounded) so the quotation total matches the task price exactly.
    line.rate = price.sell_usd / (service.quantity * days);
    return line;
  });
  return { quote };
}

export default async function QuotationPage({ searchParams }: { searchParams: Promise<{ task?: string | string[] }> }) {
  const actor = await requireActor();
  if (!canEdit(actor)) return <PageHeading kicker="Access" title="Quotation builder">Quotation access is limited to MESA Admins and Editors.</PageHeading>;
  const { task } = await searchParams;
  const { quote, error } = typeof task === 'string' && /^\d+$/.test(task) ? await quoteFromTask(task) : { quote: null, error: undefined };
  return <QuotationBuilder initial={quote} loadError={error} />;
}
