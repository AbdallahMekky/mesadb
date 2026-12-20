import { NextResponse, type NextRequest } from 'next/server';

/**
 * Next.js 16 "proxy" (formerly middleware).
 * CSRF defence carried over from the original worker: state-changing API calls
 * must come from this site's own origin. (Server Actions used by /login and
 * /setup get the same check from Next.js itself.) /mcp is token-authenticated
 * and intentionally excluded.
 */
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function proxy(request: NextRequest) {
  if (MUTATING.has(request.method)) {
    const origin = request.headers.get('origin');
    const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
    let originHost: string | null = null;
    try {
      originHost = origin ? new URL(origin).host : null;
    } catch {
      originHost = null;
    }
    if (!originHost || originHost !== host) {
      return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
    }
  }
  return NextResponse.next();
}

export const config = { matcher: ['/api/:path*'] };
