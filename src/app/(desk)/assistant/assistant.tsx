'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ExternalLink } from '@/components/ui';
import { flatten } from '@/lib/format';
import { searchSuppliers } from '@/lib/search';
import type { DirectoryData } from '@/lib/types';

const SUGGESTIONS = ['Transport suppliers in UAE', 'Security suppliers in Jordan', 'Who has insurance documents?', 'Rates for KSA transport'];

function Answer({ data, query }: { data: DirectoryData; query: string }) {
  const results = searchSuppliers(data, query);
  if (!results.length) return <p className="text-muted">I could not find a verified match in the current supplier records. Try a country, service or document type.</p>;
  const wantsRate = /rate|price|cost|pricing|quote/.test(query.toLowerCase());
  const words = query.toLowerCase().split(/\W+/).filter(t => t.length > 3);
  return (
    <div className="space-y-4">
      <p>I found {results.length} {results.length === 1 ? 'supplier' : 'suppliers'} in the current records:</p>
      {results.slice(0, 8).map(({ s, docs }) => {
        const facts = flatten(s.facts);
        const relevant = docs.filter(d => words.some(t => d.name.toLowerCase().includes(t))).slice(0, 3);
        const shown = relevant.length ? relevant : docs.slice(0, 2);
        return (
          <article key={s.id} className="card whitespace-normal">
            <header className="flex items-center justify-between gap-3">
              <h3>{s.name}</h3>
              <span className="pill">{s.service} · {s.country}</span>
            </header>
            {facts && <p className="mt-3 text-sm">{facts.length > 420 ? facts.slice(0, 417) + '…' : facts}</p>}
            {wantsRate && <p className="mt-2 text-sm">{s.rate_summary ? `Saved rate summary: ${s.rate_summary}` : 'No verified rate summary is saved for this supplier.'}</p>}
            {s.notes && <p className="mt-2 text-sm">Notes: {s.notes}</p>}
            {shown.length > 0 && (
              <ul className="mt-3">
                {shown.map((d, i) => <li key={i} className="border-t border-line-soft py-2 break-words"><ExternalLink href={d.source_url}>{d.name}</ExternalLink></li>)}
              </ul>
            )}
            <Link href={`/countries/${encodeURIComponent(s.country)}`} className="btn btn-secondary mt-3">View country details</Link>
          </article>
        );
      })}
      {results.length > 8 && <p className="text-sm text-muted">{results.length - 8} more suppliers match. Narrow the question by country or service.</p>}
    </div>
  );
}

export function Assistant({ data, initialQuery }: { data: DirectoryData; initialQuery: string }) {
  const [log, setLog] = useState<string[]>(() => (initialQuery.trim() ? [initialQuery.trim()] : []));
  const [input, setInput] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const ask = (q: string) => { q = q.trim(); if (q) setLog(l => [...l, q]); };
  useEffect(() => { if (log.length) end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [log.length]);

  return (
    <div className="assistant-shell mt-6">
      <aside className="assistant-prompts" aria-label="Suggested questions">
        <button type="button" className="assistant-new" onClick={() => setLog([])}>
          <span aria-hidden="true" className="text-lg leading-none">＋</span>
          New search
        </button>
        <div className="assistant-prompt-label">Try asking</div>
        {SUGGESTIONS.map(q => (
          <button key={q} type="button" onClick={() => ask(q)} className="assistant-prompt">{q}</button>
        ))}
        <p className="assistant-safety-note">Answers use recorded supplier information. Open source documents to verify details before making decisions.</p>
      </aside>

      <section className="assistant-chat" aria-label="MESA assistant chat">
        <header className="assistant-chat-header">
          <div className="flex items-center gap-3">
            <div className="assistant-avatar">
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-5">
                <path d="m10 2 1.6 5.4L17 9l-5.4 1.6L10 16l-1.6-5.4L3 9l5.4-1.6L10 2ZM16.5 13l.8 2.7L20 16.5l-2.7.8-.8 2.7-.8-2.7-2.7-.8 2.7-.8.8-2.7Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">MESA Assistant</h2>
              <p className="mt-0.5 text-xs text-white/45">Supplier directory search</p>
            </div>
          </div>
          <div className="assistant-connection hidden sm:flex">Directory connected</div>
        </header>

        <div aria-live="polite" className="assistant-thread">
          {!log.length ? (
            <div className="assistant-welcome">
              <div className="assistant-welcome-icon">
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-7">
                  <path d="m10 2 1.6 5.4L17 9l-5.4 1.6L10 16l-1.6-5.4L3 9l5.4-1.6L10 2Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
                </svg>
              </div>
              <h2>What would you like to find?</h2>
              <p>Ask about supplier coverage, services, documents or saved rates. Choose a suggested question or type your own.</p>
            </div>
          ) : (
            <div className="assistant-message-list">
              {log.map((q, i) => (
                <div key={i} className="contents">
                  <div className="assistant-user-message">{q}</div>
                  <div className="assistant-response"><Answer data={data} query={q} /></div>
                </div>
              ))}
              <div ref={end} />
            </div>
          )}
        </div>

        <div className="assistant-composer-wrap">
          <form onSubmit={e => { e.preventDefault(); ask(input); setInput(''); }} className="assistant-composer">
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              required
              placeholder="Ask about your suppliers…"
              aria-label="Ask a supplier question"
              className="field flex-1"
            />
            <button className="btn">Ask</button>
          </form>
          <p className="assistant-footnote">Verify document dates, rates and operational commitments against the linked source files.</p>
        </div>
      </section>
    </div>
  );
}
