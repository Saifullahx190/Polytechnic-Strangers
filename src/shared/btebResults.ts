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

export const BTEB_REGULATIONS = ['2022', '2016', '2010'] as const;
export type BtebRegulation = (typeof BTEB_REGULATIONS)[number];

export const BTEB_SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
export type BtebSemester = (typeof BTEB_SEMESTERS)[number];

export const MAX_BTEB_DATASETS = 40;
export const MAX_BTEB_ENTRIES_PER_DATASET = 250_000;
export const MAX_BTEB_RAW_TEXT_CHARS = 1_500_000;

export const BTEB_BATCH_MAX_RECORDS = 5_000;
export const BTEB_BATCH_MAX_TOTAL_BATCHES = 60;
export const BTEB_BATCH_MAX_INSTITUTES = 2_000;
export const BTEB_STAGED_UPLOAD_TTL_MS = 10 * 60 * 1000;
export const BTEB_MAX_CONCURRENT_STAGED_UPLOADS = 4;

export type BtebResultStatus = 'PASSED' | 'REFERRED';

export interface BtebRollEntry {
  roll: string;
  status: BtebResultStatus;
  gpa: number | null;
  semesterGpas?: Record<string, number>;
  referredSubjects: string[];
  instituteCode?: string;
  instituteName?: string;
}

export interface BtebDatasetSummary {
  id: string;
  exam: BtebExam;
  semester: BtebSemester;
  regulation: BtebRegulation;
  examYear?: string;
  publishedDate?: string;
  title: string;
  uploadedAt: number;
  totalRolls: number;
  passedCount: number;
  referredCount: number;
  instituteCount?: number;
}

export interface BtebDatasetRecord extends BtebDatasetSummary {
  entries: Record<string, BtebRollEntry>;
}

export interface BtebCompactDatasetRecord {
  summary: BtebDatasetSummary;
  institutes: string[];
  entriesMap: Map<string, string>;
}

export interface BtebParseResult {
  entries: Record<string, BtebRollEntry>;
  totalRolls: number;
  passedCount: number;
  referredCount: number;
  skippedTokens: number;
  truncated: boolean;
  institutes?: string[];
}

export interface CompactBtebBatchRecord {
  r: string;
  s: 'P' | 'R';
  g?: number | null;
  mg?: Record<string, number>;
  ref?: string[];
  i?: number;
}

export interface BtebBatchUploadRequest {
  uploadId: string;
  batchIndex: number;
  totalBatches: number;
  exam: BtebExam;
  semester: BtebSemester;
  regulation: BtebRegulation;
  examYear?: string;
  publishedDate?: string;
  title?: string;
  institutes?: string[];
  records: CompactBtebBatchRecord[];
  commit: boolean;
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

export interface ReferredSubjectBadge {
  code: string;
  tags: Array<'T' | 'P'>;
  raw: string;
}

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
const VALID_UPLOAD_ID_RE = /^[a-zA-Z0-9_-]{8,48}$/;
const VALID_GPA_KEY_RE = /^(?:gpa[1-8]|cgpa)$/;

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
  if (Number.isInteger(num) && num >= 1 && num <= 8) {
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

export function sanitizeExamYear(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = stripControlAndBidi(raw, false)
    .replace(/[^0-9A-Za-z\s\-/]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
  return cleaned || undefined;
}

export function sanitizePublishedDate(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = stripControlAndBidi(raw, false)
    .replace(/[^0-9A-Za-z\s,\-/]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
  return cleaned || undefined;
}

export function sanitizeInstituteLabel(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = stripControlAndBidi(raw, false)
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return cleaned || undefined;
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
 * Splits a raw referred-subjects string on commas/semicolons/pipes outside
 * parentheses so tokens like `25912(T, P)` stay intact.
 */
function splitReferredTokens(cleaned: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (ch === '(') {
      depth += 1;
      current += ch;
    } else if (ch === ')') {
      if (depth > 0) depth -= 1;
      current += ch;
    } else if (
      depth === 0 &&
      (ch === ',' || ch === ';' || ch === '|' || ch === '\n' || ch === '\r')
    ) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

/**
 * Sanitizes and normalizes referred BTEB subject codes (e.g. "25911(T), 26611(P)").
 * Strips unsafe characters and caps to 12 codes to prevent payload bloat or UI overflow.
 */
export function normalizeReferredSubjects(raw: string): string[] {
  const cleaned = stripControlAndBidi(raw, false).trim();
  if (!cleaned) return [];

  const parts = splitReferredTokens(cleaned);
  const result: string[] = [];
  const seen = new Set<string>();

  for (const part of parts) {
    const token = part
      .trim()
      .replace(/[^0-9A-Za-z(),\-/\s]/g, '')
      .replace(/\s+/g, '')
      .toUpperCase()
      .slice(0, 22);

    if (!token || !/\d{4,6}/.test(token)) continue;
    if (!seen.has(token)) {
      seen.add(token);
      result.push(token);
      if (result.length >= 12) break;
    }
  }

  return result;
}

/**
 * Parses a normalized referred subject code like `25911(T)`, `26611(P)`, or `25912(T,P)`
 * into its base subject code plus Theory (`T`) / Practical (`P`) tags for clean badge rendering.
 */
export function parseReferredSubjectBadge(token: string): ReferredSubjectBadge {
  const trimmed = token.trim().toUpperCase();
  const match = /^(\d{4,6})(?:\(([^)]{1,10})\))?/.exec(trimmed);
  if (!match) {
    return { code: trimmed, tags: [], raw: trimmed };
  }
  const code = match[1];
  const inner = match[2] ?? '';
  const tags: Array<'T' | 'P'> = [];
  if (inner.includes('T')) tags.push('T');
  if (inner.includes('P')) tags.push('P');
  return { code, tags, raw: trimmed };
}

function parseValidGpa(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^[0-4](?:\.\d{1,2})?$/.test(trimmed)) return null;
  const parsed = Number.parseFloat(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 4) return null;
  return Math.round(parsed * 100) / 100;
}

/**
 * Parses multi-semester GPA strings such as:
 *   `gpa1: 3.45, gpa2: 3.60, gpa3: 3.80`
 *   `gpa4: 3.55, gpa5: 3.72, cgpa: 3.68`
 *   `1st: 3.45, 2nd: 3.60`
 * Returns `{ primaryGpa, semesterGpas }` or `null` if invalid/malformed.
 */
export function parseMultiSemesterGpas(raw: string): {
  primaryGpa: number;
  semesterGpas: Record<string, number>;
} | null {
  const cleaned = stripControlAndBidi(raw, false).trim();
  if (!cleaned || cleaned.length > 240) return null;

  const segments = cleaned
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length === 0 || segments.length > 10) return null;

  const semesterGpas: Record<string, number> = {};
  let count = 0;
  let highestSemNum = -1;
  let highestSemGpa: number | null = null;
  let cgpaVal: number | null = null;

  for (const seg of segments) {
    const pairMatch =
      /^(?:(cgpa)|gpa[\s_-]?([1-8])|([1-8])(?:st|nd|rd|th)?)\s*[:=]\s*([0-4](?:\.\d{1,2})?)$/i.exec(
        seg,
      );
    if (!pairMatch) return null;
    const isCgpa = Boolean(pairMatch[1]);
    const semDigits = pairMatch[2] ?? pairMatch[3];
    const gpaVal = parseValidGpa(pairMatch[4]);
    if (gpaVal === null) return null;

    if (isCgpa) {
      semesterGpas.cgpa = gpaVal;
      cgpaVal = gpaVal;
    } else if (semDigits) {
      const semNum = Number.parseInt(semDigits, 10);
      const key = `gpa${semNum}`;
      semesterGpas[key] = gpaVal;
      if (semNum >= highestSemNum) {
        highestSemNum = semNum;
        highestSemGpa = gpaVal;
      }
    }
    count += 1;
  }

  if (count === 0) return null;
  const primaryGpa = cgpaVal ?? highestSemGpa;
  if (primaryGpa === null) return null;
  return { primaryGpa, semesterGpas };
}

export function sanitizeSemesterGpas(
  raw: unknown,
): Record<string, number> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, number> = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 9) break;
    const key = k.trim().toLowerCase();
    if (FORBIDDEN_KEYS.has(key) || !VALID_GPA_KEY_RE.test(key)) continue;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 4) {
      continue;
    }
    out[key] = Math.round(v * 100) / 100;
    count += 1;
  }
  return count > 0 ? out : undefined;
}

export function parseInstituteLabel(label: string): {
  code?: string;
  name?: string;
} {
  const cleaned = sanitizeInstituteLabel(label);
  if (!cleaned) return {};
  const match = /^(\d{4,5})\s*[-:–—]\s*(.+)$/.exec(cleaned);
  if (match) {
    return {
      code: match[1],
      name: match[2].trim().slice(0, 96),
    };
  }
  const codeOnly = /^(?:Institute\s*Code\s*[:\-]\s*)?(\d{4,5})$/i.exec(cleaned);
  if (codeOnly) {
    return {
      code: codeOnly[1],
      name: `Institute ${codeOnly[1]}`,
    };
  }
  return { name: cleaned.slice(0, 96) };
}

export function formatInstituteLabel(code?: string, name?: string): string | undefined {
  const cleanCode = code && /^\d{4,5}$/.test(code.trim()) ? code.trim() : undefined;
  const cleanName = name ? sanitizeInstituteLabel(name)?.slice(0, 96) : undefined;
  if (cleanCode && cleanName) {
    if (cleanName.startsWith(`${cleanCode} -`) || cleanName.startsWith(`${cleanCode}-`)) {
      return cleanName;
    }
    return `${cleanCode} - ${cleanName}`.slice(0, 120);
  }
  if (cleanCode) return `Institute Code: ${cleanCode}`;
  return cleanName;
}

/**
 * Detects official BTEB institute header lines from PDF-extracted text.
 * Supports:
 * - `50116 - Dhaka Polytechnic Institute`
 * - `50116 : Dhaka Polytechnic Institute, Tejgaon`
 * - `Institute Code: 50116 - Dhaka Polytechnic Institute`
 * - `Institute Code: 50116` (returns `{ code: '50116', name: undefined }`, paired with optional next line)
 */
export function extractInstituteHeaderFromLine(rawLine: string): {
  code?: string;
  name?: string;
  isCodeOnly?: boolean;
} | null {
  const line = stripControlAndBidi(rawLine, false).replace(/\s+/g, ' ').trim();
  if (!line || line.length < 5 || line.length > 180) return null;

  // Reject lines that clearly contain inline roll GPA or referred brace entries
  if (/\d{6}\s*[({]/.test(line)) return null;

  // Pattern A: `Institute Code: 50116 - Dhaka Polytechnic Institute` or `Institute Code: 50116`
  const explicitCodeMatch =
    /^(?:(?:Institute|Inst\.?|Center|Centre)\s*Code|Code)\s*[:=\-–—]\s*(\d{4,5})(?:\s*[-:–—,]?\s*(.+))?$/i.exec(
      line,
    );
  if (explicitCodeMatch) {
    const code = explicitCodeMatch[1];
    const tail = (explicitCodeMatch[2] ?? '')
      .replace(/^(?:Institute\s*Name\s*[:=\-]\s*)/i, '')
      .replace(/\s*Page\s*\d+.*$/i, '')
      .trim();
    if (tail && /[A-Za-z\u0980-\u09FF]{3}/.test(tail)) {
      return { code, name: tail.slice(0, 96) };
    }
    return { code, isCodeOnly: true };
  }

  // Pattern B: `Institute Name: Dhaka Polytechnic Institute`
  const nameOnlyMatch = /^(?:Institute|Inst\.?)\s*Name\s*[:=\-]\s*(.+)$/i.exec(line);
  if (nameOnlyMatch) {
    const name = nameOnlyMatch[1].replace(/\s*Page\s*\d+.*$/i, '').trim();
    if (name && /[A-Za-z\u0980-\u09FF]{3}/.test(name)) {
      return { name: name.slice(0, 96) };
    }
  }

  // Pattern C: `50116 - Dhaka Polytechnic Institute` or `50116 - Dhaka Polytechnic Institute, Dhaka`
  // Strictly 4 or 5 digits (never 6-digit student rolls) followed by dash/colon and an alphabetic name
  const codeDashName = /^(\d{4,5})\s*[-:–—]\s*([A-Za-z\u0980-\u09FF][^\r\n]{2,110})$/.exec(
    line,
  );
  if (codeDashName) {
    const code = codeDashName[1];
    const candidateName = codeDashName[2]
      .replace(/\s*Page\s*\d+.*$/i, '')
      .replace(/\s*\(\d+\)\s*$/, '')
      .trim();
    // Avoid matching date ranges like `2022 - 2023` or `2025 - Session` unless meaningful name
    if (
      candidateName.length >= 4 &&
      /[A-Za-z\u0980-\u09FF]{3}/.test(candidateName) &&
      !/^(?:20\d{2}|19\d{2})$/.test(code)
    ) {
      return { code, name: candidateName.slice(0, 96) };
    }
  }

  return null;
}

/**
 * Encodes a BTEB roll entry into a tiny pipe-delimited string for low-RAM O(1) Map & NDJSON storage.
 * Formats:
 *  - Single GPA Pass: `P|<gpa>[|<instIdx>]`
 *  - Multi GPA Pass:  `M|<primaryGpa>|<k:v,k:v>[|<instIdx>]`
 *  - Referred:        `R|<code1,code2>[|<instIdx>]`
 */
export function encodeCompactRollValue(
  entry: {
    status: BtebResultStatus;
    gpa: number | null;
    semesterGpas?: Record<string, number>;
    referredSubjects: string[];
  },
  instituteIdx: number = -1,
): string {
  const instSuffix = instituteIdx >= 0 ? `|${instituteIdx}` : '';
  if (entry.status === 'PASSED') {
    const gpaStr =
      typeof entry.gpa === 'number' && Number.isFinite(entry.gpa)
        ? entry.gpa.toFixed(2)
        : '0.00';
    if (entry.semesterGpas && Object.keys(entry.semesterGpas).length > 0) {
      const pairs = Object.entries(entry.semesterGpas)
        .filter(([k, v]) => VALID_GPA_KEY_RE.test(k) && Number.isFinite(v))
        .map(([k, v]) => `${k}:${v.toFixed(2)}`)
        .join(',');
      if (pairs) {
        return `M|${gpaStr}|${pairs}${instSuffix}`;
      }
    }
    return `P|${gpaStr}${instSuffix}`;
  }

  // Referred: avoid '|' inside codes (already stripped by normalizeReferredSubjects)
  const refStr = entry.referredSubjects.join(';');
  return `R|${refStr}${instSuffix}`;
}

export function decodeCompactRollValue(
  roll: string,
  encoded: string,
  institutes: readonly string[] = [],
): BtebRollEntry | null {
  if (!isValidBtebRoll(roll) || !encoded) return null;
  const parts = encoded.split('|');
  const kind = parts[0];

  let instIdx = -1;
  let baseEntry: BtebRollEntry | null = null;

  if (kind === 'P') {
    const gpa = parseValidGpa(parts[1] ?? '');
    if (gpa === null) return null;
    if (parts[2] !== undefined && /^\d+$/.test(parts[2])) {
      instIdx = Number.parseInt(parts[2], 10);
    }
    baseEntry = {
      roll,
      status: 'PASSED',
      gpa,
      referredSubjects: [],
    };
  } else if (kind === 'M') {
    const gpa = parseValidGpa(parts[1] ?? '');
    const multi = parseMultiSemesterGpas(parts[2] ?? '');
    if (gpa === null || !multi) return null;
    if (parts[3] !== undefined && /^\d+$/.test(parts[3])) {
      instIdx = Number.parseInt(parts[3], 10);
    }
    baseEntry = {
      roll,
      status: 'PASSED',
      gpa,
      semesterGpas: multi.semesterGpas,
      referredSubjects: [],
    };
  } else if (kind === 'R') {
    const subjects = normalizeReferredSubjects(parts[1] ?? '');
    if (subjects.length === 0) return null;
    if (parts[2] !== undefined && /^\d+$/.test(parts[2])) {
      instIdx = Number.parseInt(parts[2], 10);
    }
    baseEntry = {
      roll,
      status: 'REFERRED',
      gpa: null,
      referredSubjects: subjects,
    };
  }

  if (!baseEntry) return null;

  if (instIdx >= 0 && instIdx < institutes.length) {
    const parsedInst = parseInstituteLabel(institutes[instIdx]);
    if (parsedInst.code) baseEntry.instituteCode = parsedInst.code;
    if (parsedInst.name) baseEntry.instituteName = parsedInst.name;
  }

  return baseEntry;
}

export interface BtebStreamSummary {
  totalRolls: number;
  passedCount: number;
  referredCount: number;
  skippedTokens: number;
  truncated: boolean;
  instituteCount: number;
  detectedInstitutes: string[];
  sampleEntries: BtebRollEntry[];
}

/**
 * Streaming, page-by-page linear-time official BTEB result parser.
 * Designed for massive 500–2,000+ page national PDFs without concatenating a single giant string
 * or allocating 100k+ heavyweight objects. Carries active institute headers across pages.
 */
export class BtebStreamParser {
  private readonly maxEntries: number;
  private readonly entriesMap = new Map<string, string>();
  private readonly institutes: string[] = [];
  private readonly instituteToIdx = new Map<string, number>();

  private currentInstituteIdx = -1;
  private pendingInstituteCode: string | null = null;
  private passedCount = 0;
  private referredCount = 0;
  private skippedTokens = 0;
  private truncated = false;

  constructor(maxEntries: number = MAX_BTEB_ENTRIES_PER_DATASET) {
    this.maxEntries = Math.max(1, Math.min(maxEntries, MAX_BTEB_ENTRIES_PER_DATASET));
  }

  private internInstitute(code?: string, name?: string): number {
    const label = formatInstituteLabel(code, name);
    if (!label) return -1;
    const existing = this.instituteToIdx.get(label);
    if (existing !== undefined) return existing;
    if (this.institutes.length >= BTEB_BATCH_MAX_INSTITUTES) {
      return -1;
    }
    const idx = this.institutes.length;
    this.institutes.push(label);
    this.instituteToIdx.set(label, idx);
    return idx;
  }

  private upsertCompact(
    roll: string,
    status: BtebResultStatus,
    gpa: number | null,
    referredSubjects: string[],
    semesterGpas?: Record<string, number>,
  ): void {
    if (FORBIDDEN_KEYS.has(roll) || !isValidBtebRoll(roll)) return;
    const existingEncoded = this.entriesMap.get(roll);
    if (existingEncoded === undefined) {
      if (this.entriesMap.size >= this.maxEntries) {
        this.truncated = true;
        return;
      }
      if (status === 'PASSED') this.passedCount += 1;
      else this.referredCount += 1;
    } else {
      const wasPassed =
        existingEncoded.startsWith('P|') || existingEncoded.startsWith('M|');
      if (wasPassed && status === 'REFERRED') {
        this.passedCount -= 1;
        this.referredCount += 1;
      } else if (!wasPassed && status === 'PASSED') {
        this.referredCount -= 1;
        this.passedCount += 1;
      }
    }

    const encoded = encodeCompactRollValue(
      { status, gpa, semesterGpas, referredSubjects },
      this.currentInstituteIdx,
    );
    this.entriesMap.set(roll, encoded);
  }

  private scanSegmentForInlineRolls(segment: string): void {
    if (!segment || this.truncated) return;
    // Linear-time regex with strict bounded character classes (ReDoS-safe):
    // Matches 6-digit roll followed by (...) [single GPA or multi-semester GPA] OR {...} [referred codes]
    const inlinePattern =
      /(?:^|[^\d])(\d{6})[ \t]{0,6}(?:\(([^()]{1,240})\)|\{([^{}]{1,260})\})/g;

    let match: RegExpExecArray | null;
    while ((match = inlinePattern.exec(segment)) !== null) {
      const roll = match[1];
      const parenToken = match[2];
      const braceToken = match[3];

      if (parenToken !== undefined) {
        const trimmedParen = parenToken.trim();
        const singleGpa = parseValidGpa(trimmedParen);
        if (singleGpa !== null) {
          this.upsertCompact(roll, 'PASSED', singleGpa, []);
        } else {
          const multi = parseMultiSemesterGpas(trimmedParen);
          if (multi) {
            this.upsertCompact(
              roll,
              'PASSED',
              multi.primaryGpa,
              [],
              multi.semesterGpas,
            );
          } else {
            this.skippedTokens += 1;
          }
        }
      } else if (braceToken !== undefined) {
        const subjects = normalizeReferredSubjects(braceToken);
        if (subjects.length > 0) {
          this.upsertCompact(roll, 'REFERRED', null, subjects);
        } else {
          this.skippedTokens += 1;
        }
      }

      if (this.truncated) break;
    }
  }

  private scanCsvLines(lines: string[]): void {
    if (this.truncated) return;
    for (const rawLine of lines) {
      if (this.truncated) break;
      const line = rawLine.trim();
      if (!line || (!line.includes(',') && !line.includes('\t'))) continue;
      // Skip lines that look like inline PDF brace/paren entries
      if (/\d{6}\s*[({]/.test(line)) continue;

      const cols = line
        .split(/[,\t]+/)
        .map((c) => c.trim())
        .filter(Boolean);
      if (cols.length < 2) continue;

      const roll = cols[0];
      if (!isValidBtebRoll(roll) || this.entriesMap.has(roll)) continue;

      const directGpa = parseValidGpa(cols[1]);
      if (directGpa !== null) {
        this.upsertCompact(roll, 'PASSED', directGpa, []);
        continue;
      }

      const statusCol = cols[1].toUpperCase();
      if (statusCol === 'PASSED' || statusCol === 'PASS') {
        const gpa = cols[2] ? parseValidGpa(cols[2]) : null;
        if (gpa !== null) {
          this.upsertCompact(roll, 'PASSED', gpa, []);
          continue;
        }
      }

      const refRaw =
        statusCol === 'REFERRED' || statusCol === 'REF'
          ? cols.slice(2).join(',')
          : cols.slice(1).join(',');
      const subjects = normalizeReferredSubjects(refRaw);
      if (subjects.length > 0) {
        this.upsertCompact(roll, 'REFERRED', null, subjects);
      } else {
        this.skippedTokens += 1;
      }
    }
  }

  /**
   * Feeds a single page (or full raw text) into the parser while maintaining
   * institute header association cleanly in document order.
   */
  public feedPage(pageText: string): void {
    if (!pageText || this.truncated) return;
    const lines = pageText.split(/\r?\n/);
    const segmentLines: string[] = [];
    const csvCandidateLines: string[] = [];

    const flushSegment = () => {
      if (segmentLines.length === 0) return;
      const joined = segmentLines.join(' ');
      segmentLines.length = 0;
      this.scanSegmentForInlineRolls(joined);
      if (csvCandidateLines.length > 0) {
        this.scanCsvLines(csvCandidateLines);
        csvCandidateLines.length = 0;
      }
    };

    for (const rawLine of lines) {
      if (this.truncated) break;
      const header = extractInstituteHeaderFromLine(rawLine);
      if (header) {
        flushSegment();
        if (header.code && header.name) {
          this.pendingInstituteCode = null;
          this.currentInstituteIdx = this.internInstitute(header.code, header.name);
        } else if (header.isCodeOnly && header.code) {
          this.pendingInstituteCode = header.code;
          this.currentInstituteIdx = this.internInstitute(header.code, undefined);
        } else if (header.name) {
          this.currentInstituteIdx = this.internInstitute(
            this.pendingInstituteCode ?? undefined,
            header.name,
          );
          this.pendingInstituteCode = null;
        }
        continue;
      }

      const trimmed = rawLine.trim();
      if (trimmed) {
        segmentLines.push(trimmed);
        if (trimmed.includes(',') || trimmed.includes('\t')) {
          csvCandidateLines.push(trimmed);
        }
      }
    }

    flushSegment();
  }

  public getTotalRolls(): number {
    return this.entriesMap.size;
  }

  public getSummary(sampleLimit = 5): BtebStreamSummary {
    const sampleEntries: BtebRollEntry[] = [];
    for (const [roll, encoded] of this.entriesMap.entries()) {
      if (sampleEntries.length >= sampleLimit) break;
      const decoded = decodeCompactRollValue(roll, encoded, this.institutes);
      if (decoded) sampleEntries.push(decoded);
    }

    return {
      totalRolls: this.entriesMap.size,
      passedCount: this.passedCount,
      referredCount: this.referredCount,
      skippedTokens: this.skippedTokens,
      truncated: this.truncated,
      instituteCount: this.institutes.length,
      detectedInstitutes: [...this.institutes],
      sampleEntries,
    };
  }

  /**
   * Produces compact batched records (default 5,000 rolls/batch) for fail-closed VPS upload.
   */
  public buildUploadBatches(
    batchSize: number = BTEB_BATCH_MAX_RECORDS,
  ): Array<{
    records: CompactBtebBatchRecord[];
    institutes?: string[];
  }> {
    const safeBatchSize = Math.max(1, Math.min(batchSize, BTEB_BATCH_MAX_RECORDS));
    const batches: Array<{
      records: CompactBtebBatchRecord[];
      institutes?: string[];
    }> = [];
    let current: CompactBtebBatchRecord[] = [];

    for (const [roll, encoded] of this.entriesMap.entries()) {
      const parts = encoded.split('|');
      const kind = parts[0];
      let rec: CompactBtebBatchRecord | null = null;

      if (kind === 'P') {
        const gpa = parseValidGpa(parts[1] ?? '');
        if (gpa !== null) {
          rec = { r: roll, s: 'P', g: gpa };
          if (parts[2] !== undefined && /^\d+$/.test(parts[2])) {
            rec.i = Number.parseInt(parts[2], 10);
          }
        }
      } else if (kind === 'M') {
        const gpa = parseValidGpa(parts[1] ?? '');
        const multi = parseMultiSemesterGpas(parts[2] ?? '');
        if (gpa !== null && multi) {
          rec = { r: roll, s: 'P', g: gpa, mg: multi.semesterGpas };
          if (parts[3] !== undefined && /^\d+$/.test(parts[3])) {
            rec.i = Number.parseInt(parts[3], 10);
          }
        }
      } else if (kind === 'R') {
        const subjects = normalizeReferredSubjects(parts[1] ?? '');
        if (subjects.length > 0) {
          rec = { r: roll, s: 'R', ref: subjects };
          if (parts[2] !== undefined && /^\d+$/.test(parts[2])) {
            rec.i = Number.parseInt(parts[2], 10);
          }
        }
      }

      if (rec) {
        current.push(rec);
        if (current.length >= safeBatchSize) {
          batches.push({
            records: current,
            institutes: batches.length === 0 ? [...this.institutes] : undefined,
          });
          current = [];
        }
      }
    }

    if (current.length > 0) {
      batches.push({
        records: current,
        institutes: batches.length === 0 ? [...this.institutes] : undefined,
      });
    }

    return batches;
  }

  public toCompactRecordData(): {
    entriesMap: Map<string, string>;
    institutes: string[];
    totalRolls: number;
    passedCount: number;
    referredCount: number;
    skippedTokens: number;
    truncated: boolean;
  } {
    return {
      entriesMap: this.entriesMap,
      institutes: [...this.institutes],
      totalRolls: this.entriesMap.size,
      passedCount: this.passedCount,
      referredCount: this.referredCount,
      skippedTokens: this.skippedTokens,
      truncated: this.truncated,
    };
  }

  public toParseResult(): BtebParseResult {
    const entries: Record<string, BtebRollEntry> = Object.create(null);
    for (const [roll, encoded] of this.entriesMap.entries()) {
      const decoded = decodeCompactRollValue(roll, encoded, this.institutes);
      if (decoded) {
        entries[roll] = decoded;
      }
    }
    const result: BtebParseResult = {
      entries,
      totalRolls: this.entriesMap.size,
      passedCount: this.passedCount,
      referredCount: this.referredCount,
      skippedTokens: this.skippedTokens,
      truncated: this.truncated,
    };
    if (this.institutes.length > 0) {
      result.institutes = [...this.institutes];
    }
    return result;
  }
}

/**
 * ReDoS-safe, strictly linear-time parser for official BTEB PDF-extracted text and CSV/TSV sheets.
 *
 * Supported formats:
 * - Institute Headers:            `50116 - Dhaka Polytechnic Institute` or `Institute Code: 50116`
 * - Official BTEB Passed:         `612345 (3.75)` or `612345(3.75)`
 * - Official BTEB Multi-Semester: `612345 (gpa1: 3.45, gpa2: 3.60, gpa3: 3.80)`
 * - Official BTEB Referred:       `612346 { 25911(T), 26611(P) }`
 * - CSV / TSV Passed & Referred:  `123456, 3.75` or `123456, REFERRED, 66651(T); 65921(T)`
 */
export function parseBtebResultSheet(
  rawText: string,
  maxEntries: number = MAX_BTEB_ENTRIES_PER_DATASET,
): BtebParseResult {
  const boundedText =
    rawText.length > MAX_BTEB_RAW_TEXT_CHARS
      ? rawText.slice(0, MAX_BTEB_RAW_TEXT_CHARS)
      : rawText;

  const parser = new BtebStreamParser(maxEntries);
  parser.feedPage(boundedText);
  return parser.toParseResult();
}

export interface PersistedBtebStorePayload {
  version: 1;
  datasets: BtebDatasetRecord[];
}

export function validateBtebBatchPayload(
  raw: unknown,
):
  | { ok: true; data: BtebBatchUploadRequest }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid batch request body.' };
  }
  const body = raw as Record<string, unknown>;

  const uploadId = typeof body.uploadId === 'string' ? body.uploadId.trim() : '';
  if (!VALID_UPLOAD_ID_RE.test(uploadId)) {
    return { ok: false, error: 'Invalid uploadId format.' };
  }

  const batchIndex =
    typeof body.batchIndex === 'number' && Number.isInteger(body.batchIndex)
      ? body.batchIndex
      : -1;
  const totalBatches =
    typeof body.totalBatches === 'number' && Number.isInteger(body.totalBatches)
      ? body.totalBatches
      : -1;

  if (
    totalBatches < 1 ||
    totalBatches > BTEB_BATCH_MAX_TOTAL_BATCHES ||
    batchIndex < 0 ||
    batchIndex >= totalBatches
  ) {
    return { ok: false, error: 'Invalid batch index or totalBatches bounds.' };
  }

  if (!isValidBtebExam(body.exam)) {
    return { ok: false, error: 'Invalid BTEB exam selection.' };
  }
  const semester = parseBtebSemester(body.semester);
  if (!semester) {
    return { ok: false, error: 'Invalid semester (1–8 required).' };
  }
  if (!isValidBtebRegulation(body.regulation)) {
    return { ok: false, error: 'Invalid regulation (2022, 2016, or 2010 required).' };
  }

  if (!Array.isArray(body.records)) {
    return { ok: false, error: 'Batch records must be an array.' };
  }
  if (body.records.length === 0) {
    return { ok: false, error: 'Batch contains zero roll records.' };
  }
  if (body.records.length > BTEB_BATCH_MAX_RECORDS) {
    return {
      ok: false,
      error: `Batch exceeds maximum ${BTEB_BATCH_MAX_RECORDS} records per request.`,
    };
  }

  let institutes: string[] | undefined;
  if (body.institutes !== undefined) {
    if (
      !Array.isArray(body.institutes) ||
      body.institutes.length > BTEB_BATCH_MAX_INSTITUTES
    ) {
      return { ok: false, error: 'Invalid or oversized institutes table.' };
    }
    institutes = body.institutes.map(
      (item) => sanitizeInstituteLabel(item) ?? 'Unknown Institute',
    );
  }

  const validatedRecords: CompactBtebBatchRecord[] = [];
  for (const item of body.records) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: 'Malformed roll record inside batch.' };
    }
    const rec = item as Record<string, unknown>;
    const roll = typeof rec.r === 'string' ? rec.r.trim() : '';
    if (!isValidBtebRoll(roll) || FORBIDDEN_KEYS.has(roll)) {
      return { ok: false, error: `Invalid 6-digit roll inside batch: ${roll.slice(0, 12)}` };
    }

    const status = rec.s;
    if (status !== 'P' && status !== 'R') {
      return { ok: false, error: `Invalid status for roll ${roll}.` };
    }

    let instIdx: number | undefined;
    if (rec.i !== undefined) {
      if (
        typeof rec.i !== 'number' ||
        !Number.isInteger(rec.i) ||
        rec.i < 0 ||
        rec.i >= BTEB_BATCH_MAX_INSTITUTES
      ) {
        return { ok: false, error: `Invalid institute index for roll ${roll}.` };
      }
      instIdx = rec.i;
    }

    if (status === 'P') {
      const gpa =
        typeof rec.g === 'number' &&
        Number.isFinite(rec.g) &&
        rec.g >= 0 &&
        rec.g <= 4
          ? Math.round(rec.g * 100) / 100
          : null;
      if (gpa === null) {
        return { ok: false, error: `Invalid GPA for passed roll ${roll}.` };
      }
      const mg = sanitizeSemesterGpas(rec.mg);
      const out: CompactBtebBatchRecord = { r: roll, s: 'P', g: gpa };
      if (mg) out.mg = mg;
      if (instIdx !== undefined) out.i = instIdx;
      validatedRecords.push(out);
    } else {
      if (!Array.isArray(rec.ref)) {
        return { ok: false, error: `Missing referred subjects for roll ${roll}.` };
      }
      const subjects = normalizeReferredSubjects(
        rec.ref.filter((x): x is string => typeof x === 'string').join(','),
      );
      if (subjects.length === 0) {
        return { ok: false, error: `Invalid referred subject codes for roll ${roll}.` };
      }
      const out: CompactBtebBatchRecord = { r: roll, s: 'R', ref: subjects };
      if (instIdx !== undefined) out.i = instIdx;
      validatedRecords.push(out);
    }
  }

  return {
    ok: true,
    data: {
      uploadId,
      batchIndex,
      totalBatches,
      exam: body.exam,
      semester,
      regulation: body.regulation,
      examYear: sanitizeExamYear(body.examYear),
      publishedDate: sanitizePublishedDate(body.publishedDate),
      title: typeof body.title === 'string' ? body.title : undefined,
      institutes,
      records: validatedRecords,
      commit: body.commit === true,
    },
  };
}

interface StagedUploadState {
  uploadId: string;
  exam: BtebExam;
  semester: BtebSemester;
  regulation: BtebRegulation;
  examYear?: string;
  publishedDate?: string;
  title?: string;
  institutes: string[];
  entriesMap: Map<string, string>;
  passedCount: number;
  referredCount: number;
  receivedBatches: Set<number>;
  totalBatches: number;
  createdAt: number;
  updatedAt: number;
}

export class BtebBatchUploadManager {
  private readonly staged = new Map<string, StagedUploadState>();

  public prune(now: number = Date.now()): number {
    let removed = 0;
    for (const [id, state] of this.staged.entries()) {
      if (now - state.updatedAt > BTEB_STAGED_UPLOAD_TTL_MS) {
        this.staged.delete(id);
        removed += 1;
      }
    }
    return removed;
  }

  public activeCount(): number {
    return this.staged.size;
  }

  public ingestBatch(
    payload: BtebBatchUploadRequest,
    store: BtebResultStore,
    now: number = Date.now(),
  ):
    | {
        ok: true;
        committed: false;
        uploadId: string;
        acceptedCount: number;
        totalStaged: number;
      }
    | {
        ok: true;
        committed: true;
        uploadId: string;
        dataset: BtebDatasetSummary;
      }
    | {
        ok: false;
        status: number;
        error: string;
      } {
    this.prune(now);

    let state = this.staged.get(payload.uploadId);
    if (!state) {
      if (payload.batchIndex !== 0) {
        return {
          ok: false,
          status: 400,
          error: 'Upload session not found or expired. Please restart upload from batch 0.',
        };
      }
      if (this.staged.size >= BTEB_MAX_CONCURRENT_STAGED_UPLOADS) {
        // Evict oldest staged upload so a stalled browser never blocks admins
        let oldestId: string | null = null;
        let oldestTs = Infinity;
        for (const [id, st] of this.staged.entries()) {
          if (st.updatedAt < oldestTs) {
            oldestTs = st.updatedAt;
            oldestId = id;
          }
        }
        if (oldestId) this.staged.delete(oldestId);
      }

      state = {
        uploadId: payload.uploadId,
        exam: payload.exam,
        semester: payload.semester,
        regulation: payload.regulation,
        examYear: payload.examYear,
        publishedDate: payload.publishedDate,
        title: payload.title,
        institutes: payload.institutes ? [...payload.institutes] : [],
        entriesMap: new Map<string, string>(),
        passedCount: 0,
        referredCount: 0,
        receivedBatches: new Set<number>(),
        totalBatches: payload.totalBatches,
        createdAt: now,
        updatedAt: now,
      };
      this.staged.set(payload.uploadId, state);
    } else {
      if (
        state.exam !== payload.exam ||
        state.semester !== payload.semester ||
        state.regulation !== payload.regulation ||
        state.totalBatches !== payload.totalBatches
      ) {
        return {
          ok: false,
          status: 400,
          error: 'Batch metadata mismatch with active upload session.',
        };
      }
      if (payload.institutes && state.institutes.length === 0) {
        state.institutes = [...payload.institutes];
      }
    }

    let acceptedCount = 0;
    for (const rec of payload.records) {
      const safeInstIdx =
        typeof rec.i === 'number' && rec.i >= 0 && rec.i < state.institutes.length
          ? rec.i
          : -1;
      const existingEncoded = state.entriesMap.get(rec.r);
      if (existingEncoded === undefined) {
        if (state.entriesMap.size >= MAX_BTEB_ENTRIES_PER_DATASET) {
          break;
        }
        if (rec.s === 'P') state.passedCount += 1;
        else state.referredCount += 1;
      } else {
        const wasPassed =
          existingEncoded.startsWith('P|') || existingEncoded.startsWith('M|');
        if (wasPassed && rec.s === 'R') {
          state.passedCount -= 1;
          state.referredCount += 1;
        } else if (!wasPassed && rec.s === 'P') {
          state.referredCount -= 1;
          state.passedCount += 1;
        }
      }

      const encoded = encodeCompactRollValue(
        {
          status: rec.s === 'P' ? 'PASSED' : 'REFERRED',
          gpa: rec.s === 'P' ? (rec.g ?? 0) : null,
          semesterGpas: rec.s === 'P' ? rec.mg : undefined,
          referredSubjects: rec.s === 'R' ? (rec.ref ?? []) : [],
        },
        safeInstIdx,
      );
      state.entriesMap.set(rec.r, encoded);
      acceptedCount += 1;
    }

    state.receivedBatches.add(payload.batchIndex);
    state.updatedAt = now;

    if (!payload.commit) {
      return {
        ok: true,
        committed: false,
        uploadId: payload.uploadId,
        acceptedCount,
        totalStaged: state.entriesMap.size,
      };
    }

    if (state.entriesMap.size === 0) {
      this.staged.delete(payload.uploadId);
      return {
        ok: false,
        status: 400,
        error: 'Cannot publish an empty BTEB result sheet.',
      };
    }

    const summary = store.upsertCompactDataset({
      exam: state.exam,
      semester: state.semester,
      regulation: state.regulation,
      examYear: state.examYear,
      publishedDate: state.publishedDate,
      title: state.title,
      institutes: state.institutes,
      entriesMap: state.entriesMap,
      passedCount: state.passedCount,
      referredCount: state.referredCount,
      now,
    });

    this.staged.delete(payload.uploadId);

    return {
      ok: true,
      committed: true,
      uploadId: payload.uploadId,
      dataset: summary,
    };
  }
}

export class BtebResultStore {
  private readonly datasets = new Map<string, BtebCompactDatasetRecord>();

  private cloneSummary(summary: BtebDatasetSummary): BtebDatasetSummary {
    const out: BtebDatasetSummary = {
      id: summary.id,
      exam: summary.exam,
      semester: summary.semester,
      regulation: summary.regulation,
      title: summary.title,
      uploadedAt: summary.uploadedAt,
      totalRolls: summary.totalRolls,
      passedCount: summary.passedCount,
      referredCount: summary.referredCount,
    };
    if (summary.examYear) out.examYear = summary.examYear;
    if (summary.publishedDate) out.publishedDate = summary.publishedDate;
    if (typeof summary.instituteCount === 'number' && summary.instituteCount > 0) {
      out.instituteCount = summary.instituteCount;
    }
    return out;
  }

  private evictOldestIfFull(targetId: string): void {
    if (this.datasets.has(targetId) || this.datasets.size < MAX_BTEB_DATASETS) {
      return;
    }
    let oldestId: string | null = null;
    let oldestTs = Infinity;
    for (const [key, rec] of this.datasets.entries()) {
      if (rec.summary.uploadedAt < oldestTs) {
        oldestTs = rec.summary.uploadedAt;
        oldestId = key;
      }
    }
    if (oldestId) {
      this.datasets.delete(oldestId);
    }
  }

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

      const entriesMap = new Map<string, string>();
      const institutes: string[] = [];
      const instToIdx = new Map<string, number>();
      let passedCount = 0;
      let referredCount = 0;

      const internInst = (code?: string, name?: string): number => {
        const label = formatInstituteLabel(code, name);
        if (!label) return -1;
        const found = instToIdx.get(label);
        if (found !== undefined) return found;
        if (institutes.length >= BTEB_BATCH_MAX_INSTITUTES) return -1;
        const idx = institutes.length;
        institutes.push(label);
        instToIdx.set(label, idx);
        return idx;
      };

      if (rec.entries && typeof rec.entries === 'object') {
        for (const [key, val] of Object.entries(rec.entries)) {
          if (entriesMap.size >= MAX_BTEB_ENTRIES_PER_DATASET) break;
          if (!isValidBtebRoll(key) || FORBIDDEN_KEYS.has(key)) continue;
          if (!val || typeof val !== 'object') continue;
          const entry = val as Partial<BtebRollEntry>;
          const instIdx = internInst(entry.instituteCode, entry.instituteName);

          if (
            entry.status === 'PASSED' &&
            typeof entry.gpa === 'number' &&
            Number.isFinite(entry.gpa) &&
            entry.gpa >= 0 &&
            entry.gpa <= 4
          ) {
            const mg = sanitizeSemesterGpas(entry.semesterGpas);
            entriesMap.set(
              key,
              encodeCompactRollValue(
                {
                  status: 'PASSED',
                  gpa: Math.round(entry.gpa * 100) / 100,
                  semesterGpas: mg,
                  referredSubjects: [],
                },
                instIdx,
              ),
            );
            passedCount += 1;
          } else if (
            entry.status === 'REFERRED' &&
            Array.isArray(entry.referredSubjects)
          ) {
            const subjects = normalizeReferredSubjects(
              entry.referredSubjects.join(','),
            );
            if (subjects.length > 0) {
              entriesMap.set(
                key,
                encodeCompactRollValue(
                  {
                    status: 'REFERRED',
                    gpa: null,
                    referredSubjects: subjects,
                  },
                  instIdx,
                ),
              );
              referredCount += 1;
            }
          }
        }
      }

      if (entriesMap.size === 0) continue;

      const defaultTitle = `${rec.exam} · Sem ${sem} (${rec.regulation})`;
      const summary: BtebDatasetSummary = {
        id: rec.id,
        exam: rec.exam,
        semester: sem,
        regulation: rec.regulation,
        title: sanitizeDatasetTitle(rec.title, defaultTitle),
        uploadedAt:
          typeof rec.uploadedAt === 'number' && Number.isFinite(rec.uploadedAt)
            ? rec.uploadedAt
            : Date.now(),
        totalRolls: entriesMap.size,
        passedCount,
        referredCount,
      };
      const examYear = sanitizeExamYear(rec.examYear);
      if (examYear) summary.examYear = examYear;
      const publishedDate = sanitizePublishedDate(rec.publishedDate);
      if (publishedDate) summary.publishedDate = publishedDate;
      if (institutes.length > 0) summary.instituteCount = institutes.length;

      this.datasets.set(rec.id, {
        summary,
        institutes,
        entriesMap,
      });
    }
  }

  public toSerializablePayload(): PersistedBtebStorePayload {
    const datasets: BtebDatasetRecord[] = [];
    for (const rec of this.datasets.values()) {
      const plainEntries: Record<string, BtebRollEntry> = {};
      for (const [roll, encoded] of rec.entriesMap.entries()) {
        if (FORBIDDEN_KEYS.has(roll)) continue;
        const decoded = decodeCompactRollValue(roll, encoded, rec.institutes);
        if (decoded) {
          plainEntries[roll] = decoded;
        }
      }
      datasets.push({
        ...this.cloneSummary(rec.summary),
        entries: plainEntries,
      });
    }
    return {
      version: 1,
      datasets,
    };
  }

  public upsertCompactDataset(params: {
    exam: BtebExam;
    semester: BtebSemester;
    regulation: BtebRegulation;
    examYear?: string;
    publishedDate?: string;
    title?: string;
    institutes: string[];
    entriesMap: Map<string, string>;
    passedCount: number;
    referredCount: number;
    uploadedAt?: number;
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
      uploadedAt: params.uploadedAt ?? params.now ?? Date.now(),
      totalRolls: params.entriesMap.size,
      passedCount: params.passedCount,
      referredCount: params.referredCount,
    };

    const cleanYear = sanitizeExamYear(params.examYear);
    if (cleanYear) summary.examYear = cleanYear;
    const cleanPubDate = sanitizePublishedDate(params.publishedDate);
    if (cleanPubDate) summary.publishedDate = cleanPubDate;
    if (params.institutes.length > 0) {
      summary.instituteCount = params.institutes.length;
    }

    this.evictOldestIfFull(id);

    this.datasets.set(id, {
      summary,
      institutes: [...params.institutes],
      entriesMap: params.entriesMap,
    });

    return this.cloneSummary(summary);
  }

  public upsertDataset(params: {
    exam: BtebExam;
    semester: BtebSemester;
    regulation: BtebRegulation;
    examYear?: string;
    publishedDate?: string;
    title?: string;
    parsed: BtebParseResult;
    now?: number;
  }): BtebDatasetSummary {
    const entriesMap = new Map<string, string>();
    const institutes: string[] = [];
    const instToIdx = new Map<string, number>();

    const internInst = (code?: string, name?: string): number => {
      const label = formatInstituteLabel(code, name);
      if (!label) return -1;
      const existing = instToIdx.get(label);
      if (existing !== undefined) return existing;
      if (institutes.length >= BTEB_BATCH_MAX_INSTITUTES) return -1;
      const idx = institutes.length;
      institutes.push(label);
      instToIdx.set(label, idx);
      return idx;
    };

    for (const roll of Object.keys(params.parsed.entries)) {
      if (FORBIDDEN_KEYS.has(roll) || !isValidBtebRoll(roll)) continue;
      const entry = params.parsed.entries[roll];
      const instIdx = internInst(entry.instituteCode, entry.instituteName);
      entriesMap.set(roll, encodeCompactRollValue(entry, instIdx));
    }

    return this.upsertCompactDataset({
      exam: params.exam,
      semester: params.semester,
      regulation: params.regulation,
      examYear: params.examYear,
      publishedDate: params.publishedDate,
      title: params.title,
      institutes,
      entriesMap,
      passedCount: params.parsed.passedCount,
      referredCount: params.parsed.referredCount,
      now: params.now,
    });
  }

  public getCompactDataset(datasetId: string): BtebCompactDatasetRecord | undefined {
    if (!isValidDatasetId(datasetId)) return undefined;
    return this.datasets.get(datasetId);
  }

  public listCompactDatasets(): BtebCompactDatasetRecord[] {
    return Array.from(this.datasets.values());
  }

  public deleteDataset(datasetId: string): boolean {
    if (!isValidDatasetId(datasetId)) return false;
    return this.datasets.delete(datasetId);
  }

  public listDatasetSummaries(): BtebDatasetSummary[] {
    return Array.from(this.datasets.values())
      .map((rec) => this.cloneSummary(rec.summary))
      .sort((a, b) => b.uploadedAt - a.uploadedAt);
  }

  /**
   * O(1) instant roll lookup via in-memory Map index (<1ms even with 100,000+ rolls).
   */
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

    const summary = this.cloneSummary(dataset.summary);

    if (FORBIDDEN_KEYS.has(query.roll) || !isValidBtebRoll(query.roll)) {
      return {
        status: 'not_in_sheet',
        dataset: summary,
        officialUrl: BTEB_OFFICIAL_RESULT_URL,
      };
    }

    const encoded = dataset.entriesMap.get(query.roll);
    if (!encoded) {
      return {
        status: 'not_in_sheet',
        dataset: summary,
        officialUrl: BTEB_OFFICIAL_RESULT_URL,
      };
    }

    const entry = decodeCompactRollValue(query.roll, encoded, dataset.institutes);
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
