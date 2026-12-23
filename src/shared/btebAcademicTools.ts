/**
 * BTEB Academic Productivity Engines:
 * 1. Custom Exam Routine Builder (Probidhan 2022 Auto-Fill + Custom Referred Subjects)
 * 2. BTEB Form Fill-up Fee Estimator (Regular & Irregular/Referred Breakdown in BDT)
 *
 * Pure, Node ESM-safe module with explicit `.ts` imports.
 */

import {
  BTEB_PROBIDHAN_2022_BOOKLIST,
  BOOKLIST_DEPARTMENTS,
  type BooklistDeptId,
} from './btebBooklist.ts';
import { stripControlAndBidi } from './validation.ts';

// ============================================================================
// 1. Custom Exam Routine Builder
// ============================================================================

export type ExamShiftId = 'morning' | 'afternoon';

export interface CustomRoutineEntry {
  id: string;
  code: string;
  subject: string;
  /** ISO YYYY-MM-DD date string or empty if not scheduled yet */
  examDate: string;
  shift: ExamShiftId;
  isReferred?: boolean;
}

export interface CustomExamRoutineData {
  title: string;
  department: BooklistDeptId;
  semester: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  entries: CustomRoutineEntry[];
  updatedAt: number;
}

export const MAX_CUSTOM_ROUTINE_ENTRIES = 16;

export const EXAM_SHIFT_META: Readonly<
  Record<
    ExamShiftId,
    { labelEn: string; labelBn: string; timeEn: string; timeBn: string }
  >
> = {
  morning: {
    labelEn: 'Morning (10:00 AM)',
    labelBn: 'সকাল (১০:০০ AM)',
    timeEn: '10:00 AM',
    timeBn: 'সকাল ১০:০০',
  },
  afternoon: {
    labelEn: 'Afternoon (2:00 PM)',
    labelBn: 'দুপুর (২:০০ PM)',
    timeEn: '2:00 PM',
    timeBn: 'দুপুর ২:০০',
  },
} as const;

export const DEFAULT_CUSTOM_EXAM_ROUTINE: CustomExamRoutineData = {
  title: 'My BTEB Semester Exam Routine',
  department: 'cst',
  semester: 5,
  entries: [],
  updatedAt: 0,
};

const VALID_DEPT_SET = new Set<string>(BOOKLIST_DEPARTMENTS.map((d) => d.id));
const VALID_ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function sanitizeRoutineDate(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!VALID_ISO_DATE_RE.test(trimmed)) return '';
  const ts = Date.parse(`${trimmed}T00:00:00Z`);
  if (!Number.isFinite(ts)) return '';
  return trimmed;
}

export function sanitizeCustomRoutineEntries(
  raw: unknown,
): CustomRoutineEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomRoutineEntry[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < raw.length; i += 1) {
    if (out.length >= MAX_CUSTOM_ROUTINE_ENTRIES) break;
    const item = raw[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Partial<CustomRoutineEntry>;

    const code = stripControlAndBidi(
      typeof obj.code === 'string' ? obj.code : '',
      false,
    )
      .replace(/[^0-9A-Za-z\-() ]/g, '')
      .trim()
      .slice(0, 16);

    const subject = stripControlAndBidi(
      typeof obj.subject === 'string' ? obj.subject : '',
      false,
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 72);

    if (!subject && !code) continue;

    const rawId =
      typeof obj.id === 'string' && /^[a-zA-Z0-9_-]{3,40}$/.test(obj.id)
        ? obj.id
        : `rtn_${i}_${code || 'sub'}`;
    const id = seenIds.has(rawId) ? `${rawId}_${out.length}` : rawId;
    seenIds.add(id);

    out.push({
      id,
      code: code || '—',
      subject: subject || `Subject ${code}`,
      examDate: sanitizeRoutineDate(obj.examDate),
      shift: obj.shift === 'afternoon' ? 'afternoon' : 'morning',
      isReferred: obj.isReferred === true,
    });
  }

  return out;
}

export function sanitizeCustomExamRoutineData(
  raw: unknown,
): CustomExamRoutineData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_CUSTOM_EXAM_ROUTINE, entries: [] };
  }
  const obj = raw as Partial<CustomExamRoutineData>;
  const title =
    stripControlAndBidi(typeof obj.title === 'string' ? obj.title : '', false)
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 70) || DEFAULT_CUSTOM_EXAM_ROUTINE.title;

  const department: BooklistDeptId =
    typeof obj.department === 'string' && VALID_DEPT_SET.has(obj.department)
      ? (obj.department as BooklistDeptId)
      : 'cst';

  const semNum =
    typeof obj.semester === 'number' &&
    Number.isInteger(obj.semester) &&
    obj.semester >= 1 &&
    obj.semester <= 8
      ? (obj.semester as CustomExamRoutineData['semester'])
      : 5;

  return {
    title,
    department,
    semester: semNum,
    entries: sanitizeCustomRoutineEntries(obj.entries),
    updatedAt:
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
        ? obj.updatedAt
        : 0,
  };
}

/**
 * Sorts exam routine rows chronologically (dated exams ascending, Morning before
 * Afternoon on the same day, undated items at the bottom ordered by subject code).
 */
export function sortRoutineEntriesChronologically(
  entries: readonly CustomRoutineEntry[],
): CustomRoutineEntry[] {
  return [...entries].sort((a, b) => {
    const aHasDate = Boolean(a.examDate);
    const bHasDate = Boolean(b.examDate);
    if (aHasDate && !bHasDate) return -1;
    if (!aHasDate && bHasDate) return 1;
    if (aHasDate && bHasDate && a.examDate !== b.examDate) {
      return a.examDate.localeCompare(b.examDate);
    }
    if (a.shift !== b.shift) {
      return a.shift === 'morning' ? -1 : 1;
    }
    return a.code.localeCompare(b.code);
  });
}

/**
 * Auto-populates Theory & Theory+Practical subjects from the Probidhan 2022
 * booklist for a chosen Department + Semester so students only pick exam dates.
 */
export function buildPresetRoutineFromBooklist(
  department: BooklistDeptId,
  semester: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8,
  defaultShift: ExamShiftId = 'morning',
): CustomRoutineEntry[] {
  const subjects = BTEB_PROBIDHAN_2022_BOOKLIST.filter(
    (b) =>
      b.department === department &&
      b.semester === semester &&
      b.type !== 'Practical',
  );

  // If a semester (e.g., 8th) has only Practical/Project items, include them gracefully
  const source =
    subjects.length > 0
      ? subjects
      : BTEB_PROBIDHAN_2022_BOOKLIST.filter(
          (b) => b.department === department && b.semester === semester,
        );

  return source.slice(0, MAX_CUSTOM_ROUTINE_ENTRIES).map((book, idx) => ({
    id: `preset_${department}_${semester}_${book.code}_${idx}`,
    code: book.code,
    subject: book.titleEn,
    examDate: '',
    shift: defaultShift,
    isReferred: false,
  }));
}

// ============================================================================
// 2. BTEB Form Fill-up Fee Estimator (Transparent Student Utility)
// ============================================================================

export type FormFillupMode = 'regular' | 'referred';
export type FormFillupSemesterTier = 'sem_1_3' | 'sem_4_7' | 'sem_8';

export interface FormFillupFeeInput {
  mode: FormFillupMode;
  semesterTier: FormFillupSemesterTier;
  /** Applicable when mode === 'referred' (clamped 1..8) */
  referredSubjectCount: number;
  includeCenterFee: boolean;
  /** Optional institute/center miscellaneous fee override in BDT (clamped 0..5000) */
  customCenterFeeBdt?: number;
  includeLateFee: boolean;
}

export interface FormFillupFeeLineItem {
  id: string;
  labelEn: string;
  labelBn: string;
  amountBdt: number;
}

export interface FormFillupFeeBreakdown {
  mode: FormFillupMode;
  semesterTier: FormFillupSemesterTier;
  referredSubjectCount: number;
  items: FormFillupFeeLineItem[];
  boardSubtotalBdt: number;
  centerAndMiscBdt: number;
  lateFeeBdt: number;
  totalEstimatedBdt: number;
}

/**
 * Standard reference fee structure (BDT) aligned with common BTEB Diploma in
 * Engineering form fill-up circulars. Clearly presented as an estimate alongside
 * an official institute/BTEB notice disclaimer.
 */
const REGULAR_BOARD_EXAM_FEE: Record<FormFillupSemesterTier, number> = {
  sem_1_3: 850,
  sem_4_7: 950,
  sem_8: 1150,
};

const REGULAR_PRACTICAL_AND_MARKSHEET_FEE: Record<FormFillupSemesterTier, number> = {
  sem_1_3: 250,
  sem_4_7: 300,
  sem_8: 450,
};

const REFERRED_PER_SUBJECT_FEE = 225;
const REFERRED_BASE_PROCESSING_FEE = 200;
const DEFAULT_CENTER_FEE_REGULAR = 300;
const DEFAULT_CENTER_FEE_REFERRED = 200;
const STANDARD_LATE_FEE_BDT = 300;

export function calculateBtebFormFillupFee(
  input: FormFillupFeeInput,
): FormFillupFeeBreakdown {
  const mode: FormFillupMode = input.mode === 'referred' ? 'referred' : 'regular';
  const semesterTier: FormFillupSemesterTier =
    input.semesterTier === 'sem_1_3' || input.semesterTier === 'sem_8'
      ? input.semesterTier
      : 'sem_4_7';

  const referredSubjectCount = Math.max(
    1,
    Math.min(8, Math.round(Number(input.referredSubjectCount) || 1)),
  );

  const items: FormFillupFeeLineItem[] = [];
  let boardSubtotalBdt = 0;

  if (mode === 'regular') {
    const boardFee = REGULAR_BOARD_EXAM_FEE[semesterTier];
    const practicalFee = REGULAR_PRACTICAL_AND_MARKSHEET_FEE[semesterTier];
    items.push({
      id: 'board_exam',
      labelEn:
        semesterTier === 'sem_8'
          ? 'Board Exam, Transcript & Certificate Fee (8th Sem)'
          : semesterTier === 'sem_4_7'
            ? 'Board Semester Examination Fee (4th–7th Sem)'
            : 'Board Semester Examination Fee (1st–3rd Sem)',
      labelBn:
        semesterTier === 'sem_8'
          ? 'বোর্ড পরীক্ষা, ট্রান্সক্রিপ্ট ও সনদ ফি (৮ম পর্ব)'
          : semesterTier === 'sem_4_7'
            ? 'বোর্ড পর্ব সমাপনী পরীক্ষার ফি (৪র্থ–৭ম পর্ব)'
            : 'বোর্ড পর্ব সমাপনী পরীক্ষার ফি (১ম–৩য় পর্ব)',
      amountBdt: boardFee,
    });
    items.push({
      id: 'practical_marksheet',
      labelEn: 'Practical Evaluation & Marksheet Fee',
      labelBn: 'ব্যবহারিক মূল্যায়ন ও নম্বরপত্র ফি',
      amountBdt: practicalFee,
    });
    boardSubtotalBdt = boardFee + practicalFee;
  } else {
    const perSubjectTotal = referredSubjectCount * REFERRED_PER_SUBJECT_FEE;
    items.push({
      id: 'referred_subjects',
      labelEn: `Referred Subject Exam Fee (${referredSubjectCount} × ৳${REFERRED_PER_SUBJECT_FEE})`,
      labelBn: `রেফার্ড বিষয় পরীক্ষা ফি (${referredSubjectCount} × ৳${REFERRED_PER_SUBJECT_FEE})`,
      amountBdt: perSubjectTotal,
    });
    items.push({
      id: 'referred_processing',
      labelEn: 'Irregular / Referred Registration & Marksheet Fee',
      labelBn: 'অনিয়মিত / রেফার্ড ফর্ম ও নম্বরপত্র ফি',
      amountBdt: REFERRED_BASE_PROCESSING_FEE,
    });
    boardSubtotalBdt = perSubjectTotal + REFERRED_BASE_PROCESSING_FEE;
  }

  let centerAndMiscBdt = 0;
  if (input.includeCenterFee) {
    const defaultCenter =
      mode === 'regular' ? DEFAULT_CENTER_FEE_REGULAR : DEFAULT_CENTER_FEE_REFERRED;
    const rawCustom =
      typeof input.customCenterFeeBdt === 'number' &&
      Number.isFinite(input.customCenterFeeBdt)
        ? Math.max(0, Math.min(5000, Math.round(input.customCenterFeeBdt)))
        : defaultCenter;
    centerAndMiscBdt = rawCustom;
    if (centerAndMiscBdt > 0) {
      items.push({
        id: 'center_fee',
        labelEn: 'Exam Center & Institute Service Fee',
        labelBn: 'কেন্দ্র ফি ও ইনস্টিটিউট সার্ভিস চার্জ',
        amountBdt: centerAndMiscBdt,
      });
    }
  }

  const lateFeeBdt = input.includeLateFee ? STANDARD_LATE_FEE_BDT : 0;
  if (lateFeeBdt > 0) {
    items.push({
      id: 'late_fee',
      labelEn: 'Late Form Fill-up Fine (After Regular Deadline)',
      labelBn: 'বিলম্ব ফর্ম ফিলাপ জরিমানা (নির্ধারিত তারিখের পর)',
      amountBdt: lateFeeBdt,
    });
  }

  return {
    mode,
    semesterTier,
    referredSubjectCount,
    items,
    boardSubtotalBdt,
    centerAndMiscBdt,
    lateFeeBdt,
    totalEstimatedBdt: boardSubtotalBdt + centerAndMiscBdt + lateFeeBdt,
  };
}
