import { stripControlAndBidi } from './validation.ts';

export const BTEB_OFFICIAL_RESULT_URL = 'https://bteb.gov.bd/';

export const BTEB_EXAMS = [
  'Diploma in Engineering',
  'Diploma in Textile Engineering',
  'Diploma in Agriculture',
  'Diploma in Fisheries',
  'Diploma in Forestry',
  'Diploma in Livestock',
  'Diploma in Tourism & Hospitality',
] as const;

export type BtebExam = (typeof BTEB_EXAMS)[number];

export const BTEB_REGULATIONS = ['2022', '2016'] as const;
export type BtebRegulation = (typeof BTEB_REGULATIONS)[number];

export const BTEB_SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
export type BtebSemester = (typeof BTEB_SEMESTERS)[number];

export const MAX_BTEB_DATASETS = 40;
export const MAX_BTEB_ENTRIES_PER_DATASET = 25_000;
export const MAX_BTEB_RAW_TEXT_CHARS = 1_500_000;

export type BtebResultStatus = 'PASSED' | 'REFERRED';

export interface BtebRollEntry {
  roll: string;
  status: BtebResultStatus;
  gpa: number | null;
  referredSubjects: string[];
}

export interface BtebDatasetSummary {
  id: string;
  exam: BtebExam;
  semester: BtebSemester;
  regulation: BtebRegulation;
  title: string;
  uploadedAt: number;
  totalRolls: number;
  passedCount: number;
  referredCount: number;
}

export interface BtebDatasetRecord extends BtebDatasetSummary {
  entries: Record<string, BtebRollEntry>;
}

export interface BtebParseResult {
  entries: Record<string, BtebRollEntry>;
  totalRolls: number;
  passedCount: number;
  referredCount: number;
  skippedTokens: number;
  truncated: boolean;
}

export type BtebLookupOutcome =
  | {
      status: 'found';
      entry: BtebRollEntry;
      dataset: BtebDatasetSummary;
      officialUrl: string;
    }
  | {
      status: 'not_in_sheet';
      dataset: BtebDatasetSummary;
      officialUrl: string;
    }
  | {
      status: 'sheet_not_uploaded';
      officialUrl: string;
    };

const BENGALI_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function normalizeBtebRollInput(raw: string): string {
  let out = '';
  for (const ch of raw) {
    const mapped = BENGALI_DIGITS[ch] ?? ch;
    if (mapped >= '0' && mapped <= '9') {
      out += mapped;
      if (out.length >= 6) break;
    }
  }
  return out;
}

export function isValidBtebRoll(value: unknown): value is string {
  return typeof value === 'string' && /^\d{6}$/.test(value);
}

export function isValidBtebExam(value: unknown): value is BtebExam {
  return (
    typeof value === 'string' &&
    (BTEB_EXAMS as readonly string[]).includes(value)
  );
}

export function isValidBtebRegulation(value: unknown): value is BtebRegulation {
  return (
    typeof value === 'string' &&
    (BTEB_REGULATIONS as readonly string[]).includes(value)
  );
}

export function parseBtebSemester(value: unknown): BtebSemester | null {
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /^\d$/.test(value.trim())
        ? Number.parseInt(value.trim(), 10)
        : Number.NaN;
  if (
    Number.isInteger(num) &&
    num >= 1 &&
    num <= 8
  ) {
    return num as BtebSemester;
  }
  return null;
}

export function sanitizeDatasetTitle(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = stripControlAndBidi(raw, false)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 96);
  return cleaned || fallback;
}

export function buildBtebDatasetId(
  exam: BtebExam,
  semester: BtebSemester,
  regulation: BtebRegulation,
): string {
  const slug = exam
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug}__sem${semester}__reg${regulation}`;
}

export function isValidDatasetId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-z0-9_-]{4,96}$/.test(id);
}

/**
 * Sanitizes and normalizes referred BTEB subject codes (e.g. "66651(T), 65921(P)").
 * Strips unsafe characters and caps to 12 codes to prevent payload bloat or UI overflow.
 */
export function normalizeReferredSubjects(raw: string): string[] {
  const cleaned = stripControlAndBidi(raw, false)
    .replace(/[;|\n\r]+/g, ',')
    .trim();
  if (!cleaned) return [];

  const parts = cleaned.split(',');
  const result: string[] = [];
  const seen = new Set<string>();

  for (const part of parts) {
    // Allow typical BTEB subject code characters: digits, letters, (), -, /
    const token = part
      .trim()
      .replace(/[^0-9A-Za-z()\-/\s]/g, '')
      .replace(/\s+/g, '')
      .toUpperCase()
      .slice(0, 18);

    if (!token || !/\d{4,6}/.test(token)) continue;
    if (!seen.has(token)) {
      seen.add(token);
      result.push(token);
      if (result.length >= 12) break;
    }
  }

  return result;
}

function parseValidGpa(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^[0-4](?:\.\d{1,2})?$/.test(trimmed)) return null;
  const parsed = Number.parseFloat(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 4) return null;
  return Math.round(parsed * 100) / 100;
}

/**
 * ReDoS-safe, strictly linear-time parser for official BTEB PDF-extracted text and CSV/TSV sheets.
 *
 * Supported formats:
 * - Official BTEB Passed:   `123456 (3.75)` or `123456(3.75)`
 * - Official BTEB Referred: `123456 {66651(T), 65921(T)}` or `123456{ 66651(T), 65921(P) }`
 * - CSV / TSV Passed:       `123456, 3.75` or `123456, PASSED, 3.75`
 * - CSV / TSV Referred:     `123456, REFERRED, 66651(T); 65921(T)`
 */
export function parseBtebResultSheet(
  rawText: string,
  maxEntries: number = MAX_BTEB_ENTRIES_PER_DATASET,
): BtebParseResult {
  const boundedText =
    rawText.length > MAX_BTEB_RAW_TEXT_CHARS
      ? rawText.slice(0, MAX_BTEB_RAW_TEXT_CHARS)
      : rawText;

  const entries: Record<string, BtebRollEntry> = Object.create(null);
  let totalRolls = 0;
  let passedCount = 0;
  let referredCount = 0;
  let skippedTokens = 0;
  let truncated = false;

  const upsertEntry = (entry: BtebRollEntry) => {
    if (FORBIDDEN_KEYS.has(entry.roll)) return;
    const existing = entries[entry.roll];
    if (!existing) {
      if (totalRolls >= maxEntries) {
        truncated = true;
        return;
      }
      totalRolls += 1;
      if (entry.status === 'PASSED') passedCount += 1;
      else referredCount += 1;
    } else if (existing.status !== entry.status) {
      if (existing.status === 'PASSED') {
        passedCount -= 1;
        referredCount += 1;
      } else {
        referredCount -= 1;
        passedCount += 1;
      }
    }
    entries[entry.roll] = entry;
  };

  // Pass 1: Standard BTEB PDF-extracted inline tokens (linear scan, no nested quantifiers)
  // Matches: 6-digit roll followed by optional short whitespace and either (...) or {...}
  const inlinePattern =
    /(?:^|[^\d])(\d{6})[ \t]{0,6}(?:\(([0-4](?:\.\d{1,2})?)\)|\{([^{}]{1,240})\})/g;

  let match: RegExpExecArray | null;
  while ((match = inlinePattern.exec(boundedText)) !== null) {
    const roll = match[1];
    const gpaToken = match[2];
    const refToken = match[3];

    if (gpaToken !== undefined) {
      const gpa = parseValidGpa(gpaToken);
      if (gpa !== null) {
        upsertEntry({
          roll,
          status: 'PASSED',
          gpa,
          referredSubjects: [],
        });
      } else {
        skippedTokens += 1;
      }
    } else if (refToken !== undefined) {
      const subjects = normalizeReferredSubjects(refToken);
      if (subjects.length > 0) {
        upsertEntry({
          roll,
          status: 'REFERRED',
          gpa: null,
          referredSubjects: subjects,
        });
      } else {
        skippedTokens += 1;
      }
    }

    if (truncated) break;
  }

  // Pass 2: CSV / TSV line-by-line fallback (for comma/tab-separated rows)
  if (!truncated) {
    const lines = boundedText.split(/\r?\n/);
    for (const rawLine of lines) {
      if (truncated) break;
      const line = rawLine.trim();
      if (!line || (!line.includes(',') && !line.includes('\t'))) continue;

      const cols = line.split(/[,\t]+/).map((c) => c.trim()).filter(Boolean);
      if (cols.length < 2) continue;

      const roll = cols[0];
      if (!isValidBtebRoll(roll) || entries[roll]) continue;

      // Case A: `123456, 3.75`
      const directGpa = parseValidGpa(cols[1]);
      if (directGpa !== null) {
        upsertEntry({
          roll,
          status: 'PASSED',
          gpa: directGpa,
          referredSubjects: [],
        });
        continue;
      }

      // Case B: `123456, PASSED, 3.75`
      const statusCol = cols[1].toUpperCase();
      if (statusCol === 'PASSED' || statusCol === 'PASS') {
        const gpa = cols[2] ? parseValidGpa(cols[2]) : null;
        if (gpa !== null) {
          upsertEntry({
            roll,
            status: 'PASSED',
            gpa,
            referredSubjects: [],
          });
          continue;
        }
      }

      // Case C: `123456, REFERRED, 66651(T); 65921(T)` or `123456, 66651; 65921`
      const refRaw =
        statusCol === 'REFERRED' || statusCol === 'REF'
          ? cols.slice(2).join(',')
          : cols.slice(1).join(',');
      const subjects = normalizeReferredSubjects(refRaw);
      if (subjects.length > 0) {
        upsertEntry({
          roll,
          status: 'REFERRED',
          gpa: null,
          referredSubjects: subjects,
        });
      } else {
        skippedTokens += 1;
      }
    }
  }

  return {
    entries,
    totalRolls,
    passedCount,
    referredCount,
    skippedTokens,
    truncated,
  };
}

export interface PersistedBtebStorePayload {
  version: 1;
  datasets: BtebDatasetRecord[];
}

export class BtebResultStore {
  private readonly datasets = new Map<string, BtebDatasetRecord>();

  public hydrateFromJson(parsed: unknown): void {
    this.datasets.clear();
    if (!parsed || typeof parsed !== 'object') return;
    const rawList = (parsed as { datasets?: unknown }).datasets;
    if (!Array.isArray(rawList)) return;

    for (const item of rawList) {
      if (this.datasets.size >= MAX_BTEB_DATASETS) break;
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<BtebDatasetRecord>;
      if (
        !isValidDatasetId(rec.id) ||
        !isValidBtebExam(rec.exam) ||
        !isValidBtebRegulation(rec.regulation)
      ) {
        continue;
      }
      const sem = parseBtebSemester(rec.semester);
      if (!sem) continue;

      const safeEntries: Record<string, BtebRollEntry> = Object.create(null);
      let totalRolls = 0;
      let passedCount = 0;
      let referredCount = 0;

      if (rec.entries && typeof rec.entries === 'object') {
        for (const [key, val] of Object.entries(rec.entries)) {
          if (totalRolls >= MAX_BTEB_ENTRIES_PER_DATASET) break;
          if (!isValidBtebRoll(key) || FORBIDDEN_KEYS.has(key)) continue;
          if (!val || typeof val !== 'object') continue;
          const entry = val as Partial<BtebRollEntry>;
          if (entry.status === 'PASSED' && typeof entry.gpa === 'number' && entry.gpa >= 0 && entry.gpa <= 4) {
            safeEntries[key] = {
              roll: key,
              status: 'PASSED',
              gpa: Math.round(entry.gpa * 100) / 100,
              referredSubjects: [],
            };
            totalRolls += 1;
            passedCount += 1;
          } else if (entry.status === 'REFERRED' && Array.isArray(entry.referredSubjects)) {
            const subjects = normalizeReferredSubjects(entry.referredSubjects.join(','));
            if (subjects.length > 0) {
              safeEntries[key] = {
                roll: key,
                status: 'REFERRED',
                gpa: null,
                referredSubjects: subjects,
              };
              totalRolls += 1;
              referredCount += 1;
            }
          }
        }
      }

      if (totalRolls === 0) continue;

      const defaultTitle = `${rec.exam} · Sem ${sem} (${rec.regulation})`;
      this.datasets.set(rec.id, {
        id: rec.id,
        exam: rec.exam,
        semester: sem,
        regulation: rec.regulation,
        title: sanitizeDatasetTitle(rec.title, defaultTitle),
        uploadedAt:
          typeof rec.uploadedAt === 'number' && Number.isFinite(rec.uploadedAt)
            ? rec.uploadedAt
            : Date.now(),
        totalRolls,
        passedCount,
        referredCount,
        entries: safeEntries,
      });
    }
  }

  public toSerializablePayload(): PersistedBtebStorePayload {
    const datasets: BtebDatasetRecord[] = [];
    for (const rec of this.datasets.values()) {
      // Convert null-prototype entries map to a clean plain object for JSON.stringify
      const plainEntries: Record<string, BtebRollEntry> = {};
      for (const roll of Object.keys(rec.entries)) {
        if (!FORBIDDEN_KEYS.has(roll)) {
          plainEntries[roll] = rec.entries[roll];
        }
      }
      datasets.push({
        id: rec.id,
        exam: rec.exam,
        semester: rec.semester,
        regulation: rec.regulation,
        title: rec.title,
        uploadedAt: rec.uploadedAt,
        totalRolls: rec.totalRolls,
        passedCount: rec.passedCount,
        referredCount: rec.referredCount,
        entries: plainEntries,
      });
    }
    return {
      version: 1,
      datasets,
    };
  }

  public upsertDataset(params: {
    exam: BtebExam;
    semester: BtebSemester;
    regulation: BtebRegulation;
    title?: string;
    parsed: BtebParseResult;
    now?: number;
  }): BtebDatasetSummary {
    const id = buildBtebDatasetId(params.exam, params.semester, params.regulation);
    const defaultTitle = `${params.exam} · Sem ${params.semester} (${params.regulation})`;
    const summary: BtebDatasetSummary = {
      id,
      exam: params.exam,
      semester: params.semester,
      regulation: params.regulation,
      title: sanitizeDatasetTitle(params.title, defaultTitle),
      uploadedAt: params.now ?? Date.now(),
      totalRolls: params.parsed.totalRolls,
      passedCount: params.parsed.passedCount,
      referredCount: params.parsed.referredCount,
    };

    if (!this.datasets.has(id) && this.datasets.size >= MAX_BTEB_DATASETS) {
      // Evict oldest dataset to preserve strict bounded memory
      let oldestId: string | null = null;
      let oldestTs = Infinity;
      for (const [key, rec] of this.datasets.entries()) {
        if (rec.uploadedAt < oldestTs) {
          oldestTs = rec.uploadedAt;
          oldestId = key;
        }
      }
      if (oldestId) {
        this.datasets.delete(oldestId);
      }
    }

    this.datasets.set(id, {
      ...summary,
      entries: params.parsed.entries,
    });

    return summary;
  }

  public deleteDataset(datasetId: string): boolean {
    if (!isValidDatasetId(datasetId)) return false;
    return this.datasets.delete(datasetId);
  }

  public listDatasetSummaries(): BtebDatasetSummary[] {
    return Array.from(this.datasets.values())
      .map((rec) => ({
        id: rec.id,
        exam: rec.exam,
        semester: rec.semester,
        regulation: rec.regulation,
        title: rec.title,
        uploadedAt: rec.uploadedAt,
        totalRolls: rec.totalRolls,
        passedCount: rec.passedCount,
        referredCount: rec.referredCount,
      }))
      .sort((a, b) => b.uploadedAt - a.uploadedAt);
  }

  public lookupResult(query: {
    roll: string;
    exam: BtebExam;
    semester: BtebSemester;
    regulation: BtebRegulation;
  }): BtebLookupOutcome {
    const id = buildBtebDatasetId(query.exam, query.semester, query.regulation);
    const dataset = this.datasets.get(id);
    if (!dataset) {
      return {
        status: 'sheet_not_uploaded',
        officialUrl: BTEB_OFFICIAL_RESULT_URL,
      };
    }

    const summary: BtebDatasetSummary = {
      id: dataset.id,
      exam: dataset.exam,
      semester: dataset.semester,
      regulation: dataset.regulation,
      title: dataset.title,
      uploadedAt: dataset.uploadedAt,
      totalRolls: dataset.totalRolls,
      passedCount: dataset.passedCount,
      referredCount: dataset.referredCount,
    };

    if (FORBIDDEN_KEYS.has(query.roll) || !isValidBtebRoll(query.roll)) {
      return {
        status: 'not_in_sheet',
        dataset: summary,
        officialUrl: BTEB_OFFICIAL_RESULT_URL,
      };
    }

    const entry = Object.prototype.hasOwnProperty.call(dataset.entries, query.roll)
      ? dataset.entries[query.roll]
      : undefined;

    if (!entry) {
      return {
        status: 'not_in_sheet',
        dataset: summary,
        officialUrl: BTEB_OFFICIAL_RESULT_URL,
      };
    }

    return {
      status: 'found',
      entry,
      dataset: summary,
      officialUrl: BTEB_OFFICIAL_RESULT_URL,
    };
  }
}
