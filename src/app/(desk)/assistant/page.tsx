import type { Metadata } from 'next';
import { PageHeading } from '@/components/ui';
import { supplierData } from '@/lib/suppliers';
import { Assistant } from './assistant';

export const metadata: Metadata = { title: 'Ask MESA' };

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const [{ q }, data] = await Promise.all([searchParams, supplierData()]);
  return (
    <>
      <PageHeading kicker="Supplier search" title="Ask MESA">
        Ask about supplier locations, services, files and saved rates. Responses are drawn from the desk and link back to source documents.
      </PageHeading>
      <Assistant data={data} initialQuery={typeof q === 'string' ? q : ''} />
    </>
  );
}
