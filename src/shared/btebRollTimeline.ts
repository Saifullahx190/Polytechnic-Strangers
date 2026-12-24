import {
  normalizeBtebSheetVariant,
  parseReferredSubjectBadge,
  type BtebAutoLookupMatch,
  type BtebDatasetSummary,
  type BtebExam,
  type BtebInstituteSnapshot,
  type BtebRegulation,
  type BtebResultStatus,
  type BtebSemester,
  type BtebSheetVariant,
} from './btebResults.ts';
import { decodeBtebSubjectCode } from './btebSubjectCodes.ts';
import {
  PROBIDHAN_WEIGHTS,
  calculateBtebCgpa,
  getBtebLetterGrade,
  type BtebGradeInfo,
  type ProbidhanYear,
} from './btebToolkit.ts';

export interface TimelineSemesterRecord {
  semester: BtebSemester;
  status: BtebResultStatus;
  gpa: number | null;
  referredSubjects: string[];
  exam: BtebExam;
  regulation: BtebRegulation;
  sheetVariant?: BtebSheetVariant;
  datasetTitle: string;
  publishedDate?: string;
  examYear?: string;
  uploadedAt: number;
  instituteName?: string;
  instituteCode?: string;
  instituteSnapshot?: BtebInstituteSnapshot;
  source: 'sheet' | 'embedded_multi_gpa';
  weightPct: number;
  /** True when an earlier referred sheet for this semester was superseded by a newer passed publication */
  clearedPreviousReferral: boolean;
}

export interface TrackedReferredSubject {
  raw: string;
  code: string;
  tags: Array<'T' | 'P'>;
  subjectName: string;
  subjectNameBn?: string;
  departmentShort: string;
  semester: BtebSemester;
  status: 'pending' | 'cleared';
  clearedGpa?: number | null;
  sourceTitle: string;
}

export interface BtebRollTimelineSummary {
  roll: string;
  probidhan: ProbidhanYear;
  regulationDetected: BtebRegulation;
  instituteName?: string;
  instituteCode?: string;
  semesters: TimelineSemesterRecord[];
  passedSemestersCount: number;
  referredSemestersCount: number;
  runningCgpa: number | null;
  runningCgpaFormatted: string;
  coveredWeightPct: number;
  gradeInfo: BtebGradeInfo;
  bestSemester: { semester: BtebSemester; gpa: number } | null;
  trendDelta: number | null;
  pendingReferred: TrackedReferredSubject[];
  clearedReferred: TrackedReferredSubject[];
  allTrackedReferred: TrackedReferredSubject[];
}

function resolveProbidhan(
  regulation: BtebRegulation,
  preferred?: ProbidhanYear,
): ProbidhanYear {
  if (preferred) return preferred;
  return regulation === '2016' ? '2016' : '2022';
}

/**
 * Aggregates every published semester sheet (plus any multi-semester `semesterGpas`
 * embedded in official BTEB sheets) for a 6-digit roll into a single chronological
 * 1st -> 8th semester Academic Progress Timeline with live weighted Running CGPA
 * and automatic Pending vs. Cleared Referred Subject tracking.
 */
const VARIANT_CHRONOLOGY_RANK: Record<BtebSheetVariant, number> = {
  regular: 0,
  irregular: 1,
  're-result': 2,
  scrutiny: 3,
};

function getVariantRank(variant?: BtebSheetVariant): number {
  return VARIANT_CHRONOLOGY_RANK[normalizeBtebSheetVariant(variant)] ?? 0;
}

export function buildRollAcademicTimeline(
  roll: string,
  matches: readonly BtebAutoLookupMatch[],
  preferredProbidhan?: ProbidhanYear,
): BtebRollTimelineSummary {
  const orderedOldestFirst = [...matches].sort(
    (a, b) =>
      a.dataset.semester - b.dataset.semester ||
      a.dataset.uploadedAt - b.dataset.uploadedAt ||
      getVariantRank(a.dataset.sheetVariant) - getVariantRank(b.dataset.sheetVariant),
  );

  // Detect primary regulation from latest match
  const latestMatch =
    matches.length > 0
      ? [...matches].sort(
          (a, b) =>
            b.dataset.uploadedAt - a.dataset.uploadedAt ||
            b.dataset.semester - a.dataset.semester,
        )[0]
      : undefined;

  const regulationDetected: BtebRegulation =
    latestMatch?.dataset.regulation ?? '2022';
  const probidhan = resolveProbidhan(regulationDetected, preferredProbidhan);
  const weights = PROBIDHAN_WEIGHTS[probidhan];

  // Track latest sheet record per semester, plus historical referrals per semester
  const semesterMap = new Map<BtebSemester, TimelineSemesterRecord>();
  const historicalReferrals: Array<{
    semester: BtebSemester;
    subjects: string[];
    uploadedAt: number;
    datasetTitle: string;
  }> = [];

  let detectedInstituteName: string | undefined;
  let detectedInstituteCode: string | undefined;

  for (const m of orderedOldestFirst) {
    const { entry, dataset, instituteSnapshot } = m;
    if (entry.instituteName) detectedInstituteName = entry.instituteName;
    if (entry.instituteCode) detectedInstituteCode = entry.instituteCode;

    // 1) Extract embedded multi-semester GPAs (e.g., gpa1: 3.45, gpa2: 3.60) if present
    if (entry.semesterGpas) {
      for (let semNum = 1; semNum <= 8; semNum += 1) {
        const key = `gpa${semNum}`;
        const val = entry.semesterGpas[key];
        if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
          const sem = semNum as BtebSemester;
          const existing = semesterMap.get(sem);
          const hadReferralBefore = existing?.status === 'REFERRED';
          if (
            !existing ||
            dataset.uploadedAt >= existing.uploadedAt ||
            existing.status === 'REFERRED'
          ) {
            semesterMap.set(sem, {
              semester: sem,
              status: 'PASSED',
              gpa: Math.round(val * 100) / 100,
              referredSubjects: [],
              exam: dataset.exam,
              regulation: dataset.regulation,
              sheetVariant: normalizeBtebSheetVariant(dataset.sheetVariant),
              datasetTitle: dataset.title,
              publishedDate: dataset.publishedDate,
              examYear: dataset.examYear,
              uploadedAt: dataset.uploadedAt,
              instituteName: entry.instituteName ?? existing?.instituteName,
              instituteCode: entry.instituteCode ?? existing?.instituteCode,
              instituteSnapshot: instituteSnapshot ?? existing?.instituteSnapshot,
              source:
                sem === dataset.semester ? 'sheet' : 'embedded_multi_gpa',
              weightPct: weights[sem - 1] ?? 10,
              clearedPreviousReferral:
                hadReferralBefore || Boolean(existing?.clearedPreviousReferral),
            });
          }
        }
      }
    }

    // 2) Record direct semester sheet match
    const sem = dataset.semester;
    const prev = semesterMap.get(sem);

    if (entry.status === 'REFERRED' && entry.referredSubjects.length > 0) {
      historicalReferrals.push({
        semester: sem,
        subjects: [...entry.referredSubjects],
        uploadedAt: dataset.uploadedAt,
        datasetTitle: dataset.title,
      });
    }

    const isNewerOrEqual =
      !prev ||
      dataset.uploadedAt > prev.uploadedAt ||
      (dataset.uploadedAt === prev.uploadedAt &&
        getVariantRank(dataset.sheetVariant) >= getVariantRank(prev.sheetVariant));
    const prevWasReferred = prev?.status === 'REFERRED';

    if (entry.status === 'PASSED') {
      if (isNewerOrEqual || prevWasReferred) {
        const directSemGpa = entry.semesterGpas?.[`gpa${sem}`];
        const resolvedSemGpa =
          typeof directSemGpa === 'number' && Number.isFinite(directSemGpa) && directSemGpa > 0
            ? Math.round(directSemGpa * 100) / 100
            : typeof entry.gpa === 'number' && Number.isFinite(entry.gpa)
              ? Math.round(entry.gpa * 100) / 100
              : prev?.gpa ?? null;
        semesterMap.set(sem, {
          semester: sem,
          status: 'PASSED',
          gpa: resolvedSemGpa,
          referredSubjects: [],
          exam: dataset.exam,
          regulation: dataset.regulation,
          sheetVariant: normalizeBtebSheetVariant(dataset.sheetVariant),
          datasetTitle: dataset.title,
          publishedDate: dataset.publishedDate,
          examYear: dataset.examYear,
          uploadedAt: dataset.uploadedAt,
          instituteName: entry.instituteName ?? prev?.instituteName,
          instituteCode: entry.instituteCode ?? prev?.instituteCode,
          instituteSnapshot: instituteSnapshot ?? prev?.instituteSnapshot,
          source: 'sheet',
          weightPct: weights[sem - 1] ?? 10,
          clearedPreviousReferral:
            prevWasReferred || Boolean(prev?.clearedPreviousReferral),
        });
      }
    } else if (isNewerOrEqual) {
      // Only overwrite if we don't already have a NEWER passed result for this semester
      const prevIsNewerPassed =
        prev &&
        prev.status === 'PASSED' &&
        (prev.uploadedAt > dataset.uploadedAt ||
          (prev.uploadedAt === dataset.uploadedAt &&
            getVariantRank(prev.sheetVariant) > getVariantRank(dataset.sheetVariant)));
      if (!prevIsNewerPassed) {
        semesterMap.set(sem, {
          semester: sem,
          status: 'REFERRED',
          gpa: null,
          referredSubjects: [...entry.referredSubjects],
          exam: dataset.exam,
          regulation: dataset.regulation,
          sheetVariant: normalizeBtebSheetVariant(dataset.sheetVariant),
          datasetTitle: dataset.title,
          publishedDate: dataset.publishedDate,
          examYear: dataset.examYear,
          uploadedAt: dataset.uploadedAt,
          instituteName: entry.instituteName ?? prev?.instituteName,
          instituteCode: entry.instituteCode ?? prev?.instituteCode,
          instituteSnapshot: instituteSnapshot ?? prev?.instituteSnapshot,
          source: 'sheet',
          weightPct: weights[sem - 1] ?? 10,
          clearedPreviousReferral: false,
        });
      }
    }
  }

  // Chronological 1st -> 8th semester array
  const semesters = Array.from(semesterMap.values()).sort(
    (a, b) => a.semester - b.semester,
  );

  // Build official weighted Running CGPA using calculateBtebCgpa
  const cgpaInputs: string[] = ['', '', '', '', '', '', '', ''];
  let passedSemestersCount = 0;
  let referredSemestersCount = 0;
  let bestSemester: { semester: BtebSemester; gpa: number } | null = null;
  const passedGpasChronological: number[] = [];

  for (const item of semesters) {
    if (item.status === 'PASSED' && typeof item.gpa === 'number') {
      cgpaInputs[item.semester - 1] = item.gpa.toFixed(2);
      passedSemestersCount += 1;
      passedGpasChronological.push(item.gpa);
      if (!bestSemester || item.gpa > bestSemester.gpa) {
        bestSemester = { semester: item.semester, gpa: item.gpa };
      }
    } else if (item.status === 'REFERRED') {
      referredSemestersCount += 1;
    }
  }

  const cgpaSummary = calculateBtebCgpa(probidhan, cgpaInputs);
  const runningCgpa = cgpaSummary.currentCgpa;
  const runningCgpaFormatted =
    runningCgpa !== null
      ? (Math.round((runningCgpa + Number.EPSILON) * 100) / 100).toFixed(2)
      : '—';
  const gradeInfo = getBtebLetterGrade(runningCgpa);

  const trendDelta =
    passedGpasChronological.length >= 2
      ? Math.round(
          (passedGpasChronological[passedGpasChronological.length - 1] -
            passedGpasChronological[passedGpasChronological.length - 2]) *
            100,
        ) / 100
      : null;

  // Build Pending vs. Cleared Referred Tracker
  // Deduplicate by (semester + subjectCode), preferring 'cleared' if a newer publication passed that semester
  const refTrackerMap = new Map<string, TrackedReferredSubject>();

  for (const refEvent of historicalReferrals) {
    const finalSemState = semesterMap.get(refEvent.semester);
    // Cleared if the final state for that semester is PASSED with uploadedAt >= referral
    const isCleared = Boolean(
      finalSemState &&
        finalSemState.status === 'PASSED' &&
        finalSemState.uploadedAt >= refEvent.uploadedAt,
    );

    for (const rawSub of refEvent.subjects) {
      const badge = parseReferredSubjectBadge(rawSub);
      const key = `${refEvent.semester}:${badge.code}`;
      const decoded = decodeBtebSubjectCode(badge.code);
      const existing = refTrackerMap.get(key);

      if (existing && existing.status === 'cleared' && !isCleared) {
        continue;
      }

      refTrackerMap.set(key, {
        raw: badge.raw,
        code: badge.code,
        tags: badge.tags,
        subjectName: decoded?.nameEn ?? `Subject ${badge.code}`,
        subjectNameBn: decoded?.nameBn,
        departmentShort: decoded ? decoded.category.toUpperCase() : 'BTEB',
        semester: refEvent.semester,
        status: isCleared ? 'cleared' : 'pending',
        clearedGpa: isCleared ? finalSemState?.gpa ?? null : undefined,
        sourceTitle: refEvent.datasetTitle,
      });
    }
  }

  const allTrackedReferred = Array.from(refTrackerMap.values()).sort(
    (a, b) =>
      (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) ||
      a.semester - b.semester ||
      a.code.localeCompare(b.code),
  );
  const pendingReferred = allTrackedReferred.filter((r) => r.status === 'pending');
  const clearedReferred = allTrackedReferred.filter((r) => r.status === 'cleared');

  return {
    roll,
    probidhan,
    regulationDetected,
    instituteName: detectedInstituteName,
    instituteCode: detectedInstituteCode,
    semesters,
    passedSemestersCount,
    referredSemestersCount,
    runningCgpa,
    runningCgpaFormatted,
    coveredWeightPct: cgpaSummary.completedWeightPct,
    gradeInfo,
    bestSemester,
    trendDelta,
    pendingReferred,
    clearedReferred,
    allTrackedReferred,
  };
}

/**
 * Helper to sort dataset summaries chronologically (1st -> 8th semester).
 */
export function sortDatasetsChronologically(
  datasets: readonly BtebDatasetSummary[],
): BtebDatasetSummary[] {
  return [...datasets].sort(
    (a, b) => a.semester - b.semester || b.uploadedAt - a.uploadedAt,
  );
}
