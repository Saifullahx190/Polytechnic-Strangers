import type { Department } from './constants.ts';

export interface CampusPulseItem {
  department: Department;
  count: number;
}

export interface CampusPulsePayload {
  topDepartments: CampusPulseItem[];
  totalActive: number;
}

/**
 * Aggregates anonymized department counts across connected users without
 * leaking any socket IDs or personal identifiers.
 */
export function computeCampusPulse(
  departments: Iterable<Department | null | undefined>,
  totalActive: number,
  maxDepartments = 4,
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

  return {
    topDepartments,
    totalActive: Math.max(1, totalActive),
  };
}
