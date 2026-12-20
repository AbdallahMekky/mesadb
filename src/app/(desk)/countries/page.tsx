import type { Metadata } from 'next';
import { CountryGrid } from '@/components/supplier-card';
import { PageHeading } from '@/components/ui';
import { sortedCountries } from '@/lib/format';
import { supplierData } from '@/lib/suppliers';

export const metadata: Metadata = { title: 'Countries' };

export default async function CountriesPage() {
  const data = await supplierData();
  return (
    <div className="space-y-8">
      <PageHeading kicker="Supplier directory" title="Countries">
        Choose a country to see its suppliers, services, notes, rates and source documents.
      </PageHeading>
      <CountryGrid suppliers={data.suppliers} countries={sortedCountries(data.suppliers)} />
    </div>
  );
}
