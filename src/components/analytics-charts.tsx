import Link from 'next/link';
import type { AnalyticsData } from '@/lib/analytics';

type ChartItem = { label: string; value: number; color?: string };

export const ANALYTICS_COLORS = [
  'var(--color-chart-1)',
  'var(--color-chart-2)',
  'var(--color-chart-3)',
  'var(--color-chart-4)',
  'var(--color-chart-5)',
  'var(--color-chart-6)',
  'var(--color-chart-7)',
];
const COLORS = ANALYTICS_COLORS;
const MARKET_PALETTE = [
  { fill: 'var(--color-chart-1-soft)', accent: 'var(--color-chart-1)' },
  { fill: 'var(--color-chart-2-soft)', accent: 'var(--color-chart-2)' },
  { fill: 'var(--color-chart-3-soft)', accent: 'var(--color-chart-3)' },
  { fill: 'var(--color-chart-4-soft)', accent: 'var(--color-chart-4)' },
  { fill: 'var(--color-chart-5-soft)', accent: 'var(--color-chart-5)' },
  { fill: 'var(--color-chart-6-soft)', accent: 'var(--color-chart-6)' },
];

function EmptyChart({ title, description, action }: { title: string; description: string; action?: { href: string; label: string } }) {
  return (
    <div role="status" className="analytics-empty-state">
      <span aria-hidden="true" className="analytics-empty-mark">
        <svg viewBox="0 0 20 20" fill="none">
          <path d="M3 16.5h14M5.5 13V9m4.5 4V4m4.5 9V7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <div>
        <p className="text-sm font-semibold text-ink">{title}</p>
        <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">{description}</p>
      </div>
      {action && <Link href={action.href} className="btn btn-secondary btn-sm">{action.label}</Link>}
    </div>
  );
}

export function DonutChart({ items, label }: { items: ChartItem[]; label: string }) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const segments = items.map((item, index) => {
    const length = total ? (item.value / total) * circumference : 0;
    const segment = { ...item, color: item.color || COLORS[index % COLORS.length], length, offset };
    offset += length;
    return segment;
  });

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <svg viewBox="0 0 128 128" role="img" aria-label={`${label}. ${items.map(item => `${item.label}: ${item.value}`).join(', ')}`} className="size-36 shrink-0">
        <circle cx="64" cy="64" r={radius} fill="none" stroke="var(--color-chart-grid)" strokeWidth="13" />
        {segments.filter(segment => segment.value > 0).map(segment => (
          <circle
            key={segment.label}
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            stroke={segment.color}
            strokeWidth="13"
            strokeDasharray={`${segment.length} ${circumference}`}
            strokeDashoffset={-segment.offset}
            transform="rotate(-90 64 64)"
          />
        ))}
        <text x="64" y="61" textAnchor="middle" className="fill-ink text-[22px] font-bold">{total}</text>
        <text x="64" y="78" textAnchor="middle" className="fill-muted text-[8px] font-semibold tracking-[1.4px]">TOTAL</text>
      </svg>
      <ul className="grid w-full gap-2.5 text-sm">
        {segments.map(item => (
          <li key={item.label} className="flex items-center gap-2.5">
            <span aria-hidden="true" className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: item.color }} />
            <span className="min-w-0 flex-1 text-muted">{item.label}</span>
            <strong className="tabular-nums">{item.value}</strong>
            {total > 0 && <span className="w-10 text-right text-xs text-muted">{Math.round(item.value / total * 100)}%</span>}
          </li>
        ))}
        {!items.length && <li className="text-muted">No data recorded yet.</li>}
      </ul>
    </div>
  );
}
export function BarListChart({ items, label }: { items: ChartItem[]; label: string }) {
  const max = Math.max(1, ...items.map(item => item.value));
  if (!items.length) return <EmptyChart title="No activity to show yet" description="Once this part of your workspace has data, it will appear here." />;
  return (
    <ul aria-label={label} className="grid gap-4">
      {items.map((item, index) => (
        <li key={item.label}>
          <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-muted">{item.label}</span>
            <strong className="shrink-0 tabular-nums">{item.value}</strong>
          </div>
          <div className="analytics-bar-track" aria-hidden="true">
            <div
              className="analytics-bar-fill rounded-full"
              style={{ width: `${item.value / max * 100}%`, backgroundColor: item.color || COLORS[index % COLORS.length], animationDelay: `${index * 45}ms` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function TrendChart({ items, label }: { items: ChartItem[]; label: string }) {
  if (!items.some(item => item.value > 0)) {
    return <EmptyChart title="Your request trend starts here" description="Create a request to see activity and momentum across the last 12 months." action={{ href: '/tasks', label: 'Open task tracker' }} />;
  }
  const width = 640, height = 220, left = 38, right = 12, top = 14, bottom = 34;
  const plotWidth = width - left - right, plotHeight = height - top - bottom;
  const maxValue = Math.max(1, ...items.map(item => item.value));
  const ceiling = Math.ceil(maxValue / 4) * 4 || 1;
  const points = items.map((item, index) => ({
    ...item,
    x: left + (items.length <= 1 ? plotWidth / 2 : index / (items.length - 1) * plotWidth),
    y: top + plotHeight - item.value / ceiling * plotHeight,
  }));
  const path = points.reduce((result, point, index) => {
    if (!index) return `M ${point.x} ${point.y}`;
    const previous = points[index - 1];
    const controlX = (previous.x + point.x) / 2;
    return `${result} C ${controlX} ${previous.y}, ${controlX} ${point.y}, ${point.x} ${point.y}`;
  }, '');
  const areaPath = `${path} L ${points.at(-1)!.x} ${top + plotHeight} L ${points[0].x} ${top + plotHeight} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label}. ${items.map(item => `${item.label}: ${item.value}`).join(', ')}`} className="w-full overflow-visible">
      <defs>
        <linearGradient id="analytics-trend-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--color-chart-primary)" stopOpacity="0.2" />
          <stop offset="100%" stopColor="var(--color-chart-primary)" stopOpacity="0.01" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map(fraction => {
        const y = top + plotHeight * fraction;
        const value = Math.round(ceiling * (1 - fraction));
        return (
          <g key={fraction}>
            <line x1={left} x2={width - right} y1={y} y2={y} stroke="var(--color-chart-grid)" strokeDasharray={fraction === 1 ? undefined : '3 5'} />
            <text x={left - 9} y={y + 3} textAnchor="end" className="fill-muted text-[10px]">{value}</text>
          </g>
        );
      })}
      <path d={areaPath} fill="url(#analytics-trend-fill)" />
      <path d={path} fill="none" stroke="var(--color-chart-primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {points.map(point => (
        <g key={point.label}>
          <circle cx={point.x} cy={point.y} r="3.5" fill="var(--color-surface)" stroke="var(--color-chart-primary)" strokeWidth="2">
            <title>{`${point.label}: ${point.value} requests`}</title>
          </circle>
          <text x={point.x} y={height - 10} textAnchor="middle" className="fill-muted text-[9px]">{point.label}</text>
        </g>
      ))}
    </svg>
  );
}

export function TreeMapChart({ groups }: { groups: AnalyticsData['supplierHierarchy'] }) {
  const width = 900, height = 270, gap = 3;
  const total = groups.reduce((sum, group) => sum + group.value, 0);
  if (!total) return <EmptyChart title="No supplier coverage to map yet" description="Add suppliers to see how your markets and services fit together." />;
  let x = 0;
  const cells = groups.flatMap((group, groupIndex) => {
    const groupWidth = group.value / total * width;
    const palette = MARKET_PALETTE[groupIndex % MARKET_PALETTE.length];
    let y = 0;
    const children = group.services.map(service => {
      const cellHeight = service.value / group.value * height;
      const cell = {
        x: x + gap / 2,
        y: y + gap / 2,
        width: Math.max(0, groupWidth - gap),
        height: Math.max(0, cellHeight - gap),
        label: service.label,
        market: group.label,
        value: service.value,
        fill: palette.fill,
        accent: palette.accent,
      };
      y += cellHeight;
      return cell;
    });
    x += groupWidth;
    return children;
  });

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Supplier treemap. ${cells.map(cell => `${cell.market}, ${cell.label}: ${cell.value}`).join('; ')}`} className="w-full rounded-xl">
        {cells.map((cell, index) => (
          <g key={`${cell.market}-${cell.label}`}>
            <rect className="analytics-tile" x={cell.x} y={cell.y} width={cell.width} height={cell.height} rx="8" fill={cell.fill} stroke={cell.accent} strokeOpacity="0.28" strokeWidth="1.5" />
            <title>{`${cell.market} · ${cell.label}: ${cell.value} suppliers`}</title>
            {cell.width > 84 && cell.height > 28 && (
              <>
                <text x={cell.x + 10} y={cell.y + 20} fill="var(--color-ink)" className="text-[12px] font-bold">{cell.market}</text>
                <text x={cell.x + 10} y={cell.y + 38} fill="var(--color-muted)" className="text-[11px]">{cell.label} · {cell.value}</text>
              </>
            )}
            {cell.width <= 84 && cell.height > 20 && (
              <text x={cell.x + cell.width / 2} y={cell.y + cell.height / 2 + 4} textAnchor="middle" fill="var(--color-ink)" className="text-[10px] font-bold">{index + 1}</text>
            )}
          </g>
        ))}
      </svg>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
        {groups.map((group, index) => (
          <span key={group.label} className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: MARKET_PALETTE[index % MARKET_PALETTE.length].accent }} />
            {group.label} <strong className="text-ink">{group.value}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

export function RelationshipScatter({ items }: { items: AnalyticsData['supplierPerformance'] }) {
  if (!items.length) return <EmptyChart title="No supplier ratings yet" description="Record feedback to compare supplier ratings with review volume." />;
  const width = 640, height = 260, left = 44, right = 18, top = 16, bottom = 38;
  const plotWidth = width - left - right, plotHeight = height - top - bottom;
  const maxReviews = Math.max(1, ...items.map(item => item.count));
  const points = items.map(item => ({
    ...item,
    x: left + (item.average - 1) / 4 * plotWidth,
    y: top + plotHeight - item.count / maxReviews * plotHeight,
  }));
  const labels = [...points].sort((a, b) => b.count - a.count).slice(0, 5);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Supplier average rating compared with number of reviews. ${items.map(item => `${item.name}: ${item.average.toFixed(1)} stars from ${item.count} reviews`).join('; ')}`} className="w-full overflow-visible">
      {[0, 0.5, 1].map(fraction => {
        const y = top + plotHeight * fraction;
        const count = Math.round(maxReviews * (1 - fraction));
        return (
          <g key={fraction}>
            <line x1={left} x2={width - right} y1={y} y2={y} stroke="var(--color-chart-grid)" strokeDasharray={fraction === 1 ? undefined : '3 5'} />
            <text x={left - 8} y={y + 3} textAnchor="end" className="fill-muted text-[10px]">{count}</text>
          </g>
        );
      })}
      {[1, 2, 3, 4, 5].map(rating => {
        const x = left + (rating - 1) / 4 * plotWidth;
        return (
          <g key={rating}>
            <line x1={x} x2={x} y1={top} y2={top + plotHeight} stroke="var(--color-chart-grid)" />
            <text x={x} y={height - 12} textAnchor="middle" className="fill-muted text-[10px]">{rating} star{rating === 1 ? '' : 's'}</text>
          </g>
        );
      })}
      {points.map(point => (
        <circle key={point.name} cx={point.x} cy={point.y} r={Math.min(11, 5 + Math.sqrt(point.count) * 2)} fill="var(--color-chart-primary)" fillOpacity="0.78" stroke="var(--color-surface)" strokeWidth="2">
          <title>{`${point.name}: ${point.average.toFixed(1)} / 5 from ${point.count} reviews`}</title>
        </circle>
      ))}
      {labels.map(point => (
        <text key={`label-${point.name}`} x={point.x + 9} y={point.y - 7} className="fill-ink text-[9px] font-semibold">{point.name.slice(0, 18)}</text>
      ))}
    </svg>
  );
}

export function FlowChart({ items }: { items: AnalyticsData['stageFlows'] }) {
  if (!items.length) return <EmptyChart title="No workflow movement yet" description="As requests move through stages, their progress will be visualized here." />;
  const width = 720, height = 300, top = 24, bottom = 24;
  const fromNodes = [...new Set(items.map(item => item.from))];
  const toNodes = [...new Set(items.map(item => item.to))];
  const nodeY = (index: number, count: number) => top + (index + 0.5) * (height - top - bottom) / count;
  const maxFlow = Math.max(...items.map(item => item.value));
  const colors = new Map([...fromNodes, ...toNodes].map((node, index) => [node, COLORS[index % COLORS.length]]));
  const topFlows = [...items].sort((a, b) => b.value - a.value).slice(0, 4);

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Task stage transitions. ${items.map(item => `${item.from} to ${item.to}: ${item.value}`).join('; ')}`} className="w-full">
        {items.map(item => {
          const sourceIndex = fromNodes.indexOf(item.from);
          const targetIndex = toNodes.indexOf(item.to);
          const y1 = nodeY(sourceIndex, fromNodes.length);
          const y2 = nodeY(targetIndex, toNodes.length);
          const curve = (width - 280) / 2;
          return (
            <path
              key={`${item.from}-${item.to}`}
              d={`M 126 ${y1} C ${126 + curve} ${y1}, ${width - 126 - curve} ${y2}, ${width - 126} ${y2}`}
              fill="none"
              stroke={colors.get(item.from)}
              strokeOpacity="0.36"
              strokeWidth={2 + item.value / maxFlow * 10}
              strokeLinecap="round"
            >
              <title>{`${item.from} to ${item.to}: ${item.value} transition${item.value === 1 ? '' : 's'}`}</title>
            </path>
          );
        })}
        {fromNodes.map((node, index) => {
          const y = nodeY(index, fromNodes.length);
          return (
            <g key={`from-${node}`}>
              <rect x="4" y={y - 13} width="122" height="26" rx="6" fill={colors.get(node)} />
              <text x="12" y={y + 4} fill="white" className="text-[10px] font-semibold">{node}</text>
            </g>
          );
        })}
        {toNodes.map((node, index) => {
          const y = nodeY(index, toNodes.length);
          return (
            <g key={`to-${node}`}>
              <rect x={width - 126} y={y - 13} width="122" height="26" rx="6" fill={colors.get(node)} />
              <text x={width - 118} y={y + 4} fill="white" className="text-[10px] font-semibold">{node}</text>
            </g>
          );
        })}
      </svg>
      <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        {topFlows.map(item => (
          <li key={`${item.from}-${item.to}`} className="flex items-center justify-between gap-3 rounded-lg bg-soft/70 px-3 py-2">
            <span className="truncate text-muted">{item.from} <span aria-hidden="true">→</span> {item.to}</span>
            <strong className="shrink-0 tabular-nums">{item.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
