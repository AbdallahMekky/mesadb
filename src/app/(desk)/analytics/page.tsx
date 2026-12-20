import type { Metadata } from 'next';
import { connection } from 'next/server';
import { ANALYTICS_COLORS, BarListChart, DonutChart, FlowChart, RelationshipScatter, TrendChart, TreeMapChart } from '@/components/analytics-charts';
import { InteractiveMarketMap } from '@/components/interactive-market-map';
import { ButtonLink } from '@/components/ui';
import { analyticsData } from '@/lib/analytics';

export const metadata: Metadata = { title: 'Analytics' };

type MetricIcon = 'network' | 'tasks' | 'rating' | 'renewal';

const METRIC_ICON_PATHS: Record<MetricIcon, string> = {
  network: 'M6 6.5a2 2 0 1 0 0 .01ZM14 5.5a2 2 0 1 0 0 .01ZM10 14.5a2 2 0 1 0 0 .01ZM7.7 7.3l1.2 5.4m3.4-6.2-1.6 6.1m-4.1-5.8 2.2 6.2m3.6-6.8-2 6.8',
  tasks: 'M6 4.5h8l2 2V16a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 6 16V4.5Zm2.5 5h5m-5 3.5h5m-5-7h2',
  rating: 'm10 2.8 2.2 4.5 5 .7-3.6 3.5.8 5-4.4-2.4-4.4 2.4.8-5-3.6-3.5 5-.7L10 2.8Z',
  renewal: 'M10 2.5 17 5v4.8c0 3.4-2.8 6.2-7 8.2-4.2-2-7-4.8-7-8.2V5l7-2.5Zm-3 7.2 2 2 4-4',
};

function Metric({ label, value, detail, color, icon }: { label: string; value: string | number; detail: string; color: string; icon: MetricIcon }) {
  return (
    <article className="card analytics-metric relative isolate min-h-44 overflow-hidden p-5 sm:p-6" style={{ borderTopColor: color }}>
      <div className="relative z-10 flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-muted">{label}</span>
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-xl"
          style={{ color, backgroundColor: `color-mix(in srgb, ${color} 13%, var(--color-surface))` }}
        >
          <svg viewBox="0 0 20 20" fill="none" className="size-5">
            <path d={METRIC_ICON_PATHS[icon]} stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>
      <div className="relative z-10 mt-5 text-[2.4rem] leading-none font-bold tracking-[-0.06em] tabular-nums">{value}</div>
      <p className="relative z-10 mt-3 max-w-[19rem] text-xs leading-relaxed text-muted">{detail}</p>
    </article>
  );
}

function ChartCard({ kicker, title, children, className = '' }: { kicker: string; title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card analytics-panel ${className}`}>
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <div className="eyebrow">{kicker}</div>
          <h2 className="mt-2 text-xl">{title}</h2>
        </div>
        <span aria-hidden="true" className="analytics-chart-glyph">
          <svg viewBox="0 0 20 20" fill="none" className="size-4">
            <path d="M3 15.5h14M5.5 12V8m4.5 4V4.5m4.5 7.5V6.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </span>
      </header>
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
    <div className="analytics-page space-y-6">
      <section className="analytics-hero">
        <div className="relative z-10">
          <div className="eyebrow">Portfolio intelligence</div>
          <h1 className="mt-2">Analytics overview</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
            See supplier coverage, request flow, compliance health and service quality across your MESA workspace.
          </p>
        </div>
        <div className="analytics-live-indicator">
          <span aria-hidden="true" className="analytics-live-dot" />
          <span className="font-bold tracking-[0.12em] uppercase">Live workspace data</span>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <Metric icon="network" label="Supplier network" value={data.supplierCount.toLocaleString()} detail={`Across ${data.countryCount} ${data.countryCount === 1 ? 'market' : 'markets'}`} color={ANALYTICS_COLORS[1]} />
        <Metric icon="tasks" label="Requests recorded" value={data.taskCount.toLocaleString()} detail="All requests in the task tracker" color={ANALYTICS_COLORS[2]} />
        <Metric icon="rating" label="Average feedback" value={data.averageRating === null ? '—' : `${data.averageRating.toFixed(1)} / 5`} detail={data.averageRating === null ? 'No supplier ratings recorded yet' : 'From submitted supplier feedback'} color={ANALYTICS_COLORS[4]} />
        <Metric icon="renewal" label="Renewals to review" value={(data.compliance.expired + data.compliance.dueSoon).toLocaleString()} detail={`${data.compliance.expired} expired · ${data.compliance.dueSoon} due within 90 days`} color={ANALYTICS_COLORS[0]} />
      </section>

      <section className="analytics-watch flex flex-col gap-4 rounded-[18px] border border-line border-l-4 border-l-amber bg-surface p-5 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-soft text-amber">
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
        <InteractiveMarketMap mapped={data.mappedMarkets} markets={data.marketDetails} />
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
            color: [ANALYTICS_COLORS[1], ANALYTICS_COLORS[3], ANALYTICS_COLORS[0], '#7a8995'][index],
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
