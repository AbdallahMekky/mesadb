'use client';

import Link from 'next/link';
import { useState, type KeyboardEvent } from 'react';
import { MENA_MAP_COUNTRIES, MENA_MAP_VIEWBOX } from '@/lib/mena-map';
import type { AnalyticsData } from '@/lib/analytics';

type MarketSelection = { code: string | null; name: string };
type MarketDetails = AnalyticsData['marketDetails'][number];

const CODE_BY_MARKET: Record<string, string> = {
  Algeria: 'DZA',
  Jordan: 'JOR',
  'Saudi Arabia': 'SAU',
  'United Arab Emirates': 'ARE',
};

function getSelectionDetails(selection: MarketSelection, markets: MarketDetails[]) {
  const matches = markets.filter(market => selection.code ? market.code === selection.code : market.name === selection.name);
  if (!matches.length) return null;

  const services = new Map<string, number>();
  const suppliers = new Map<string, MarketDetails['suppliers'][number]>();
  for (const market of matches) {
    for (const service of market.services) services.set(service.label, (services.get(service.label) || 0) + service.value);
    for (const supplier of market.suppliers) suppliers.set(supplier.id, supplier);
  }
  return {
    name: selection.name,
    countryPath: matches[0].countryPath,
    supplierCount: [...suppliers.values()].length,
    services: [...services].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
    suppliers: [...suppliers.values()].sort((a, b) => a.name.localeCompare(b.name)),
  };
}

function activateWithKeyboard(event: KeyboardEvent<SVGElement>, onActivate: () => void) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    onActivate();
  }
}

export function InteractiveMarketMap({
  mapped,
  markets,
}: {
  mapped: AnalyticsData['mappedMarkets'];
  markets: AnalyticsData['marketDetails'];
}) {
  const [selection, setSelection] = useState<MarketSelection | null>(null);

  const width = MENA_MAP_VIEWBOX.width, height = MENA_MAP_VIEWBOX.height;
  const west = -18, east = 72, south = 4, north = 46;
  const project = (longitude: number, latitude: number) => ({
    x: (longitude - west) / (east - west) * width,
    y: (north - latitude) / (north - south) * height,
  });
  const countsByCode = new Map<string, number>();
  const countsByName = new Map<string, number>();
  for (const market of markets) {
    countsByName.set(market.name, (countsByName.get(market.name) || 0) + market.supplierCount);
    if (market.code) countsByCode.set(market.code, (countsByCode.get(market.code) || 0) + market.supplierCount);
  }
  const selectedDetails = selection ? getSelectionDetails(selection, markets) : null;
  const marketCodes = new Set<string>(MENA_MAP_COUNTRIES.map(country => country.code).filter(code => code !== '-99'));
  const plottedMarkets = markets.filter(market => market.code && marketCodes.has(market.code));
  const unplottedMarkets = markets.filter(market => !market.code || !marketCodes.has(market.code));

  return (
    <div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Interactive supplier map of North Africa and the Middle East. Click a country to see its suppliers. ${markets.map(market => `${market.name}: ${market.supplierCount} suppliers`).join('; ')}`}
          className="market-map w-full rounded-2xl border border-line-soft"
        >
          <rect width={width} height={height} fill="var(--color-map-water)" />
          {[10, 20, 30, 40].map(latitude => {
            const y = project(0, latitude).y;
            return <line key={`lat-${latitude}`} x1="0" x2={width} y1={y} y2={y} stroke="var(--color-map-grid)" strokeDasharray="2 7" />;
          })}
          {[-10, 10, 30, 50, 70].map(longitude => {
            const x = project(longitude, 20).x;
            return <line key={`lon-${longitude}`} x1={x} x2={x} y1="0" y2={height} stroke="var(--color-map-grid)" strokeDasharray="2 7" />;
          })}
          {MENA_MAP_COUNTRIES.map(country => {
            const supplierCount = countsByCode.get(country.code) || countsByName.get(country.name) || 0;
            const selected = selection?.code ? selection.code === country.code : selection?.name === country.name;
            const selectCountry = () => setSelection({ code: country.code === '-99' ? null : country.code, name: country.name });
            return (
              <path
                key={`${country.code}-${country.name}`}
                d={country.path}
                role="button"
                tabIndex={0}
                aria-label={`${country.name}, ${supplierCount} suppliers. Show market details.`}
                aria-pressed={selected}
                onClick={selectCountry}
                onKeyDown={event => activateWithKeyboard(event, selectCountry)}
                fill={selected ? 'var(--color-map-selected)' : supplierCount ? 'var(--color-map-filled)' : 'var(--color-map-empty)'}
                stroke={selected ? 'var(--color-chart-primary)' : supplierCount ? 'var(--color-map-border)' : 'var(--color-line)'}
                strokeWidth={selected ? '2.4' : supplierCount ? '1.6' : '1.1'}
                strokeLinejoin="round"
                className="cursor-pointer transition-colors focus-visible:outline-none"
              >
                <title>{`${country.name} · ${supplierCount} suppliers · click for details`}</title>
              </path>
            );
          })}
          {mapped.map(point => {
            const position = project(point.longitude, point.latitude);
            const code = CODE_BY_MARKET[point.label] || null;
            const selectMarket = () => setSelection({ code, name: point.label });
            return (
              <g
                key={point.label}
                role="button"
                tabIndex={0}
                aria-label={`${point.label}, ${point.value} suppliers. Show market details.`}
                onClick={selectMarket}
                onKeyDown={event => activateWithKeyboard(event, selectMarket)}
                className="market-map-marker cursor-pointer"
              >
                <circle cx={position.x} cy={position.y} r="21" fill="var(--color-chart-primary)" fillOpacity="0.12" />
                <circle cx={position.x} cy={position.y} r="12" fill="var(--color-chart-primary)" fillOpacity="0.95" stroke="white" strokeWidth="2.5" />
                <text x={position.x} y={position.y + 3.5} textAnchor="middle" fill="white" className="pointer-events-none text-[9px] font-bold">{point.value}</text>
                <title>{`${point.label}: ${point.value} suppliers`}</title>
              </g>
            );
          })}
        </svg>

        {selection && (
          <section role="dialog" aria-modal="false" aria-labelledby="market-popup-title" className="absolute left-3 top-3 z-10 max-h-[70%] w-[min(88%,360px)] overflow-y-auto rounded-xl border border-line bg-surface/95 p-4 shadow-lift backdrop-blur-sm sm:left-4 sm:top-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="eyebrow">Market details</div>
                <h3 id="market-popup-title" className="mt-1">{selection.name}</h3>
              </div>
              <button type="button" onClick={() => setSelection(null)} aria-label="Close market details" className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink">
                <svg viewBox="0 0 20 20" fill="none" className="size-4" aria-hidden="true">
                  <path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            {selectedDetails ? (
              <>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="rounded-full bg-teal-soft px-2.5 py-1 text-xs font-bold text-teal-dark">
                    {selectedDetails.supplierCount} {selectedDetails.supplierCount === 1 ? 'supplier' : 'suppliers'}
                  </span>
                  <span className="rounded-full bg-soft px-2.5 py-1 text-xs font-bold text-navy-800">
                    {selectedDetails.services.length} {selectedDetails.services.length === 1 ? 'service' : 'services'}
                  </span>
                </div>
                {!!selectedDetails.services.length && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {selectedDetails.services.map(service => (
                      <span key={service.label} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">
                        {service.label} · {service.value}
                      </span>
                    ))}
                  </div>
                )}
                {selectedDetails.suppliers.length ? (
                  <div className="mt-4">
                    <h4 className="mb-2 text-xs font-bold tracking-wide text-muted uppercase">Suppliers</h4>
                    <ul className="grid gap-2">
                      {selectedDetails.suppliers.slice(0, 8).map(supplier => (
                        <li key={supplier.id} className="rounded-lg bg-canvas/80 p-2.5">
                          <div className="font-semibold">{supplier.name}</div>
                          <div className="mt-0.5 text-xs text-muted">{supplier.service}</div>
                          {supplier.contactName && <div className="mt-1 text-xs">{supplier.contactName}</div>}
                          {supplier.contactEmail && <a className="mt-1 block break-all text-xs text-teal-dark hover:underline" href={`mailto:${encodeURIComponent(supplier.contactEmail)}`}>{supplier.contactEmail}</a>}
                          {supplier.contactPhone && <a className="mt-1 block text-xs text-teal-dark hover:underline" href={`tel:${encodeURIComponent(supplier.contactPhone)}`}>{supplier.contactPhone}</a>}
                        </li>
                      ))}
                    </ul>
                    {selectedDetails.suppliers.length > 8 && (
                      <p className="mt-2 text-xs text-muted">Showing 8 of {selectedDetails.suppliers.length} suppliers.</p>
                    )}
                  </div>
                ) : <p className="mt-4 text-sm text-muted">No suppliers are registered in this market yet.</p>}
                {selectedDetails.supplierCount > 0 && (
                  <Link href={`/countries/${encodeURIComponent(selectedDetails.countryPath)}`} className="btn btn-secondary btn-sm mt-4 w-full">
                    Open supplier directory
                  </Link>
                )}
              </>
            ) : <p className="mt-3 text-sm text-muted">No MESA supplier details are recorded for this country yet.</p>}
          </section>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {plottedMarkets.map(market => (
          <button
            type="button"
            key={market.name}
            onClick={() => setSelection({ code: market.code, name: market.name })}
            aria-pressed={selection?.name === market.name}
            className={`market-map-chip inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs shadow-sm transition-colors ${
              selection?.name === market.name ? 'bg-accent-soft text-accent' : 'border-line-soft bg-surface text-muted hover:border-line-strong hover:text-ink'
            }`}
          >
            <span className="size-2 rounded-full bg-accent" />
            {market.name}<strong className="text-ink">{market.supplierCount}</strong>
          </button>
        ))}
        {unplottedMarkets.map(market => (
          <button
            type="button"
            key={`unplotted-${market.name}`}
            onClick={() => setSelection({ code: market.code, name: market.name })}
            className="rounded-full bg-soft px-3 py-1.5 text-xs text-muted hover:bg-soft-hover"
          >
            {market.name} · {market.supplierCount} (not mapped)
          </button>
        ))}
      </div>
      {!markets.length && <p className="mt-3 text-xs text-muted">No supplier locations are recorded yet. Select a country to inspect it.</p>}
      <p className="mt-3 text-xs text-muted">Select a country, marker or market chip for supplier, service and contact details. Boundaries: Natural Earth (public domain).</p>
    </div>
  );
}
