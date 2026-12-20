'use client';

import { upload } from '@vercel/blob/client';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/**
 * Sends a file straight from the browser to the private Blob store and returns
 * its pathname. The API then links that pathname to a record after re-checking
 * size and type server-side.
 */
export async function uploadDirect(file: File, folder: string) {
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('Files must be 10 MB or smaller');
  const blob = await upload(`${folder}/${crypto.randomUUID()}`, file, {
    access: 'private',
    handleUploadUrl: '/api/uploads',
    contentType: file.type,
  });
  return blob.pathname;
}

export async function apiRequest<T = Record<string, unknown>>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { cache: 'no-store', ...init });
  const data = await response.json().catch(() => ({ error: 'Request failed' }));
  if (!response.ok) throw new Error((data as { error?: string }).error || 'Request failed');
  return data as T;
}

export const postJson = <T = Record<string, unknown>>(path: string, body: unknown) =>
  apiRequest<T>(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
