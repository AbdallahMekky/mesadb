import type { Metadata } from 'next';
import { connection } from 'next/server';
import { ANALYTICS_COLORS, BarListChart, DonutChart, FlowChart, RelationshipScatter, TrendChart, TreeMapChart } from '@/components/analytics-charts';
import { InteractiveMarketMap } from '@/components/interactive-market-map';
import { ButtonLink, PageHeading } from '@/components/ui';
import { analyticsData } from '@/lib/analytics';

export const metadata: Metadata = { title: 'Analytics' };

function Metric({ label, value, detail, color }: { label: string; value: string | number; detail: string; color: string }) {
  return (
    <article className="card border-t-[3px]" style={{ borderTopColor: color }}>
      <div className="text-sm font-semibold text-muted">{label}</div>
      <div className="mt-2 text-3xl font-bold tracking-tight tabular-nums">{value}</div>
      <p className="mt-1.5 text-xs leading-relaxed text-muted">{detail}</p>
    </article>
  );
}

function ChartCard({ kicker, title, children, className = '' }: { kicker: string; title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      <div className="mb-5">
        <div className="eyebrow">{kicker}</div>
        <h2 className="mt-2 text-xl">{title}</h2>
      </div>
      {children}
    </section>
  );
}

export default async function AnalyticsPage() {
  await connection();
  const data = await analyticsData();
  const attention = data.compliance.expired
    ? `${data.compliance.expired} document${data.compliance.expired === 1 ? '' : 's'} appear expired. Review these with suppliers.`
    : data.compliance.dueSoon
      ? `${data.compliance.dueSoon} document${data.compliance.dueSoon === 1 ? '' : 's'} expire within 90 days. Start renewal follow-up.`
      : data.compliance.missingDate
        ? `${data.compliance.missingDate} document${data.compliance.missingDate === 1 ? ' has' : 's have'} no recorded expiry date, so renewal timing is unknown.`
        : 'No recorded document expiries need attention in the next 90 days.';

  return (
    <div className="space-y-7">
      <PageHeading kicker="Decision support" title="Analytics overview">
        A live view of supplier coverage, request flow, compliance health and service quality across your MESA data.
      </PageHeading>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Supplier network" value={data.supplierCount.toLocaleString()} detail={`Across ${data.countryCount} ${data.countryCount === 1 ? 'market' : 'markets'}`} color={ANALYTICS_COLORS[1]} />
        <Metric label="Requests recorded" value={data.taskCount.toLocaleString()} detail="All requests in the task tracker" color={ANALYTICS_COLORS[2]} />
        <Metric label="Average feedback" value={data.averageRating === null ? '—' : `${data.averageRating.toFixed(1)} / 5`} detail={data.averageRating === null ? 'No supplier ratings recorded yet' : 'From submitted supplier feedback'} color={ANALYTICS_COLORS[4]} />
        <Metric label="Renewals to review" value={(data.compliance.expired + data.compliance.dueSoon).toLocaleString()} detail={`${data.compliance.expired} expired · ${data.compliance.dueSoon} due within 90 days`} color={ANALYTICS_COLORS[0]} />
      </section>

      <section className="flex flex-col gap-4 rounded-xl border border-line border-l-4 border-l-[#d4a65f] bg-white p-5 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fbf4e8] text-[#ad7f35]">
            <svg viewBox="0 0 24 24" fill="none" className="size-5">
              <path d="M12 3 2.8 19h18.4L12 3Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
              <path d="M12 9v4m0 3h.01" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </span>
          <div className="max-w-3xl">
            <div className="eyebrow">Action signal</div>
            <h2 className="mt-1 text-lg">Compliance watch</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">{attention}</p>
            <p className="mt-1 text-xs text-muted">Based on expiry dates recorded in MESA; linked files are not scanned automatically.</p>
          </div>
        </div>
        <ButtonLink href="/compliance" variant="secondary" className="shrink-0">Review compliance</ButtonLink>
      </section>

      <ChartCard kicker="Time & trends" title="Requests created · last 12 months">
        <TrendChart items={data.monthlyTasks} label="Requests created per month over the last 12 months" />
      </ChartCard>

      <section className="grid gap-4 lg:grid-cols-2">
        <ChartCard kicker="Supplier footprint" title="Coverage by market">
          <DonutChart items={data.countries} label="Suppliers by market" />
        </ChartCard>
        <ChartCard kicker="Capability mix" title="Services in the directory">
          <BarListChart items={data.services} label="Suppliers by service" />
        </ChartCard>
      </section>

      <ChartCard kicker="Part-to-whole · hierarchy" title="Market to capability">
        <p className="mb-4 text-sm text-muted">Each market contains its service mix; block area represents supplier count.</p>
        <TreeMapChart groups={data.supplierHierarchy} />
      </ChartCard>

      <ChartCard kicker="Geography · regional coverage" title="Supplier markets · North Africa & Middle East">
        <InteractiveMarketMap mapped={data.mappedMarkets} unmapped={data.unmappedMarkets} markets={data.marketDetails} />
      </ChartCard>

      <section className="grid gap-4 lg:grid-cols-2">
        <ChartCard kicker="Request pipeline" title="Current workflow stages">
          <BarListChart
            items={data.stages.map((item, index) => ({ ...item, color: ANALYTICS_COLORS[index % ANALYTICS_COLORS.length] }))}
            label="Tasks by workflow stage"
          />
          <ButtonLink href="/tasks" variant="secondary" className="mt-5">Open task tracker</ButtonLink>
        </ChartCard>
        <ChartCard kicker="Part-to-whole" title="Stage composition">
          <DonutChart items={data.stages.map((item, index) => ({ ...item, color: ANALYTICS_COLORS[index % ANALYTICS_COLORS.length] }))} label="Tasks by workflow stage" />
        </ChartCard>
      </section>

      <ChartCard kicker="Flows · task lifecycle" title="How requests move between stages">
        <FlowChart items={data.stageFlows} />
      </ChartCard>

      <section className="grid gap-4 lg:grid-cols-2">
        <ChartCard kicker="Document health" title="Compliance portfolio">
          <DonutChart items={data.documentHealth.map((item, index) => ({
            ...item,
            color: [ANALYTICS_COLORS[1], ANALYTICS_COLORS[3], ANALYTICS_COLORS[0], '#b8c2ca'][index],
          }))} label="Documents by expiry status" />
          <p className="mt-4 text-xs leading-relaxed text-muted">Documents without a recorded expiry date cannot be included in renewal reminders.</p>
        </ChartCard>
        <ChartCard kicker="Distribution · renewal timing" title="Documents by expiry window">
          <BarListChart items={data.expiryBuckets.map((item, index) => ({
            ...item,
            color: [ANALYTICS_COLORS[0], ANALYTICS_COLORS[3], ANALYTICS_COLORS[4], ANALYTICS_COLORS[1], ANALYTICS_COLORS[2], ANALYTICS_COLORS[5]][index],
          }))} label="Document counts by time to expiry" />
          <p className="mt-4 text-xs leading-relaxed text-muted">Documents without a recorded date are excluded from these time windows.</p>
        </ChartCard>
      </section>

      <ChartCard kicker="Supplier experience" title="Feedback and ratings">
        <div className="grid gap-6 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div>
            <h3 className="mb-4 text-sm">Rating distribution</h3>
            <BarListChart items={data.ratingDistribution} label="Feedback count by star rating" />
          </div>
          <div>
            <h3 className="mb-3 text-sm">Highest-rated suppliers</h3>
            {data.topSuppliers.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[250px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      <th className="pb-2 pr-3 font-semibold">Supplier</th>
                      <th className="pb-2 pr-3 text-right font-semibold">Rating</th>
                      <th className="pb-2 text-right font-semibold">Reviews</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topSuppliers.map(supplier => (
                      <tr key={supplier.name} className="border-b border-line-soft last:border-0">
                        <td className="max-w-40 truncate py-2.5 pr-3 font-semibold">{supplier.name}</td>
                        <td className="py-2.5 pr-3 text-right tabular-nums">{supplier.average.toFixed(1)} <span className="text-amber">★</span></td>
                        <td className="py-2.5 text-right tabular-nums text-muted">{supplier.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="py-6 text-sm text-muted">No feedback has been recorded yet.</p>}
          </div>
        </div>
        <div className="mt-6 border-t border-line pt-5">
          <h3 className="mb-2 text-sm">Rating vs. review volume</h3>
          <p className="mb-2 text-xs text-muted">Each bubble is a supplier; further right means a higher average rating.</p>
          <RelationshipScatter items={data.supplierPerformance} />
        </div>
        <ButtonLink href="/feedback" variant="secondary" className="mt-5">Review supplier feedback</ButtonLink>
      </ChartCard>

      <p className="text-center text-xs text-muted">
        Insights use recorded MESA data. Ratings and expiry metrics reflect information entered by your team.
      </p>
    </div>
  );
}
