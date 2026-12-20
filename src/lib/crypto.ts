// Password hashing and session signing. Uses Web Crypto so hashes created by
// the original worker (PBKDF2-SHA256, 100k iterations, base64url) stay valid.
const encoder = new TextEncoder();

export const fromB64url = (x: string) =>
  Uint8Array.from(atob(x.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

export const toB64url = (x: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(x))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function hashPassword(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: fromB64url(salt), iterations: 100_000, hash: 'SHA-256' },
    key,
    256,
  );
  return toB64url(bits);
}

export async function sign(value: string, secret: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toB64url(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const randomToken = () => toB64url(crypto.getRandomValues(new Uint8Array(32)));
