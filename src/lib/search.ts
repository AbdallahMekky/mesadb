// Plain-language supplier search used by "Ask MESA". Runs in the browser over
// the current directory (same ranking rules as the original desk).
import { countryName, flatten } from './format';
import type { DirectoryData, Supplier, SupplierDocument } from './types';

const STOP = new Set(['a', 'an', 'and', 'are', 'can', 'do', 'for', 'have', 'i', 'in', 'is', 'me', 'of', 'on', 'our', 'show', 'supplier', 'suppliers', 'the', 'to', 'what', 'which', 'with', 'find', 'need', 'who', 'we']);
const GENERIC = new Set(['rate', 'rates', 'price', 'pricing', 'document', 'documents', 'file', 'files']);

export type SearchHit = { s: Supplier; docs: SupplierDocument[]; score: number };

export function searchSuppliers(data: DirectoryData, query: string): SearchHit[] {
  const q = query.toLowerCase();
  const country = /(?:\buae\b|united arab emirates|dubai|abu dhabi)/.test(q) ? 'UAE'
    : /(?:\bksa\b|saudi|riyadh|jeddah)/.test(q) ? 'KSA'
    : /jordan|amman|aqaba/.test(q) ? 'Jordan'
    : /algeria|algiers/.test(q) ? 'Algeria' : null;
  const service = /transport|vehicle|chauffeur|driver|suv|sedan|bus|van/.test(q) ? 'Transport'
    : /security|protection|guard|cpo|ep\b/.test(q) ? 'Security' : null;
  const terms = (q.match(/[a-z0-9]+/g) || []).filter(t => t.length > 2 && !STOP.has(t) && !GENERIC.has(t));
  return data.suppliers
    .map(s => {
      const docs = data.documents.filter(d => d.supplier_id === s.id);
      const hay = [s.name, s.country, countryName(s.country), s.service, flatten(s.facts), s.notes, s.rate_summary, ...docs.map(d => d.name)].join(' ').toLowerCase();
      return { s, docs, hay, score: terms.reduce((n, t) => n + (hay.includes(t) ? 1 : 0), 0) };
    })
    .filter(x => (!country || x.s.country === country) && (!service || x.s.service === service || x.hay.includes(service.toLowerCase())) && (!terms.length || x.score > 0))
    .sort((a, b) => b.score - a.score || a.s.name.localeCompare(b.s.name))
    .map(({ s, docs, score }) => ({ s, docs, score }));
}
