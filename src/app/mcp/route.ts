import { createAccount } from '@/lib/accounts';
import { safeEqual } from '@/lib/crypto';
import { isDbConfigured } from '@/lib/db';
import { json } from '@/lib/http';
import { importData, supplierData } from '@/lib/suppliers';

/**
 * JSON-RPC tool endpoint used to sync the supplier directory from the
 * Vendor Docs OneDrive folder and to provision accounts.
 *
 * Security change from the original host: that platform injected a trusted
 * `oai-authenticated-user-email` header. Vercel does not, so any caller could
 * forge it. Access now requires `Authorization: Bearer <MCP_TOKEN>`.
 */
const TOOLS = [
  {
    name: 'import_vendor_docs',
    description: 'Update supplier and document records from the connected Vendor Docs OneDrive folder.',
    inputSchema: { type: 'object', properties: { suppliers: { type: 'array', items: { type: 'object' } } }, required: ['suppliers'] },
  },
  { name: 'read_vendor_docs_status', description: 'Read the current supplier and document counts.', inputSchema: { type: 'object', properties: {} } },
  {
    name: 'create_mesa_account',
    description: 'Create a MESA Supplier Desk account and return a one-time temporary password to the owner.',
    inputSchema: {
      type: 'object',
      properties: { username: { type: 'string' }, email: { type: 'string' }, role: { type: 'string', enum: ['editor', 'viewer'] } },
      required: ['username', 'email', 'role'],
    },
  },
];

function authorized(request: Request) {
  const token = process.env.MCP_TOKEN;
  const given = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  return Boolean(token && given && safeEqual(given, token));
}

export async function POST(request: Request) {
  if (!isDbConfigured()) return new Response('Site configuration incomplete', { status: 503 });
  if (!authorized(request)) return json({ error: 'Unauthorized' }, 403);
  try {
    const message = (await request.json()) as { id?: unknown; method?: string; params?: { name?: string; arguments?: Record<string, unknown> } };
    const id = message.id ?? null;
    const result = (data: unknown) => json({ jsonrpc: '2.0', id, result: data });
    const toolResult = (status: number, body: unknown) => result({ content: [{ type: 'text', text: JSON.stringify(body) }], isError: status >= 400 });

    switch (message.method) {
      case 'initialize':
        return result({ protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'mesa-supplier-desk', version: '18.0.0' } });
      case 'notifications/initialized':
        return new Response(null, { status: 202 });
      case 'server/discover':
        return result({ supportedVersions: ['2026-07-28'], capabilities: { tools: {} } });
      case 'tools/list':
        return result({ tools: TOOLS });
      case 'tools/call': {
        const name = message.params?.name, args = message.params?.arguments ?? {};
        if (name === 'read_vendor_docs_status') {
          const data = await supplierData();
          return toolResult(200, { suppliers: data.suppliers.length, documents: data.documents.length });
        }
        if (name === 'import_vendor_docs') {
          const r = await importData(args);
          return toolResult(r.status, r.body);
        }
        if (name === 'create_mesa_account') {
          const r = await createAccount(args);
          return toolResult(r.status, r.body);
        }
        break;
      }
    }
    return json({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } }, 404);
  } catch (error) {
    console.error(error);
    return json({ error: 'Request failed' }, 500);
  }
}
