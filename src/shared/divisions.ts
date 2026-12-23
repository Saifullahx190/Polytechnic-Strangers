import {
  ANY_INSTITUTE,
  TYPED_INSTITUTE_DIVISIONS,
  findInstituteDivision,
} from './institutes.ts';

export const BANGLADESH_DIVISION_IDS = [
  'dhaka',
  'chattogram',
  'rajshahi',
  'khulna',
  'sylhet',
  'barishal',
  'rangpur',
  'mymensingh',
] as const;

export type BangladeshDivisionId = (typeof BANGLADESH_DIVISION_IDS)[number];

export type DivisionPreference = BangladeshDivisionId | 'any';

export interface DivisionMeta {
  id: BangladeshDivisionId;
  directoryLabel: string;
  nameEn: string;
  nameBn: string;
  shortEn: string;
  /** Inline SVG polygon/path geometry inside viewBox="0 0 360 440" */
  svgPath: string;
  /** Primary pulse beacon & label coordinates */
  cx: number;
  cy: number;
  labelX: number;
  labelY: number;
  directoryCampusCount: number;
}

export type DivisionActivityTier = 'quiet' | 'active' | 'buzzing';

/** Minimum active peers in a division to elevate from `active` to `buzzing` */
export const DIVISION_BUZZING_THRESHOLD = 5;

/** Minimum peers at a single institute before exposing institute-level public counts */
export const INSTITUTE_PRIVACY_THRESHOLD = 2;

const MAX_TRACKED_CAMPUSES_PER_DIVISION = 256;

export interface DivisionPulseItem {
  id: BangladeshDivisionId;
  nameEn: string;
  nameBn: string;
  onlineCount: number;
  activeCampusCount: number;
  directoryCampusCount: number;
  /** Normalized 0..1 activity intensity for pulse beacon radius & glow */
  intensity: number;
  /** Coarse anonymized activity tier for zero-PII radar visualization */
  activityTier: DivisionActivityTier;
}

export function computeDivisionActivityTier(
  onlineCount: number,
): DivisionActivityTier {
  if (!Number.isFinite(onlineCount) || onlineCount <= 0) return 'quiet';
  if (onlineCount >= DIVISION_BUZZING_THRESHOLD) return 'buzzing';
  return 'active';
}

const DIRECTORY_COUNTS_BY_LABEL = new Map<string, number>(
  TYPED_INSTITUTE_DIVISIONS.map((group) => [group.division, group.entries.length]),
);

function countDirectoryCampuses(directoryLabel: string): number {
  return DIRECTORY_COUNTS_BY_LABEL.get(directoryLabel) ?? 0;
}

/**
 * Clean, stylized Engineering Blueprint cartographic silhouette of Bangladesh's
 * 8 administrative divisions inside a 360×440 SVG canvas (0 KB external libs).
 */
export const BANGLADESH_DIVISIONS: readonly DivisionMeta[] = [
  {
    id: 'rangpur',
    directoryLabel: 'Rangpur Division',
    nameEn: 'Rangpur',
    nameBn: 'রংপুর',
    shortEn: 'RGP',
    svgPath:
      'M 64 26 L 106 18 L 154 24 L 182 46 L 194 78 L 180 112 L 136 116 L 94 108 L 58 88 L 48 56 Z',
    cx: 120,
    cy: 68,
    labelX: 120,
    labelY: 96,
    directoryCampusCount: countDirectoryCampuses('Rangpur Division'),
  },
  {
    id: 'mymensingh',
    directoryLabel: 'Mymensingh Division',
    nameEn: 'Mymensingh',
    nameBn: 'ময়মনসিংহ',
    shortEn: 'MYM',
    svgPath:
      'M 180 112 L 194 78 L 242 92 L 266 118 L 248 162 L 196 168 L 166 150 L 168 122 Z',
    cx: 214,
    cy: 126,
    labelX: 214,
    labelY: 152,
    directoryCampusCount: countDirectoryCampuses('Mymensingh Division'),
  },
  {
    id: 'sylhet',
    directoryLabel: 'Sylhet Division',
    nameEn: 'Sylhet',
    nameBn: 'সিলেট',
    shortEn: 'SYL',
    svgPath:
      'M 242 92 L 302 96 L 336 124 L 328 166 L 296 198 L 254 190 L 248 162 L 266 118 Z',
    cx: 294,
    cy: 146,
    labelX: 294,
    labelY: 174,
    directoryCampusCount: countDirectoryCampuses('Sylhet Division'),
  },
  {
    id: 'rajshahi',
    directoryLabel: 'Rajshahi Division',
    nameEn: 'Rajshahi',
    nameBn: 'রাজশাহী',
    shortEn: 'RAJ',
    svgPath:
      'M 58 88 L 94 108 L 136 116 L 168 122 L 166 150 L 162 204 L 116 212 L 66 196 L 40 160 L 44 122 Z',
    cx: 104,
    cy: 156,
    labelX: 104,
    labelY: 184,
    directoryCampusCount: countDirectoryCampuses('Rajshahi Division'),
  },
  {
    id: 'dhaka',
    directoryLabel: 'Dhaka Division',
    nameEn: 'Dhaka',
    nameBn: 'ঢাকা',
    shortEn: 'DHK',
    svgPath:
      'M 166 150 L 196 168 L 248 162 L 254 190 L 240 246 L 192 266 L 154 252 L 146 216 L 162 204 Z',
    cx: 198,
    cy: 210,
    labelX: 198,
    labelY: 238,
    directoryCampusCount: countDirectoryCampuses('Dhaka Division'),
  },
  {
    id: 'khulna',
    directoryLabel: 'Khulna Division',
    nameEn: 'Khulna',
    nameBn: 'খুলনা',
    shortEn: 'KHL',
    svgPath:
      'M 66 196 L 116 212 L 146 216 L 154 252 L 152 324 L 122 362 L 82 356 L 62 308 L 54 246 Z',
    cx: 104,
    cy: 280,
    labelX: 104,
    labelY: 308,
    directoryCampusCount: countDirectoryCampuses('Khulna Division'),
  },
  {
    id: 'barishal',
    directoryLabel: 'Barishal Division',
    nameEn: 'Barishal',
    nameBn: 'বরিশাল',
    shortEn: 'BAR',
    svgPath:
      'M 154 252 L 192 266 L 224 274 L 222 332 L 194 368 L 154 358 L 152 324 Z',
    cx: 186,
    cy: 312,
    labelX: 186,
    labelY: 340,
    directoryCampusCount: countDirectoryCampuses('Barishal Division'),
  },
  {
    id: 'chattogram',
    directoryLabel: 'Chattogram Division',
    nameEn: 'Chattogram',
    nameBn: 'চট্টগ্রাম',
    shortEn: 'CTG',
    svgPath:
      'M 254 190 L 296 198 L 314 248 L 336 312 L 332 374 L 306 420 L 284 402 L 266 348 L 246 306 L 224 274 L 240 246 Z',
    cx: 286,
    cy: 296,
    labelX: 286,
    labelY: 324,
    directoryCampusCount: countDirectoryCampuses('Chattogram Division'),
  },
] as const;

const DIVISION_BY_ID = new Map<BangladeshDivisionId, DivisionMeta>(
  BANGLADESH_DIVISIONS.map((d) => [d.id, d]),
);

const DIRECTORY_LABEL_TO_ID = new Map<string, BangladeshDivisionId>(
  BANGLADESH_DIVISIONS.map((d) => [d.directoryLabel.toLowerCase(), d.id]),
);

const CUSTOM_KEYWORD_TO_DIVISION: readonly [RegExp, BangladeshDivisionId][] = [
  [/\b(dhaka|mirpur|uttara|savar|gazipur|narayanganj|narsingdi|tangail|faridpur|gopalganj|kishoreganj|manikganj|munshiganj|shariatpur|madaripur|rajbari|daffodil|shyamoli|saic|dhanmondi|mohammadpur|keraniganj)\b/i, 'dhaka'],
  [/\b(chattogram|chittagong|cumilla|comilla|feni|noakhali|lakshmipur|chandpur|brahmanbaria|cox|rangamati|khagrachari|bandarban)\b/i, 'chattogram'],
  [/\b(rajshahi|bogura|bogra|pabna|sirajganj|natore|naogaon|chapai|nawabganj|joypurhat)\b/i, 'rajshahi'],
  [/\b(khulna|jashore|jessore|kushtia|satkhira|bagerhat|jhenaidah|magura|meherpur|narail|chuadanga|mangrove)\b/i, 'khulna'],
  [/\b(sylhet|moulvibazar|habiganj|sunamganj)\b/i, 'sylhet'],
  [/\b(barishal|barisal|patuakhali|bhola|barguna|pirojpur|jhalokathi|jhalakathi|infra)\b/i, 'barishal'],
  [/\b(rangpur|dinajpur|kurigram|thakurgaon|gaibandha|nilphamari|lalmonirhat|panchagarh)\b/i, 'rangpur'],
  [/\b(mymensingh|jamalpur|sherpur|netrokona)\b/i, 'mymensingh'],
];

export function isValidDivisionId(value: unknown): value is BangladeshDivisionId {
  return (
    typeof value === 'string' &&
    (BANGLADESH_DIVISION_IDS as readonly string[]).includes(value)
  );
}

export function sanitizeDivisionPreference(value: unknown): DivisionPreference {
  if (typeof value !== 'string') return 'any';
  const normalized = value.trim().toLowerCase();
  if (normalized === 'any' || !normalized) return 'any';
  if (isValidDivisionId(normalized)) return normalized;
  const fromLabel = DIRECTORY_LABEL_TO_ID.get(normalized);
  if (fromLabel) return fromLabel;
  return 'any';
}

export function getDivisionMeta(id: BangladeshDivisionId): DivisionMeta {
  return DIVISION_BY_ID.get(id) ?? BANGLADESH_DIVISIONS[0];
}

export function normalizeDivisionLabel(label: string | null | undefined): BangladeshDivisionId | null {
  if (!label) return null;
  const trimmed = label.trim().toLowerCase();
  if (isValidDivisionId(trimmed)) return trimmed;
  return DIRECTORY_LABEL_TO_ID.get(trimmed) ?? null;
}

/**
 * Resolves any listed Govt/Private Polytechnic or custom campus string to its
 * Bangladesh Division ID, or `null` for `Any Polytechnic` / unknown names.
 */
export function resolveInstituteDivision(
  institute: string | null | undefined,
): BangladeshDivisionId | null {
  if (!institute) return null;
  const trimmed = institute.trim();
  if (!trimmed || trimmed === ANY_INSTITUTE) return null;

  const exactLabel = findInstituteDivision(trimmed);
  if (exactLabel) {
    const exactId = normalizeDivisionLabel(exactLabel);
    if (exactId) return exactId;
  }

  for (const [pattern, divId] of CUSTOM_KEYWORD_TO_DIVISION) {
    if (pattern.test(trimmed)) {
      return divId;
    }
  }

  return null;
}

export interface DivisionActivitySample {
  institute?: string | null;
  division?: DivisionPreference | null;
}

/**
 * Aggregates live anonymized student & unique campus counts across all 8
 * Bangladesh divisions (zero PII). Always returns all 8 divisions so the inline
 * SVG Blueprint Map can render every division cleanly.
 */
export function computeDivisionPulse(
  samples: Iterable<DivisionActivitySample>,
): DivisionPulseItem[] {
  const counts = new Map<BangladeshDivisionId, number>();
  const campuses = new Map<BangladeshDivisionId, Set<string>>();

  for (const div of BANGLADESH_DIVISIONS) {
    counts.set(div.id, 0);
    campuses.set(div.id, new Set<string>());
  }

  for (const sample of samples) {
    const resolvedFromInst = resolveInstituteDivision(sample.institute);
    const resolvedFromPref =
      sample.division && sample.division !== 'any' && isValidDivisionId(sample.division)
        ? sample.division
        : null;
    const divId = resolvedFromInst ?? resolvedFromPref;
    if (!divId) continue;

    counts.set(divId, (counts.get(divId) ?? 0) + 1);
    const inst = sample.institute?.trim();
    if (inst && inst !== ANY_INSTITUTE) {
      const divCampuses = campuses.get(divId);
      if (divCampuses && divCampuses.size < MAX_TRACKED_CAMPUSES_PER_DIVISION) {
        divCampuses.add(inst.toLowerCase());
      }
    }
  }

  let peak = 0;
  for (const count of counts.values()) {
    if (count > peak) peak = count;
  }

  return BANGLADESH_DIVISIONS.map((meta) => {
    const onlineCount = counts.get(meta.id) ?? 0;
    const activeCampusCount = campuses.get(meta.id)?.size ?? 0;
    const intensity =
      onlineCount === 0
        ? 0
        : peak <= 1
          ? 0.55
          : Math.min(1, Math.max(0.25, onlineCount / peak));

    return {
      id: meta.id,
      nameEn: meta.nameEn,
      nameBn: meta.nameBn,
      onlineCount,
      activeCampusCount,
      directoryCampusCount: meta.directoryCampusCount,
      intensity: Number(intensity.toFixed(2)),
      activityTier: computeDivisionActivityTier(onlineCount),
    };
  });
}

/**
 * Normalizes incoming telemetry into a complete 8-division array with safe defaults.
 */
export function normalizeDivisionPulseList(
  items?: readonly DivisionPulseItem[] | null,
): DivisionPulseItem[] {
  if (!items || items.length === 0) {
    return computeDivisionPulse([]);
  }
  const byId = new Map<BangladeshDivisionId, DivisionPulseItem>();
  for (const item of items) {
    if (isValidDivisionId(item.id)) {
      const safeCount = Math.max(0, Math.floor(item.onlineCount || 0));
      byId.set(item.id, {
        ...item,
        onlineCount: safeCount,
        activeCampusCount: Math.max(0, Math.floor(item.activeCampusCount || 0)),
        activityTier:
          item.activityTier === 'quiet' ||
          item.activityTier === 'active' ||
          item.activityTier === 'buzzing'
            ? item.activityTier
            : computeDivisionActivityTier(safeCount),
      });
    }
  }
  return BANGLADESH_DIVISIONS.map((meta) => {
    const existing = byId.get(meta.id);
    if (existing) return existing;
    return {
      id: meta.id,
      nameEn: meta.nameEn,
      nameBn: meta.nameBn,
      onlineCount: 0,
      activeCampusCount: 0,
      directoryCampusCount: meta.directoryCampusCount,
      intensity: 0,
      activityTier: 'quiet',
    };
  });
}

/**
 * Builds clean matchmaking preferences when a student taps a division or "All BD"
 * on the Campus Pulse Radar. Clears conflicting single-institute constraints so
 * regional matching pairs immediately across all polytechnics in that division.
 */
export function buildDivisionQuickMatchPreferences<
  T extends {
    division?: DivisionPreference;
    institute: string;
    matchMode: string;
  },
>(current: T, division: DivisionPreference): T {
  const safeDivision = sanitizeDivisionPreference(division);
  if (safeDivision === 'any') {
    return {
      ...current,
      division: 'any',
    };
  }
  return {
    ...current,
    division: safeDivision,
    institute: ANY_INSTITUTE,
    matchMode:
      current.matchMode === 'same_institute' ? 'any' : current.matchMode,
  };
}
