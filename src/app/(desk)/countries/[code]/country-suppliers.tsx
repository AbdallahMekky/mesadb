'use client';

import { useDeferredValue, useState } from 'react';
import { flatten } from '@/lib/format';
import type { Feedback, Supplier, SupplierDocument } from '@/lib/types';
import { SupplierCard } from '@/components/supplier-card';
import { Empty } from '@/components/ui';

export function CountrySuppliers({ suppliers, documents, feedback, editable }: { suppliers: Supplier[]; documents: SupplierDocument[]; feedback: Feedback[]; editable: boolean }) {
  const [query, setQuery] = useState('');
  const q = useDeferredValue(query).toLowerCase().trim();
  const docsOf = (s: Supplier) => documents.filter(d => d.supplier_id === s.id);
  const matched = suppliers.filter(
    s => !q || [s.name, s.service, s.contact_name, s.contact_email, s.contact_phone, flatten(s.facts), s.notes, s.rate_summary, ...docsOf(s).map(d => d.name)].join(' ').toLowerCase().includes(q),
  );
  return (
    <>
      <input
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="Filter suppliers or file names in this country"
        aria-label="Filter suppliers"
        className="field"
      />
      <section className="mt-8 space-y-4">
        {matched.length ? (
          matched.map(s => <SupplierCard key={s.id} supplier={s} documents={docsOf(s)} feedback={feedback.filter(f => f.supplier_id === s.id)} editable={editable} />)
        ) : (
          <Empty>No supplier matches this filter.</Empty>
        )}
      </section>
    </>
  );
}
