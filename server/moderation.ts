import crypto from 'node:crypto';
import type { ReportReason } from '../src/shared/constants.ts';

export const STRIKE_COOLDOWN_MS = 5 * 60 * 1000; // 2nd strike -> 5-minute cooldown
export const STRIKE_IP_BAN_MS = 30 * 60 * 1000; // 3rd strike -> 30-minute IP ban
export const TWO_REPORT_WINDOW_MS = 15 * 60 * 1000; // 15-minute rolling report window
export const TWO_REPORT_BAN_MS = 2 * 60 * 60 * 1000; // 2-hour auto IP ban
export const ADMIN_24H_BAN_MS = 24 * 60 * 60 * 1000; // 24-hour manual admin ban
export const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8-hour ephemeral admin session

export type StrikeAction = 'warning' | 'cooldown' | 'ip_ban';

export interface StrikeEscalationOutcome {
  action: StrikeAction;
  strikes: number;
  cooldownUntil: number | null;
  banDurationMs: number | null;
}

/**
 * Escalates safety filter strikes strictly:
 * 1st strike -> inline warning
 * 2nd strike -> 5-minute sending cooldown
 * 3rd strike -> 30-minute automatic IP ban
 */
export function evaluateStrikeEscalation(
  currentStrikes: number,
  now = Date.now(),
): StrikeEscalationOutcome {
  const nextStrikes = Math.max(1, Math.floor(currentStrikes) + 1);
  if (nextStrikes === 1) {
    return {
      action: 'warning',
      strikes: 1,
      cooldownUntil: null,
      banDurationMs: null,
    };
  }
  if (nextStrikes === 2) {
    return {
      action: 'cooldown',
      strikes: 2,
      cooldownUntil: now + STRIKE_COOLDOWN_MS,
      banDurationMs: null,
    };
  }
  return {
    action: 'ip_ban',
    strikes: 3,
    cooldownUntil: null,
    banDurationMs: STRIKE_IP_BAN_MS,
  };
}

export function isAbuseAutoBanReason(reason: ReportReason): boolean {
  return reason === 'Abuse or harassment' || reason === 'Underage or unsafe';
}

export type BanSource = 'auto_report' | 'strike_limit' | 'admin';

export interface IpBanRecord {
  ip: string;
  reason: string;
  source: BanSource;
  bannedAt: number;
  expiresAt: number | null; // null = permanent ban
}

export class IpBanStore {
  private readonly bans = new Map<string, IpBanRecord>();
  private readonly maxEntries: number;

  constructor(maxEntries = 10_000) {
    this.maxEntries = maxEntries;
  }

  banIp(
    ip: string,
    durationMs: number | null,
    reason: string,
    source: BanSource,
    now = Date.now(),
  ): IpBanRecord | null {
    const cleanIp = ip.trim();
    if (!cleanIp || cleanIp === 'unknown') return null;

    if (!this.bans.has(cleanIp) && this.bans.size >= this.maxEntries) {
      this.prune(now);
      if (this.bans.size >= this.maxEntries) {
        const oldestKey = this.bans.keys().next().value;
        if (oldestKey) this.bans.delete(oldestKey);
      }
    }

    const record: IpBanRecord = {
      ip: cleanIp,
      reason: reason.trim().slice(0, 180) || 'Policy violation',
      source,
      bannedAt: now,
      expiresAt:
        durationMs === null ? null : now + Math.max(60_000, Math.floor(durationMs)),
    };
    this.bans.set(cleanIp, record);
    return record;
  }

  unbanIp(ip: string): boolean {
    return this.bans.delete(ip.trim());
  }

  getActiveBan(ip: string, now = Date.now()): IpBanRecord | null {
    const cleanIp = ip.trim();
    if (!cleanIp || cleanIp === 'unknown') return null;
    const record = this.bans.get(cleanIp);
    if (!record) return null;
    if (record.expiresAt !== null && now >= record.expiresAt) {
      this.bans.delete(cleanIp);
      return null;
    }
    return record;
  }

  isBanned(ip: string, now = Date.now()): boolean {
    return this.getActiveBan(ip, now) !== null;
  }

  listActiveBans(now = Date.now()): IpBanRecord[] {
    this.prune(now);
    return Array.from(this.bans.values()).sort((a, b) => b.bannedAt - a.bannedAt);
  }

  prune(now = Date.now()): number {
    let removed = 0;
    for (const [ip, record] of this.bans.entries()) {
      if (record.expiresAt !== null && now >= record.expiresAt) {
        this.bans.delete(ip);
        removed += 1;
      }
    }
    return removed;
  }

  get size(): number {
    return this.bans.size;
  }
}

/**
 * Tracks distinct strangers reporting the same IP for Abuse/Harassment within a
 * 15-minute rolling window. Once 2 distinct strangers report the same IP, returns
 * shouldAutoBan = true so the server enforces an automatic 2-hour IP ban.
 */
export class AbuseReportTracker {
  private readonly reportsByIp = new Map<string, Map<string, number>>();
  private readonly windowMs: number;
  private readonly threshold: number;
  private readonly maxTrackedIps: number;

  constructor(
    windowMs = TWO_REPORT_WINDOW_MS,
    threshold = 2,
    maxTrackedIps = 20_000,
  ) {
    this.windowMs = windowMs;
    this.threshold = threshold;
    this.maxTrackedIps = maxTrackedIps;
  }

  recordReport(
    reportedIp: string,
    reporterKey: string,
    now = Date.now(),
  ): { shouldAutoBan: boolean; distinctReporters: number } {
    const cleanIp = reportedIp.trim();
    const cleanReporter = reporterKey.trim();
    if (!cleanIp || cleanIp === 'unknown' || !cleanReporter) {
      return { shouldAutoBan: false, distinctReporters: 0 };
    }

    let reporters = this.reportsByIp.get(cleanIp);
    if (!reporters) {
      if (this.reportsByIp.size >= this.maxTrackedIps) {
        this.prune(now);
        if (this.reportsByIp.size >= this.maxTrackedIps) {
          const oldest = this.reportsByIp.keys().next().value;
          if (oldest) this.reportsByIp.delete(oldest);
        }
      }
      reporters = new Map<string, number>();
      this.reportsByIp.set(cleanIp, reporters);
    }

    // Evict expired report timestamps for this IP
    for (const [key, ts] of reporters.entries()) {
      if (now - ts >= this.windowMs) {
        reporters.delete(key);
      }
    }

    reporters.set(cleanReporter, now);
    const distinctReporters = reporters.size;
    if (distinctReporters >= this.threshold) {
      // Clear window once threshold triggers an auto-ban
      this.reportsByIp.delete(cleanIp);
      return { shouldAutoBan: true, distinctReporters };
    }

    return { shouldAutoBan: false, distinctReporters };
  }

  prune(now = Date.now()): number {
    let removedIps = 0;
    for (const [ip, reporters] of this.reportsByIp.entries()) {
      for (const [key, ts] of reporters.entries()) {
        if (now - ts >= this.windowMs) {
          reporters.delete(key);
        }
      }
      if (reporters.size === 0) {
        this.reportsByIp.delete(ip);
        removedIps += 1;
      }
    }
    return removedIps;
  }

  get size(): number {
    return this.reportsByIp.size;
  }
}

function sha256Digest(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const digestA = sha256Digest(a);
  const digestB = sha256Digest(b);
  return crypto.timingSafeEqual(digestA, digestB);
}

export type AdminAuthResult =
  | { ok: true; sessionToken?: string }
  | { ok: false; status: 404 | 401; error: string };

/**
 * Ephemeral server-side auth manager for the private /admin dashboard.
 * Fails closed with 404 whenever ADMIN_SECRET is unset or empty, and returns
 * 401 for missing/wrong credentials using constant-time digest comparison.
 */
export class AdminAuthManager {
  private readonly secret: string;
  private readonly sessions = new Map<string, number>(); // token -> expiresAt
  private readonly sessionTtlMs: number;
  private readonly maxSessions: number;

  constructor(
    rawSecret: string | undefined,
    sessionTtlMs = ADMIN_SESSION_TTL_MS,
    maxSessions = 50,
  ) {
    this.secret = (rawSecret ?? '').trim();
    this.sessionTtlMs = sessionTtlMs;
    this.maxSessions = maxSessions;
  }

  isConfigured(): boolean {
    return this.secret.length > 0;
  }

  verifySecret(candidate: unknown): boolean {
    if (!this.isConfigured() || typeof candidate !== 'string') return false;
    const trimmed = candidate.trim();
    if (!trimmed) return false;
    return constantTimeStringEqual(this.secret, trimmed);
  }

  createSession(now = Date.now()): { token: string; expiresAt: number } {
    this.prune(now);
    if (this.sessions.size >= this.maxSessions) {
      const oldest = this.sessions.keys().next().value;
      if (oldest) this.sessions.delete(oldest);
    }
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = now + this.sessionTtlMs;
    this.sessions.set(token, expiresAt);
    return { token, expiresAt };
  }

  revokeSession(token: string | undefined): void {
    if (!token) return;
    this.sessions.delete(token);
  }

  verifySessionToken(candidate: string, now = Date.now()): boolean {
    if (!candidate || candidate.length < 16) return false;
    this.prune(now);
    let matched = false;
    for (const [storedToken, expiresAt] of this.sessions.entries()) {
      if (now < expiresAt && constantTimeStringEqual(storedToken, candidate)) {
        matched = true;
      }
    }
    return matched;
  }

  authenticateHeaders(
    headers: Record<string, string | string[] | undefined>,
    now = Date.now(),
  ): AdminAuthResult {
    if (!this.isConfigured()) {
      return { ok: false, status: 404, error: 'Not found' };
    }

    const rawAuth = Array.isArray(headers.authorization)
      ? headers.authorization[0]
      : headers.authorization;
    if (typeof rawAuth === 'string' && rawAuth.toLowerCase().startsWith('bearer ')) {
      const token = rawAuth.slice(7).trim();
      if (this.verifySessionToken(token, now)) {
        return { ok: true, sessionToken: token };
      }
      if (this.verifySecret(token)) {
        return { ok: true };
      }
    }

    const rawSecretHeader = Array.isArray(headers['x-admin-secret'])
      ? headers['x-admin-secret'][0]
      : headers['x-admin-secret'];
    if (typeof rawSecretHeader === 'string' && this.verifySecret(rawSecretHeader)) {
      return { ok: true };
    }

    return { ok: false, status: 401, error: 'Unauthorized' };
  }

  prune(now = Date.now()): number {
    let removed = 0;
    for (const [token, expiresAt] of this.sessions.entries()) {
      if (now >= expiresAt) {
        this.sessions.delete(token);
        removed += 1;
      }
    }
    return removed;
  }
}
