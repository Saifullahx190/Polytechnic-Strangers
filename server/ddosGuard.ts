import {
  RollingFloodWindow,
  type FloodPressureSnapshot,
  type FloodSignalType,
} from './telemetry.ts';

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
    "media-src 'self' blob:",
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
    'Permissions-Policy': options.isApiRoute
      ? 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
      : 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()',
    'Content-Security-Policy': cspDirectives.join('; '),
  };

  if (!allowFrame) {
    headers['X-Frame-Options'] = 'DENY';
  }

  return headers;
}

export const DEFAULT_AUTO_SHIELD_THRESHOLD = 45;
export const DEFAULT_AUTO_SHIELD_DURATION_MS = 10 * 60 * 1000; // 10 minutes
export const MAX_AUTO_SHIELD_EVENTS = 10;

export type ShieldControlMode = 'normal' | 'auto' | 'manual_on' | 'manual_off';

export type AutoShieldEventAction =
  | 'auto_engaged'
  | 'auto_extended'
  | 'auto_recovered'
  | 'manual_enabled'
  | 'manual_disabled'
  | 'manual_auto_resumed';

export interface AutoShieldEvent {
  timestamp: number;
  action: AutoShieldEventAction;
  mode: ShieldControlMode;
  reason: string;
  pressure60s: number;
}

export interface AutoShieldSnapshot {
  mode: ShieldControlMode;
  enabled: boolean;
  activatedAt: number | null;
  autoExpiresAt: number | null;
  threshold60s: number;
  recoveryThreshold60s: number;
  durationMs: number;
  pressure: FloodPressureSnapshot;
  recentEvents: AutoShieldEvent[];
}

export function parseAutoShieldThreshold(
  rawValue: string | undefined,
  fallback = DEFAULT_AUTO_SHIELD_THRESHOLD,
): number {
  if (typeof rawValue !== 'string' || !rawValue.trim()) return fallback;
  const parsed = Number.parseInt(rawValue.trim(), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(10_000, Math.max(5, parsed));
}

export function parseAutoShieldDurationMs(
  rawMinutes: string | undefined,
  fallbackMs = DEFAULT_AUTO_SHIELD_DURATION_MS,
): number {
  if (typeof rawMinutes !== 'string' || !rawMinutes.trim()) return fallbackMs;
  const parsed = Number.parseInt(rawMinutes.trim(), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallbackMs;
  const clampedMin = Math.min(120, Math.max(1, parsed));
  return clampedMin * 60 * 1000;
}

/**
 * Dynamic "Under Attack / High-Shield Mode" controller with:
 * - Autonomous Self-Healing Auto-Shield: tracks rolling 60s flood indicators
 *   (HTTP rate-limit rejections, WebSocket upgrade bursts, malformed payloads),
 *   auto-engages High-Shield for 10 minutes above threshold, and auto-recovers
 *   once pressure falls below the hysteresis calm threshold.
 * - Full Manual Override Precedence from `/admin`:
 *   - `setEnabled(true)` locks High-Shield ON (`manual_on`) until changed.
 *   - `setEnabled(false)` forces High-Shield OFF (`manual_off`) so operators can
 *     override false positives without immediate re-tripping.
 *   - `resumeAuto()` returns control to autonomous monitoring (`normal`).
 * - Bounded 10-event in-memory ring buffer of trigger/recovery events with ZERO PII.
 */
export class HighShieldController {
  private mode: ShieldControlMode = 'normal';
  private activatedAt: number | null = null;
  private autoExpiresAt: number | null = null;
  private readonly baseMaxConnectionsPerIp: number;
  private readonly maxTotalConnections: number;
  private readonly autoThreshold: number;
  private readonly recoveryThreshold: number;
  private readonly autoDurationMs: number;
  private readonly floodWindow: RollingFloodWindow;
  private readonly events: AutoShieldEvent[] = [];

  constructor(options: {
    baseMaxConnectionsPerIp: number;
    maxTotalConnections?: number;
    autoThreshold?: number;
    autoDurationMs?: number;
    windowSec?: number;
  }) {
    this.baseMaxConnectionsPerIp = Math.max(1, options.baseMaxConnectionsPerIp);
    this.maxTotalConnections = Math.max(
      10,
      options.maxTotalConnections ?? DEFAULT_MAX_TOTAL_CONNECTIONS,
    );
    this.autoThreshold = Math.max(
      5,
      Math.floor(options.autoThreshold ?? DEFAULT_AUTO_SHIELD_THRESHOLD),
    );
    this.recoveryThreshold = Math.max(1, Math.floor(this.autoThreshold * 0.25));
    this.autoDurationMs = Math.max(
      60_000,
      Math.floor(options.autoDurationMs ?? DEFAULT_AUTO_SHIELD_DURATION_MS),
    );
    this.floodWindow = new RollingFloodWindow(options.windowSec ?? 60);
  }

  private pushEvent(
    action: AutoShieldEventAction,
    reason: string,
    now: number,
    pressure60s: number,
  ): void {
    this.events.push({
      timestamp: now,
      action,
      mode: this.mode,
      reason,
      pressure60s,
    });
    if (this.events.length > MAX_AUTO_SHIELD_EVENTS) {
      this.events.splice(0, this.events.length - MAX_AUTO_SHIELD_EVENTS);
    }
  }

  isEnabled(): boolean {
    return this.mode === 'auto' || this.mode === 'manual_on';
  }

  getMode(): ShieldControlMode {
    return this.mode;
  }

  getActivatedAt(): number | null {
    return this.activatedAt;
  }

  getAutoExpiresAt(): number | null {
    return this.autoExpiresAt;
  }

  /**
   * Manual admin override (`Enable High-Shield` / `Disable High-Shield`).
   * Always takes precedence over autonomous Auto-Shield decisions.
   */
  setEnabled(
    next: boolean,
    now = Date.now(),
    reason?: string,
  ): {
    enabled: boolean;
    mode: ShieldControlMode;
    activatedAt: number | null;
    autoExpiresAt: number | null;
    effectiveMaxConnectionsPerIp: number;
  } {
    const pressure = this.floodWindow.getSnapshot(now).total;
    if (next) {
      this.mode = 'manual_on';
      this.activatedAt = this.activatedAt ?? now;
      this.autoExpiresAt = null;
      this.pushEvent(
        'manual_enabled',
        reason ?? 'Manually enabled by admin operator',
        now,
        pressure,
      );
    } else {
      this.mode = 'manual_off';
      this.activatedAt = null;
      this.autoExpiresAt = null;
      this.pushEvent(
        'manual_disabled',
        reason ?? 'Manually disabled by admin operator (auto-shield paused)',
        now,
        pressure,
      );
    }
    return {
      enabled: this.isEnabled(),
      mode: this.mode,
      activatedAt: this.activatedAt,
      autoExpiresAt: this.autoExpiresAt,
      effectiveMaxConnectionsPerIp: this.getEffectiveMaxConnectionsPerIp(),
    };
  }

  /**
   * Returns control from manual override (`manual_on` / `manual_off`) back to
   * autonomous self-healing mode (`normal`).
   */
  resumeAuto(now = Date.now()): {
    enabled: boolean;
    mode: ShieldControlMode;
    activatedAt: number | null;
    autoExpiresAt: number | null;
    effectiveMaxConnectionsPerIp: number;
  } {
    const pressure = this.floodWindow.getSnapshot(now).total;
    this.mode = 'normal';
    this.activatedAt = null;
    this.autoExpiresAt = null;
    this.pushEvent(
      'manual_auto_resumed',
      'Admin restored autonomous Auto-Shield monitoring',
      now,
      pressure,
    );
    return {
      enabled: this.isEnabled(),
      mode: this.mode,
      activatedAt: this.activatedAt,
      autoExpiresAt: this.autoExpiresAt,
      effectiveMaxConnectionsPerIp: this.getEffectiveMaxConnectionsPerIp(),
    };
  }

  /**
   * Records a flood indicator (HTTP rate-limit rejection, WS upgrade burst, or
   * malformed/oversized payload) and evaluates whether Auto-Shield should engage.
   */
  recordSignal(
    type: FloodSignalType,
    count = 1,
    now = Date.now(),
  ): { triggered: boolean; mode: ShieldControlMode } {
    this.floodWindow.record(type, count, now);
    return this.evaluate(now, type);
  }

  /**
   * Periodic & event-driven self-healing evaluation:
   * - Respects `manual_on` and `manual_off` overrides strictly.
   * - Engages `auto` for `autoDurationMs` when rolling 60s pressure >= `autoThreshold`.
   * - Auto-recovers to `normal` once `now >= autoExpiresAt` AND pressure <= `recoveryThreshold`.
   * - Extends cleanly if attack pressure remains above calm threshold at expiry.
   */
  evaluate(
    now = Date.now(),
    latestSignal?: FloodSignalType,
  ): { triggered: boolean; recovered?: boolean; mode: ShieldControlMode } {
    if (this.mode === 'manual_on' || this.mode === 'manual_off') {
      return { triggered: false, mode: this.mode };
    }

    const snap = this.floodWindow.getSnapshot(now);

    if (this.mode === 'normal') {
      if (snap.total >= this.autoThreshold) {
        this.mode = 'auto';
        this.activatedAt = now;
        this.autoExpiresAt = now + this.autoDurationMs;
        const dominantReason = this.describeDominantSignal(snap, latestSignal);
        this.pushEvent(
          'auto_engaged',
          `Auto-Shield engaged (${snap.total}/${this.autoThreshold} flood signals in 60s: ${dominantReason})`,
          now,
          snap.total,
        );
        return { triggered: true, mode: this.mode };
      }
      return { triggered: false, mode: this.mode };
    }

    // Currently in `auto` mode
    if (this.autoExpiresAt !== null && now >= this.autoExpiresAt) {
      if (snap.total <= this.recoveryThreshold) {
        this.mode = 'normal';
        this.activatedAt = null;
        this.autoExpiresAt = null;
        this.pushEvent(
          'auto_recovered',
          `Traffic calmed (${snap.total} <= ${this.recoveryThreshold} signals/60s); restored Normal mode`,
          now,
          snap.total,
        );
        return { triggered: false, recovered: true, mode: this.mode };
      }

      // Attack is still ongoing past initial window — extend without flapping
      const extensionMs = Math.min(this.autoDurationMs, 2 * 60 * 1000);
      this.autoExpiresAt = now + extensionMs;
      this.pushEvent(
        'auto_extended',
        `Sustained pressure (${snap.total} signals/60s); extended Auto-Shield`,
        now,
        snap.total,
      );
    }

    return { triggered: false, mode: this.mode };
  }

  private describeDominantSignal(
    snap: FloodPressureSnapshot,
    latestSignal?: FloodSignalType,
  ): string {
    const parts: string[] = [];
    if (snap.httpRateLimits > 0) parts.push(`${snap.httpRateLimits} API 429`);
    if (snap.wsUpgradeBursts > 0) parts.push(`${snap.wsUpgradeBursts} WS burst`);
    if (snap.malformedPayloads > 0)
      parts.push(`${snap.malformedPayloads} malformed`);
    if (parts.length > 0) return parts.join(', ');
    return latestSignal ?? 'flood spike';
  }

  getSnapshot(now = Date.now()): AutoShieldSnapshot {
    this.evaluate(now);
    return {
      mode: this.mode,
      enabled: this.isEnabled(),
      activatedAt: this.activatedAt,
      autoExpiresAt: this.autoExpiresAt,
      threshold60s: this.autoThreshold,
      recoveryThreshold60s: this.recoveryThreshold,
      durationMs: this.autoDurationMs,
      pressure: this.floodWindow.getSnapshot(now),
      recentEvents: this.events.slice().reverse(),
    };
  }

  getEffectiveMaxConnectionsPerIp(): number {
    if (!this.isEnabled()) return this.baseMaxConnectionsPerIp;
    return Math.max(1, Math.floor(this.baseMaxConnectionsPerIp / 2));
  }

  getMaxTotalConnections(): number {
    return this.maxTotalConnections;
  }

  /**
   * Scales any rate-limit budget cleanly (50% under High-Shield Mode, min 1).
   */
  scaleLimit(baseMax: number): number {
    if (!this.isEnabled()) return Math.max(1, Math.floor(baseMax));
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

