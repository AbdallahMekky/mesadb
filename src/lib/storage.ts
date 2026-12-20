import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { del, get, head, put } from '@vercel/blob';

/**
 * File storage for feedback attachments and task documents.
 *
 * - On Vercel: a *private* Vercel Blob store (replaces Cloudflare R2). Browsers
 *   upload directly to Blob (see /api/uploads) so files up to 10 MB bypass the
 *   4.5 MB serverless request-body limit, then the app registers the pathname.
 * - Locally without BLOB_READ_WRITE_TOKEN: files are written to ./.local-storage
 *   and uploaded through the API as multipart form data.
 */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export type StorageMode = 'blob' | 'local' | 'none';

export function storageMode(): StorageMode {
  if (process.env.BLOB_READ_WRITE_TOKEN) return 'blob';
  if (process.env.VERCEL) return 'none';
  return 'local';
}

const LOCAL_ROOT = resolve(process.cwd(), '.local-storage');
const localPath = (key: string) => {
  const path = resolve(LOCAL_ROOT, key);
  if (!path.startsWith(LOCAL_ROOT + '/')) throw new Error('Invalid storage key');
  return path;
};

export async function putObject(key: string, file: File) {
  if (storageMode() === 'blob') {
    await put(key, file, { access: 'private', contentType: file.type, addRandomSuffix: false });
    return;
  }
  const path = localPath(key);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, Buffer.from(await file.arrayBuffer()));
  await writeFile(path + '.type', file.type);
}

export async function statObject(key: string): Promise<{ size: number; contentType: string } | null> {
  try {
    if (storageMode() === 'blob') {
      const info = await head(key);
      return { size: info.size, contentType: info.contentType };
    }
    const info = await stat(localPath(key));
    return { size: info.size, contentType: await readFile(localPath(key) + '.type', 'utf8') };
  } catch {
    return null;
  }
}

export async function getObject(key: string): Promise<ReadableStream<Uint8Array> | Uint8Array | null> {
  if (storageMode() === 'blob') {
    const result = await get(key, { access: 'private' });
    return result?.statusCode === 200 ? result.stream : null;
  }
  try {
    return new Uint8Array(await readFile(localPath(key)));
  } catch {
    return null;
  }
}

export async function deleteObject(key: string) {
  try {
    if (storageMode() === 'blob') await del(key);
    else {
      await rm(localPath(key), { force: true });
      await rm(localPath(key) + '.type', { force: true });
    }
  } catch (error) {
    console.error('Could not delete stored object', key, error);
  }
}

/**
 * Reads an uploaded file from a request in either mode:
 * multipart (`file` field) for local storage, or JSON `{ pathname, name }`
 * pointing at an object the browser already uploaded to Blob.
 */
export type IncomingUpload =
  | { kind: 'file'; file: File; fields: Record<string, string> }
  | { kind: 'stored'; pathname: string; name: string; fields: Record<string, string> }
  | { kind: 'none'; fields: Record<string, string> };

export async function readUpload(request: Request, fileField: string): Promise<IncomingUpload> {
  if ((request.headers.get('content-type') || '').includes('application/json')) {
    const body = (await request.json()) as Record<string, unknown>;
    const fields = Object.fromEntries(Object.entries(body).map(([k, v]) => [k, typeof v === 'string' ? v : String(v ?? '')]));
    const pathname = fields[`${fileField}_pathname`];
    return pathname ? { kind: 'stored', pathname, name: fields[`${fileField}_name`] || 'Document', fields } : { kind: 'none', fields };
  }
  const form = await request.formData();
  const fields: Record<string, string> = {};
  let file: File | null = null;
  for (const [k, v] of form.entries()) {
    if (k === fileField && typeof v === 'object') file = v;
    else if (typeof v === 'string') fields[k] = v;
  }
  return file && file.size ? { kind: 'file', file, fields } : { kind: 'none', fields };
}

/**
 * Validates and persists an incoming upload under `key` (local mode) or
 * verifies the already-uploaded Blob object at `expectedPrefix` (blob mode).
 * Returns the storage key, a display name and the content type.
 */
export async function persistUpload(
  upload: Exclude<IncomingUpload, { kind: 'none' }>,
  opts: { key: string; expectedPrefix: string; allowedTypes: string[] },
): Promise<{ key: string; name: string; contentType: string } | { error: string; status: number }> {
  const mode = storageMode();
  if (mode === 'none') return { error: 'Document storage is unavailable', status: 503 };
  if (upload.kind === 'file') {
    if (mode !== 'local') return { error: 'Upload the file directly to storage', status: 400 };
    const { file } = upload;
    if (file.size > MAX_UPLOAD_BYTES || !opts.allowedTypes.includes(file.type)) return { error: 'invalid-file', status: 400 };
    await putObject(opts.key, file);
    return { key: opts.key, name: String(file.name || 'Document').slice(0, 180), contentType: file.type };
  }
  const pattern = new RegExp(`^${opts.expectedPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[0-9a-f-]{36}$`);
  if (!pattern.test(upload.pathname)) return { error: 'Invalid upload reference', status: 400 };
  const info = await statObject(upload.pathname);
  if (!info) return { error: 'Uploaded file not found', status: 400 };
  if (info.size > MAX_UPLOAD_BYTES || !opts.allowedTypes.includes(info.contentType)) {
    await deleteObject(upload.pathname);
    return { error: 'invalid-file', status: 400 };
  }
  return { key: upload.pathname, name: upload.name.slice(0, 180), contentType: info.contentType };
}
