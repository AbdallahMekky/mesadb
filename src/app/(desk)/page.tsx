import Link from 'next/link';
import { CountryGrid } from '@/components/supplier-card';
import { ButtonLink, PageHeading } from '@/components/ui';
import { countryName, sortedCountries } from '@/lib/format';
import { supplierData } from '@/lib/suppliers';

export default async function HomePage() {
  const data = await supplierData();
  const countries = sortedCountries(data.suppliers);
  const topMarkets = countries
    .map(country => ({
      country,
      label: countryName(country),
      count: data.suppliers.filter(supplier => supplier.country === country).length,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);
  const topMarketCount = Math.max(1, ...topMarkets.map(market => market.count));

  return (
    <div className="dashboard-page space-y-8">
      <section className="dashboard-hero grid gap-8 overflow-hidden rounded-[30px] border border-line-soft p-5 shadow-card sm:p-8 xl:grid-cols-[minmax(0,1.25fr)_minmax(300px,0.75fr)] xl:items-center xl:p-10">
        <div className="relative z-10">
          <PageHeading kicker="Your supplier network" title="Find the right supplier, faster.">
            Browse supplier profiles by market, or ask MESA to find the right capability for your next request.
          </PageHeading>
          <form action="/assistant" className="dashboard-search mt-7 flex max-w-[760px] flex-col gap-2.5 sm:flex-row">
            <label className="sr-only" htmlFor="supplier-search">Search suppliers</label>
            <input id="supplier-search" name="q" placeholder="Try “transport suppliers in UAE”" className="field mt-0 flex-1" />
            <button className="btn min-w-32">Ask MESA</button>
          </form>
          <ButtonLink href="/countries" variant="secondary" className="mt-3">Browse all suppliers</ButtonLink>
        </div>

        <aside className="dashboard-spotlight">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="eyebrow">Market spotlight</div>
              <h2 className="mt-1 text-xl">Your network at a glance</h2>
            </div>
            <span aria-hidden="true" className="dashboard-stat-icon">
              <svg viewBox="0 0 20 20" fill="none" className="size-5">
                <path d="M3 15.5h14M5.5 12V8m4.5 4V4m4.5 8V6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </span>
          </div>
          <div className="mt-5 flex items-baseline gap-2">
            <strong className="text-4xl font-bold tracking-[-0.06em] tabular-nums">{data.suppliers.length.toLocaleString()}</strong>
            <span className="text-sm text-muted">supplier profiles</span>
          </div>
          <div className="mt-4 grid gap-1">
            {topMarkets.length ? topMarkets.map(market => (
              <Link key={market.country} href={`/countries/${encodeURIComponent(market.country)}`} className="dashboard-market-row">
                <span className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate font-medium">{market.label}</span>
                  <strong className="tabular-nums">{market.count}</strong>
                </span>
                <span className="dashboard-market-track" aria-hidden="true">
                  <span className="dashboard-market-fill" style={{ width: `${market.count / topMarketCount * 100}%` }} />
                </span>
              </Link>
            )) : (
              <p className="rounded-xl bg-soft/65 px-3 py-4 text-sm text-muted">Your first market will appear here when you add a supplier.</p>
            )}
          </div>
          <ButtonLink href="/analytics" variant="secondary" className="mt-4 w-full justify-between">
            Explore network insights <span aria-hidden="true">→</span>
          </ButtonLink>
        </aside>
      </section>

      <section aria-label="Directory summary" className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Suppliers', value: data.suppliers.length, detail: 'Profiles in your directory' },
          { label: 'Markets', value: countries.length, detail: 'Countries represented' },
          { label: 'Documents', value: data.documents.length, detail: 'Linked supplier files' },
        ].map((stat, index) => (
          <article key={stat.label} className="dashboard-stat-card">
            <div className="mb-5 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-muted">{stat.label}</span>
              <span aria-hidden="true" className={`dashboard-stat-icon dashboard-stat-icon-${index + 1}`}>
                <span className="size-2 rounded-full bg-current" />
              </span>
            </div>
            <strong className="block text-3xl font-bold tracking-[-0.05em] tabular-nums">{stat.value.toLocaleString()}</strong>
            <p className="mt-1 text-xs text-muted">{stat.detail}</p>
          </article>
        ))}
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="eyebrow">Explore directory</div>
            <h2 className="mt-1.5">Browse by country</h2>
          </div>
          <ButtonLink href="/countries" variant="secondary">All countries</ButtonLink>
        </div>
        <CountryGrid suppliers={data.suppliers} countries={countries} />
      </section>

      <section className="grid gap-4 md:grid-cols-2">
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
