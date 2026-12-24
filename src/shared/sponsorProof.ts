/**
 * Zero-PII Sponsor Proof Snapshot — Pure Domain & Pitch Formatter
 *
 * Aggregates strictly anonymized platform telemetry for `/admin` so operators can
 * share credible, live, zero-PII growth and reliability numbers with VPS hosting
 * sponsors (zero IPs, zero secrets, zero session tokens, zero student roll numbers).
 */

import { getBangladeshDayKey } from './championship.ts';

export type SponsorShieldMode = 'normal' | 'auto' | 'manual_on' | 'manual_off';

export interface SponsorProofLatencyPair {
  p50: number;
  p95: number;
  samples: number;
}

export interface SponsorProofAutoShieldSummary {
  mode: SponsorShieldMode;
  enabled: boolean;
  pressure60s: number;
}

export interface SponsorProofCwvSummary {
  lcpMs: number | null;
  cls: number | null;
  inpMs: number | null;
  lcpRating?: 'good' | 'needs-improvement' | 'poor' | 'pending';
  clsRating?: 'good' | 'needs-improvement' | 'poor' | 'pending';
  inpRating?: 'good' | 'needs-improvement' | 'poor' | 'pending';
}

export interface SponsorProofSnapshot {
  dayKey: string;
  generatedAt: number;
  activeOnlinePulse: number;
  completedPeacefulChatsToday: number;
  arcadeDuelsPlayedToday: number;
  totalIndexedBtebRolls: number;
  totalIndexedBtebSheets: number;
  activeRooms: number;
  httpLatencyMs: SponsorProofLatencyPair;
  wsLatencyMs: SponsorProofLatencyPair;
  uptimeSec: number;
  autoShield: SponsorProofAutoShieldSummary;
}

const MAX_DEDUP_IDS = 12_000;

function clampNonNegativeInt(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

function clampLatencyMs(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.round(value * 10) / 10;
}

/**
 * Bounded O(1)-memory daily (UTC+6 Bangladesh Time) tracker for zero-PII
 * peaceful chat completions and Arcade duels played.
 */
export class DailySponsorMetricsTracker {
  private dayKey: string;
  private completedPeacefulChatsToday = 0;
  private arcadeDuelsPlayedToday = 0;
  private seenPeacefulChatIds = new Set<string>();
  private seenArcadeDuelIds = new Set<string>();

  constructor(nowMs = Date.now()) {
    this.dayKey = getBangladeshDayKey(nowMs);
  }

  private rolloverIfNeeded(nowMs: number): void {
    const today = getBangladeshDayKey(nowMs);
    if (today !== this.dayKey) {
      this.dayKey = today;
      this.completedPeacefulChatsToday = 0;
      this.arcadeDuelsPlayedToday = 0;
      this.seenPeacefulChatIds.clear();
      this.seenArcadeDuelIds.clear();
    }
  }

  public recordPeacefulChat(roomId: string, nowMs = Date.now()): boolean {
    this.rolloverIfNeeded(nowMs);
    const cleanId = typeof roomId === 'string' ? roomId.trim() : '';
    if (!cleanId) return false;
    if (this.seenPeacefulChatIds.has(cleanId)) return false;
    if (this.seenPeacefulChatIds.size >= MAX_DEDUP_IDS) {
      this.seenPeacefulChatIds.clear();
    }
    this.seenPeacefulChatIds.add(cleanId);
    this.completedPeacefulChatsToday += 1;
    return true;
  }

  public recordArcadeDuel(duelKey: string, nowMs = Date.now()): boolean {
    this.rolloverIfNeeded(nowMs);
    const cleanKey = typeof duelKey === 'string' ? duelKey.trim() : '';
    if (!cleanKey) return false;
    if (this.seenArcadeDuelIds.has(cleanKey)) return false;
    if (this.seenArcadeDuelIds.size >= MAX_DEDUP_IDS) {
      this.seenArcadeDuelIds.clear();
    }
    this.seenArcadeDuelIds.add(cleanKey);
    this.arcadeDuelsPlayedToday += 1;
    return true;
  }

  public getCounts(nowMs = Date.now()): {
    dayKey: string;
    completedPeacefulChatsToday: number;
    arcadeDuelsPlayedToday: number;
  } {
    this.rolloverIfNeeded(nowMs);
    return {
      dayKey: this.dayKey,
      completedPeacefulChatsToday: this.completedPeacefulChatsToday,
      arcadeDuelsPlayedToday: this.arcadeDuelsPlayedToday,
    };
  }
}

export interface BuildSponsorProofInput {
  dayKey?: string;
  generatedAt?: number;
  activeOnlinePulse: number;
  completedPeacefulChatsToday: number;
  arcadeDuelsPlayedToday: number;
  totalIndexedBtebRolls: number;
  totalIndexedBtebSheets: number;
  activeRooms: number;
  httpLatencyMs?: Partial<SponsorProofLatencyPair> | null;
  wsLatencyMs?: Partial<SponsorProofLatencyPair> | null;
  uptimeSec: number;
  autoShield?: Partial<SponsorProofAutoShieldSummary> | null;
}

/**
 * Constructs a clean, strictly schema-bounded, zero-PII SponsorProofSnapshot.
 */
export function buildSponsorProofSnapshot(
  input: BuildSponsorProofInput,
): SponsorProofSnapshot {
  const generatedAt =
    typeof input.generatedAt === 'number' && Number.isFinite(input.generatedAt)
      ? Math.floor(input.generatedAt)
      : Date.now();

  const rawMode = input.autoShield?.mode;
  const mode: SponsorShieldMode =
    rawMode === 'auto' || rawMode === 'manual_on' || rawMode === 'manual_off'
      ? rawMode
      : 'normal';

  return {
    dayKey:
      typeof input.dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.dayKey)
        ? input.dayKey
        : getBangladeshDayKey(generatedAt),
    generatedAt,
    activeOnlinePulse: clampNonNegativeInt(input.activeOnlinePulse),
    completedPeacefulChatsToday: clampNonNegativeInt(
      input.completedPeacefulChatsToday,
    ),
    arcadeDuelsPlayedToday: clampNonNegativeInt(input.arcadeDuelsPlayedToday),
    totalIndexedBtebRolls: clampNonNegativeInt(input.totalIndexedBtebRolls),
    totalIndexedBtebSheets: clampNonNegativeInt(input.totalIndexedBtebSheets),
    activeRooms: clampNonNegativeInt(input.activeRooms),
    httpLatencyMs: {
      p50: clampLatencyMs(input.httpLatencyMs?.p50),
      p95: clampLatencyMs(input.httpLatencyMs?.p95),
      samples: clampNonNegativeInt(input.httpLatencyMs?.samples),
    },
    wsLatencyMs: {
      p50: clampLatencyMs(input.wsLatencyMs?.p50),
      p95: clampLatencyMs(input.wsLatencyMs?.p95),
      samples: clampNonNegativeInt(input.wsLatencyMs?.samples),
    },
    uptimeSec: clampNonNegativeInt(input.uptimeSec),
    autoShield: {
      mode,
      enabled: Boolean(input.autoShield?.enabled),
      pressure60s: clampNonNegativeInt(input.autoShield?.pressure60s),
    },
  };
}

export function formatSponsorUptime(seconds: number): string {
  const safe = clampNonNegativeInt(seconds);
  const days = Math.floor(safe / 86_400);
  const hours = Math.floor((safe % 86_400) / 3_600);
  const mins = Math.floor((safe % 3_600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m ${safe % 60}s`;
}

export function formatAutoShieldLabel(
  shield: SponsorProofAutoShieldSummary,
): string {
  if (shield.mode === 'auto') {
    return `Auto-Shield Active (60s pressure: ${shield.pressure60s})`;
  }
  if (shield.mode === 'manual_on') {
    return `High-Shield Manual ON (60s pressure: ${shield.pressure60s})`;
  }
  if (shield.mode === 'manual_off') {
    return `Manual Override OFF (60s pressure: ${shield.pressure60s})`;
  }
  return `Nominal · Auto-Shield Ready (60s pressure: ${shield.pressure60s})`;
}

/**
 * Formats a clean, plain-text Sponsor Pitch summary containing strictly
 * anonymized, zero-PII aggregate metrics (zero IPs, zero secrets, zero tokens).
 */
export function formatSponsorPitchText(
  snapshot: SponsorProofSnapshot,
  cwv?: SponsorProofCwvSummary | null,
): string {
  const lcpText =
    cwv && typeof cwv.lcpMs === 'number' && Number.isFinite(cwv.lcpMs)
      ? `${Math.round(cwv.lcpMs)}ms`
      : 'Pending';
  const clsText =
    cwv && typeof cwv.cls === 'number' && Number.isFinite(cwv.cls)
      ? cwv.cls.toFixed(3)
      : '0.000';
  const inpText =
    cwv && typeof cwv.inpMs === 'number' && Number.isFinite(cwv.inpMs)
      ? `${Math.round(cwv.inpMs)}ms`
      : 'Pending';

  const lines = [
    `Polytechnic Strangers — Live Platform Proof Snapshot (${snapshot.dayKey} BST)`,
    `• Active Online Pulse: ${snapshot.activeOnlinePulse.toLocaleString('en-US')} students (${snapshot.activeRooms.toLocaleString('en-US')} active rooms)`,
    `• Peaceful Chats Completed Today: ${snapshot.completedPeacefulChatsToday.toLocaleString('en-US')}`,
    `• Arcade Duels Played Today: ${snapshot.arcadeDuelsPlayedToday.toLocaleString('en-US')}`,
    `• Indexed BTEB Academic Records: ${snapshot.totalIndexedBtebRolls.toLocaleString('en-US')} rolls across ${snapshot.totalIndexedBtebSheets.toLocaleString('en-US')} official sheets`,
    `• API / HTTP Latency: p50 ${snapshot.httpLatencyMs.p50.toFixed(1)}ms · p95 ${snapshot.httpLatencyMs.p95.toFixed(1)}ms`,
    `• WebSocket Relay Latency: p50 ${snapshot.wsLatencyMs.p50.toFixed(1)}ms · p95 ${snapshot.wsLatencyMs.p95.toFixed(1)}ms`,
    `• Process Uptime: ${formatSponsorUptime(snapshot.uptimeSec)}`,
    `• Core Web Vitals (Live): LCP ${lcpText} · CLS ${clsText} · INP ${inpText}`,
    `• DDoS Auto-Shield: ${formatAutoShieldLabel(snapshot.autoShield)}`,
    `Privacy Note: 100% aggregated zero-PII metrics (no user profiles, IPs, or personal data).`,
  ];

  return lines.join('\n');
}
