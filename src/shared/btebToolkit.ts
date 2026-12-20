import type { Department, Shift } from './constants.ts';
import { ANY_INSTITUTE } from './institutes.ts';
import { stripControlAndBidi } from './validation.ts';

export type ProbidhanYear = '2022' | '2016';

export const PROBIDHAN_WEIGHTS: Record<ProbidhanYear, readonly number[]> = {
  // Official BTEB Diploma in Engineering Probidhan 2022 (Total = 100%)
  '2022': [5, 5, 10, 10, 20, 20, 20, 10],
  // Official BTEB Diploma in Engineering Probidhan 2016 (Total = 100%)
  '2016': [5, 5, 5, 10, 15, 20, 25, 15],
} as const;

export const SEMESTER_ORDINALS_EN = [
  '1st',
  '2nd',
  '3rd',
  '4th',
  '5th',
  '6th',
  '7th',
  '8th',
] as const;

export const SEMESTER_ORDINALS_BN = [
  '১ম',
  '২য়',
  '৩য়',
  '৪র্থ',
  '৫ম',
  '৬ষ্ঠ',
  '৭ম',
  '৮ম',
] as const;

export type SemesterNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export const SEMESTER_NUMBERS: readonly SemesterNumber[] = [
  1, 2, 3, 4, 5, 6, 7, 8,
];

export interface BtebGradeInfo {
  letter: string;
  remarkEn: string;
  remarkBn: string;
  tier: 'excellent' | 'good' | 'average' | 'risk' | 'none';
}

export function getBtebLetterGrade(cgpa: number | null): BtebGradeInfo {
  if (cgpa === null || !Number.isFinite(cgpa)) {
    return {
      letter: '—',
      remarkEn: 'Enter semester GPAs',
      remarkBn: 'সেমিস্টার GPA লিখুন',
      tier: 'none',
    };
  }
  const rounded = Math.round(cgpa * 100) / 100;
  if (rounded >= 4.0) {
    return {
      letter: 'A+',
      remarkEn: 'Outstanding (80%+)',
      remarkBn: 'অসাধারণ ফলাফল (৮০%+)',
      tier: 'excellent',
    };
  }
  if (rounded >= 3.75) {
    return {
      letter: 'A',
      remarkEn: 'Excellent (75%–79%)',
      remarkBn: 'চমৎকার ফলাফল (৭৫%–৭৯%)',
      tier: 'excellent',
    };
  }
  if (rounded >= 3.5) {
    return {
      letter: 'A-',
      remarkEn: 'Very Good (70%–74%)',
      remarkBn: 'খুব ভালো ফলাফল (৭০%–৭৪%)',
      tier: 'excellent',
    };
  }
  if (rounded >= 3.25) {
    return {
      letter: 'B+',
      remarkEn: 'Good Standing (65%–69%)',
      remarkBn: 'ভালো ফলাফল (৬৫%–৬৯%)',
      tier: 'good',
    };
  }
  if (rounded >= 3.0) {
    return {
      letter: 'B',
      remarkEn: 'Satisfactory (60%–64%)',
      remarkBn: 'সন্তোষজনক (৬০%–৬৪%)',
      tier: 'good',
    };
  }
  if (rounded >= 2.75) {
    return {
      letter: 'B-',
      remarkEn: 'Above Average (55%–59%)',
      remarkBn: 'মোটামুটি ভালো (৫৫%–৫৯%)',
      tier: 'average',
    };
  }
  if (rounded >= 2.5) {
    return {
      letter: 'C+',
      remarkEn: 'Average (50%–54%)',
      remarkBn: 'গড় ফলাফল (৫০%–৫৪%)',
      tier: 'average',
    };
  }
  if (rounded >= 2.25) {
    return {
      letter: 'C',
      remarkEn: 'Below Average (45%–49%)',
      remarkBn: 'গড়ের নিচে (৪৫%–৪৯%)',
      tier: 'average',
    };
  }
  if (rounded >= 2.0) {
    return {
      letter: 'D',
      remarkEn: 'Pass Grade (40%–44%)',
      remarkBn: 'পাস গ্রেড (৪০%–৪৪%)',
      tier: 'risk',
    };
  }
  return {
    letter: 'F',
    remarkEn: 'Referred / Below 2.00',
    remarkBn: 'রেফার্ড / ২.০০ এর নিচে',
    tier: 'risk',
  };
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

export function normalizeDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => BENGALI_DIGITS[ch] ?? ch);
}

export type ParsedGpaResult =
  | { status: 'empty'; value: null }
  | { status: 'valid'; value: number }
  | { status: 'invalid'; value: null; reason: 'format' | 'range' };

/**
 * Strictly validates a BTEB semester GPA or Target CGPA string (`0.00` – `4.00`).
 * Supports Bengali digits gracefully while rejecting negative, > 4.00, or malformed text.
 */
export function parseGpaInput(raw: string): ParsedGpaResult {
  const normalized = normalizeDigits(raw).trim();
  if (normalized === '') {
    return { status: 'empty', value: null };
  }
  if (!/^\d+(?:\.\d{0,3})?$/.test(normalized) && !/^\.\d{1,3}$/.test(normalized)) {
    return { status: 'invalid', value: null, reason: 'format' };
  }
  const num = Number.parseFloat(normalized);
  if (!Number.isFinite(num) || num < 0 || num > 4) {
    return { status: 'invalid', value: null, reason: 'range' };
  }
  return { status: 'valid', value: Math.round(num * 1000) / 1000 };
}

export interface SemesterCalculationRow {
  semester: SemesterNumber;
  weightPct: number;
  rawInput: string;
  status: 'empty' | 'valid' | 'invalid';
  gpa: number | null;
  /** Weighted contribution toward the final 4.00 CGPA (e.g., 3.80 * 20% = 0.76) */
  contribution: number;
  /** Max possible contribution of this semester (4.00 * weight%) */
  maxContribution: number;
  /** Fill percentage (0–100) for visual progress bar */
  fillPct: number;
}

export interface BtebCgpaSummary {
  probidhan: ProbidhanYear;
  rows: SemesterCalculationRow[];
  completedCount: number;
  invalidCount: number;
  completedWeightPct: number;
  remainingWeightPct: number;
  /** Normalized cumulative CGPA across completed semesters (weightedAvg) */
  currentCgpa: number | null;
  /** Full 8-semester earned weighted total out of 4.00 */
  projectedTotal: number;
  grade: BtebGradeInfo;
}

export function calculateBtebCgpa(
  probidhan: ProbidhanYear,
  inputs: readonly string[],
): BtebCgpaSummary {
  const weights = PROBIDHAN_WEIGHTS[probidhan];
  let completedCount = 0;
  let invalidCount = 0;
  let completedWeightPct = 0;
  let weightedSum = 0;

  const rows: SemesterCalculationRow[] = SEMESTER_NUMBERS.map((semester, idx) => {
    const weightPct = weights[idx];
    const rawInput = inputs[idx] ?? '';
    const parsed = parseGpaInput(rawInput);
    const maxContribution = (4 * weightPct) / 100;

    if (parsed.status === 'valid') {
      completedCount += 1;
      completedWeightPct += weightPct;
      const contribution = (parsed.value * weightPct) / 100;
      weightedSum += contribution;
      return {
        semester,
        weightPct,
        rawInput,
        status: 'valid',
        gpa: parsed.value,
        contribution,
        maxContribution,
        fillPct: Math.min(100, Math.max(0, (parsed.value / 4) * 100)),
      };
    }

    if (parsed.status === 'invalid') {
      invalidCount += 1;
    }

    return {
      semester,
      weightPct,
      rawInput,
      status: parsed.status,
      gpa: null,
      contribution: 0,
      maxContribution,
      fillPct: 0,
    };
  });

  const remainingWeightPct = Math.max(0, 100 - completedWeightPct);
  const currentCgpa =
    completedWeightPct > 0
      ? Math.min(4, Math.max(0, weightedSum / (completedWeightPct / 100)))
      : null;

  return {
    probidhan,
    rows,
    completedCount,
    invalidCount,
    completedWeightPct,
    remainingWeightPct,
    currentCgpa,
    projectedTotal: Math.min(4, Math.max(0, weightedSum)),
    grade: getBtebLetterGrade(currentCgpa),
  };
}

export interface TargetCgpaPlanResult {
  status:
    | 'empty'
    | 'invalid_target'
    | 'all_completed'
    | 'already_achieved'
    | 'achievable'
    | 'impossible';
  targetCgpa: number | null;
  requiredAvgGpa: number | null;
  maxPossibleFinalCgpa: number;
  remainingWeightPct: number;
  remainingSemestersCount: number;
}

export function calculateTargetCgpaPlan(
  summary: BtebCgpaSummary,
  targetRaw: string,
): TargetCgpaPlanResult {
  const remainingSemestersCount = 8 - summary.completedCount;
  const maxPossibleFinalCgpa = Math.min(
    4,
    summary.projectedTotal + (4 * summary.remainingWeightPct) / 100,
  );

  const parsed = parseGpaInput(targetRaw);
  if (parsed.status === 'empty') {
    return {
      status: 'empty',
      targetCgpa: null,
      requiredAvgGpa: null,
      maxPossibleFinalCgpa,
      remainingWeightPct: summary.remainingWeightPct,
      remainingSemestersCount,
    };
  }
  if (parsed.status === 'invalid') {
    return {
      status: 'invalid_target',
      targetCgpa: null,
      requiredAvgGpa: null,
      maxPossibleFinalCgpa,
      remainingWeightPct: summary.remainingWeightPct,
      remainingSemestersCount,
    };
  }

  const targetCgpa = parsed.value;
  if (summary.remainingWeightPct <= 0) {
    return {
      status: 'all_completed',
      targetCgpa,
      requiredAvgGpa: null,
      maxPossibleFinalCgpa,
      remainingWeightPct: 0,
      remainingSemestersCount: 0,
    };
  }

  const neededContribution = targetCgpa - summary.projectedTotal;
  const requiredAvgGpa = neededContribution / (summary.remainingWeightPct / 100);

  if (requiredAvgGpa <= 0) {
    return {
      status: 'already_achieved',
      targetCgpa,
      requiredAvgGpa: 0,
      maxPossibleFinalCgpa,
      remainingWeightPct: summary.remainingWeightPct,
      remainingSemestersCount,
    };
  }

  // Tiny floating-point epsilon so exact 4.00 stays achievable
  if (requiredAvgGpa > 4.0005) {
    return {
      status: 'impossible',
      targetCgpa,
      requiredAvgGpa,
      maxPossibleFinalCgpa,
      remainingWeightPct: summary.remainingWeightPct,
      remainingSemestersCount,
    };
  }

  return {
    status: 'achievable',
    targetCgpa,
    requiredAvgGpa: Math.min(4, requiredAvgGpa),
    maxPossibleFinalCgpa,
    remainingWeightPct: summary.remainingWeightPct,
    remainingSemestersCount,
  };
}

// ============================================================================
// Viral "Polytechnic Identity Flex Card" Models & Safety Filter
// ============================================================================

export interface FlexMottoOption {
  id: string;
  labelEn: string;
  labelBn: string;
  badgeCode: string;
}

export const FLEX_MOTTOS: readonly FlexMottoOption[] = [
  {
    id: 'lab_survivor',
    labelEn: 'Lab Report Survivor',
    labelBn: 'ল্যাব রিপোর্ট সারভাইভার',
    badgeCode: 'LAB-01',
  },
  {
    id: 'duet_loading',
    labelEn: 'DUET Loading...',
    labelBn: 'ডুয়েট লোডিং...',
    badgeCode: 'DUET-26',
  },
  {
    id: 'second_shift_owl',
    labelEn: '2nd Shift Night Owl',
    labelBn: '২য় শিফট নাইট আউল',
    badgeCode: 'SHF-02',
  },
  {
    id: 'cst_bug_fixer',
    labelEn: 'CST Bug Fixer',
    labelBn: 'সিএসটি বাগ ফিক্সার',
    badgeCode: 'DEV-404',
  },
  {
    id: 'tong_legend',
    labelEn: 'Tong Adda Legend',
    labelBn: 'টং আড্ডা লিজেন্ড',
    badgeCode: 'CHA-99',
  },
  {
    id: 'workshop_warrior',
    labelEn: 'Workshop Warrior',
    labelBn: 'ওয়ার্কশপ ওয়ারিয়র',
    badgeCode: 'ENG-08',
  },
  {
    id: 'backbencher_ceo',
    labelEn: 'Backbencher Engineer',
    labelBn: 'ব্যাকবেঞ্চার ইঞ্জিনিয়ার',
    badgeCode: 'BTEB-PRO',
  },
] as const;

export interface PolyFlexCardConfig {
  institute: string;
  department: Department;
  shift: Shift;
  semester: SemesterNumber;
  mottoId: string;
  codename: string;
}

export const DEFAULT_FLEX_CONFIG: PolyFlexCardConfig = {
  institute: ANY_INSTITUTE,
  department: 'CST / Computer',
  shift: '1st Shift',
  semester: 5,
  mottoId: 'duet_loading',
  codename: 'Engineer #404',
};

const CODENAME_URL_PATTERN =
  /(?:https?:\/\/|www\.|[a-z0-9-]+\.(?:com|net|org|bd|io|me|gg|xyz|co|info|ly|link|t\.me)\b|@[a-z0-9._-]{2,}|fb\.com|facebook|instagram|whatsapp|telegram|imo\b|snapchat|tiktok|bkash|nagad)/i;

const CODENAME_SLUR_PATTERN =
  /\b(?:f+u+c+k+\w*|b+i+t+c+h+\w*|s+l+u+t+\w*|w+h+o+r+e+\w*|p+o+r+n+\w*|n+u+d+e+s?|s+e+x+\w*|h+o+r+n+y+|b+o+o+b+s?|d+i+c+k+\w*|p+u+s+s+y+|c+u+n+t+|m+a+g+i+|k+h+a+n+k+i+|m+a+d+a+r+c+h+o+[dt]+|b+o+k+a+c+h+o+d+a+|b+a+i+n+c+h+o+d+|c+h+u+d+\w*|c+h+o+d+\w*|b+e+s+h+y?a+|r+a+n+d+i+|h+a+r+a+m+i+|p+a+i+d\s*(?:sex|fun|chat|vc|call))\b|মাগী|খানকি|মাদারচোদ|চোদা|চুদ|বেশ্যা|ন্যাংটা|সেক্স/i;

export type CodenameValidationResult =
  | { ok: true; cleaned: string }
  | {
      ok: false;
      reason: 'empty' | 'length' | 'phone' | 'link' | 'blocked';
      errorEn: string;
      errorBn: string;
    };

/**
 * Strictly filters anonymous codenames on the Flex Card against phone numbers,
 * social links/@handles, obfuscated contact info, and abusive/explicit slurs.
 */
export function validateFlexCodename(raw: string): CodenameValidationResult {
  const cleaned = stripControlAndBidi(raw, false).replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return {
      ok: false,
      reason: 'empty',
      errorEn: 'Enter a short anonymous codename (e.g. Engineer #404).',
      errorBn: 'একটি অ্যানোনিমাস কোডনেম লিখুন (যেমন: Engineer #404)।',
    };
  }
  if (cleaned.length < 2 || cleaned.length > 26) {
    return {
      ok: false,
      reason: 'length',
      errorEn: 'Codename must be 2 to 26 characters.',
      errorBn: 'কোডনেম ২ থেকে ২৬ অক্ষরের মধ্যে হতে হবে।',
    };
  }

  // Block phone numbers (7+ digits total or BD 01X prefix with separators)
  const digitsOnly = normalizeDigits(cleaned).replace(/\D/g, '');
  if (digitsOnly.length >= 7 || /01[3-9]\d{4,}/.test(digitsOnly)) {
    return {
      ok: false,
      reason: 'phone',
      errorEn: 'Phone numbers or long digit strings are not allowed on cards.',
      errorBn: 'কার্ডে ফোন নম্বর বা দীর্ঘ সংখ্যা দেওয়া নিষিদ্ধ।',
    };
  }

  if (CODENAME_URL_PATTERN.test(cleaned)) {
    return {
      ok: false,
      reason: 'link',
      errorEn: 'Links, @handles, and social contacts are not allowed.',
      errorBn: 'লিংক, @হ্যান্ডেল বা সোশ্যাল আইডি দেওয়া নিষিদ্ধ।',
    };
  }

  // Collapse obfuscation separators like "s.e.x" or "s*x" before checking slurs
  const deobfuscated = cleaned
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/3/g, 'e')
    .replace(/[1!]/g, 'i')
    .replace(/0/g, 'o')
    .replace(/\$/g, 's')
    .replace(/[._*\-]+/g, '');

  if (
    CODENAME_SLUR_PATTERN.test(cleaned) ||
    CODENAME_SLUR_PATTERN.test(deobfuscated)
  ) {
    return {
      ok: false,
      reason: 'blocked',
      errorEn: 'Please keep your codename respectful and clean.',
      errorBn: 'দয়া করে শালীন ও পরিচ্ছন্ন কোডনেম ব্যবহার করুন।',
    };
  }

  return { ok: true, cleaned };
}

/**
 * Checks whether the current browser URL directly targets the BTEB Student Toolkit
 * (`/toolkit`, `?view=toolkit`, or `#toolkit`) so students can bookmark/share it.
 */
export function isToolkitLocation(
  pathname: string,
  search: string,
  hash: string,
): boolean {
  const cleanPath = pathname.replace(/\/+$/, '').toLowerCase();
  if (cleanPath === '/toolkit' || cleanPath === '/cgpa') return true;
  try {
    const params = new URLSearchParams(search);
    const view = (params.get('view') ?? '').trim().toLowerCase();
    if (view === 'toolkit' || view === 'cgpa' || view === 'flex') return true;
  } catch {
    // Ignore malformed query strings
  }
  const cleanHash = hash.replace(/^#/, '').trim().toLowerCase();
  return cleanHash === 'toolkit' || cleanHash === 'cgpa' || cleanHash === 'flex';
}
