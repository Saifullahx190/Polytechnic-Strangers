import {
  decodeCompactRollValue,
  normalizeBtebRollInput,
  parseInstituteLabel,
  type BtebCompactDatasetRecord,
  type BtebDatasetSummary,
  type BtebInstituteSummaryItem,
  type BtebRollEntry,
} from './btebResults.ts';

export const BTEB_MAX_POINT_PAGE_SIZE = 100;

export type GpaPointTierId =
  | 'perfect_400'
  | 'tier_375_399'
  | 'tier_350_374'
  | 'tier_300_349'
  | 'below_300';

export type GpaPointTierFilter = 'all' | GpaPointTierId;

export interface GpaPointTierMeta {
  id: GpaPointTierId;
  labelEn: string;
  labelBn: string;
  shortLabel: string;
  gradeBand: string;
  minGpa: number;
  maxGpa: number;
  barColor: string;
}

export const GPA_POINT_TIERS: readonly GpaPointTierMeta[] = [
  {
    id: 'perfect_400',
    labelEn: '4.00 Perfect (A+)',
    labelBn: '৪.০০ পারফেক্ট (A+)',
    shortLabel: '4.00',
    gradeBand: 'A+',
    minGpa: 4.0,
    maxGpa: 4.0,
    barColor: '#10b981',
  },
  {
    id: 'tier_375_399',
    labelEn: '3.75 – 3.99 (A)',
    labelBn: '৩.৭৫ – ৩.৯৯ (A)',
    shortLabel: '3.75–3.99',
    gradeBand: 'A',
    minGpa: 3.75,
    maxGpa: 3.99,
    barColor: '#14b8a6',
  },
  {
    id: 'tier_350_374',
    labelEn: '3.50 – 3.74 (A-)',
    labelBn: '৩.৫০ – ৩.৭৪ (A-)',
    shortLabel: '3.50–3.74',
    gradeBand: 'A-',
    minGpa: 3.5,
    maxGpa: 3.74,
    barColor: '#06b6d4',
  },
  {
    id: 'tier_300_349',
    labelEn: '3.00 – 3.49 (B / B+)',
    labelBn: '৩.০০ – ৩.৪৯ (B / B+)',
    shortLabel: '3.00–3.49',
    gradeBand: 'B / B+',
    minGpa: 3.0,
    maxGpa: 3.49,
    barColor: '#f59e0b',
  },
  {
    id: 'below_300',
    labelEn: 'Below 3.00 (C – B-)',
    labelBn: '৩.০০ এর নিচে (C – B-)',
    shortLabel: '< 3.00',
    gradeBand: 'D – B-',
    minGpa: 0,
    maxGpa: 2.99,
    barColor: '#fb7185',
  },
] as const;

export const VALID_GPA_POINT_TIER_FILTERS = new Set<string>([
  'all',
  ...GPA_POINT_TIERS.map((t) => t.id),
]);

export function parseGpaPointTierFilter(raw: unknown): GpaPointTierFilter {
  if (typeof raw === 'string' && VALID_GPA_POINT_TIER_FILTERS.has(raw.trim())) {
    return raw.trim() as GpaPointTierFilter;
  }
  return 'all';
}

export function classifyGpaPointTier(gpa: number): GpaPointTierId | null {
  if (!Number.isFinite(gpa) || gpa < 0 || gpa > 4) return null;
  const rounded = Math.round(gpa * 100) / 100;
  if (rounded >= 4.0) return 'perfect_400';
  if (rounded >= 3.75) return 'tier_375_399';
  if (rounded >= 3.5) return 'tier_350_374';
  if (rounded >= 3.0) return 'tier_300_349';
  return 'below_300';
}

export interface GpaPointDistributionBucket {
  id: GpaPointTierId;
  labelEn: string;
  labelBn: string;
  shortLabel: string;
  gradeBand: string;
  count: number;
  percentageOfPassed: number;
  barColor: string;
}

export interface BtebPointResultsResponse {
  dataset: BtebDatasetSummary;
  scope: 'national' | 'institute';
  institute: BtebInstituteSummaryItem | null;
  institutes: BtebInstituteSummaryItem[];
  totalPassedInScope: number;
  totalReferredInScope: number;
  averageGpa: number | null;
  topGpa: number | null;
  distribution: GpaPointDistributionBucket[];
  tierFilter: GpaPointTierFilter;
  page: number;
  pageSize: number;
  totalMatchingRolls: number;
  totalPages: number;
  entries: BtebRollEntry[];
}

function parseCompactGpaAndInstitute(encoded: string): {
  kind: 'P' | 'M' | 'R' | 'OTHER';
  gpa: number | null;
  instIdx: number;
} {
  const parts = encoded.split('|');
  const kind = parts[0];
  if (kind === 'P') {
    const gpa = Number.parseFloat(parts[1] ?? '');
    const instIdx =
      parts[2] !== undefined && /^\d+$/.test(parts[2])
        ? Number.parseInt(parts[2], 10)
        : -1;
    return {
      kind: 'P',
      gpa: Number.isFinite(gpa) ? Math.round(gpa * 100) / 100 : null,
      instIdx,
    };
  }
  if (kind === 'M') {
    const gpa = Number.parseFloat(parts[1] ?? '');
    const instIdx =
      parts[3] !== undefined && /^\d+$/.test(parts[3])
        ? Number.parseInt(parts[3], 10)
        : -1;
    return {
      kind: 'M',
      gpa: Number.isFinite(gpa) ? Math.round(gpa * 100) / 100 : null,
      instIdx,
    };
  }
  if (kind === 'R') {
    const instIdx =
      parts[2] !== undefined && /^\d+$/.test(parts[2])
        ? Number.parseInt(parts[2], 10)
        : -1;
    return { kind: 'R', gpa: null, instIdx };
  }
  return { kind: 'OTHER', gpa: null, instIdx: -1 };
}

/**
 * Computes GPA Point/Merit distribution across all 5 tiers (nationally or filtered
 * to a specific institute) plus a strictly bounded merit-sorted paginated roll list
 * (max 100 rolls/page, zero PII).
 */
export function computePointDistributionAndPage(
  dataset: BtebCompactDatasetRecord,
  options?: {
    instituteIndex?: number | null;
    tier?: GpaPointTierFilter;
    page?: number;
    pageSize?: number;
    rollQuery?: string;
  },
): BtebPointResultsResponse {
  const requestedInstIdx =
    typeof options?.instituteIndex === 'number' &&
    Number.isInteger(options.instituteIndex) &&
    options.instituteIndex >= 0 &&
    options.instituteIndex < dataset.institutes.length
      ? options.instituteIndex
      : null;

  const tierFilter = parseGpaPointTierFilter(options?.tier);
  const pageSize = Math.max(
    1,
    Math.min(
      BTEB_MAX_POINT_PAGE_SIZE,
      Math.floor(Number(options?.pageSize) || 50),
    ),
  );
  const requestedPage = Math.max(1, Math.floor(Number(options?.page) || 1));
  const cleanRollQuery = normalizeBtebRollInput(options?.rollQuery ?? '');

  // Build institute selector list from dataset
  const instBuckets = new Map<number, { passed: number; referred: number }>();
  const tierCounts: Record<GpaPointTierId, number> = {
    perfect_400: 0,
    tier_375_399: 0,
    tier_350_374: 0,
    tier_300_349: 0,
    below_300: 0,
  };

  let totalPassedInScope = 0;
  let totalReferredInScope = 0;
  let gpaSum = 0;
  let topGpa: number | null = null;

  const matchingRows: Array<{ roll: string; gpa: number; encoded: string }> = [];

  for (const [roll, encoded] of dataset.entriesMap.entries()) {
    const parsed = parseCompactGpaAndInstitute(encoded);

    if (parsed.instIdx >= 0 && parsed.instIdx < dataset.institutes.length) {
      let b = instBuckets.get(parsed.instIdx);
      if (!b) {
        b = { passed: 0, referred: 0 };
        instBuckets.set(parsed.instIdx, b);
      }
      if (parsed.kind === 'P' || parsed.kind === 'M') b.passed += 1;
      else if (parsed.kind === 'R') b.referred += 1;
    }

    if (requestedInstIdx !== null && parsed.instIdx !== requestedInstIdx) {
      continue;
    }

    if (parsed.kind === 'R') {
      totalReferredInScope += 1;
      continue;
    }

    if ((parsed.kind === 'P' || parsed.kind === 'M') && parsed.gpa !== null) {
      const tier = classifyGpaPointTier(parsed.gpa);
      if (!tier) continue;

      totalPassedInScope += 1;
      tierCounts[tier] += 1;
      gpaSum += parsed.gpa;
      if (topGpa === null || parsed.gpa > topGpa) {
        topGpa = parsed.gpa;
      }

      if (tierFilter !== 'all' && tier !== tierFilter) continue;
      if (cleanRollQuery && !roll.includes(cleanRollQuery)) continue;

      matchingRows.push({ roll, gpa: parsed.gpa, encoded });
    }
  }

  // Merit sort: highest GPA first, then roll ascending
  matchingRows.sort((a, b) => b.gpa - a.gpa || a.roll.localeCompare(b.roll));

  const totalMatchingRolls = matchingRows.length;
  const totalPages = Math.max(1, Math.ceil(totalMatchingRolls / pageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const slice = matchingRows.slice(startIdx, startIdx + pageSize);

  const entries: BtebRollEntry[] = [];
  for (const row of slice) {
    const decoded = decodeCompactRollValue(
      row.roll,
      row.encoded,
      dataset.institutes,
    );
    if (decoded) entries.push(decoded);
  }

  const distribution: GpaPointDistributionBucket[] = GPA_POINT_TIERS.map(
    (meta) => {
      const count = tierCounts[meta.id];
      const percentageOfPassed =
        totalPassedInScope > 0
          ? Math.round((count / totalPassedInScope) * 1000) / 10
          : 0;
      return {
        id: meta.id,
        labelEn: meta.labelEn,
        labelBn: meta.labelBn,
        shortLabel: meta.shortLabel,
        gradeBand: meta.gradeBand,
        count,
        percentageOfPassed,
        barColor: meta.barColor,
      };
    },
  );

  const institutes: BtebInstituteSummaryItem[] = [];
  for (let idx = 0; idx < dataset.institutes.length; idx += 1) {
    const b = instBuckets.get(idx);
    if (!b) continue;
    const total = b.passed + b.referred;
    if (total <= 0) continue;
    const label = dataset.institutes[idx];
    const parsedInst = parseInstituteLabel(label);
    institutes.push({
      instituteIndex: idx,
      instituteCode: parsedInst.code,
      instituteName: parsedInst.name ?? label,
      label,
      totalRolls: total,
      passedCount: b.passed,
      referredCount: b.referred,
      passRatePct: Math.round((b.passed / total) * 1000) / 10,
    });
  }
  institutes.sort(
    (a, b) =>
      b.totalRolls - a.totalRolls ||
      (a.instituteCode ?? a.label).localeCompare(b.instituteCode ?? b.label),
  );

  const activeInstitute =
    requestedInstIdx !== null
      ? institutes.find((i) => i.instituteIndex === requestedInstIdx) ?? null
      : null;

  return {
    dataset: { ...dataset.summary },
    scope: requestedInstIdx !== null ? 'institute' : 'national',
    institute: activeInstitute,
    institutes,
    totalPassedInScope,
    totalReferredInScope,
    averageGpa:
      totalPassedInScope > 0
        ? Math.round((gpaSum / totalPassedInScope) * 100) / 100
        : null,
    topGpa,
    distribution,
    tierFilter,
    page: safePage,
    pageSize,
    totalMatchingRolls,
    totalPages,
    entries,
  };
}
