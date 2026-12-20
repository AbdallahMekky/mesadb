import { CountryGrid } from '@/components/supplier-card';
import { ButtonLink, PageHeading, Stat } from '@/components/ui';
import { sortedCountries } from '@/lib/format';
import { supplierData } from '@/lib/suppliers';

export default async function HomePage() {
  const data = await supplierData();
  const countries = sortedCountries(data.suppliers);
  return (
    <div>
      <section className="dashboard-hero rounded-xl border border-line bg-surface p-5 shadow-card sm:p-8">
        <PageHeading kicker="Operations workspace" title="Find the right supplier, faster.">
          Browse suppliers by country or search services, documents and recorded rates across your directory.
        </PageHeading>
        <form action="/assistant" className="mt-7 flex max-w-[840px] flex-col gap-2.5 sm:flex-row">
          <label className="sr-only" htmlFor="supplier-search">Search suppliers</label>
          <input id="supplier-search" name="q" placeholder="Try “transport suppliers in UAE”" className="field mt-0 flex-1" />
          <button className="btn min-w-28">Search</button>
        </form>
      </section>
      <section className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat value={data.suppliers.length} label="Suppliers" />
        <Stat value={countries.length} label="Countries" />
        <Stat value={data.documents.length} label="Documents" />
      </section>
      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="eyebrow">Explore directory</div>
          <h2>Browse by country</h2>
          </div>
          <ButtonLink href="/countries" variant="secondary">All countries</ButtonLink>
        </div>
        <CountryGrid suppliers={data.suppliers} countries={countries} />
      </section>
      <section className="mt-10 grid gap-4 md:grid-cols-2">
        <article className="card flex flex-col items-start">
          <div className="eyebrow">Search assistant</div>
          <h2 className="my-2">Ask MESA</h2>
          <p className="mb-5 max-w-xl text-muted">Find supplier capabilities, documents and saved rate summaries with a plain-language question.</p>
          <ButtonLink href="/assistant" className="mt-auto">Open assistant</ButtonLink>
        </article>
        <article className="card flex flex-col items-start">
          <div className="eyebrow">Operations workflow</div>
          <h2 className="my-2">Track a request</h2>
          <p className="mb-5 max-w-xl text-muted">Manage supplier requests, pricing, approvals and delivery details in one place.</p>
          <ButtonLink href="/tasks" variant="secondary" className="mt-auto">Open task tracker</ButtonLink>
        </article>
      </section>
    </div>
  );
}
