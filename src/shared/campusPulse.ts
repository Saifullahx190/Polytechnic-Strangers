import type { Department } from './constants.ts';
import { ANY_INSTITUTE } from './institutes.ts';
import type { SafetyTransparencySummary } from './transparency.ts';
import type { CampusChampionshipSnapshot } from './championship.ts';
import type { DivisionPulseItem } from './divisions.ts';
import type { AmbientActivityItem } from './activityTicker.ts';
import type { CampusShowdownSnapshot } from './campusShowdown.ts';

export interface CampusPulseItem {
  department: Department;
  count: number;
}

export interface CampusLeaderboardItem {
  rank: number;
  institute: string;
  count: number;
  sharePct: number;
}

export interface CampusPulsePayload {
  topDepartments: CampusPulseItem[];
  topInstitutes: CampusLeaderboardItem[];
  totalActive: number;
  safetyStats?: SafetyTransparencySummary;
  championship?: CampusChampionshipSnapshot;
  showdown?: CampusShowdownSnapshot;
  divisionPulse?: DivisionPulseItem[];
  recentActivity?: AmbientActivityItem[];
}

/**
 * Computes an anonymized Top-N leaderboard of the most active Polytechnic
 * Institutes online right now (pure aggregate counts, zero user identities).
 */
export function computeCampusLeaderboard(
  institutes: Iterable<string | null | undefined>,
  maxInstitutes = 5,
  minCount = 1,
): CampusLeaderboardItem[] {
  const counts = new Map<string, number>();
  const threshold = Math.max(1, Math.floor(minCount));

  for (const inst of institutes) {
    if (!inst) continue;
    const trimmed = inst.trim();
    if (!trimmed || trimmed === ANY_INSTITUTE) continue;
    counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1);
  }

  const sorted = Array.from(counts.entries())
    .filter(([, count]) => count >= threshold)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, maxInstitutes);

  const leaderCount = sorted[0]?.[1] ?? 1;

  return sorted.map(([institute, count], idx) => ({
    rank: idx + 1,
    institute,
    count,
    sharePct: Math.max(12, Math.round((count / leaderCount) * 100)),
  }));
}

/**
 * Aggregates anonymized department & institute counts across connected users
 * without leaking any socket IDs or personal identifiers.
 */
export function computeCampusPulse(
  departments: Iterable<Department | null | undefined>,
  totalActive: number,
  maxDepartments = 4,
  institutes?: Iterable<string | null | undefined>,
  maxInstitutes = 5,
  minInstituteCount = 1,
): CampusPulsePayload {
  const counts = new Map<Department, number>();

  for (const dept of departments) {
    if (!dept || dept === 'Any Department') continue;
    counts.set(dept, (counts.get(dept) ?? 0) + 1);
  }

  const topDepartments: CampusPulseItem[] = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, maxDepartments)
    .map(([department, count]) => ({ department, count }));

  const topInstitutes = institutes
    ? computeCampusLeaderboard(institutes, maxInstitutes, minInstituteCount)
    : [];

  return {
    topDepartments,
    topInstitutes,
    totalActive: Math.max(1, totalActive),
  };
}
