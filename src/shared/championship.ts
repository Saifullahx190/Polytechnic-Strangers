// ---------------------------------------------------------------------------
// Live "Campus Championship", Department Battle & Live Adda Streak Ranks
//
// Strictly anonymized community progression (zero PII, zero accounts).
// Anti-bot point awards enforce per-IP hourly caps, cooldown windows, and
// room-level deduplication. Daily/Weekly boards reset on Bangladesh time (UTC+6).
// ---------------------------------------------------------------------------

import type { Department } from './constants.ts';
import { ANY_INSTITUTE } from './institutes.ts';

export type ChampionshipWindow = 'daily' | 'weekly';

export type DeptBattleId =
  | 'cst'
  | 'eee'
  | 'civil'
  | 'mechanical'
  | 'electronics'
  | 'others';

export interface DeptBattleMeta {
  readonly id: DeptBattleId;
  readonly labelEn: string;
  readonly labelBn: string;
  readonly shortLabel: string;
  readonly accentClass: string;
  readonly barClass: string;
}

export const DEPT_BATTLE_BUCKETS: readonly DeptBattleMeta[] = [
  {
    id: 'cst',
    labelEn: 'CST / Computer',
    labelBn: 'সিএসটি / কম্পিউটার',
    shortLabel: 'CST',
    accentClass: 'text-cyan-600 dark:text-cyan-300',
    barClass: 'from-cyan-500 to-teal-400',
  },
  {
    id: 'eee',
    labelEn: 'EEE / Electrical',
    labelBn: 'ইইই / ইলেকট্রিক্যাল',
    shortLabel: 'EEE',
    accentClass: 'text-amber-600 dark:text-amber-300',
    barClass: 'from-amber-500 to-yellow-400',
  },
  {
    id: 'civil',
    labelEn: 'Civil Engineering',
    labelBn: 'সিভিল ইঞ্জিনিয়ারিং',
    shortLabel: 'Civil',
    accentClass: 'text-orange-600 dark:text-orange-300',
    barClass: 'from-orange-500 to-amber-400',
  },
  {
    id: 'mechanical',
    labelEn: 'Mechanical',
    labelBn: 'মেকানিক্যাল',
    shortLabel: 'Mechanical',
    accentClass: 'text-sky-600 dark:text-sky-300',
    barClass: 'from-sky-500 to-blue-400',
  },
  {
    id: 'electronics',
    labelEn: 'Electronics',
    labelBn: 'ইলেকট্রনিক্স',
    shortLabel: 'Electronics',
    accentClass: 'text-emerald-600 dark:text-emerald-300',
    barClass: 'from-emerald-500 to-teal-400',
  },
  {
    id: 'others',
    labelEn: 'Power / RAC / Others',
    labelBn: 'পাওয়ার / আরএসি / অন্যান্য',
    shortLabel: 'Power/RAC/Others',
    accentClass: 'text-violet-600 dark:text-violet-300',
    barClass: 'from-violet-500 to-fuchsia-400',
  },
] as const;

export function mapDepartmentToBattleId(
  dept: Department | string | null | undefined,
): DeptBattleId | null {
  if (!dept || dept === 'Any Department') return null;
  const normalized = dept.trim().toLowerCase();
  if (normalized.includes('cst') || normalized.includes('computer')) return 'cst';
  if (normalized.includes('electrical') || normalized === 'eee') return 'eee';
  if (normalized.includes('civil')) return 'civil';
  if (normalized.includes('mechanical')) return 'mechanical';
  if (normalized.includes('electronics')) return 'electronics';
  return 'others';
}

export interface ChampionshipCampusEntry {
  rank: number;
  institute: string;
  points: number;
  activeCount: number;
  sharePct: number;
}

export interface ChampionshipDeptEntry {
  rank: number;
  id: DeptBattleId;
  labelEn: string;
  labelBn: string;
  shortLabel: string;
  points: number;
  activeCount: number;
  sharePct: number;
}

export interface ChampionshipBoardSlice {
  campuses: ChampionshipCampusEntry[];
  departments: ChampionshipDeptEntry[];
}

export interface CampusChampionshipSnapshot {
  dayKey: string;
  weekKey: string;
  daily: ChampionshipBoardSlice;
  weekly: ChampionshipBoardSlice;
}

export type ChampionshipAwardReason = 'peaceful_chat_2m' | 'arcade_win' | 'flex_share';

export const CHAMPIONSHIP_POINTS: Record<ChampionshipAwardReason, number> = {
  peaceful_chat_2m: 15,
  arcade_win: 10,
  flex_share: 5,
};

export const PEACEFUL_CHAT_MIN_DURATION_MS = 2 * 60 * 1000; // 2 minutes
export const PEACEFUL_CHAT_MIN_MESSAGES_EACH = 2;

const BD_OFFSET_MS = 6 * 60 * 60 * 1000;

export function getBangladeshDayKey(nowMs = Date.now()): string {
  const bd = new Date(nowMs + BD_OFFSET_MS);
  const y = bd.getUTCFullYear();
  const m = String(bd.getUTCMonth() + 1).padStart(2, '0');
  const d = String(bd.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns ISO-style Monday-anchored Bangladesh week key (YYYY-Www-DD) so weekly
 * Campus Championship resets cleanly every Monday at 00:00 Asia/Dhaka.
 */
export function getBangladeshWeekKey(nowMs = Date.now()): string {
  const bd = new Date(nowMs + BD_OFFSET_MS);
  const dayOfWeek = bd.getUTCDay(); // 0=Sun .. 6=Sat
  const daysSinceMonday = (dayOfWeek + 6) % 7;
  const mondayMs =
    Date.UTC(bd.getUTCFullYear(), bd.getUTCMonth(), bd.getUTCDate()) -
    daysSinceMonday * 86_400_000;
  const monday = new Date(mondayMs);
  const y = monday.getUTCFullYear();
  const m = String(monday.getUTCMonth() + 1).padStart(2, '0');
  const d = String(monday.getUTCDate()).padStart(2, '0');
  return `W-${y}-${m}-${d}`;
}

interface IpAwardLog {
  timestamps: number[];
  lastAt: number;
}

const ANTI_BOT_RULES: Record<
  ChampionshipAwardReason,
  { maxPerHour: number; minIntervalMs: number }
> = {
  peaceful_chat_2m: { maxPerHour: 6, minIntervalMs: 60_000 },
  arcade_win: { maxPerHour: 10, minIntervalMs: 12_000 },
  flex_share: { maxPerHour: 3, minIntervalMs: 5 * 60_000 },
};

const HOUR_MS = 60 * 60 * 1000;
const MAX_TRACKED_IPS = 20_000;
const MAX_DEDUP_KEYS = 20_000;

/**
 * Strictly anonymized, anti-bot rate-limited Campus Championship & Dept Battle store.
 */
export class CampusChampionshipStore {
  private dayKey: string;
  private weekKey: string;
  private dailyCampusPts = new Map<string, number>();
  private weeklyCampusPts = new Map<string, number>();
  private dailyDeptPts = new Map<DeptBattleId, number>();
  private weeklyDeptPts = new Map<DeptBattleId, number>();
  private ipReasonLogs = new Map<string, IpAwardLog>();
  private awardedDedupeKeys = new Map<string, number>();

  constructor(nowMs = Date.now()) {
    this.dayKey = getBangladeshDayKey(nowMs);
    this.weekKey = getBangladeshWeekKey(nowMs);
  }

  private rolloverIfNeeded(nowMs: number) {
    const nextDay = getBangladeshDayKey(nowMs);
    if (nextDay !== this.dayKey) {
      this.dayKey = nextDay;
      this.dailyCampusPts.clear();
      this.dailyDeptPts.clear();
    }
    const nextWeek = getBangladeshWeekKey(nowMs);
    if (nextWeek !== this.weekKey) {
      this.weekKey = nextWeek;
      this.weeklyCampusPts.clear();
      this.weeklyDeptPts.clear();
    }
  }

  /**
   * Awards community points to a campus and/or department if the IP/session passes
   * strict anti-bot cooldown, hourly cap, and dedupe checks.
   */
  awardPoints(params: {
    ipKey: string;
    reason: ChampionshipAwardReason;
    institute?: string | null;
    department?: Department | string | null;
    dedupeKey?: string;
    nowMs?: number;
  }): { awarded: boolean; points: number; reasonRejected?: string } {
    const nowMs = params.nowMs ?? Date.now();
    this.rolloverIfNeeded(nowMs);

    const cleanInst =
      params.institute && params.institute.trim() && params.institute.trim() !== ANY_INSTITUTE
        ? params.institute.trim().slice(0, 120)
        : null;
    const deptId = mapDepartmentToBattleId(params.department);

    if (!cleanInst && !deptId) {
      return { awarded: false, points: 0, reasonRejected: 'no_target' };
    }

    // 1. Optional room/action deduplication (e.g. only 1 peaceful-chat award per room per peer)
    if (params.dedupeKey) {
      if (this.awardedDedupeKeys.has(params.dedupeKey)) {
        return { awarded: false, points: 0, reasonRejected: 'duplicate' };
      }
      if (this.awardedDedupeKeys.size >= MAX_DEDUP_KEYS) {
        const oldest = this.awardedDedupeKeys.keys().next().value;
        if (oldest !== undefined) this.awardedDedupeKeys.delete(oldest);
      }
    }

    // 2. Per-IP + reason strict anti-bot rate limit & cooldown
    const rule = ANTI_BOT_RULES[params.reason];
    const logKey = `${params.ipKey || 'anon'}:${params.reason}`;
    let log = this.ipReasonLogs.get(logKey);
    if (log) {
      log.timestamps = log.timestamps.filter((ts) => nowMs - ts < HOUR_MS);
      if (nowMs - log.lastAt < rule.minIntervalMs) {
        return { awarded: false, points: 0, reasonRejected: 'cooldown' };
      }
      if (log.timestamps.length >= rule.maxPerHour) {
        return { awarded: false, points: 0, reasonRejected: 'hourly_cap' };
      }
    } else {
      if (this.ipReasonLogs.size >= MAX_TRACKED_IPS) {
        const oldest = this.ipReasonLogs.keys().next().value;
        if (oldest !== undefined) this.ipReasonLogs.delete(oldest);
      }
      log = { timestamps: [], lastAt: 0 };
      this.ipReasonLogs.set(logKey, log);
    }

    const pts = CHAMPIONSHIP_POINTS[params.reason];
    log.timestamps.push(nowMs);
    log.lastAt = nowMs;
    if (params.dedupeKey) {
      this.awardedDedupeKeys.set(params.dedupeKey, nowMs);
    }

    if (cleanInst) {
      this.dailyCampusPts.set(cleanInst, (this.dailyCampusPts.get(cleanInst) ?? 0) + pts);
      this.weeklyCampusPts.set(cleanInst, (this.weeklyCampusPts.get(cleanInst) ?? 0) + pts);
    }
    if (deptId) {
      this.dailyDeptPts.set(deptId, (this.dailyDeptPts.get(deptId) ?? 0) + pts);
      this.weeklyDeptPts.set(deptId, (this.weeklyDeptPts.get(deptId) ?? 0) + pts);
    }

    return { awarded: true, points: pts };
  }

  private buildSlice(
    campusPtsMap: Map<string, number>,
    deptPtsMap: Map<DeptBattleId, number>,
    activeInstitutes: Map<string, number>,
    activeDepts: Map<DeptBattleId, number>,
    maxCampuses = 10,
  ): ChampionshipBoardSlice {
    // Merge campuses that have either earned points OR active online students
    const allInstNames = new Set<string>([
      ...campusPtsMap.keys(),
      ...activeInstitutes.keys(),
    ]);

    const campusRows = Array.from(allInstNames)
      .filter((name) => name && name !== ANY_INSTITUTE)
      .map((institute) => {
        const earned = campusPtsMap.get(institute) ?? 0;
        const activeCount = activeInstitutes.get(institute) ?? 0;
        // Include live presence bonus (+2 per currently active student) so live online rallies move the board immediately
        const points = earned + activeCount * 2;
        return { institute, points, activeCount };
      })
      .filter((r) => r.points > 0 || r.activeCount > 0)
      .sort(
        (a, b) =>
          b.points - a.points ||
          b.activeCount - a.activeCount ||
          a.institute.localeCompare(b.institute),
      )
      .slice(0, maxCampuses);

    const topCampusScore = Math.max(1, campusRows[0]?.points ?? 1);
    const campuses: ChampionshipCampusEntry[] = campusRows.map((row, idx) => ({
      rank: idx + 1,
      institute: row.institute,
      points: row.points,
      activeCount: row.activeCount,
      sharePct: Math.max(12, Math.round((row.points / topCampusScore) * 100)),
    }));

    const deptRows = DEPT_BATTLE_BUCKETS.map((meta) => {
      const earned = deptPtsMap.get(meta.id) ?? 0;
      const activeCount = activeDepts.get(meta.id) ?? 0;
      const points = earned + activeCount * 2;
      return {
        id: meta.id,
        labelEn: meta.labelEn,
        labelBn: meta.labelBn,
        shortLabel: meta.shortLabel,
        points,
        activeCount,
      };
    }).sort(
      (a, b) =>
        b.points - a.points ||
        b.activeCount - a.activeCount ||
        a.shortLabel.localeCompare(b.shortLabel),
    );

    const topDeptScore = Math.max(1, deptRows[0]?.points ?? 1);
    const departments: ChampionshipDeptEntry[] = deptRows.map((row, idx) => ({
      rank: idx + 1,
      ...row,
      sharePct:
        row.points === 0
          ? 6
          : Math.max(14, Math.round((row.points / topDeptScore) * 100)),
    }));

    return { campuses, departments };
  }

  getSnapshot(
    institutes: Iterable<string | null | undefined>,
    departments: Iterable<Department | string | null | undefined>,
    nowMs = Date.now(),
  ): CampusChampionshipSnapshot {
    this.rolloverIfNeeded(nowMs);

    const activeInstitutes = new Map<string, number>();
    for (const inst of institutes) {
      if (!inst) continue;
      const trimmed = inst.trim();
      if (!trimmed || trimmed === ANY_INSTITUTE) continue;
      activeInstitutes.set(trimmed, (activeInstitutes.get(trimmed) ?? 0) + 1);
    }

    const activeDepts = new Map<DeptBattleId, number>();
    for (const dept of departments) {
      const bucket = mapDepartmentToBattleId(dept);
      if (!bucket) continue;
      activeDepts.set(bucket, (activeDepts.get(bucket) ?? 0) + 1);
    }

    return {
      dayKey: this.dayKey,
      weekKey: this.weekKey,
      daily: this.buildSlice(
        this.dailyCampusPts,
        this.dailyDeptPts,
        activeInstitutes,
        activeDepts,
      ),
      weekly: this.buildSlice(
        this.weeklyCampusPts,
        this.weeklyDeptPts,
        activeInstitutes,
        activeDepts,
      ),
    };
  }

  pruneExpiredLogs(nowMs = Date.now()) {
    for (const [key, log] of this.ipReasonLogs.entries()) {
      log.timestamps = log.timestamps.filter((ts) => nowMs - ts < HOUR_MS);
      if (log.timestamps.length === 0 && nowMs - log.lastAt >= HOUR_MS) {
        this.ipReasonLogs.delete(key);
      }
    }
    for (const [key, ts] of this.awardedDedupeKeys.entries()) {
      if (nowMs - ts >= 24 * HOUR_MS) {
        this.awardedDedupeKeys.delete(key);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Live "Adda Streak Ranks" (In-Chat Header Pill + 9:16 Story Card PNG)
// 2m Cha Starter -> 5m Lab Partner -> 10m Circuit Matched -> 20m Legendary Adda
// ---------------------------------------------------------------------------

export type AddaStreakRankId =
  | 'cha_starter'
  | 'lab_partner'
  | 'circuit_matched'
  | 'legendary_adda';

export interface AddaStreakRank {
  readonly id: AddaStreakRankId;
  readonly minMs: number;
  readonly minMinutes: number;
  readonly emoji: string;
  readonly labelEn: string;
  readonly labelBn: string;
  readonly badgeClass: string;
  readonly accentHex: string;
}

export const ADDA_STREAK_RANKS: readonly AddaStreakRank[] = [
  {
    id: 'cha_starter',
    minMs: 2 * 60 * 1000,
    minMinutes: 2,
    emoji: '☕',
    labelEn: 'Cha Starter',
    labelBn: 'চা স্টার্টার',
    badgeClass:
      'border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-300',
    accentHex: '#f59e0b',
  },
  {
    id: 'lab_partner',
    minMs: 5 * 60 * 1000,
    minMinutes: 5,
    emoji: '🔧',
    labelEn: 'Lab Partner',
    labelBn: 'ল্যাব পার্টনার',
    badgeClass:
      'border-teal-500/40 bg-teal-500/12 text-teal-800 dark:text-teal-300',
    accentHex: '#14b8a6',
  },
  {
    id: 'circuit_matched',
    minMs: 10 * 60 * 1000,
    minMinutes: 10,
    emoji: '⚡',
    labelEn: 'Circuit Matched',
    labelBn: 'সার্কিট ম্যাচড',
    badgeClass:
      'border-cyan-500/45 bg-cyan-500/15 text-cyan-800 dark:text-cyan-300',
    accentHex: '#22d3ee',
  },
  {
    id: 'legendary_adda',
    minMs: 20 * 60 * 1000,
    minMinutes: 20,
    emoji: '🏆',
    labelEn: 'Legendary Adda',
    labelBn: 'লেজেন্ডারি আড্ডা',
    badgeClass:
      'border-violet-500/45 bg-violet-500/15 text-violet-800 dark:text-violet-300',
    accentHex: '#a78bfa',
  },
] as const;

export function getAddaStreakRank(elapsedMs: number): AddaStreakRank | null {
  if (!Number.isFinite(elapsedMs) || elapsedMs < ADDA_STREAK_RANKS[0].minMs) {
    return null;
  }
  let highest: AddaStreakRank = ADDA_STREAK_RANKS[0];
  for (const rank of ADDA_STREAK_RANKS) {
    if (elapsedMs >= rank.minMs) {
      highest = rank;
    }
  }
  return highest;
}

export function getNextAddaStreakMilestone(
  elapsedMs: number,
): { nextRank: AddaStreakRank; remainingMs: number } | null {
  const safeElapsed = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0);
  for (const rank of ADDA_STREAK_RANKS) {
    if (safeElapsed < rank.minMs) {
      return { nextRank: rank, remainingMs: rank.minMs - safeElapsed };
    }
  }
  return null;
}
