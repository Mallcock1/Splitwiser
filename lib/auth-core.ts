// Edge-safe auth primitives. No imports from next/headers or next/navigation.
import { USER_IDS, type UserId } from "./users";

export const AUTH_COOKIE_NAME = "sw_auth";
export const AUTH_COOKIE_MAX_AGE = 60 * 60 * 24 * 60; // 60 days

const secret = () => process.env.AUTH_COOKIE_SECRET || "dev-secret-change-me";

async function hmacKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret()) as unknown as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}

export async function signToken(user: UserId): Promise<string> {
  const payload = `${user}.${Date.now()}`;
  const key = await hmacKey();
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload) as unknown as BufferSource,
  );
  return `${payload}.${toHex(sig)}`;
}

export async function verifyToken(token: string | undefined | null): Promise<UserId | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [user, ts, sigHex] = parts;
  if (!USER_IDS.includes(user as UserId)) return null;

  // Defence-in-depth: even if someone replays a stolen cookie past its Max-Age, reject tokens
  // whose embedded timestamp is older than the same MAX_AGE window.
  const issuedAt = parseInt(ts, 10);
  if (!Number.isFinite(issuedAt)) return null;
  if (Date.now() - issuedAt > AUTH_COOKIE_MAX_AGE * 1000) return null;

  try {
    const key = await hmacKey();
    // Cast required because TS 5.7+ types `new Uint8Array(n)` as `Uint8Array<ArrayBufferLike>`,
    // but `crypto.subtle.verify` requires `BufferSource` (ArrayBuffer-backed). The runtime
    // buffer is always a concrete ArrayBuffer; this is a type-only narrowing.
    const sigBytes = fromHex(sigHex) as unknown as BufferSource;
    const msgBytes = new TextEncoder().encode(`${user}.${ts}`) as unknown as BufferSource;
    const ok = await crypto.subtle.verify("HMAC", key, sigBytes, msgBytes);
    return ok ? (user as UserId) : null;
  } catch {
    return null;
  }
}
