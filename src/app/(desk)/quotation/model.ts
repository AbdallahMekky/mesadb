// Quotation data model, presets and calculations (shared by the editor, the
// on-screen preview and the PDF generator).

export const REGIONS: Record<string, string[]> = {
  'Algeria': ['Algiers', 'Oran', 'Constantine', 'Annaba', 'Setif', 'Bejaia'], 'Angola': ['Luanda', 'Benguela', 'Huambo'], 'Benin': ['Cotonou', 'Porto-Novo'], 'Botswana': ['Gaborone', 'Francistown'], 'Burkina Faso': ['Ouagadougou', 'Bobo-Dioulasso'], 'Burundi': ['Bujumbura', 'Gitega'], 'Cabo Verde': ['Praia', 'Mindelo'], 'Cameroon': ['Yaounde', 'Douala'], 'Central African Republic': ['Bangui'], 'Chad': ['N’Djamena', 'Moundou'], 'Comoros': ['Moroni'], 'Congo': ['Brazzaville', 'Pointe-Noire'], 'Democratic Republic of the Congo': ['Kinshasa', 'Lubumbashi', 'Goma'], 'Djibouti': ['Djibouti City'], 'Egypt': ['Cairo', 'Alexandria', 'Giza', 'Sharm El Sheikh', 'Hurghada', 'Luxor'], 'Equatorial Guinea': ['Malabo', 'Bata'], 'Eritrea': ['Asmara'], 'Eswatini': ['Mbabane', 'Manzini'], 'Ethiopia': ['Addis Ababa', 'Dire Dawa'], 'Gabon': ['Libreville', 'Port-Gentil'], 'Gambia': ['Banjul', 'Serekunda'], 'Ghana': ['Accra', 'Kumasi', 'Tamale'], 'Guinea': ['Conakry'], 'Guinea-Bissau': ['Bissau'], 'Ivory Coast': ['Abidjan', 'Yamoussoukro'], 'Kenya': ['Nairobi', 'Mombasa', 'Kisumu'], 'Lesotho': ['Maseru'], 'Liberia': ['Monrovia'], 'Libya': ['Tripoli', 'Benghazi', 'Misrata'], 'Madagascar': ['Antananarivo', 'Toamasina'], 'Malawi': ['Lilongwe', 'Blantyre'], 'Mali': ['Bamako', 'Timbuktu'], 'Mauritania': ['Nouakchott', 'Nouadhibou'], 'Mauritius': ['Port Louis', 'Curepipe'], 'Morocco': ['Rabat', 'Casablanca', 'Marrakesh', 'Tangier', 'Fes'], 'Mozambique': ['Maputo', 'Beira'], 'Namibia': ['Windhoek', 'Walvis Bay'], 'Niger': ['Niamey'], 'Nigeria': ['Abuja', 'Lagos', 'Kano', 'Port Harcourt'], 'Rwanda': ['Kigali'], 'Sao Tome and Principe': ['Sao Tome'], 'Senegal': ['Dakar', 'Thies'], 'Seychelles': ['Victoria'], 'Sierra Leone': ['Freetown'], 'Somalia': ['Mogadishu', 'Hargeisa'], 'South Africa': ['Johannesburg', 'Cape Town', 'Pretoria', 'Durban'], 'South Sudan': ['Juba'], 'Sudan': ['Khartoum', 'Port Sudan'], 'Tanzania': ['Dar es Salaam', 'Dodoma', 'Arusha'], 'Togo': ['Lome'], 'Tunisia': ['Tunis', 'Sfax', 'Sousse'], 'Uganda': ['Kampala', 'Entebbe'], 'Zambia': ['Lusaka', 'Ndola'], 'Zimbabwe': ['Harare', 'Bulawayo'],
  'Bahrain': ['Manama', 'Muharraq'], 'Iran': ['Tehran', 'Isfahan', 'Shiraz'], 'Iraq': ['Baghdad', 'Erbil', 'Basra'], 'Israel': ['Jerusalem', 'Tel Aviv', 'Haifa'], 'Jordan': ['Amman', 'Aqaba', 'Irbid'], 'Kuwait': ['Kuwait City'], 'Lebanon': ['Beirut', 'Tripoli'], 'Oman': ['Muscat', 'Salalah'], 'Palestine': ['Ramallah', 'Gaza City', 'Bethlehem'], 'Qatar': ['Doha', 'Al Rayyan'], 'Saudi Arabia': ['Riyadh', 'Jeddah', 'Dammam', 'Mecca', 'Medina'], 'Syria': ['Damascus', 'Aleppo'], 'Turkey': ['Istanbul', 'Ankara', 'Izmir'], 'United Arab Emirates': ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman'], 'Yemen': ['Sana’a', 'Aden'],
};
export const COUNTRY_LIST = Object.keys(REGIONS).sort();

export const BANK_DETAILS = 'Bank Name: Mashreq\nAccount Name: Middle East Security Advisory L.L.C-FZ\nAccount Number: 019101070184\nIBAN: AE500330000019101070184\nSwift Code: BOMLAEAD';

export const CANCELLATION_PRESETS = {
  standard: { label: 'Standard', text: 'On acceptance of MESA confirmation: 5 or more days before commencement, no charge; less than 5 days but at least 48 hours, 50% of the confirmed booking value; less than 48 hours, 100%.' },
  flexible: { label: 'Flexible 48 hours', text: 'Cancellation more than 48 hours before commencement: no charge. Within 48 hours: 100% of the confirmed booking value.' },
  strict: { label: 'Non-refundable', text: 'All confirmed services are non-refundable following written booking confirmation.' },
} as const;
export const PAYMENT_PRESETS = {
  invoice: { label: 'Upon invoice', text: '100% payment upon invoice.' },
  advance: { label: 'In advance', text: '100% payment in advance before service commencement.' },
  split: { label: '50/50 split', text: '50% deposit on confirmation; remaining 50% before service commencement.' },
  net30: { label: 'Net 30 days', text: 'Payment due within 30 days of invoice.' },
} as const;

export const FIELD_SPECS = [
  ['number', 'Quotation reference', 'MESA-'],
  ['issued', 'Issued date', ''],
  ['valid', 'Valid until', ''],
  ['title', 'Proposal title', 'Secure Transportation Services Proposal'],
  ['client', 'Client', ''],
  ['attention', 'Attention', ''],
  ['mission', 'Mission details', ''],
  ['prepared', 'Prepared by', 'MESA Operations'],
] as const;
export type FieldKey = (typeof FIELD_SPECS)[number][0];

export type Period = { start: string; end: string };
export type Line = {
  category: string; description: string; detail: string;
  countries: string[]; cities: { country: string; city: string }[]; periods: Period[];
  qty: number | string; rate: number | string; hours: string; extraHour: string; extraKm: string;
};
export type Quote = {
  fields: Record<FieldKey, string>;
  notes: string; terms: string; cancellation: string; payment: string; includeBank: boolean;
  lines: Line[];
};

export const newLine = (): Line => ({ category: '', description: '', detail: '', countries: [], cities: [], periods: [{ start: '', end: '' }], qty: 1, rate: '', hours: '', extraHour: '', extraKm: '' });

export const initialQuote = (): Quote => ({
  fields: Object.fromEntries(FIELD_SPECS.map(([k, , v]) => [k, v])) as Record<FieldKey, string>,
  notes: '',
  terms: 'Availability and written confirmation. Vehicle availability and final arrangements are subject to written booking confirmation.\n\nCity and inter-city scope. Rates apply to the routes listed in the service schedule.\n\nNo-show. A no-show is subject to the full confirmed service charge.\n\nConfidentiality. Client and mission information will be treated as confidential.',
  cancellation: CANCELLATION_PRESETS.standard.text,
  payment: PAYMENT_PRESETS.invoice.text,
  includeBank: true,
  lines: [newLine()],
});

/** Number of unique calendar days covered by a line's periods (capped at 366). */
export function daysFor(line: Pick<Line, 'periods'>) {
  const days = new Set<string>();
  for (const p of line.periods || []) {
    if (!p.start) continue;
    const a = Date.parse(p.start + 'T00:00:00Z'), b = Date.parse((p.end || p.start) + 'T00:00:00Z');
    if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) continue;
    for (let t = a; t <= b && days.size < 366; t += 86_400_000) days.add(new Date(t).toISOString().slice(0, 10));
  }
  return days.size;
}

export const money = (v: unknown) => Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Validates and normalises a draft loaded from a JSON file. */
export function parseDraft(raw: unknown): Quote {
  const v = raw as Partial<Quote>;
  if (!v || typeof v !== 'object' || !v.fields || !Array.isArray(v.lines) || v.lines.length > 100) throw new Error('Invalid draft');
  const base = initialQuote();
  return {
    ...base,
    fields: { ...base.fields, ...Object.fromEntries(Object.entries(v.fields).filter(([k]) => k in base.fields).map(([k, x]) => [k, String(x ?? '')])) },
    notes: typeof v.notes === 'string' ? v.notes : base.notes,
    terms: typeof v.terms === 'string' ? v.terms : base.terms,
    cancellation: typeof v.cancellation === 'string' ? v.cancellation : base.cancellation,
    payment: typeof v.payment === 'string' ? v.payment : base.payment,
    includeBank: typeof v.includeBank === 'boolean' ? v.includeBank : base.includeBank,
    lines: v.lines.map(l => ({ ...newLine(), ...l, countries: l.countries || [], cities: l.cities || [], periods: l.periods?.length ? l.periods : [{ start: '', end: '' }] })),
  };
}
