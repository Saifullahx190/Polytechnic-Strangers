import { getBangladeshDateKey } from './dailyPoll.ts';

export interface SafetyTransparencySummary {
  dateKey: string;
  messagesAutoBlockedToday: number;
  messagesAutoBlockedSinceStart: number;
  autoBlurredToday: number;
  activeAutomatedShields: number;
}

export interface SafetyTransparencyStats extends SafetyTransparencySummary {
  autoBlurredSinceStart: number;
  autoBlurActive: boolean;
  guarantees: readonly string[];
  privacyBanner: string;
  serverUptimeSec: number;
}

export const PRIVACY_GUARANTEES = [
  'Zero Accounts',
  'Zero Stored Chat Logs',
  'Auto-Blur Active',
] as const;

export const PRIVACY_BANNER_TEXT =
  'Zero Accounts • Zero Stored Chat Logs • Auto-Blur Active';

/**
 * Strictly non-PII, in-memory aggregate safety counter.
 * Tracks only integer totals (never IPs, never message snippets, never tokens).
 * Daily totals automatically roll over at 00:00 Bangladesh Standard Time (UTC+6).
 */
export class SafetyTransparencyTracker {
  private currentDateKey: string;
  private messagesAutoBlockedToday = 0;
  private messagesAutoBlockedSinceStart = 0;
  private autoBlurredToday = 0;
  private autoBlurredSinceStart = 0;

  constructor(nowMs = Date.now()) {
    this.currentDateKey = getBangladeshDateKey(nowMs);
  }

  public ensureCurrentDay(nowMs = Date.now()): boolean {
    const dateKey = getBangladeshDateKey(nowMs);
    if (dateKey === this.currentDateKey) return false;
    this.currentDateKey = dateKey;
    this.messagesAutoBlockedToday = 0;
    this.autoBlurredToday = 0;
    return true;
  }

  public recordMessageAutoBlocked(nowMs = Date.now()): void {
    this.ensureCurrentDay(nowMs);
    this.messagesAutoBlockedToday += 1;
    this.messagesAutoBlockedSinceStart += 1;
  }

  public recordMessageAutoBlurred(nowMs = Date.now()): void {
    this.ensureCurrentDay(nowMs);
    this.autoBlurredToday += 1;
    this.autoBlurredSinceStart += 1;
  }

  public getSummary(
    activeAutomatedShields: number,
    nowMs = Date.now(),
  ): SafetyTransparencySummary {
    this.ensureCurrentDay(nowMs);
    return {
      dateKey: this.currentDateKey,
      messagesAutoBlockedToday: this.messagesAutoBlockedToday,
      messagesAutoBlockedSinceStart: this.messagesAutoBlockedSinceStart,
      autoBlurredToday: this.autoBlurredToday,
      activeAutomatedShields: Math.max(0, Math.floor(activeAutomatedShields)),
    };
  }

  public getSnapshot(params: {
    activeAutomatedShields: number;
    serverUptimeSec: number;
    nowMs?: number;
  }): SafetyTransparencyStats {
    const nowMs = params.nowMs ?? Date.now();
    const summary = this.getSummary(params.activeAutomatedShields, nowMs);
    return {
      ...summary,
      autoBlurredSinceStart: this.autoBlurredSinceStart,
      autoBlurActive: true,
      guarantees: [...PRIVACY_GUARANTEES],
      privacyBanner: PRIVACY_BANNER_TEXT,
      serverUptimeSec: Math.max(0, Math.floor(params.serverUptimeSec)),
    };
  }
}
