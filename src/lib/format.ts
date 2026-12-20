// Pure helpers shared by server and client components.
import type { DirectoryData, Supplier } from './types';

export const COUNTRY_ORDER = ['UAE', 'KSA', 'Jordan', 'Algeria'];
const COUNTRY_NAMES: Record<string, string> = { UAE: 'United Arab Emirates', KSA: 'Saudi Arabia', Jordan: 'Jordan', Algeria: 'Algeria' };

export const countryName = (code: string) => COUNTRY_NAMES[code] || code;
export const clean = (x: unknown) => String(x ?? '').trim();

/** Turns nested supplier "facts" JSON into readable text. */
export function flatten(x: unknown): string {
  if (Array.isArray(x)) return x.map(flatten).join(', ');
  if (x && typeof x === 'object') return Object.entries(x).map(([k, v]) => `${k}: ${flatten(v)}`).join('; ');
  return clean(x);
}

export const docsFor = (data: DirectoryData, s: Pick<Supplier, 'id'>) => data.documents.filter(d => d.supplier_id === s.id);

export function sortedCountries(suppliers: Supplier[]) {
  const rank = (c: string) => (COUNTRY_ORDER.includes(c) ? COUNTRY_ORDER.indexOf(c) : 99);
  return [...new Set(suppliers.map(s => s.country))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const usd = (x: unknown) => 'USD ' + Number(x || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const when = (x: string | null | undefined) => (x ? new Date(x).toLocaleString() : 'Not yet');
