import { isDbConfigured } from './db';
import { actorFromRequest, isSessionConfigured, type Actor } from './session';

const noStore = { 'cache-control': 'no-store' };

export const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: noStore });

export const jsonError = (error: string, status = 400) => json({ error }, status);

export function attachment(body: BodyInit, contentType: string, filename: string) {
  const safe = filename.replace(/[\r\n"\\]/g, '_');
  return new Response(body, {
    headers: {
      'content-type': contentType,
      'content-disposition': `attachment; filename="${safe}"`,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

export const notFound = () => new Response('Not found', { status: 404 });

type Handler<P> = (ctx: { request: Request; actor: Actor; params: P }) => Promise<Response>;

/**
 * Wraps an API route handler: checks configuration, requires a signed-in user,
 * and turns unexpected exceptions into a generic 500 (details go to the logs).
 */
export function authed<P = Record<string, never>>(handler: Handler<P>) {
  return async (request: Request, context: { params: Promise<P> }) => {
    try {
      if (!isDbConfigured() || !isSessionConfigured()) return new Response('Site configuration incomplete', { status: 503 });
      const actor = await actorFromRequest(request);
      if (!actor) return jsonError('Unauthorized', 401);
      return await handler({ request, actor, params: await context.params });
    } catch (error) {
      console.error(error);
      return jsonError('Request failed', 500);
    }
  };
}
