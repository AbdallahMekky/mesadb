'use client';

import { useEffect, useState } from 'react';

/**
 * Renders a timestamp in the viewer's locale and time zone. The server render
 * uses a stable UTC string so hydration never mismatches.
 */
export function LocalTime({ iso, mode = 'datetime', fallback = 'Not yet' }: { iso: string | null | undefined; mode?: 'datetime' | 'date'; fallback?: string }) {
  const [text, setText] = useState(() => (iso ? iso.slice(0, mode === 'date' ? 10 : 16).replace('T', ' ') + (mode === 'date' ? '' : ' UTC') : fallback));
  useEffect(() => {
    if (!iso) return;
    const d = new Date(iso);
    if (Number.isFinite(d.getTime())) setText(mode === 'date' ? d.toLocaleDateString() : d.toLocaleString());
  }, [iso, mode]);
  return <time dateTime={iso ?? undefined}>{text}</time>;
}
