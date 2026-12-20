import Link from 'next/link';

export function PageHeading({ kicker, title, children }: { kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <section>
      <div className="eyebrow">{kicker}</div>
      <h1 className="mt-2 mb-3">{title}</h1>
      {children && <p className="max-w-[700px] text-[1.08rem] leading-relaxed text-muted">{children}</p>}
    </section>
  );
}

export function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="card stat-card">
      <strong className="block text-3xl font-bold tracking-tight tabular-nums">{value}</strong>
      <span className="mt-1 block text-sm font-medium text-muted">{label}</span>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-line-strong p-8 text-muted">{children}</div>;
}

export function Notice({ tone = 'ok', children, className = '' }: { tone?: 'ok' | 'error'; children: React.ReactNode; className?: string }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`mt-4 rounded-lg px-3.5 py-3 break-words whitespace-pre-wrap ${tone === 'error' ? 'bg-brand-soft text-brand-dark' : 'bg-teal-soft text-teal-dark'} ${className}`}
    >
      {children}
    </div>
  );
}

export function ButtonLink({ href, children, variant = 'primary', className = '' }: { href: string; children: React.ReactNode; variant?: 'primary' | 'secondary'; className?: string }) {
  return (
    <Link href={href} className={`btn ${variant === 'secondary' ? 'btn-secondary' : ''} ${className}`}>
      {children}
    </Link>
  );
}

export function ExternalLink({ href, children, className = 'link' }: { href: string | null | undefined; children: React.ReactNode; className?: string }) {
  if (!href) return <span>{children}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}
