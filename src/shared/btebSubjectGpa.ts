/**
 * Official BTEB 4.00 Subject-Wise Semester GPA Engine
 *
 * - Official BTEB Grading Scale:
 *     80–100: A+ (4.00) | 75–79: A (3.75) | 70–74: A- (3.50)
 *     65–69:  B+ (3.25) | 60–64: B (3.00) | 55–59: B- (2.75)
 *     50–54:  C+ (2.50) | 45–49: C (2.25) | 40–44: D  (2.00)
 *     <40:    F  (0.00, Referred)
 * - Exact Credit-Weighted Semester GPA: Σ(GP × Credit) / ΣCredit
 * - 1-Tap Booklist Auto-Fill for all 8 core departments (1st–8th Semester)
 *
 * Pure, zero-DOM, Node.js ESM-safe module with explicit `.ts` imports.
 */

import {
  BTEB_PROBIDHAN_2022_BOOKLIST,
  type BooklistDeptId,
} from './btebBooklist.ts';
import type { SemesterNumber } from './btebToolkit.ts';

export type BtebLetterGrade =
  | 'A+'
  | 'A'
  | 'A-'
  | 'B+'
  | 'B'
  | 'B-'
  | 'C+'
  | 'C'
  | 'D'
  | 'F';

export interface BtebGradeEntry {
  letter: BtebLetterGrade;
  point: number;
  minMarks: number;
  maxMarks: number;
  rangeLabel: string;
  isFail: boolean;
}

export const BTEB_GRADE_SCALE: readonly BtebGradeEntry[] = [
  { letter: 'A+', point: 4.0, minMarks: 80, maxMarks: 100, rangeLabel: '80–100%', isFail: false },
  { letter: 'A', point: 3.75, minMarks: 75, maxMarks: 79, rangeLabel: '75–79%', isFail: false },
  { letter: 'A-', point: 3.5, minMarks: 70, maxMarks: 74, rangeLabel: '70–74%', isFail: false },
  { letter: 'B+', point: 3.25, minMarks: 65, maxMarks: 69, rangeLabel: '65–69%', isFail: false },
  { letter: 'B', point: 3.0, minMarks: 60, maxMarks: 64, rangeLabel: '60–64%', isFail: false },
  { letter: 'B-', point: 2.75, minMarks: 55, maxMarks: 59, rangeLabel: '55–59%', isFail: false },
  { letter: 'C+', point: 2.5, minMarks: 50, maxMarks: 54, rangeLabel: '50–54%', isFail: false },
  { letter: 'C', point: 2.25, minMarks: 45, maxMarks: 49, rangeLabel: '45–49%', isFail: false },
  { letter: 'D', point: 2.0, minMarks: 40, maxMarks: 44, rangeLabel: '40–44%', isFail: false },
  { letter: 'F', point: 0.0, minMarks: 0, maxMarks: 39, rangeLabel: '< 40%', isFail: true },
] as const;

const GRADE_BY_LETTER = new Map<BtebLetterGrade, BtebGradeEntry>(
  BTEB_GRADE_SCALE.map((entry) => [entry.letter, entry]),
);

export function marksToBtebGrade(rawMarksPct: number): BtebGradeEntry {
  if (!Number.isFinite(rawMarksPct)) {
    return BTEB_GRADE_SCALE[BTEB_GRADE_SCALE.length - 1];
  }
  const pct = Math.max(0, Math.min(100, rawMarksPct));
  for (const entry of BTEB_GRADE_SCALE) {
    if (pct >= entry.minMarks) {
      return entry;
    }
  }
  return BTEB_GRADE_SCALE[BTEB_GRADE_SCALE.length - 1];
}

export function letterToBtebGrade(letter: BtebLetterGrade): BtebGradeEntry {
  return GRADE_BY_LETTER.get(letter) ?? BTEB_GRADE_SCALE[BTEB_GRADE_SCALE.length - 1];
}

export function gpaToBtebLetter(gpa: number): BtebLetterGrade {
  if (!Number.isFinite(gpa) || gpa < 2.0) return 'F';
  if (gpa >= 4.0) return 'A+';
  if (gpa >= 3.75) return 'A';
  if (gpa >= 3.5) return 'A-';
  if (gpa >= 3.25) return 'B+';
  if (gpa >= 3.0) return 'B';
  if (gpa >= 2.75) return 'B-';
  if (gpa >= 2.5) return 'C+';
  if (gpa >= 2.25) return 'C';
  return 'D';
}

export type SubjectScoreInputMode = 'marks' | 'grade';

export interface SubjectGpaRowInput {
  id: string;
  code: string;
  name: string;
  credits: number;
  inputMode: SubjectScoreInputMode;
  marksInput: string;
  letterGrade: BtebLetterGrade;
}

export interface EvaluatedSubjectGpaRow {
  id: string;
  code: string;
  name: string;
  credits: number;
  grade: BtebGradeEntry;
  weightedPoints: number;
  isReferred: boolean;
  hasValidScore: boolean;
}

export interface SubjectWiseGpaSummary {
  status: 'PASSED' | 'REFERRED' | 'EMPTY';
  gpa: number | null;
  displayLetter: BtebLetterGrade | null;
  totalCredits: number;
  scoredCredits: number;
  weightedPoints: number;
  passedCount: number;
  referredCount: number;
  referredSubjects: EvaluatedSubjectGpaRow[];
  rows: EvaluatedSubjectGpaRow[];
}

export const MAX_SUBJECT_GPA_ROWS = 14;

export function clampSubjectCredits(raw: number): number {
  if (!Number.isFinite(raw)) return 3;
  return Math.max(1, Math.min(4, Math.round(raw)));
}

export function calculateSubjectWiseSemesterGpa(
  subjects: readonly SubjectGpaRowInput[],
): SubjectWiseGpaSummary {
  const rows: EvaluatedSubjectGpaRow[] = [];
  let totalCredits = 0;
  let scoredCredits = 0;
  let weightedPoints = 0;
  let passedCount = 0;
  let referredCount = 0;
  const referredSubjects: EvaluatedSubjectGpaRow[] = [];

  for (const subject of subjects.slice(0, MAX_SUBJECT_GPA_ROWS)) {
    const credits = clampSubjectCredits(subject.credits);
    totalCredits += credits;

    let grade: BtebGradeEntry | null = null;
    if (subject.inputMode === 'marks') {
      const normalizedMarks = subject.marksInput
        .trim()
        .replace(/[০-৯]/g, (ch) => String(ch.charCodeAt(0) - 0x09e6));
      if (normalizedMarks.length > 0) {
        const parsed = Number(normalizedMarks);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
          grade = marksToBtebGrade(parsed);
        }
      }
    } else {
      grade = letterToBtebGrade(subject.letterGrade);
    }

    if (!grade) {
      rows.push({
        id: subject.id,
        code: subject.code,
        name: subject.name,
        credits,
        grade: letterToBtebGrade('F'),
        weightedPoints: 0,
        isReferred: false,
        hasValidScore: false,
      });
      continue;
    }

    const rowWeighted = Number((grade.point * credits).toFixed(4));
    const isReferred = grade.isFail;
    scoredCredits += credits;
    weightedPoints += rowWeighted;

    const evaluated: EvaluatedSubjectGpaRow = {
      id: subject.id,
      code: subject.code,
      name: subject.name,
      credits,
      grade,
      weightedPoints: rowWeighted,
      isReferred,
      hasValidScore: true,
    };
    rows.push(evaluated);

    if (isReferred) {
      referredCount += 1;
      referredSubjects.push(evaluated);
    } else {
      passedCount += 1;
    }
  }

  if (scoredCredits <= 0) {
    return {
      status: 'EMPTY',
      gpa: null,
      displayLetter: null,
      totalCredits,
      scoredCredits: 0,
      weightedPoints: 0,
      passedCount: 0,
      referredCount: 0,
      referredSubjects: [],
      rows,
    };
  }

  const rawGpa = weightedPoints / scoredCredits;
  const roundedGpa = Math.round(rawGpa * 100) / 100;
  const status = referredCount > 0 ? 'REFERRED' : 'PASSED';

  return {
    status,
    gpa: roundedGpa,
    displayLetter: status === 'REFERRED' ? 'F' : gpaToBtebLetter(roundedGpa),
    totalCredits,
    scoredCredits,
    weightedPoints: Number(weightedPoints.toFixed(2)),
    passedCount,
    referredCount,
    referredSubjects,
    rows,
  };
}

/**
 * Auto-populates subject rows from the official Probidhan 2022 Booklist
 * for the selected Department and Semester.
 */
export function buildSubjectRowsFromBooklist(
  department: BooklistDeptId,
  semester: SemesterNumber,
  inputMode: SubjectScoreInputMode = 'marks',
): SubjectGpaRowInput[] {
  const matched = BTEB_PROBIDHAN_2022_BOOKLIST.filter(
    (entry) =>
      entry.semester === semester && entry.department === department,
  ).slice(0, MAX_SUBJECT_GPA_ROWS);

  if (matched.length === 0) {
    return [
      {
        id: `sub-${department}-${semester}-1`,
        code: '25911',
        name: 'Mathematics-1',
        credits: 4,
        inputMode,
        marksInput: '78',
        letterGrade: 'A',
      },
      {
        id: `sub-${department}-${semester}-2`,
        code: '25912',
        name: 'Physics-1',
        credits: 4,
        inputMode,
        marksInput: '72',
        letterGrade: 'A-',
      },
    ];
  }

  return matched.map((item, idx) => ({
    id: `sub-${department}-${semester}-${item.code}-${idx}`,
    code: item.code,
    name: item.titleEn,
    credits: clampSubjectCredits(item.credits),
    inputMode,
    marksInput: '',
    letterGrade: 'A',
  }));
}
