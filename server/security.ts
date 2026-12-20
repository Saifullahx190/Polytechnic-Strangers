import net from 'node:net';

export const TURNSTILE_VERIFY_URL =
  'https://challenges.cloudflare.com/turnstile/v0/siteverify';

const MAX_TURNSTILE_TOKEN_LENGTH = 4096;

export interface HeaderMap {
  [key: string]: string | string[] | undefined;
}

export function normalizeIp(raw: string): string | null {
  let trimmed = raw.trim();
  if (!trimmed || trimmed.length > 64) return null;
  // Strip optional brackets around IPv6 (e.g. "[2001:db8::1]:443" or "[2001:db8::1]")
  if (trimmed.startsWith('[')) {
    const closeIdx = trimmed.indexOf(']');
    if (closeIdx > 1) {
      trimmed = trimmed.slice(1, closeIdx);
    }
  } else {
    // Strip optional port suffix on IPv4 (e.g. "203.0.113.5:54321")
    const colonCount = (trimmed.match(/:/g) ?? []).length;
    if (colonCount === 1) {
      const [hostPart, portPart] = trimmed.split(':');
      if (hostPart && portPart && /^\d{1,5}$/.test(portPart)) {
        trimmed = hostPart;
      }
    }
  }
  const unmapped = trimmed.startsWith('::ffff:')
    ? trimmed.slice('::ffff:'.length)
    : trimmed;
  return net.isIP(unmapped) > 0 ? unmapped : null;
}

function getHeaderString(headers: HeaderMap, name: string): string | null {
  const direct = headers[name] ?? headers[name.toLowerCase()];
  if (typeof direct === 'string') return direct;
  if (Array.isArray(direct) && typeof direct[0] === 'string') {
    return direct[0];
  }
  return null;
}

/**
 * Resolves the real client IP behind Cloudflare and Nginx reverse proxies.
 * Prioritizes Cloudflare's `CF-Connecting-IP`, then the leftmost entry of
 * `X-Forwarded-For`, then falls back to the direct socket remote address.
 */
export function extractClientIp(
  headers: HeaderMap,
  remoteAddress?: string | null,
): string {
  const cfIp = getHeaderString(headers, 'cf-connecting-ip');
  if (cfIp) {
    const valid = normalizeIp(cfIp);
    if (valid) return valid;
  }

  const forwarded = getHeaderString(headers, 'x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0] ?? '';
    const valid = normalizeIp(first);
    if (valid) return valid;
  }

  if (remoteAddress) {
    const valid = normalizeIp(remoteAddress);
    if (valid) return valid;
  }

  return 'unknown';
}

export interface TurnstileVerificationResult {
  ok: boolean;
  skipped?: boolean;
  error?: string;
}

/**
 * Verifies a Cloudflare Turnstile token against Cloudflare's fixed endpoint.
 * When `secretKey` is empty/unset (e.g. local dev or preview), skips cleanly.
 */
export async function verifyTurnstileToken(
  token: unknown,
  secretKey: string,
  remoteIp?: string,
  fetchFn: typeof fetch = fetch,
): Promise<TurnstileVerificationResult> {
  const trimmedSecret = secretKey.trim();
  if (!trimmedSecret) {
    return { ok: true, skipped: true };
  }

  if (
    typeof token !== 'string' ||
    token.trim().length === 0 ||
    token.length > MAX_TURNSTILE_TOKEN_LENGTH
  ) {
    return {
      ok: false,
      error: 'Please complete the human verification check to start chatting.',
    };
  }

  try {
    const body = new URLSearchParams({
      secret: trimmedSecret,
      response: token.trim(),
    });
    if (remoteIp && remoteIp !== 'unknown' && net.isIP(remoteIp) > 0) {
      body.set('remoteip', remoteIp);
    }

    const response = await fetchFn(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      return {
        ok: false,
        error: 'Human verification service is temporarily unavailable. Please try again.',
      };
    }

    const data = (await response.json()) as { success?: unknown };
    if (data && data.success === true) {
      return { ok: true };
    }

    return {
      ok: false,
      error: 'Verification expired or failed. Please try again.',
    };
  } catch {
    return {
      ok: false,
      error: 'Could not verify human check right now. Please try again.',
    };
  }
}

/**
 * Simple sliding-window rate limiter keyed by arbitrary string (e.g. socket ID or IP).
 * Supports dynamic `maxEventsOverride` for real-time High-Shield Mode tightening.
 */
export class SlidingWindowLimiter {
  private readonly windowMs: number;
  private readonly maxEvents: number;
  private readonly maxKeys: number;
  private readonly buckets = new Map<string, number[]>();

  constructor(windowMs: number, maxEvents: number, maxKeys = 20_000) {
    this.windowMs = windowMs;
    this.maxEvents = maxEvents;
    this.maxKeys = maxKeys;
  }

  getBaseMaxEvents(): number {
    return this.maxEvents;
  }

  allow(key: string, now = Date.now(), maxEventsOverride?: number): boolean {
    const limit =
      typeof maxEventsOverride === 'number' && maxEventsOverride > 0
        ? Math.floor(maxEventsOverride)
        : this.maxEvents;
    const existing = this.buckets.get(key);
    const recent = existing
      ? existing.filter((ts) => now - ts < this.windowMs)
      : [];
    if (recent.length >= limit) {
      this.buckets.set(key, recent);
      return false;
    }
    if (!existing && this.buckets.size >= this.maxKeys) {
      this.prune(now);
      if (this.buckets.size >= this.maxKeys) {
        const oldestKey = this.buckets.keys().next().value;
        if (oldestKey !== undefined) this.buckets.delete(oldestKey);
      }
    }
    recent.push(now);
    this.buckets.set(key, recent);
    return true;
  }

  delete(key: string): void {
    this.buckets.delete(key);
  }

  size(): number {
    return this.buckets.size;
  }

  prune(now = Date.now()): void {
    for (const [key, timestamps] of this.buckets.entries()) {
      const kept = timestamps.filter((ts) => now - ts < this.windowMs);
      if (kept.length === 0) {
        this.buckets.delete(key);
      } else {
        this.buckets.set(key, kept);
      }
    }
  }
}

export function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Tracks expiring key->expiryMs entries with a strict max-size cap so
 * server-side sets/cooldowns never leak memory on long-running VPS instances.
 */
export class ExpiringMap {
  private readonly entriesMap = new Map<string, number>();
  private readonly maxEntries: number;

  constructor(maxEntries = 50_000) {
    this.maxEntries = maxEntries;
  }

  set(key: string, expiresAtMs: number, now = Date.now()): void {
    if (!this.entriesMap.has(key) && this.entriesMap.size >= this.maxEntries) {
      this.prune(now);
      if (this.entriesMap.size >= this.maxEntries) {
        const oldest = this.entriesMap.keys().next().value;
        if (oldest !== undefined) this.entriesMap.delete(oldest);
      }
    }
    this.entriesMap.set(key, expiresAtMs);
  }

  getActive(key: string, now = Date.now()): number | null {
    const exp = this.entriesMap.get(key);
    if (exp === undefined) return null;
    if (now >= exp) {
      this.entriesMap.delete(key);
      return null;
    }
    return exp;
  }

  hasActive(key: string, now = Date.now()): boolean {
    return this.getActive(key, now) !== null;
  }

  delete(key: string): void {
    this.entriesMap.delete(key);
  }

  size(): number {
    return this.entriesMap.size;
  }

  prune(now = Date.now()): number {
    let removed = 0;
    for (const [key, exp] of this.entriesMap.entries()) {
      if (now >= exp) {
        this.entriesMap.delete(key);
        removed += 1;
      }
    }
    return removed;
  }
}
