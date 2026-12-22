export const DEFAULT_MAX_TOTAL_CONNECTIONS = 10_000;
export const DEFAULT_WS_HANDSHAKES_PER_MIN = 15;
export const MAX_JSON_BODY_SIZE = '16kb';
export const SLOWLORIS_HEADERS_TIMEOUT_MS = 10_000;
export const SLOWLORIS_REQUEST_TIMEOUT_MS = 15_000;
export const SLOWLORIS_KEEP_ALIVE_TIMEOUT_MS = 5_000;

/**
 * Parses MAX_TOTAL_CONNECTIONS safely, defaulting to 10,000 and clamping
 * within [10, 200_000] to protect memory under massive DDoS connection floods.
 */
export function parseMaxTotalConnections(
  rawValue: string | undefined,
  fallback = DEFAULT_MAX_TOTAL_CONNECTIONS,
): number {
  if (typeof rawValue !== 'string' || !rawValue.trim()) return fallback;
  const parsed = Number.parseInt(rawValue.trim(), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(200_000, Math.max(10, parsed));
}

/**
 * Parses comma-separated ALLOWED_ORIGINS into normalized lowercase origin strings
 * (e.g. "https://polytechnicstrangers.bd, https://www.polytechnicstrangers.bd").
 */
export function parseAllowedOrigins(rawValue: string | undefined): Set<string> {
  const out = new Set<string>();
  if (typeof rawValue !== 'string' || !rawValue.trim()) return out;
  for (const part of rawValue.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        out.add(parsed.origin.toLowerCase());
      }
    } catch {
      // Ignore malformed origin entries safely
    }
  }
  return out;
}

function extractFirstHost(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== 'string') return null;
  const first = raw.split(',')[0]?.trim().toLowerCase() ?? '';
  return first || null;
}

/**
 * Validates WebSocket upgrade `Origin` header against same-origin (`Host` /
 * `X-Forwarded-Host`) and optional `ALLOWED_ORIGINS` allowlist.
 * Blocks cross-site WebSocket hijacking (CSWSH) and external browser bot floods.
 */
export function isAllowedWebSocketOrigin(params: {
  originHeader?: string | string[];
  hostHeader?: string | string[];
  forwardedHostHeader?: string | string[];
  allowedOrigins?: ReadonlySet<string>;
}): { ok: boolean; reason?: string } {
  const rawOrigin = Array.isArray(params.originHeader)
    ? params.originHeader[0]
    : params.originHeader;

  // Non-browser health checks / server-to-server clients may omit Origin
  if (!rawOrigin || !rawOrigin.trim()) {
    return { ok: true };
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(rawOrigin.trim());
  } catch {
    return { ok: false, reason: 'Malformed WebSocket Origin header.' };
  }

  if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') {
    return { ok: false, reason: 'Unsupported WebSocket Origin protocol.' };
  }

  const normalizedOrigin = parsedOrigin.origin.toLowerCase();
  if (params.allowedOrigins && params.allowedOrigins.has(normalizedOrigin)) {
    return { ok: true };
  }

  const originHost = parsedOrigin.host.toLowerCase();
  const host = extractFirstHost(params.hostHeader);
  const forwardedHost = extractFirstHost(params.forwardedHostHeader);

  if ((host && originHost === host) || (forwardedHost && originHost === forwardedHost)) {
    return { ok: true };
  }

  return {
    ok: false,
    reason: 'Cross-origin WebSocket connection rejected.',
  };
}

/**
 * Checks whether a host belongs to the AI Studio hosted preview iframe domain
 * (`*.run.app`) so HTML responses can render inside the preview frame while
 * production VPS domains & all API routes strictly enforce X-Frame-Options: DENY.
 */
export function isPreviewIframeHost(
  hostHeader?: string | string[],
  forwardedHostHeader?: string | string[],
): boolean {
  const host = extractFirstHost(forwardedHostHeader) ?? extractFirstHost(hostHeader) ?? '';
  const hostname = host.split(':')[0] ?? '';
  return hostname.endsWith('.run.app');
}

export interface SecurityHeadersResult {
  'X-Content-Type-Options': string;
  'Referrer-Policy': string;
  'Permissions-Policy': string;
  'Content-Security-Policy': string;
  'X-Frame-Options'?: string;
}

/**
 * Builds strict production-ready HTTP security headers & CSP compatible with:
 * - Google Fonts (`Hind Siliguri`, `Plus Jakarta Sans`, `JetBrains Mono`)
 * - Inline zero-flash dark-mode script & Tailwind/PWA styles
 * - WebSocket `ws:` / `wss:`
 * - Optional Cloudflare Turnstile (`https://challenges.cloudflare.com`)
 * - Optional Google AdSense (ONLY when `enableAdsense` is explicitly true on non-API HTML routes)
 */
export function buildSecurityHeaders(options: {
  isApiRoute: boolean;
  allowPreviewIframe?: boolean;
  enableAdsense?: boolean;
}): SecurityHeadersResult {
  const allowFrame = !options.isApiRoute && Boolean(options.allowPreviewIframe);
  const allowAdsense = !options.isApiRoute && Boolean(options.enableAdsense);

  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    'https://challenges.cloudflare.com',
    ...(allowAdsense
      ? [
          'https://pagead2.googlesyndication.com',
          'https://googleads.g.doubleclick.net',
          'https://ep2.adtrafficquality.google',
        ]
      : []),
  ].join(' ');

  const imgSrc = [
    "'self'",
    'data:',
    'blob:',
    ...(allowAdsense
      ? [
          'https://pagead2.googlesyndication.com',
          'https://googleads.g.doubleclick.net',
          'https://tpc.googlesyndication.com',
          'https://ep1.adtrafficquality.google',
        ]
      : []),
  ].join(' ');

  const connectSrc = [
    "'self'",
    'ws:',
    'wss:',
    'https://challenges.cloudflare.com',
    ...(allowAdsense
      ? [
          'https://pagead2.googlesyndication.com',
          'https://googleads.g.doubleclick.net',
          'https://ep1.adtrafficquality.google',
          'https://ep2.adtrafficquality.google',
        ]
      : []),
  ].join(' ');

  const frameSrc = [
    'https://challenges.cloudflare.com',
    ...(allowAdsense
      ? [
          'https://googleads.g.doubleclick.net',
          'https://tpc.googlesyndication.com',
          'https://www.google.com',
          'https://ep2.adtrafficquality.google',
        ]
      : []),
  ].join(' ');

  const cspDirectives = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    `img-src ${imgSrc}`,
    `connect-src ${connectSrc}`,
    `frame-src ${frameSrc}`,
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    allowFrame
      ? "frame-ancestors 'self' https://aistudio.google.com https://*.google.com"
      : "frame-ancestors 'none'",
  ];

  const headers: SecurityHeadersResult = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy':
      'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'Content-Security-Policy': cspDirectives.join('; '),
  };

  if (!allowFrame) {
    headers['X-Frame-Options'] = 'DENY';
  }

  return headers;
}

/**
 * Dynamic "Under Attack / High-Shield Mode" controller toggled in real time from `/admin`.
 * When enabled:
 * - Halves per-IP WebSocket connection cap (`Math.max(1, Math.floor(base / 2))`)
 * - Tightens all WebSocket handshake, message, and HTTP API rate limits by 50%
 */
export class HighShieldController {
  private enabled = false;
  private activatedAt: number | null = null;
  private readonly baseMaxConnectionsPerIp: number;
  private readonly maxTotalConnections: number;

  constructor(options: {
    baseMaxConnectionsPerIp: number;
    maxTotalConnections?: number;
  }) {
    this.baseMaxConnectionsPerIp = Math.max(1, options.baseMaxConnectionsPerIp);
    this.maxTotalConnections = Math.max(
      10,
      options.maxTotalConnections ?? DEFAULT_MAX_TOTAL_CONNECTIONS,
    );
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getActivatedAt(): number | null {
    return this.activatedAt;
  }

  setEnabled(next: boolean, now = Date.now()): {
    enabled: boolean;
    activatedAt: number | null;
    effectiveMaxConnectionsPerIp: number;
  } {
    this.enabled = Boolean(next);
    this.activatedAt = this.enabled ? now : null;
    return {
      enabled: this.enabled,
      activatedAt: this.activatedAt,
      effectiveMaxConnectionsPerIp: this.getEffectiveMaxConnectionsPerIp(),
    };
  }

  getEffectiveMaxConnectionsPerIp(): number {
    if (!this.enabled) return this.baseMaxConnectionsPerIp;
    return Math.max(1, Math.floor(this.baseMaxConnectionsPerIp / 2));
  }

  getMaxTotalConnections(): number {
    return this.maxTotalConnections;
  }

  /**
   * Scales any rate-limit budget cleanly (50% under High-Shield Mode, min 1).
   */
  scaleLimit(baseMax: number): number {
    if (!this.enabled) return Math.max(1, Math.floor(baseMax));
    return Math.max(1, Math.floor(baseMax / 2));
  }
}

const STATIC_FILE_EXT_RE =
  /\.(?:js|mjs|cjs|css|map|png|jpe?g|gif|webp|avif|svg|ico|webmanifest|xml|txt|json|woff2?|ttf|eot)$/i;

/**
 * Normalizes a request pathname safely (strips query string and trailing slash
 * except for root `/`).
 */
function normalizePathname(rawPath: string): string {
  const withoutQuery = (rawPath || '/').split('?')[0]?.split('#')[0] ?? '/';
  if (withoutQuery.length > 1 && withoutQuery.endsWith('/')) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery || '/';
}

/**
 * Guarantees static assets, PWA/SEO files, and SPA HTML page routes (`/`,
 * `/toolkit`, `/admin`, `/assets/*`, `/manifest.webmanifest`, `/sw.js`,
 * `/robots.txt`, `/sitemap.xml`, icons) are strictly exempt from HTTP API
 * rate-limiters so shared campus Wi-Fi NAT users never hit false 429 blocks.
 * Only `/api/*` and `/socket.io/*` endpoints are subject to rate limiting.
 */
export function isRateLimitExemptStaticOrPageRoute(rawPath: string): boolean {
  const pathname = normalizePathname(rawPath);
  if (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/socket.io' ||
    pathname.startsWith('/socket.io/')
  ) {
    return false;
  }
  return true;
}

/**
 * Determines whether a GET request should receive the SPA `index.html` shell.
 * Returns `true` for SPA routes (`/`, `/toolkit`, `/admin`) and `false` for
 * `/api/*`, `/socket.io/*`, `/assets/*`, or any file path with a static asset
 * extension so missing lazy JS chunks or unknown API routes return clean 404s.
 */
export function shouldServeSpaFallback(rawPath: string): boolean {
  const pathname = normalizePathname(rawPath);
  if (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/socket.io' ||
    pathname.startsWith('/socket.io/') ||
    pathname === '/assets' ||
    pathname.startsWith('/assets/')
  ) {
    return false;
  }
  if (STATIC_FILE_EXT_RE.test(pathname)) {
    return false;
  }
  return true;
}

