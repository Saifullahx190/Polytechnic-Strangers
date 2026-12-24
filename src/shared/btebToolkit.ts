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

export type TargetCgpaDifficulty =
  | 'none'
  | 'secured'
  | 'achievable'
  | 'stretch'
  | 'exceeds_max';

export interface TargetCgpaPlanResult {
  status:
    | 'empty'
    | 'invalid_target'
    | 'all_completed'
    | 'already_achieved'
    | 'achievable'
    | 'impossible';
  /** Clear user-facing goal tier: Achievable (<3.70), Stretch (3.70–4.00), or Exceeds 4.00 */
  difficulty: TargetCgpaDifficulty;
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
      difficulty: 'none',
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
      difficulty: 'none',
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
      difficulty: summary.projectedTotal >= targetCgpa ? 'secured' : 'exceeds_max',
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
      difficulty: 'secured',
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
      difficulty: 'exceeds_max',
      targetCgpa,
      requiredAvgGpa,
      maxPossibleFinalCgpa,
      remainingWeightPct: summary.remainingWeightPct,
      remainingSemestersCount,
    };
  }

  const clampedRequired = Math.min(4, requiredAvgGpa);
  return {
    status: 'achievable',
    difficulty: clampedRequired >= 3.7 ? 'stretch' : 'achievable',
    targetCgpa,
    requiredAvgGpa: clampedRequired,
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
 * (`/toolkit`, dedicated BTEB SEO routes, `?view=toolkit`, or `#toolkit`) so
 * students can bookmark/share any specific tool directly.
 */
export function isToolkitLocation(
  pathname: string,
  search: string,
  hash: string,
): boolean {
  const cleanPath = pathname.replace(/\/+$/, '').toLowerCase();
  if (
    cleanPath === '/toolkit' ||
    cleanPath === '/cgpa' ||
    cleanPath === '/bteb-result' ||
    cleanPath === '/latest-results' ||
    cleanPath === '/point-results' ||
    cleanPath === '/institute-results' ||
    cleanPath === '/gpa-calculator' ||
    cleanPath === '/cgpa-calculator' ||
    cleanPath === '/bteb-booklist' ||
    cleanPath === '/exam-routine' ||
    cleanPath === '/form-fillup-fee'
  ) {
    return true;
  }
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

// ============================================================================
// Offline DUET / Govt Job / Tech Career Readiness Compass
// ============================================================================

export type CareerTrackId = 'duet' | 'govt_job' | 'tech_industry';

export interface CareerCompassOption {
  id: string;
  labelEn: string;
  labelBn: string;
  weights: Record<CareerTrackId, number>;
  readinessBonus: number;
}

export interface CareerCompassQuestion {
  id: string;
  promptEn: string;
  promptBn: string;
  options: readonly CareerCompassOption[];
}

export const CAREER_COMPASS_QUESTIONS: readonly CareerCompassQuestion[] = [
  {
    id: 'q1_goal',
    promptEn: 'What excites you most after Diploma?',
    promptBn: 'ডিপ্লোমা শেষে কোন লক্ষ্যটি তোমাকে সবচেয়ে বেশি টানে?',
    options: [
      {
        id: 'bsc_duet',
        labelEn: 'B.Sc Engineering at DUET',
        labelBn: 'ডুয়েটে (DUET) বি.এসসি ইঞ্জিনিয়ারিং',
        weights: { duet: 4, govt_job: 1, tech_industry: 1 },
        readinessBonus: 14,
      },
      {
        id: 'sub_asst',
        labelEn: 'Govt Sub-Assistant Engineer (BPDB/PGCB/LGED)',
        labelBn: 'সরকারি উপ-সহকারী প্রকৌশলী (BPDB/PGCB/LGED)',
        weights: { duet: 1, govt_job: 4, tech_industry: 0 },
        readinessBonus: 14,
      },
      {
        id: 'software_field',
        labelEn: 'Software / Industry / Freelance Tech Job',
        labelBn: 'সফটওয়্যার / ইন্ডাস্ট্রি / টেক ক্যারিয়ার',
        weights: { duet: 0, govt_job: 1, tech_industry: 4 },
        readinessBonus: 14,
      },
    ],
  },
  {
    id: 'q2_math_physics',
    promptEn: 'How comfortable are you with Math, Physics & Chemistry?',
    promptBn: 'ম্যাথ, ফিজিক্স ও কেমিস্ট্রিতে তোমার দখল কেমন?',
    options: [
      {
        id: 'strong',
        labelEn: 'Strong — love solving problems',
        labelBn: 'খুব ভালো — ম্যাথ সলভ করতে ভালো লাগে',
        weights: { duet: 3, govt_job: 2, tech_industry: 1 },
        readinessBonus: 18,
      },
      {
        id: 'moderate',
        labelEn: 'Moderate — need structured revision',
        labelBn: 'মোটামুটি — নিয়মিত রিভিশন দরকার',
        weights: { duet: 2, govt_job: 3, tech_industry: 2 },
        readinessBonus: 12,
      },
      {
        id: 'practical',
        labelEn: 'Prefer hands-on labs, code or CAD over theory',
        labelBn: 'থিওরির চেয়ে প্র্যাকটিক্যাল ল্যাব/কোড/ক্যাড বেশি পছন্দ',
        weights: { duet: 0, govt_job: 1, tech_industry: 3 },
        readinessBonus: 15,
      },
    ],
  },
  {
    id: 'q3_cgpa',
    promptEn: 'Current or expected BTEB CGPA band?',
    promptBn: 'তোমার বর্তমান বা প্রত্যাশিত বিটিইবি সিজিপিএ কত?',
    options: [
      {
        id: 'high',
        labelEn: '3.50 – 4.00 (Clean record)',
        labelBn: '৩.৫০ – ৪.০০ (ক্লিন রেকর্ড)',
        weights: { duet: 3, govt_job: 2, tech_industry: 2 },
        readinessBonus: 18,
      },
      {
        id: 'mid',
        labelEn: '3.00 – 3.49 (Solid standing)',
        labelBn: '৩.০০ – ৩.৪৯ (ভালো অবস্থান)',
        weights: { duet: 2, govt_job: 3, tech_industry: 2 },
        readinessBonus: 14,
      },
      {
        id: 'recover',
        labelEn: 'Under 3.00 or clearing referred subjects',
        labelBn: '৩.০০ এর নিচে বা রেফার্ড ক্লিয়ার করছি',
        weights: { duet: 0, govt_job: 1, tech_industry: 3 },
        readinessBonus: 8,
      },
    ],
  },
  {
    id: 'q4_hours',
    promptEn: 'Daily focused self-study or skill practice hours?',
    promptBn: 'প্রতিদিন কত ঘণ্টা ফোকাসড পড়া বা স্কিল প্র্যাকটিস করতে পারো?',
    options: [
      {
        id: 'heavy',
        labelEn: '4+ hours/day (Exam warrior mode)',
        labelBn: '৪+ ঘণ্টা/দিন (সিরিয়াস প্রিপারেশন)',
        weights: { duet: 3, govt_job: 3, tech_industry: 2 },
        readinessBonus: 18,
      },
      {
        id: 'steady',
        labelEn: '2–3 hours/day consistently',
        labelBn: '২–৩ ঘণ্টা/দিন নিয়মিত',
        weights: { duet: 1, govt_job: 2, tech_industry: 3 },
        readinessBonus: 14,
      },
      {
        id: 'starter',
        labelEn: 'Under 1 hour — building the habit',
        labelBn: '১ ঘণ্টার কম — রুটিন গড়ছি',
        weights: { duet: 1, govt_job: 1, tech_industry: 2 },
        readinessBonus: 8,
      },
    ],
  },
  {
    id: 'q5_portfolio',
    promptEn: 'Have you built any GitHub project, circuit, CAD sheet, or lab portfolio?',
    promptBn: 'তোমার কি GitHub প্রজেক্ট, সার্কিট, AutoCAD বা ল্যাব পোর্টফোলিও আছে?',
    options: [
      {
        id: 'yes_built',
        labelEn: 'Yes — 2+ real projects ready',
        labelBn: 'হ্যাঁ — ২+ বাস্তব প্রজেক্ট আছে',
        weights: { duet: 1, govt_job: 1, tech_industry: 4 },
        readinessBonus: 16,
      },
      {
        id: 'in_progress',
        labelEn: 'Working on my first one now',
        labelBn: 'প্রথম প্রজেক্ট বানাচ্ছি',
        weights: { duet: 2, govt_job: 2, tech_industry: 2 },
        readinessBonus: 12,
      },
      {
        id: 'not_yet',
        labelEn: 'Not yet — focused on written exams',
        labelBn: 'এখনো না — লিখিত পরীক্ষায় ফোকাস',
        weights: { duet: 3, govt_job: 3, tech_industry: 0 },
        readinessBonus: 10,
      },
    ],
  },
  {
    id: 'q6_timeline',
    promptEn: 'When do you want your first career milestone?',
    promptBn: 'কতদিনের মধ্যে প্রথম ক্যারিয়ার মাইলস্টোন ছুঁতে চাও?',
    options: [
      {
        id: 'two_years',
        labelEn: 'Willing to invest 1–2 years in DUET admission',
        labelBn: 'ডুয়েট ভর্তির জন্য ১–২ বছর সময় দিতে প্রস্তুত',
        weights: { duet: 4, govt_job: 1, tech_industry: 0 },
        readinessBonus: 16,
      },
      {
        id: 'one_year',
        labelEn: '6–12 months targeting Govt SAE circulars',
        labelBn: '৬–১২ মাসে সরকারি SAE নিয়োগ টার্গেট',
        weights: { duet: 1, govt_job: 4, tech_industry: 1 },
        readinessBonus: 16,
      },
      {
        id: 'immediate',
        labelEn: 'Right after 8th-sem industrial attachment',
        labelBn: '৮ম সেমিস্টার অ্যাটাচমেন্টের পরই জব/কাজ',
        weights: { duet: 0, govt_job: 1, tech_industry: 4 },
        readinessBonus: 16,
      },
    ],
  },
] as const;

export interface CareerMilestoneItem {
  id: string;
  labelEn: string;
  labelBn: string;
}

export interface CareerCompassResult {
  recommendedTrack: CareerTrackId;
  trackTitleEn: string;
  trackTitleBn: string;
  summaryEn: string;
  summaryBn: string;
  readinessPct: number;
  answeredCount: number;
  scores: Record<CareerTrackId, number>;
  milestones: readonly CareerMilestoneItem[];
}

const TRACK_DETAILS: Record<
  CareerTrackId,
  {
    titleEn: string;
    titleBn: string;
    summaryEn: string;
    summaryBn: string;
    milestones: readonly CareerMilestoneItem[];
  }
> = {
  duet: {
    titleEn: 'DUET B.Sc Admission Track',
    titleBn: 'ডুয়েট (DUET) বি.এসসি ভর্তি ট্র্যাক',
    summaryEn: 'Prioritize HSC-level Math, Physics, Chemistry + core department theory and past 10-year DUET question banks.',
    summaryBn: 'উচ্চমাধ্যমিক ম্যাথ, ফিজিক্স, কেমিস্ট্রি + ডিপার্টমেন্টাল থিওরি এবং বিগত ১০ বছরের ডুয়েট প্রশ্নব্যাংকে ফোকাস করো।',
    milestones: [
      { id: 'duet_m1', labelEn: 'Keep BTEB CGPA >= 3.25 with zero pending referred subjects', labelBn: 'রেফার্ড মুক্ত থেকে BTEB CGPA >= ৩.২৫ ধরে রাখো' },
      { id: 'duet_m2', labelEn: 'Complete Non-Dept Math, Physics & Chemistry fundamentals', labelBn: 'নন-ডিপার্টমেন্ট ম্যাথ, ফিজিক্স ও কেমিস্ট্রি বেসিক শেষ করো' },
      { id: 'duet_m3', labelEn: 'Solve last 10 years DUET admission question bank timed', labelBn: 'বিগত ১০ বছরের ডুয়েট প্রশ্নব্যাংক সময় ধরে সলভ করো' },
      { id: 'duet_m4', labelEn: 'Master 5 core department subjects from 4th–7th semester', labelBn: '৪র্থ–৭ম সেমিস্টারের ৫টি কোর ডিপার্টমেন্ট বিষয় আয়ত্ত করো' },
      { id: 'duet_m5', labelEn: 'Take weekly 2-hour mock written tests in Gazipur style', labelBn: 'প্রতি সপ্তাহে ২ ঘণ্টার লিখিত মডেল টেস্ট দাও' },
    ],
  },
  govt_job: {
    titleEn: 'Govt Sub-Assistant Engineer (SAE) Track',
    titleBn: 'সরকারি উপ-সহকারী প্রকৌশলী (SAE) ট্র্যাক',
    summaryEn: 'Focus on BPDB, PGCB, DESCO, LGED, BWDB & PSC written + MCQ patterns alongside Bangla, English & GK.',
    summaryBn: 'BPDB, PGCB, DESCO, LGED, BWDB ও PSC পরীক্ষার প্যাটার্ন অনুযায়ী ডিপার্টমেন্টাল + বাংলা, ইংরেজি ও সাধারণ জ্ঞান প্রস্তুত করো।',
    milestones: [
      { id: 'govt_m1', labelEn: 'Build a formula notebook for core department MCQ & written math', labelBn: 'কোর ডিপার্টমেন্টাল সূত্র ও শর্ট ম্যাথের নোটবুক বানাও' },
      { id: 'govt_m2', labelEn: 'Finish BUET / MIST / BPSC recent SAE job solution sets', labelBn: 'BUET / MIST / BPSC এর সাম্প্রতিক SAE প্রশ্ন সমাধান করো' },
      { id: 'govt_m3', labelEn: 'Practice 45 mins daily Bangla, English Grammar & Bangladesh Affairs', labelBn: 'প্রতিদিন ৪৫ মিনিট বাংলা, ইংরেজি ও সাধারণ জ্ঞান পড়ো' },
      { id: 'govt_m4', labelEn: 'Prepare attested BTEB transcript, NID & digital photo folder', labelBn: 'ট্রান্সক্রিপ্ট, এনআইডি ও ছবি ডিজিটাল ফোল্ডারে রেডি রাখো' },
      { id: 'govt_m5', labelEn: 'Track weekly Teletalk & BTEB/Ministry job circulars', labelBn: 'সাপ্তাহিক টেলিটক ও মন্ত্রণালয়ের সার্কুলার চেক করো' },
    ],
  },
  tech_industry: {
    titleEn: 'Tech, Software & Engineering Industry Track',
    titleBn: 'টেক, সফটওয়্যার ও ইন্ডাস্ট্রি ক্যারিয়ার ট্র্যাক',
    summaryEn: 'Ship real portfolio projects, sharpen practical CAD/PLC/Coding skills, and leverage 8th-sem industrial attachment.',
    summaryBn: 'বাস্তব পোর্টফোলিও প্রজেক্ট তৈরি করো, CAD/PLC/কোডিং স্কিল ধারালো করো এবং ৮ম সেমিস্টার অ্যাটাচমেন্টকে চাকরির সিঁড়ি বানাও।',
    milestones: [
      { id: 'tech_m1', labelEn: 'Ship 3 clean portfolio projects (GitHub / CAD / PLC / Circuit)', labelBn: '৩টি পূর্ণাঙ্গ পোর্টফোলিও প্রজেক্ট তৈরি ও পাবলিশ করো' },
      { id: 'tech_m2', labelEn: 'Build a crisp 1-page ATS engineering resume & LinkedIn profile', labelBn: '১-পাতার ক্লিন ইঞ্জিনিয়ারিং সিভি ও LinkedIn প্রোফাইল বানাও' },
      { id: 'tech_m3', labelEn: 'Choose a top industrial attachment firm in 8th semester', labelBn: '৮ম সেমিস্টারে ভালো ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট ফার্ম বাছাই করো' },
      { id: 'tech_m4', labelEn: 'Practice weekly technical viva & live debugging / troubleshooting', labelBn: 'সাপ্তাহিক টেকনিক্যাল ভাইভা ও প্রবলেম সলভিং প্র্যাকটিস করো' },
      { id: 'tech_m5', labelEn: 'Apply to 10 internships/junior roles with tailored project demos', labelBn: 'প্রজেক্ট ডেমোসহ ১০টি ইন্টার্নশিপ বা জুনিয়র রোলে আবেদন করো' },
    ],
  },
};

export function evaluateCareerCompass(
  answers: Readonly<Record<string, string>>,
): CareerCompassResult {
  const scores: Record<CareerTrackId, number> = {
    duet: 0,
    govt_job: 0,
    tech_industry: 0,
  };
  let readinessRaw = 0;
  let answeredCount = 0;

  for (const q of CAREER_COMPASS_QUESTIONS) {
    const selectedId = answers[q.id];
    if (!selectedId) continue;
    const option = q.options.find((opt) => opt.id === selectedId);
    if (!option) continue;
    answeredCount += 1;
    scores.duet += option.weights.duet;
    scores.govt_job += option.weights.govt_job;
    scores.tech_industry += option.weights.tech_industry;
    readinessRaw += option.readinessBonus;
  }

  // Deterministic tie-breaker order: duet -> govt_job -> tech_industry
  const orderedTracks: CareerTrackId[] = ['duet', 'govt_job', 'tech_industry'];
  orderedTracks.sort((a, b) => scores[b] - scores[a]);
  const recommendedTrack = orderedTracks[0];
  const detail = TRACK_DETAILS[recommendedTrack];

  const readinessPct =
    answeredCount === 0
      ? 0
      : Math.max(25, Math.min(100, Math.round(readinessRaw)));

  return {
    recommendedTrack,
    trackTitleEn: detail.titleEn,
    trackTitleBn: detail.titleBn,
    summaryEn: detail.summaryEn,
    summaryBn: detail.summaryBn,
    readinessPct,
    answeredCount,
    scores,
    milestones: detail.milestones,
  };
}

