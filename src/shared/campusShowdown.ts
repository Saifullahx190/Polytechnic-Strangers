// ---------------------------------------------------------------------------
// Live 24/7 "Campus Showdown" (Dept vs. Dept & Govt vs. Private Tug-of-War)
//
// Zero-PII, bounded in-memory daily UTC+6 (Bangladesh Standard Time) counter
// architecture with strict anti-farming per-session/IP rate guards, daily cap,
// deterministic tie-breakers, and optional Redis StateAdapter sync hooks.
// ---------------------------------------------------------------------------

import type { Department } from './constants.ts';
import { getInstituteType } from './institutes.ts';
import { getBangladeshDayKey } from './championship.ts';

export type ShowdownDeptId =
  | 'cst'
  | 'civil'
  | 'eee'
  | 'mechanical'
  | 'electronics'
  | 'power'
  | 'rac'
  | 'architecture';

export type ShowdownSector = 'govt' | 'private';

export type ShowdownAwardReason =
  | 'peaceful_chat_60s'
  | 'arcade_win'
  | 'study_sprint'
  | 'viva_duel';

export interface ShowdownDeptMeta {
  readonly id: ShowdownDeptId;
  readonly shortLabel: string;
  readonly labelEn: string;
  readonly labelBn: string;
  readonly order: number;
}

export const SHOWDOWN_DEPARTMENTS: readonly ShowdownDeptMeta[] = [
  {
    id: 'cst',
    shortLabel: 'CST',
    labelEn: 'CST / Computer',
    labelBn: 'সিএসটি / কম্পিউটার',
    order: 0,
  },
  {
    id: 'civil',
    shortLabel: 'Civil',
    labelEn: 'Civil Engineering',
    labelBn: 'সিভিল ইঞ্জিনিয়ারিং',
    order: 1,
  },
  {
    id: 'eee',
    shortLabel: 'EEE',
    labelEn: 'EEE / Electrical',
    labelBn: 'ইইই / ইলেকট্রিক্যাল',
    order: 2,
  },
  {
    id: 'mechanical',
    shortLabel: 'Mechanical',
    labelEn: 'Mechanical',
    labelBn: 'মেকানিক্যাল',
    order: 3,
  },
  {
    id: 'electronics',
    shortLabel: 'Electronics',
    labelEn: 'Electronics',
    labelBn: 'ইলেকট্রনিক্স',
    order: 4,
  },
  {
    id: 'power',
    shortLabel: 'Power',
    labelEn: 'Power Technology',
    labelBn: 'পাওয়ার টেকনোলজি',
    order: 5,
  },
  {
    id: 'rac',
    shortLabel: 'RAC',
    labelEn: 'RAC / Refrigeration',
    labelBn: 'আরএসি / রেফ্রিজারেশন',
    order: 6,
  },
  {
    id: 'architecture',
    shortLabel: 'Architecture',
    labelEn: 'Architecture',
    labelBn: 'আর্কিটেকচার',
    order: 7,
  },
] as const;

export const SHOWDOWN_POINTS: Record<ShowdownAwardReason, number> = {
  peaceful_chat_60s: 15,
  arcade_win: 12,
  study_sprint: 20,
  viva_duel: 10,
};

export const SHOWDOWN_PEACEFUL_CHAT_MIN_MS = 60_000; // >= 60 seconds
export const SHOWDOWN_PEACEFUL_CHAT_MIN_MESSAGES_EACH = 2;
export const SHOWDOWN_SESSION_DAILY_POINT_CAP = 350;

const BD_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MAX_TRACKED_SESSIONS = 20_000;
const MAX_DEDUP_KEYS = 25_000;

export const SHOWDOWN_RATE_RULES: Record<
  ShowdownAwardReason,
  { maxPerHour: number; minIntervalMs: number }
> = {
  peaceful_chat_60s: { maxPerHour: 8, minIntervalMs: 60_000 },
  arcade_win: { maxPerHour: 12, minIntervalMs: 15_000 },
  study_sprint: { maxPerHour: 4, minIntervalMs: 10 * 60_000 },
  viva_duel: { maxPerHour: 12, minIntervalMs: 20_000 },
};

export interface ShowdownDeptStanding {
  rank: number;
  id: ShowdownDeptId;
  shortLabel: string;
  labelEn: string;
  labelBn: string;
  points: number;
  actionsCount: number;
  activeCount: number;
  /** Ratio 0..1 relative to leading department (ideal for GPU transform: scaleX) */
  barScale: number;
  /** Percentage 0..100 of total department points today */
  sharePct: number;
}

export interface ShowdownSectorStanding {
  sector: ShowdownSector;
  points: number;
  actionsCount: number;
  activeCount: number;
  /** Tug-of-war percentage 0..100 (govt + private = 100) */
  pct: number;
}

export interface CampusShowdownSnapshot {
  dayKey: string;
  nextResetAt: number;
  totalPoints: number;
  leaderDept: ShowdownDeptStanding | null;
  departments: ShowdownDeptStanding[];
  sectors: {
    govt: ShowdownSectorStanding;
    private: ShowdownSectorStanding;
    leader: ShowdownSector | 'tie';
  };
}

export function mapDepartmentToShowdownId(
  dept: Department | string | null | undefined,
): ShowdownDeptId | null {
  if (!dept) return null;
  const norm = dept.trim().toLowerCase();
  if (!norm || norm === 'any department') return null;
  if (norm.includes('cst') || norm.includes('computer')) return 'cst';
  if (norm.includes('civil')) return 'civil';
  if (norm.includes('electrical') || norm === 'eee') return 'eee';
  if (norm.includes('mechanical') || norm === 'me') return 'mechanical';
  if (norm.includes('electronics') || norm === 'et') return 'electronics';
  if (norm.includes('power')) return 'power';
  if (norm.includes('rac') || norm.includes('refrigeration')) return 'rac';
  if (norm.includes('arch')) return 'architecture';
  return null;
}

export function mapInstituteToShowdownSector(
  institute: string | null | undefined,
): ShowdownSector | null {
  if (!institute) return null;
  const trimmed = institute.trim();
  if (!trimmed) return null;
  const instType = getInstituteType(trimmed);
  if (instType === 'govt') return 'govt';
  if (instType === 'private' || instType === 'custom') return 'private';
  return null;
}

export function getShowdownDayKey(nowMs = Date.now()): string {
  return getBangladeshDayKey(nowMs);
}

/**
 * Computes the exact epoch ms of the next midnight in Bangladesh Standard Time (UTC+6).
 */
export function getNextMidnightBstMs(nowMs = Date.now()): number {
  const shifted = nowMs + BD_OFFSET_MS;
  const nextShiftedMidnight = (Math.floor(shifted / DAY_MS) + 1) * DAY_MS;
  return nextShiftedMidnight - BD_OFFSET_MS;
}

export function getMsUntilMidnightBst(nowMs = Date.now()): number {
  return Math.max(0, getNextMidnightBstMs(nowMs) - nowMs);
}

export function formatShowdownCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface SessionReasonLog {
  timestamps: number[];
  lastAt: number;
}

export interface ShowdownAwardResult {
  awarded: boolean;
  points: number;
  dayKey: string;
  deptId: ShowdownDeptId | null;
  sector: ShowdownSector | null;
  reasonRejected?:
    | 'no_target'
    | 'duplicate'
    | 'cooldown'
    | 'hourly_cap'
    | 'daily_cap';
}

export interface ShowdownRedisCounterSink {
  incrementCounter(key: string, delta?: number): Promise<number>;
}

/**
 * Bounded, zero-PII daily UTC+6 Campus Showdown counter store.
 */
export class CampusShowdownStore {
  private dayKey: string;
  private deptPoints = new Map<ShowdownDeptId, number>();
  private deptActions = new Map<ShowdownDeptId, number>();
  private sectorPoints = new Map<ShowdownSector, number>();
  private sectorActions = new Map<ShowdownSector, number>();

  private sessionReasonLogs = new Map<string, SessionReasonLog>();
  private sessionDailyPoints = new Map<string, number>();
  private awardedDedupeKeys = new Map<string, number>();

  constructor(nowMs = Date.now()) {
    this.dayKey = getShowdownDayKey(nowMs);
  }

  public getDayKey(): string {
    return this.dayKey;
  }

  private rolloverIfNeeded(nowMs: number): void {
    const nextDay = getShowdownDayKey(nowMs);
    if (nextDay !== this.dayKey) {
      this.dayKey = nextDay;
      this.deptPoints.clear();
      this.deptActions.clear();
      this.sectorPoints.clear();
      this.sectorActions.clear();
      this.sessionDailyPoints.clear();
      this.awardedDedupeKeys.clear();
    }
  }

  /**
   * Awards points strictly for verified non-abusive actions with per-session
   * cooldowns, hourly caps, daily cap, and action deduplication.
   */
  public awardPoints(params: {
    sessionKey: string;
    reason: ShowdownAwardReason;
    department?: Department | string | null;
    institute?: string | null;
    dedupeKey?: string;
    nowMs?: number;
  }): ShowdownAwardResult {
    const nowMs = params.nowMs ?? Date.now();
    this.rolloverIfNeeded(nowMs);

    const deptId = mapDepartmentToShowdownId(params.department);
    const sector = mapInstituteToShowdownSector(params.institute);

    if (!deptId && !sector) {
      return {
        awarded: false,
        points: 0,
        dayKey: this.dayKey,
        deptId: null,
        sector: null,
        reasonRejected: 'no_target',
      };
    }

    // 1. Deduplication check (e.g., 1 award per room/match/sprint per peer)
    if (params.dedupeKey) {
      if (this.awardedDedupeKeys.has(params.dedupeKey)) {
        return {
          awarded: false,
          points: 0,
          dayKey: this.dayKey,
          deptId,
          sector,
          reasonRejected: 'duplicate',
        };
      }
      if (this.awardedDedupeKeys.size >= MAX_DEDUP_KEYS) {
        const oldest = this.awardedDedupeKeys.keys().next().value;
        if (oldest !== undefined) this.awardedDedupeKeys.delete(oldest);
      }
    }

    const safeSession = (params.sessionKey || 'anon').slice(0, 96);
    const pts = SHOWDOWN_POINTS[params.reason];

    // 2. Per-session daily point cap (anti-farming ceiling)
    const earnedToday = this.sessionDailyPoints.get(safeSession) ?? 0;
    if (earnedToday + pts > SHOWDOWN_SESSION_DAILY_POINT_CAP) {
      return {
        awarded: false,
        points: 0,
        dayKey: this.dayKey,
        deptId,
        sector,
        reasonRejected: 'daily_cap',
      };
    }

    // 3. Per-session + reason cooldown & sliding hourly cap
    const rule = SHOWDOWN_RATE_RULES[params.reason];
    const logKey = `${safeSession}:${params.reason}`;
    let log = this.sessionReasonLogs.get(logKey);
    if (log) {
      log.timestamps = log.timestamps.filter((ts) => nowMs - ts < HOUR_MS);
      if (nowMs - log.lastAt < rule.minIntervalMs) {
        return {
          awarded: false,
          points: 0,
          dayKey: this.dayKey,
          deptId,
          sector,
          reasonRejected: 'cooldown',
        };
      }
      if (log.timestamps.length >= rule.maxPerHour) {
        return {
          awarded: false,
          points: 0,
          dayKey: this.dayKey,
          deptId,
          sector,
          reasonRejected: 'hourly_cap',
        };
      }
    } else {
      if (this.sessionReasonLogs.size >= MAX_TRACKED_SESSIONS) {
        const oldest = this.sessionReasonLogs.keys().next().value;
        if (oldest !== undefined) this.sessionReasonLogs.delete(oldest);
      }
      log = { timestamps: [], lastAt: 0 };
      this.sessionReasonLogs.set(logKey, log);
    }

    // Commit award
    log.timestamps.push(nowMs);
    log.lastAt = nowMs;

    if (
      !this.sessionDailyPoints.has(safeSession) &&
      this.sessionDailyPoints.size >= MAX_TRACKED_SESSIONS
    ) {
      const oldest = this.sessionDailyPoints.keys().next().value;
      if (oldest !== undefined) this.sessionDailyPoints.delete(oldest);
    }
    this.sessionDailyPoints.set(safeSession, earnedToday + pts);

    if (params.dedupeKey) {
      this.awardedDedupeKeys.set(params.dedupeKey, nowMs);
    }

    if (deptId) {
      this.deptPoints.set(deptId, (this.deptPoints.get(deptId) ?? 0) + pts);
      this.deptActions.set(deptId, (this.deptActions.get(deptId) ?? 0) + 1);
    }
    if (sector) {
      this.sectorPoints.set(sector, (this.sectorPoints.get(sector) ?? 0) + pts);
      this.sectorActions.set(sector, (this.sectorActions.get(sector) ?? 0) + 1);
    }

    return {
      awarded: true,
      points: pts,
      dayKey: this.dayKey,
      deptId,
      sector,
    };
  }

  /**
   * Optional Redis/StateAdapter counter replication (non-blocking).
   */
  public replicateAwardToAdapter(
    adapter: ShowdownRedisCounterSink | null | undefined,
    award: ShowdownAwardResult,
  ): void {
    if (!adapter || !award.awarded || award.points <= 0) return;
    if (award.deptId) {
      void adapter
        .incrementCounter(
          `showdown:${award.dayKey}:dept:${award.deptId}`,
          award.points,
        )
        .catch(() => {});
    }
    if (award.sector) {
      void adapter
        .incrementCounter(
          `showdown:${award.dayKey}:sector:${award.sector}`,
          award.points,
        )
        .catch(() => {});
    }
  }

  /**
   * Builds a compact, deterministic Campus Showdown snapshot coalesced into the
   * existing 3-second server stats heartbeat.
   */
  public getSnapshot(
    institutes: Iterable<string | null | undefined>,
    departments: Iterable<Department | string | null | undefined>,
    nowMs = Date.now(),
  ): CampusShowdownSnapshot {
    this.rolloverIfNeeded(nowMs);

    const activeByDept = new Map<ShowdownDeptId, number>();
    for (const dept of departments) {
      const id = mapDepartmentToShowdownId(dept);
      if (!id) continue;
      activeByDept.set(id, (activeByDept.get(id) ?? 0) + 1);
    }

    const activeBySector = new Map<ShowdownSector, number>();
    for (const inst of institutes) {
      const sec = mapInstituteToShowdownSector(inst);
      if (!sec) continue;
      activeBySector.set(sec, (activeBySector.get(sec) ?? 0) + 1);
    }

    const rawDeptRows = SHOWDOWN_DEPARTMENTS.map((meta) => {
      const points = this.deptPoints.get(meta.id) ?? 0;
      const actionsCount = this.deptActions.get(meta.id) ?? 0;
      const activeCount = activeByDept.get(meta.id) ?? 0;
      return {
        meta,
        points,
        actionsCount,
        activeCount,
      };
    });

    // Strict deterministic ranking & tie-breakers:
    // 1. points DESC -> 2. verified actions DESC -> 3. live active count DESC -> 4. canonical order ASC
    rawDeptRows.sort(
      (a, b) =>
        b.points - a.points ||
        b.actionsCount - a.actionsCount ||
        b.activeCount - a.activeCount ||
        a.meta.order - b.meta.order,
    );

    const totalDeptPoints = rawDeptRows.reduce((sum, r) => sum + r.points, 0);
    const maxDeptPoints = rawDeptRows[0]?.points ?? 0;

    const standings: ShowdownDeptStanding[] = rawDeptRows.map((row, idx) => {
      const barScale =
        maxDeptPoints > 0
          ? row.points > 0
            ? Math.max(0.08, Math.round((row.points / maxDeptPoints) * 1000) / 1000)
            : 0.04
          : 0.06;
      const sharePct =
        totalDeptPoints > 0
          ? Math.round((row.points / totalDeptPoints) * 100)
          : 0;
      return {
        rank: idx + 1,
        id: row.meta.id,
        shortLabel: row.meta.shortLabel,
        labelEn: row.meta.labelEn,
        labelBn: row.meta.labelBn,
        points: row.points,
        actionsCount: row.actionsCount,
        activeCount: row.activeCount,
        barScale,
        sharePct,
      };
    });

    const leaderDept =
      standings.length > 0 &&
      (standings[0].points > 0 || standings[0].activeCount > 0)
        ? standings[0]
        : standings[0] ?? null;

    const govtPts = this.sectorPoints.get('govt') ?? 0;
    const privPts = this.sectorPoints.get('private') ?? 0;
    const govtActions = this.sectorActions.get('govt') ?? 0;
    const privActions = this.sectorActions.get('private') ?? 0;
    const govtActive = activeBySector.get('govt') ?? 0;
    const privActive = activeBySector.get('private') ?? 0;

    const totalSectorPts = govtPts + privPts;
    let govtPct = 50;
    let privPct = 50;
    if (totalSectorPts > 0) {
      govtPct = Math.round((govtPts / totalSectorPts) * 100);
      privPct = 100 - govtPct;
    } else if (govtActive + privActive > 0) {
      govtPct = Math.round((govtActive / (govtActive + privActive)) * 100);
      privPct = 100 - govtPct;
    }

    const sectorLeader: ShowdownSector | 'tie' =
      govtPts !== privPts
        ? govtPts > privPts
          ? 'govt'
          : 'private'
        : govtActions !== privActions
          ? govtActions > privActions
            ? 'govt'
            : 'private'
          : govtActive !== privActive
            ? govtActive > privActive
              ? 'govt'
              : 'private'
            : 'tie';

    return {
      dayKey: this.dayKey,
      nextResetAt: getNextMidnightBstMs(nowMs),
      totalPoints: totalDeptPoints,
      leaderDept,
      departments: standings,
      sectors: {
        govt: {
          sector: 'govt',
          points: govtPts,
          actionsCount: govtActions,
          activeCount: govtActive,
          pct: govtPct,
        },
        private: {
          sector: 'private',
          points: privPts,
          actionsCount: privActions,
          activeCount: privActive,
          pct: privPct,
        },
        leader: sectorLeader,
      },
    };
  }

  public pruneExpiredLogs(nowMs = Date.now()): void {
    this.rolloverIfNeeded(nowMs);
    for (const [key, log] of this.sessionReasonLogs.entries()) {
      log.timestamps = log.timestamps.filter((ts) => nowMs - ts < HOUR_MS);
      if (log.timestamps.length === 0 && nowMs - log.lastAt >= HOUR_MS) {
        this.sessionReasonLogs.delete(key);
      }
    }
    for (const [key, ts] of this.awardedDedupeKeys.entries()) {
      if (nowMs - ts >= DAY_MS) {
        this.awardedDedupeKeys.delete(key);
      }
    }
  }
}
