import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeading } from '@/components/ui';
import { countryName, plural } from '@/lib/format';
import { canEdit, requireActor } from '@/lib/session';
import { feedbackData, supplierData } from '@/lib/suppliers';
import { CountrySuppliers } from './country-suppliers';

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: countryName(decodeURIComponent((await params).code)) };
}

export default async function CountryPage({ params }: Props) {
  const code = decodeURIComponent((await params).code);
  const [actor, data, { feedback }] = await Promise.all([requireActor(), supplierData(), feedbackData()]);
  const suppliers = data.suppliers.filter(s => s.country.toLowerCase() === code.toLowerCase());
  const label = suppliers.length ? countryName(suppliers[0].country) : code;
  const ids = new Set(suppliers.map(s => s.id));
  return (
    <div>
      <p className="mb-4 text-sm text-muted">
        <Link href="/countries" className="text-teal">Countries</Link> / {label}
      </p>
      <PageHeading kicker="Country directory" title={label}>{plural(suppliers.length, 'supplier')} on file</PageHeading>
      <div className="mt-4">
        <CountrySuppliers
          suppliers={suppliers}
          documents={data.documents.filter(d => ids.has(d.supplier_id))}
          feedback={feedback.filter(f => ids.has(f.supplier_id))}
          editable={canEdit(actor)}
        />
      </div>
    </div>
  );
}
