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
  /** O(1) precomputed anonymized pass/referred totals indexed by instituteIdx */
  instituteStats?: Map<number, { passed: number; referred: number }>;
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

export const BTEB_MAX_BATCH_CHECK_ROLLS = 10;

export interface BtebInstituteSnapshot {
  instituteCode?: string;
  instituteName: string;
  passedCount: number;
  referredCount: number;
  totalRolls: number;
  passRatePct: number;
}

export type BtebLookupOutcome =
  | {
      status: 'found';
      entry: BtebRollEntry;
      dataset: BtebDatasetSummary;
      instituteSnapshot?: BtebInstituteSnapshot;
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

export interface BtebAutoLookupMatch {
  entry: BtebRollEntry;
  dataset: BtebDatasetSummary;
  instituteSnapshot?: BtebInstituteSnapshot;
}

export type BtebAutoLookupOutcome =
  | {
      status: 'found';
      roll: string;
      matches: BtebAutoLookupMatch[];
      searchedSheetsCount: number;
      officialUrl: string;
    }
  | {
      status: 'not_found';
      roll: string;
      searchedSheetsCount: number;
      officialUrl: string;
    }
  | {
      status: 'no_sheets_uploaded';
      roll: string;
      searchedSheetsCount: 0;
      officialUrl: string;
    };

export interface BtebBatchRollMatch {
  roll: string;
  status: 'PASSED' | 'REFERRED' | 'NOT_FOUND';
  entry?: BtebRollEntry;
  dataset?: BtebDatasetSummary;
  instituteSnapshot?: BtebInstituteSnapshot;
}

export interface BtebBatchCheckOutcome {
  mode: 'auto' | 'filtered';
  searchedSheetsCount: number;
  results: BtebBatchRollMatch[];
  officialUrl: string;
}

export const BTEB_MAX_INSTITUTE_PAGE_SIZE = 100;

export interface BtebInstituteSummaryItem {
  instituteIndex: number;
  instituteCode?: string;
  instituteName: string;
  label: string;
  totalRolls: number;
  passedCount: number;
  referredCount: number;
  passRatePct: number;
}

export interface BtebSheetAnalyticsSummary {
  dataset: BtebDatasetSummary;
  nationalPassRatePct: number;
  nationalReferredRatePct: number;
  instituteCount: number;
  institutes: BtebInstituteSummaryItem[];
}

export interface BtebInstituteRollsPage {
  dataset: BtebDatasetSummary;
  institute: BtebInstituteSummaryItem;
  page: number;
  pageSize: number;
  totalMatchingRolls: number;
  totalPages: number;
  entries: BtebRollEntry[];
}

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

/**
 * Extracts up to `maxRolls` (default 10) unique valid 6-digit BTEB roll numbers
 * from comma, space, semicolon, or newline separated text (supports Bengali digits).
 */
export function parseBatchRollsInput(
  raw: string,
  maxRolls: number = BTEB_MAX_BATCH_CHECK_ROLLS,
): string[] {
  if (!raw || typeof raw !== 'string') return [];
  const cap = Math.max(1, Math.min(maxRolls, BTEB_MAX_BATCH_CHECK_ROLLS));
  let ascii = '';
  for (const ch of raw.slice(0, 600)) {
    ascii += BENGALI_DIGITS[ch] ?? ch;
  }
  const tokens = ascii.split(/[\s,;|\n\r]+/).filter(Boolean);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const token of tokens) {
    const digits = token.replace(/\D/g, '');
    if (/^\d{6}$/.test(digits) && !FORBIDDEN_KEYS.has(digits) && !seen.has(digits)) {
      seen.add(digits);
      out.push(digits);
      if (out.length >= cap) break;
    }
  }
  return out;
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

  private computeInstituteStats(
    entriesMap: Map<string, string>,
    institutesCount: number,
  ): Map<number, { passed: number; referred: number }> {
    const stats = new Map<number, { passed: number; referred: number }>();
    if (institutesCount <= 0) return stats;

    for (const encoded of entriesMap.values()) {
      const parts = encoded.split('|');
      const kind = parts[0];
      const idxStr =
        kind === 'M' ? parts[3] : kind === 'P' || kind === 'R' ? parts[2] : undefined;
      if (!idxStr || !/^\d+$/.test(idxStr)) continue;
      const instIdx = Number.parseInt(idxStr, 10);
      if (instIdx < 0 || instIdx >= institutesCount) continue;

      let bucket = stats.get(instIdx);
      if (!bucket) {
        bucket = { passed: 0, referred: 0 };
        stats.set(instIdx, bucket);
      }
      if (kind === 'P' || kind === 'M') bucket.passed += 1;
      else if (kind === 'R') bucket.referred += 1;
    }
    return stats;
  }

  private buildInstituteSnapshot(
    dataset: BtebCompactDatasetRecord,
    encoded: string,
  ): BtebInstituteSnapshot | undefined {
    if (dataset.institutes.length === 0) return undefined;
    const parts = encoded.split('|');
    const kind = parts[0];
    const idxStr =
      kind === 'M' ? parts[3] : kind === 'P' || kind === 'R' ? parts[2] : undefined;
    if (!idxStr || !/^\d+$/.test(idxStr)) return undefined;
    const instIdx = Number.parseInt(idxStr, 10);
    if (instIdx < 0 || instIdx >= dataset.institutes.length) return undefined;

    if (!dataset.instituteStats) {
      dataset.instituteStats = this.computeInstituteStats(
        dataset.entriesMap,
        dataset.institutes.length,
      );
    }
    const bucket = dataset.instituteStats.get(instIdx);
    if (!bucket) return undefined;
    const totalRolls = bucket.passed + bucket.referred;
    if (totalRolls <= 0) return undefined;

    const parsedInst = parseInstituteLabel(dataset.institutes[instIdx]);
    const instituteName = parsedInst.name ?? dataset.institutes[instIdx];
    return {
      instituteCode: parsedInst.code,
      instituteName,
      passedCount: bucket.passed,
      referredCount: bucket.referred,
      totalRolls,
      passRatePct: Math.round((bucket.passed / totalRolls) * 100),
    };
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
        instituteStats: this.computeInstituteStats(entriesMap, institutes.length),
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

    const clonedInstitutes = [...params.institutes];
    this.datasets.set(id, {
      summary,
      institutes: clonedInstitutes,
      entriesMap: params.entriesMap,
      instituteStats: this.computeInstituteStats(
        params.entriesMap,
        clonedInstitutes.length,
      ),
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

    const instituteSnapshot = this.buildInstituteSnapshot(dataset, encoded);

    return {
      status: 'found',
      entry,
      dataset: summary,
      instituteSnapshot,
      officialUrl: BTEB_OFFICIAL_RESULT_URL,
    };
  }

  /**
   * Auto-detect lookup across ALL indexed published sheets (max 40 sheets, O(1) Map lookup per sheet -> <1ms).
   * Returns all matching semesters ordered newest-uploaded / highest-semester first.
   */
  public lookupAllSheets(roll: string): BtebAutoLookupOutcome {
    const totalSheets = this.datasets.size;
    if (totalSheets === 0) {
      return {
        status: 'no_sheets_uploaded',
        roll,
        searchedSheetsCount: 0,
        officialUrl: BTEB_OFFICIAL_RESULT_URL,
      };
    }

    if (FORBIDDEN_KEYS.has(roll) || !isValidBtebRoll(roll)) {
      return {
        status: 'not_found',
        roll,
        searchedSheetsCount: totalSheets,
        officialUrl: BTEB_OFFICIAL_RESULT_URL,
      };
    }

    const matches: BtebAutoLookupMatch[] = [];
    for (const dataset of this.datasets.values()) {
      const encoded = dataset.entriesMap.get(roll);
      if (!encoded) continue;
      const entry = decodeCompactRollValue(roll, encoded, dataset.institutes);
      if (!entry) continue;
      matches.push({
        entry,
        dataset: this.cloneSummary(dataset.summary),
        instituteSnapshot: this.buildInstituteSnapshot(dataset, encoded),
      });
    }

    if (matches.length === 0) {
      return {
        status: 'not_found',
        roll,
        searchedSheetsCount: totalSheets,
        officialUrl: BTEB_OFFICIAL_RESULT_URL,
      };
    }

    matches.sort(
      (a, b) =>
        b.dataset.semester - a.dataset.semester ||
        b.dataset.uploadedAt - a.dataset.uploadedAt,
    );

    return {
      status: 'found',
      roll,
      matches,
      searchedSheetsCount: totalSheets,
      officialUrl: BTEB_OFFICIAL_RESULT_URL,
    };
  }

  /**
   * Squad / Batch lookup for up to 10 unique 6-digit rolls.
   * Supports either specific sheet filter or auto-detect across all uploaded sheets.
   */
  public lookupBatchRolls(
    rawRolls: readonly string[],
    filter?: {
      exam: BtebExam;
      semester: BtebSemester;
      regulation: BtebRegulation;
    },
  ): BtebBatchCheckOutcome {
    const uniqueRolls: string[] = [];
    const seen = new Set<string>();
    for (const r of rawRolls) {
      const clean = typeof r === 'string' ? r.trim() : '';
      if (!isValidBtebRoll(clean) || FORBIDDEN_KEYS.has(clean) || seen.has(clean)) {
        continue;
      }
      seen.add(clean);
      uniqueRolls.push(clean);
      if (uniqueRolls.length >= BTEB_MAX_BATCH_CHECK_ROLLS) break;
    }

    if (filter) {
      const id = buildBtebDatasetId(filter.exam, filter.semester, filter.regulation);
      const dataset = this.datasets.get(id);
      const results: BtebBatchRollMatch[] = uniqueRolls.map((roll) => {
        if (!dataset) return { roll, status: 'NOT_FOUND' };
        const encoded = dataset.entriesMap.get(roll);
        if (!encoded) return { roll, status: 'NOT_FOUND' };
        const entry = decodeCompactRollValue(roll, encoded, dataset.institutes);
        if (!entry) return { roll, status: 'NOT_FOUND' };
        return {
          roll,
          status: entry.status,
          entry,
          dataset: this.cloneSummary(dataset.summary),
          instituteSnapshot: this.buildInstituteSnapshot(dataset, encoded),
        };
      });
      return {
        mode: 'filtered',
        searchedSheetsCount: dataset ? 1 : 0,
        results,
        officialUrl: BTEB_OFFICIAL_RESULT_URL,
      };
    }

    // Auto mode across all sheets (picks latest/highest semester match per roll)
    const orderedDatasets = Array.from(this.datasets.values()).sort(
      (a, b) =>
        b.summary.semester - a.summary.semester ||
        b.summary.uploadedAt - a.summary.uploadedAt,
    );

    const results: BtebBatchRollMatch[] = uniqueRolls.map((roll) => {
      for (const dataset of orderedDatasets) {
        const encoded = dataset.entriesMap.get(roll);
        if (!encoded) continue;
        const entry = decodeCompactRollValue(roll, encoded, dataset.institutes);
        if (!entry) continue;
        return {
          roll,
          status: entry.status,
          entry,
          dataset: this.cloneSummary(dataset.summary),
          instituteSnapshot: this.buildInstituteSnapshot(dataset, encoded),
        };
      }
      return { roll, status: 'NOT_FOUND' };
    });

    return {
      mode: 'auto',
      searchedSheetsCount: orderedDatasets.length,
      results,
      officialUrl: BTEB_OFFICIAL_RESULT_URL,
    };
  }

  /**
   * Returns National Sheet Analytics (overall pass/referred ratio) plus searchable
   * Institute-Wise summary list for a published BTEB result sheet.
   * Strictly zero-PII: only aggregate counts and public institute code/name labels.
   */
  public getDatasetInstitutes(
    datasetId: string,
    rawQuery?: string,
  ): BtebSheetAnalyticsSummary | null {
    if (!isValidDatasetId(datasetId)) return null;
    const dataset = this.datasets.get(datasetId);
    if (!dataset) return null;

    if (!dataset.instituteStats && dataset.institutes.length > 0) {
      dataset.instituteStats = this.computeInstituteStats(
        dataset.entriesMap,
        dataset.institutes.length,
      );
    }

    const q = stripControlAndBidi(rawQuery ?? '', false)
      .trim()
      .toLowerCase()
      .slice(0, 80);

    const institutes: BtebInstituteSummaryItem[] = [];
    for (let idx = 0; idx < dataset.institutes.length; idx += 1) {
      const label = dataset.institutes[idx];
      const bucket = dataset.instituteStats?.get(idx);
      const passedCount = bucket?.passed ?? 0;
      const referredCount = bucket?.referred ?? 0;
      const totalRolls = passedCount + referredCount;
      if (totalRolls <= 0) continue;

      if (q && !label.toLowerCase().includes(q)) continue;

      const parsed = parseInstituteLabel(label);
      const instituteName = parsed.name ?? label;
      institutes.push({
        instituteIndex: idx,
        instituteCode: parsed.code,
        instituteName,
        label,
        totalRolls,
        passedCount,
        referredCount,
        passRatePct: Math.round((passedCount / totalRolls) * 1000) / 10,
      });
    }

    // Order by total students descending, then institute code/name ascending
    institutes.sort(
      (a, b) =>
        b.totalRolls - a.totalRolls ||
        (a.instituteCode ?? a.label).localeCompare(b.instituteCode ?? b.label),
    );

    const total = dataset.summary.totalRolls;
    const nationalPassRatePct =
      total > 0 ? Math.round((dataset.summary.passedCount / total) * 1000) / 10 : 0;
    const nationalReferredRatePct =
      total > 0 ? Math.round((dataset.summary.referredCount / total) * 1000) / 10 : 0;

    return {
      dataset: this.cloneSummary(dataset.summary),
      nationalPassRatePct,
      nationalReferredRatePct,
      instituteCount: dataset.instituteStats ? dataset.instituteStats.size : dataset.institutes.length,
      institutes,
    };
  }

  /**
   * Returns a strictly bounded page (max 100 rolls/page) of decoded roll entries
   * belonging to a specific institute inside a published BTEB sheet.
   */
  public getInstituteRollsPage(
    datasetId: string,
    instituteIndex: number,
    options?: {
      page?: number;
      pageSize?: number;
      status?: 'all' | 'PASSED' | 'REFERRED';
      rollQuery?: string;
    },
  ): BtebInstituteRollsPage | null {
    if (!isValidDatasetId(datasetId)) return null;
    const dataset = this.datasets.get(datasetId);
    if (!dataset) return null;
    if (
      !Number.isInteger(instituteIndex) ||
      instituteIndex < 0 ||
      instituteIndex >= dataset.institutes.length
    ) {
      return null;
    }

    if (!dataset.instituteStats) {
      dataset.instituteStats = this.computeInstituteStats(
        dataset.entriesMap,
        dataset.institutes.length,
      );
    }

    const bucket = dataset.instituteStats.get(instituteIndex);
    const passedCount = bucket?.passed ?? 0;
    const referredCount = bucket?.referred ?? 0;
    const totalRolls = passedCount + referredCount;
    const label = dataset.institutes[instituteIndex];
    const parsedInst = parseInstituteLabel(label);
    const instituteSummary: BtebInstituteSummaryItem = {
      instituteIndex,
      instituteCode: parsedInst.code,
      instituteName: parsedInst.name ?? label,
      label,
      totalRolls,
      passedCount,
      referredCount,
      passRatePct:
        totalRolls > 0 ? Math.round((passedCount / totalRolls) * 1000) / 10 : 0,
    };

    const statusFilter =
      options?.status === 'PASSED' || options?.status === 'REFERRED'
        ? options.status
        : 'all';
    const cleanRollQuery = normalizeBtebRollInput(options?.rollQuery ?? '');
    const pageSize = Math.max(
      1,
      Math.min(
        BTEB_MAX_INSTITUTE_PAGE_SIZE,
        Math.floor(Number(options?.pageSize) || 50),
      ),
    );
    const requestedPage = Math.max(1, Math.floor(Number(options?.page) || 1));

    const matchedRolls: Array<{ roll: string; encoded: string }> = [];
    const targetIdxStr = String(instituteIndex);

    for (const [roll, encoded] of dataset.entriesMap.entries()) {
      const parts = encoded.split('|');
      const kind = parts[0];
      const idxStr =
        kind === 'M' ? parts[3] : kind === 'P' || kind === 'R' ? parts[2] : undefined;
      if (idxStr !== targetIdxStr) continue;

      if (statusFilter === 'PASSED' && kind !== 'P' && kind !== 'M') continue;
      if (statusFilter === 'REFERRED' && kind !== 'R') continue;
      if (cleanRollQuery && !roll.includes(cleanRollQuery)) continue;

      matchedRolls.push({ roll, encoded });
    }

    matchedRolls.sort((a, b) => a.roll.localeCompare(b.roll));

    const totalMatchingRolls = matchedRolls.length;
    const totalPages = Math.max(1, Math.ceil(totalMatchingRolls / pageSize));
    const safePage = Math.min(requestedPage, totalPages);
    const startIdx = (safePage - 1) * pageSize;
    const pageSlice = matchedRolls.slice(startIdx, startIdx + pageSize);

    const entries: BtebRollEntry[] = [];
    for (const item of pageSlice) {
      const decoded = decodeCompactRollValue(
        item.roll,
        item.encoded,
        dataset.institutes,
      );
      if (decoded) entries.push(decoded);
    }

    return {
      dataset: this.cloneSummary(dataset.summary),
      institute: instituteSummary,
      page: safePage,
      pageSize,
      totalMatchingRolls,
      totalPages,
      entries,
    };
  }
}
