/**
 * Polytechnic Strangers — Referred Rescue & Pass Engine (Pure Domain Module)
 *
 * Zero-DOM, Node.js ESM-safe cognitive-science engine powering:
 * 1. Canonical SM-2 Spaced Repetition Flashcard Scheduler (offline IndexedDB)
 * 2. BTEB 40% Pass-Mark & 3.00+ GPA Strategist (TC / TF / PC / PF breakdown + 80/20 paper plan)
 * 3. Adaptive 7-Day / 14-Day 25-Minute Micro-Study Plan Generator
 * 4. Referred BTEB Subject Code -> Rescue Track Mapper
 *
 * Strict privacy: 100% client-side, zero PII, zero server dependency.
 */

import type { Department } from './constants.ts';

export type RescueTrackId =
  | 'math'
  | 'physics'
  | 'programming'
  | 'electricity_digital'
  | 'civil_mech';

export interface RescueTrackMeta {
  id: RescueTrackId;
  labelEn: string;
  labelBn: string;
  shortEn: string;
  shortBn: string;
  subtitleEn: string;
  subtitleBn: string;
  recommendedDepartment: Department;
  sampleCodes: readonly string[];
}

export const MAX_SELECTED_RESCUE_TRACKS = 4;

export const RESCUE_TRACKS: readonly RescueTrackMeta[] = [
  {
    id: 'math',
    labelEn: 'Mathematics (Calculus, Matrices & Trig)',
    labelBn: 'ম্যাথমেটিক্স (ক্যালকুলাস, ম্যাট্রিক্স ও ত্রিকোণমিতি)',
    shortEn: 'Mathematics',
    shortBn: 'ম্যাথমেটিক্স',
    subtitleEn: 'Calculus, Matrices, Trigonometry & Vectors',
    subtitleBn: 'ক্যালকুলাস, ম্যাট্রিক্স, ত্রিকোণমিতি ও ভেক্টর',
    recommendedDepartment: 'Any Department',
    sampleCodes: ['25911', '25921', '25931', '65911', '65921'],
  },
  {
    id: 'physics',
    labelEn: 'Physics (Mechanics, Optics & Electricity)',
    labelBn: 'ফিজিক্স (মেকানিক্স, অপটিক্স ও ইলেকট্রিসিটি)',
    shortEn: 'Physics',
    shortBn: 'ফিজিক্স',
    subtitleEn: 'Mechanics, Optics, Laws & SI Units',
    subtitleBn: 'বলবিদ্যা, আলোকবিজ্ঞান, সূত্র ও এসআই একক',
    recommendedDepartment: 'Any Department',
    sampleCodes: ['25912', '25922', '65912', '65922'],
  },
  {
    id: 'programming',
    labelEn: 'Programming Essentials (C / Python)',
    labelBn: 'প্রোগ্রামিং এসেনশিয়ালস (C / Python)',
    shortEn: 'Programming',
    shortBn: 'প্রোগ্রামিং',
    subtitleEn: 'Loops, Arrays, Functions & Dry-Run Tracing',
    subtitleBn: 'লুপ, অ্যারে, ফাংশন ও ড্রাই-রান ট্রেসিং',
    recommendedDepartment: 'CST / Computer',
    sampleCodes: ['28521', '28531', '28541', '28542', '66631', '66641'],
  },
  {
    id: 'electricity_digital',
    labelEn: 'Basic Electricity & Digital Electronics',
    labelBn: 'বেসিক ইলেকট্রিসিটি ও ডিজিটাল ইলেকট্রনিক্স',
    shortEn: 'Electricity & Digital',
    shortBn: 'ইলেকট্রিসিটি ও ডিজিটাল',
    subtitleEn: 'Ohm/Kirchhoff, K-Map, Logic Gates & Binary',
    subtitleBn: 'ওহম/কার্শফ, কে-ম্যাপ, লজিক গেট ও বাইনারি',
    recommendedDepartment: 'Electrical',
    sampleCodes: ['26711', '26811', '26831', '66712', '66822'],
  },
  {
    id: 'civil_mech',
    labelEn: 'Civil & Mechanical Core Fundamentals',
    labelBn: 'সিভিল ও মেকানিক্যাল কোর ফান্ডামেন্টালস',
    shortEn: 'Civil / Mech Core',
    shortBn: 'সিভিল / মেকানিক্যাল',
    subtitleEn: 'Stress/Strain, Bending Moment & Thermodynamics',
    subtitleBn: 'স্ট্রেস/স্ট্রেইন, বেন্ডিং মোমেন্ট ও তাপগতিবিদ্যা',
    recommendedDepartment: 'Civil',
    sampleCodes: ['26411', '26431', '27011', '27031', '66431', '67031'],
  },
] as const;

const VALID_TRACK_IDS = new Set<string>(RESCUE_TRACKS.map((t) => t.id));

export function isRescueTrackId(value: unknown): value is RescueTrackId {
  return typeof value === 'string' && VALID_TRACK_IDS.has(value);
}

export function getRescueTrackMeta(trackId: RescueTrackId): RescueTrackMeta {
  return RESCUE_TRACKS.find((t) => t.id === trackId) ?? RESCUE_TRACKS[0];
}

/**
 * Maps official BTEB referred subject tokens (e.g. `25911(T)`, `28521(P)`, `66712`)
 * or subject titles into up to 4 deduplicated Rescue Track IDs.
 */
export function mapReferredCodesToRescueTracks(
  referredTokens: readonly string[],
): RescueTrackId[] {
  const matched: RescueTrackId[] = [];
  const pushUnique = (id: RescueTrackId) => {
    if (!matched.includes(id) && matched.length < MAX_SELECTED_RESCUE_TRACKS) {
      matched.push(id);
    }
  };

  for (const raw of referredTokens) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;

    // Extract 5-digit BTEB code if present (handles formats like "25911(T)", "25911 (P)", "25911")
    const codeMatch = trimmed.match(/\b(\d{5})\b/);
    if (codeMatch) {
      const code = codeMatch[1];
      const prefix3 = code.slice(0, 3);
      const lastDigit = code[4];

      // Exact/standard Probidhan 2022 (259xx) & 2016 (659xx) Mathematics vs Physics
      if (prefix3 === '259' || prefix3 === '659') {
        if (lastDigit === '1') {
          pushUnique('math');
          continue;
        }
        if (lastDigit === '2' || lastDigit === '3') {
          pushUnique('physics');
          continue;
        }
      }

      // CST / Computer Programming (285xx, 266xx, 666xx)
      if (prefix3 === '285' || prefix3 === '266' || prefix3 === '666') {
        // Digital Electronics inside CST/Computer often ends with 32/43 or 268xx
        if (code === '26811' || code === '26831' || code === '66822') {
          pushUnique('electricity_digital');
        } else {
          pushUnique('programming');
        }
        continue;
      }

      // Electrical, Electronics, Power (267xx, 268xx, 271xx, 667xx, 668xx, 671xx)
      if (
        prefix3 === '267' ||
        prefix3 === '667' ||
        prefix3 === '268' ||
        prefix3 === '668' ||
        prefix3 === '271' ||
        prefix3 === '671'
      ) {
        pushUnique('electricity_digital');
        continue;
      }

      // Civil, Mechanical, RAC, Architecture, Automobile
      if (
        prefix3 === '264' ||
        prefix3 === '664' ||
        prefix3 === '270' ||
        prefix3 === '670' ||
        prefix3 === '272' ||
        prefix3 === '672' ||
        prefix3 === '261' ||
        prefix3 === '661' ||
        prefix3 === '262' ||
        prefix3 === '662'
      ) {
        pushUnique('civil_mech');
        continue;
      }
    }

    // Fallback keyword match for manual or text-based subject names
    const lower = trimmed.toLowerCase();
    if (/math|calcul|matrix|trig|ম্যাথ|গণিত/.test(lower)) {
      pushUnique('math');
    } else if (/phys|optic|mechanic|ফিজিক্স|পদার্থ/.test(lower)) {
      pushUnique('physics');
    } else if (/program|python|java|data struct|algo|code|cst|প্রোগ্রামিং/.test(lower)) {
      pushUnique('programming');
    } else if (/electr|digital|logic|circuit|k-?map|eee|ইলেকট্র/.test(lower)) {
      pushUnique('electricity_digital');
    } else if (/civil|mech|thermo|stress|beam|survey|concrete|সিভিল|মেকানিক্যাল/.test(lower)) {
      pushUnique('civil_mech');
    }
  }

  return matched.length > 0 ? matched : ['math'];
}

/* ============================================================================
 * 1. SM-2 SPACED REPETITION ENGINE (Offline Cognitive Scheduling)
 * ========================================================================== */

export type Sm2Rating = 'hard' | 'good' | 'easy';

export interface Sm2CardProgress {
  cardId: string;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  dueAt: number;
  lastReviewedAt: number;
  lapses: number;
}

export const DEFAULT_SM2_EASE_FACTOR = 2.5;
export const MIN_SM2_EASE_FACTOR = 1.3;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const HARD_REQUEUE_MS = 10 * 60 * 1000; // Gentle 10-minute reinforcement re-queue

const RATING_QUALITY: Readonly<Record<Sm2Rating, number>> = {
  hard: 2,
  good: 4,
  easy: 5,
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function createInitialSm2Progress(
  cardId: string,
  now = 0,
): Sm2CardProgress {
  return {
    cardId,
    repetitions: 0,
    intervalDays: 0,
    easeFactor: DEFAULT_SM2_EASE_FACTOR,
    dueAt: now,
    lastReviewedAt: 0,
    lapses: 0,
  };
}

/**
 * Canonical SM-2 spaced repetition review update.
 * - `hard` (q=2): lowers ease factor (floored at 1.3), resets repetitions to 0,
 *   increments lapses, and schedules a gentle 10-minute same-session re-review.
 * - `good` (q=4): progresses 1d -> 6d -> round(interval * EF).
 * - `easy` (q=5): boosts ease factor and progresses 4d -> 10d -> round(interval * EF * 1.3).
 */
export function reviewSm2Card(
  current: Sm2CardProgress | undefined,
  cardId: string,
  rating: Sm2Rating,
  now = Date.now(),
): Sm2CardProgress {
  const base = current ?? createInitialSm2Progress(cardId, now);
  const q = RATING_QUALITY[rating];
  const efDelta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02);
  const nextEaseFactor = Math.max(
    MIN_SM2_EASE_FACTOR,
    round2(base.easeFactor + efDelta),
  );

  if (rating === 'hard') {
    return {
      cardId,
      repetitions: 0,
      intervalDays: 1,
      easeFactor: nextEaseFactor,
      dueAt: now + HARD_REQUEUE_MS,
      lastReviewedAt: now,
      lapses: base.lapses + 1,
    };
  }

  const nextRepetitions = base.repetitions + 1;
  let nextIntervalDays: number;

  if (rating === 'good') {
    if (base.repetitions === 0) {
      nextIntervalDays = 1;
    } else if (base.repetitions === 1) {
      nextIntervalDays = 6;
    } else {
      nextIntervalDays = Math.max(
        base.intervalDays + 1,
        Math.round(base.intervalDays * nextEaseFactor),
      );
    }
  } else {
    // easy
    if (base.repetitions === 0) {
      nextIntervalDays = 4;
    } else if (base.repetitions === 1) {
      nextIntervalDays = 10;
    } else {
      nextIntervalDays = Math.max(
        base.intervalDays + 2,
        Math.round(base.intervalDays * nextEaseFactor * 1.3),
      );
    }
  }

  return {
    cardId,
    repetitions: nextRepetitions,
    intervalDays: nextIntervalDays,
    easeFactor: nextEaseFactor,
    dueAt: now + nextIntervalDays * DAY_MS,
    lastReviewedAt: now,
    lapses: base.lapses,
  };
}

export interface Sm2IntervalPreview {
  hardLabelEn: string;
  hardLabelBn: string;
  goodDays: number;
  easyDays: number;
}

export function previewSm2Intervals(
  current: Sm2CardProgress | undefined,
  cardId: string,
  now = Date.now(),
): Sm2IntervalPreview {
  const goodNext = reviewSm2Card(current, cardId, 'good', now);
  const easyNext = reviewSm2Card(current, cardId, 'easy', now);
  return {
    hardLabelEn: '10m',
    hardLabelBn: '১০ মি.',
    goodDays: goodNext.intervalDays,
    easyDays: easyNext.intervalDays,
  };
}

export function selectDueCards<T extends { id: string }>(
  cards: readonly T[],
  progressMap: Readonly<Record<string, Sm2CardProgress>>,
  now = Date.now(),
): T[] {
  const due: Array<{ card: T; dueAt: number }> = [];
  const unseen: T[] = [];
  const upcoming: Array<{ card: T; dueAt: number }> = [];

  for (const card of cards) {
    const prog = progressMap[card.id];
    if (!prog || prog.lastReviewedAt === 0) {
      unseen.push(card);
    } else if (prog.dueAt <= now) {
      due.push({ card, dueAt: prog.dueAt });
    } else {
      upcoming.push({ card, dueAt: prog.dueAt });
    }
  }

  due.sort((a, b) => a.dueAt - b.dueAt);
  upcoming.sort((a, b) => a.dueAt - b.dueAt);

  return [
    ...due.map((x) => x.card),
    ...unseen,
    ...upcoming.map((x) => x.card),
  ];
}

export interface RescueDeckStats {
  total: number;
  dueNow: number;
  unseen: number;
  mastered: number;
  reviewedCount: number;
  avgEaseFactor: number;
}

export function computeRescueDeckStats(
  cards: readonly { id: string }[],
  progressMap: Readonly<Record<string, Sm2CardProgress>>,
  now = Date.now(),
): RescueDeckStats {
  let dueNow = 0;
  let unseen = 0;
  let mastered = 0;
  let reviewedCount = 0;
  let efSum = 0;

  for (const card of cards) {
    const prog = progressMap[card.id];
    if (!prog || prog.lastReviewedAt === 0) {
      unseen += 1;
      dueNow += 1;
      continue;
    }
    reviewedCount += 1;
    efSum += prog.easeFactor;
    if (prog.dueAt <= now) {
      dueNow += 1;
    }
    if (prog.repetitions >= 2 && prog.intervalDays >= 6) {
      mastered += 1;
    }
  }

  return {
    total: cards.length,
    dueNow,
    unseen,
    mastered,
    reviewedCount,
    avgEaseFactor:
      reviewedCount > 0
        ? round2(efSum / reviewedCount)
        : DEFAULT_SM2_EASE_FACTOR,
  };
}

/* ============================================================================
 * 2. BTEB 40% PASS-MARK STRATEGIST (TC / TF / PC / PF + 80/20 Exam Plan)
 * ========================================================================== */

export type BtebMarkPresetId = 'credit4_200' | 'credit3_150' | 'credit2_100';

export interface BtebMarkPreset {
  id: BtebMarkPresetId;
  labelEn: string;
  labelBn: string;
  tcMax: number;
  tfMax: number;
  pcMax: number;
  pfMax: number;
}

export const BTEB_MARK_PRESETS: readonly BtebMarkPreset[] = [
  {
    id: 'credit4_200',
    labelEn: '4-Credit · 200 Marks (TC 60 / TF 90 / PC 25 / PF 25)',
    labelBn: '৪-ক্রেডিট · ২০০ নম্বর (TC ৬০ / TF ৯০ / PC ২৫ / PF ২৫)',
    tcMax: 60,
    tfMax: 90,
    pcMax: 25,
    pfMax: 25,
  },
  {
    id: 'credit3_150',
    labelEn: '3-Credit · 150 Marks (TC 40 / TF 60 / PC 25 / PF 25)',
    labelBn: '৩-ক্রেডিট · ১৫০ নম্বর (TC ৪০ / TF ৬০ / PC ২৫ / PF ২৫)',
    tcMax: 40,
    tfMax: 60,
    pcMax: 25,
    pfMax: 25,
  },
  {
    id: 'credit2_100',
    labelEn: '2-Credit Theory · 100 Marks (TC 40 / TF 60)',
    labelBn: '২-ক্রেডিট থিওরি · ১০০ নম্বর (TC ৪০ / TF ৬০)',
    tcMax: 40,
    tfMax: 60,
    pcMax: 0,
    pfMax: 0,
  },
] as const;

export interface BtebSubjectMarksInput {
  tcMax: number;
  tcObtained: number;
  tfMax: number;
  pcMax: number;
  pcObtained: number;
  pfMax: number;
  pfObtained?: number | null;
}

export interface Exam8020Target {
  atiSongkhiptoTarget: number;
  atiSongkhiptoMax: number;
  songkhiptoTarget: number;
  songkhiptoMax: number;
  broadTarget: number;
  broadMax: number;
  totalStrategyMarks: number;
  strategyPctOfTf: number;
}

export interface BtebPassStrategyResult {
  totalMax: number;
  tcMax: number;
  tcObtained: number;
  tfMax: number;
  pcMax: number;
  pcObtained: number;
  pfMax: number;
  pfEstimated: number;
  pfEntered: boolean;
  minTcToPass: number;
  minTfToPass: number;
  minPcToPass: number;
  minPfToPass: number;
  tcPassed: boolean;
  pcPassed: boolean;
  pfPassed: boolean;
  tfNeededForPass: number;
  safePassMarginTf: number;
  passAchievable: boolean;
  tfNeededForGpa3: number;
  gpa3Achievable: boolean;
  passTotalMarks: number;
  gpa3TotalMarks: number;
  exam8020: Exam8020Target;
}

function clampMark(val: number, max: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(Math.max(0, max), Math.round(val)));
}

/**
 * Calculates exact Theory Final (TF) and Practical Final (PF) marks required
 * to pass BTEB's 40% component-wise & overall threshold, and to hit 3.00+ GPA (60%+).
 */
export function calculateBtebPassStrategy(
  raw: BtebSubjectMarksInput,
): BtebPassStrategyResult {
  const tcMax = Math.max(0, Math.round(raw.tcMax));
  const tfMax = Math.max(10, Math.round(raw.tfMax));
  const pcMax = Math.max(0, Math.round(raw.pcMax));
  const pfMax = Math.max(0, Math.round(raw.pfMax));

  const tcObtained = clampMark(raw.tcObtained, tcMax);
  const pcObtained = clampMark(raw.pcObtained, pcMax);
  const pfEntered =
    typeof raw.pfObtained === 'number' && Number.isFinite(raw.pfObtained);
  const minTcToPass = tcMax > 0 ? Math.ceil(tcMax * 0.4) : 0;
  const minTfToPass = Math.ceil(tfMax * 0.4);
  const minPcToPass = pcMax > 0 ? Math.ceil(pcMax * 0.4) : 0;
  const minPfToPass = pfMax > 0 ? Math.ceil(pfMax * 0.4) : 0;

  // When PF isn't entered yet, assume a realistic safe 75% practical score for 3.00 projection
  const pfEstimated =
    pfMax === 0
      ? 0
      : pfEntered
        ? clampMark(raw.pfObtained as number, pfMax)
        : Math.max(minPfToPass, Math.round(pfMax * 0.75));

  const tcPassed = tcMax === 0 || tcObtained >= minTcToPass;
  const pcPassed = pcMax === 0 || pcObtained >= minPcToPass;
  const pfPassed = pfMax === 0 || !pfEntered || pfEstimated >= minPfToPass;

  const totalMax = tcMax + tfMax + pcMax + pfMax;
  const passTotalMarks = Math.ceil(totalMax * 0.4);
  const gpa3TotalMarks = Math.ceil(totalMax * 0.6);

  // For minimum pass, use actual PF if entered, else assume student gets at least minPfToPass
  const pfBaselineForPass = pfEntered ? pfEstimated : minPfToPass;
  const rawTfForPass = passTotalMarks - (tcObtained + pcObtained + pfBaselineForPass);
  const tfNeededForPass = Math.max(minTfToPass, rawTfForPass);
  const passAchievable =
    tcPassed && pcPassed && pfPassed && tfNeededForPass <= tfMax;

  const safeBuffer = Math.max(4, Math.round(tfMax * 0.08));
  const safePassMarginTf = Math.min(tfMax, tfNeededForPass + safeBuffer);

  // For 3.00+ GPA (60% overall = B grade in BTEB)
  const rawTfForGpa3 = gpa3TotalMarks - (tcObtained + pcObtained + pfEstimated);
  const tfNeededForGpa3 = Math.max(minTfToPass, rawTfForGpa3);
  const gpa3Achievable =
    tcPassed && pcPassed && pfPassed && tfNeededForGpa3 <= tfMax;

  // Smart 80/20 BTEB Question Paper Strategy (Ka: Ati-Songkhipto, Kha: Songkhipto, Ga: Rochonamulok)
  // Standard BTEB TF 90 = 20 (Ati) + 30 (Short) + 40 (Broad)
  // Standard BTEB TF 60 = 14 (Ati) + 20 (Short) + 26 (Broad)
  const atiSongkhiptoMax = Math.round(tfMax * 0.22);
  const songkhiptoMax = Math.round(tfMax * 0.33);
  const broadMax = Math.max(0, tfMax - atiSongkhiptoMax - songkhiptoMax);

  const atiSongkhiptoTarget = Math.min(
    atiSongkhiptoMax,
    Math.round(atiSongkhiptoMax * 0.8),
  );
  const songkhiptoTarget = Math.min(
    songkhiptoMax,
    Math.round(songkhiptoMax * 0.67),
  );
  const broadTarget = Math.min(broadMax, Math.round(broadMax * 0.5));
  const totalStrategyMarks =
    atiSongkhiptoTarget + songkhiptoTarget + broadTarget;

  return {
    totalMax,
    tcMax,
    tcObtained,
    tfMax,
    pcMax,
    pcObtained,
    pfMax,
    pfEstimated,
    pfEntered,
    minTcToPass,
    minTfToPass,
    minPcToPass,
    minPfToPass,
    tcPassed,
    pcPassed,
    pfPassed,
    tfNeededForPass,
    safePassMarginTf,
    passAchievable,
    tfNeededForGpa3,
    gpa3Achievable,
    passTotalMarks,
    gpa3TotalMarks,
    exam8020: {
      atiSongkhiptoTarget,
      atiSongkhiptoMax,
      songkhiptoTarget,
      songkhiptoMax,
      broadTarget,
      broadMax,
      totalStrategyMarks,
      strategyPctOfTf: Math.round((totalStrategyMarks / tfMax) * 100),
    },
  };
}

/* ============================================================================
 * 3. ADAPTIVE 7-DAY / 14-DAY MICRO-STUDY PLAN GENERATOR (25 Min/Day)
 * ========================================================================== */

export type StudyPlanDuration = 7 | 14;

export interface StudyPlanTask {
  day: number;
  trackId: RescueTrackId;
  phaseEn: string;
  phaseBn: string;
  titleEn: string;
  titleBn: string;
  focusEn: string;
  focusBn: string;
  minutes: number;
}

interface PhaseTemplate {
  phaseEn: string;
  phaseBn: string;
  titleEn: (trackShort: string) => string;
  titleBn: (trackShortBn: string) => string;
  focusEn: string;
  focusBn: string;
}

const RESCUE_PHASES: readonly PhaseTemplate[] = [
  {
    phaseEn: 'Foundation',
    phaseBn: 'বেসিক ভিত্তি',
    titleEn: (s) => `${s}: Core Formulas & SI Units`,
    titleBn: (s) => `${s}: মূল সূত্র ও জরুরি একক`,
    focusEn: 'Review 6 SM-2 flashcards slowly + write formulas once on paper.',
    focusBn: '৬টি SM-2 ফ্ল্যাশকার্ড দেখে মূল সূত্রগুলো খাতায় একবার লিখে অনুশীলন করো।',
  },
  {
    phaseEn: 'Ati-Songkhipto',
    phaseBn: 'অতি সংক্ষিপ্ত',
    titleEn: (s) => `${s}: Easy 1–2 Mark Quick Wins`,
    titleBn: (s) => `${s}: সহজ ১–২ নম্বরের দ্রুত প্রস্তুতি`,
    focusEn: 'Lock down guaranteed 15–20 marks from definitions & short board questions.',
    focusBn: 'বোর্ডের কমন সংজ্ঞা ও অতি সংক্ষিপ্ত প্রশ্ন থেকে নিশ্চিত ১৫–২০ নম্বর পাকা করো।',
  },
  {
    phaseEn: 'Diagnostic',
    phaseBn: 'দুর্বলতা যাচাই',
    titleEn: (s) => `${s}: 5-Question Weak-Spot Check`,
    titleBn: (s) => `${s}: ৫ প্রশ্নের দুর্বলতা যাচাই`,
    focusEn: 'Take the gentle 5-question check and read Bangla worked hints carefully.',
    focusBn: '৫টি প্রশ্নের সহজ কুইজ দাও এবং প্রতিটি ভুলের বাংলা সমাধান মন দিয়ে পড়ো।',
  },
  {
    phaseEn: 'Short Q (Kha)',
    phaseBn: 'সংক্ষিপ্ত (খ-বিভাগ)',
    titleEn: (s) => `${s}: 3 Worked Short Problems`,
    titleBn: (s) => `${s}: ৩টি কমন সংক্ষিপ্ত অঙ্ক/প্রশ্ন`,
    focusEn: 'Practice 3 repeating previous-year BTEB short problems step-by-step.',
    focusBn: 'বিগত বোর্ড পরীক্ষায় বারবার আসা ৩টি সংক্ষিপ্ত প্রশ্ন ধাপে ধাপে সমাধান করো।',
  },
  {
    phaseEn: 'Broad Blueprint',
    phaseBn: 'রচনামূলক (গ-বিভাগ)',
    titleEn: (s) => `${s}: 2 High-Probability Broad Chapters`,
    titleBn: (s) => `${s}: ২টি হাই-প্রবাবিলিটি বড় অধ্যায়`,
    focusEn: 'Skip low-yield chapters—master 2 guaranteed Broad questions for 60%+ safety.',
    focusBn: 'সব অধ্যায় না পড়ে সবচেয়ে কমন ২টি বড় প্রশ্ন ভালোভাবে আয়ত্ত করো।',
  },
  {
    phaseEn: 'Timed Sprint',
    phaseBn: 'টাইমড রিভিশন',
    titleEn: (s) => `${s}: 25-Min Calm Mock & SM-2 Clear`,
    titleBn: (s) => `${s}: ২৫ মিনিটের মক ও ফ্ল্যাশকার্ড রিভিশন`,
    focusEn: 'Clear all due SM-2 cards and sketch 1 diagram/solution from memory.',
    focusBn: 'বাকি সব SM-2 কার্ড রিভিউ করো এবং না দেখে ১টি চিত্র/অঙ্ক খাতায় লেখো।',
  },
];

/**
 * Generates a calm, realistic 7-day or 14-day daily 25-minute micro-study plan
 * rotating evenly across 1–4 chosen tough subjects.
 */
export function generateMicroStudyPlan(
  selectedTracks: readonly RescueTrackId[],
  duration: StudyPlanDuration,
  examDaysLeft?: number | null,
): StudyPlanTask[] {
  const cleanTracks: RescueTrackId[] = [];
  for (const t of selectedTracks) {
    if (isRescueTrackId(t) && !cleanTracks.includes(t)) {
      cleanTracks.push(t);
    }
    if (cleanTracks.length >= MAX_SELECTED_RESCUE_TRACKS) break;
  }
  const activeTracks: readonly RescueTrackId[] =
    cleanTracks.length > 0 ? cleanTracks : ['math'];

  const totalDays = duration === 7 ? 7 : 14;
  const isUrgent =
    typeof examDaysLeft === 'number' &&
    Number.isFinite(examDaysLeft) &&
    examDaysLeft > 0 &&
    examDaysLeft <= 7;

  const tasks: StudyPlanTask[] = [];

  for (let day = 1; day <= totalDays; day += 1) {
    const trackId = activeTracks[(day - 1) % activeTracks.length];
    const meta = getRescueTrackMeta(trackId);
    const cycleIndex = Math.floor((day - 1) / activeTracks.length);

    let phaseIdx: number;
    if (day === totalDays) {
      // Final day is always a calm confidence-building Timed Sprint & SM-2 sweep
      phaseIdx = RESCUE_PHASES.length - 1;
    } else if (isUrgent && day === 1) {
      // Exam very close -> start immediately with high-yield Ati-Songkhipto + formulas
      phaseIdx = 0;
    } else {
      phaseIdx = cycleIndex % (RESCUE_PHASES.length - 1);
    }

    const template = RESCUE_PHASES[phaseIdx];
    tasks.push({
      day,
      trackId,
      phaseEn: template.phaseEn,
      phaseBn: template.phaseBn,
      titleEn: template.titleEn(meta.shortEn),
      titleBn: template.titleBn(meta.shortBn),
      focusEn: template.focusEn,
      focusBn: template.focusBn,
      minutes: 25,
    });
  }

  return tasks;
}

/* ============================================================================
 * 4. VAULT PERSISTENCE SCHEMA & SANITIZER
 * ========================================================================== */

export interface PassRescueVaultState {
  selectedTracks: RescueTrackId[];
  referredCodes: string[];
  planDuration: StudyPlanDuration;
  examDaysLeft: number;
  completedDays: number[];
  sm2Progress: Record<string, Sm2CardProgress>;
  diagnosticScores: Partial<Record<RescueTrackId, number>>;
  updatedAt: number;
}

export const DEFAULT_PASS_RESCUE_STATE: PassRescueVaultState = {
  selectedTracks: ['math'],
  referredCodes: [],
  planDuration: 14,
  examDaysLeft: 14,
  completedDays: [],
  sm2Progress: {},
  diagnosticScores: {},
  updatedAt: 0,
};

export function sanitizePassRescueState(raw: unknown): PassRescueVaultState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...DEFAULT_PASS_RESCUE_STATE,
      selectedTracks: [...DEFAULT_PASS_RESCUE_STATE.selectedTracks],
      referredCodes: [],
      completedDays: [],
      sm2Progress: {},
      diagnosticScores: {},
    };
  }

  const obj = raw as Partial<PassRescueVaultState>;

  const selectedTracks: RescueTrackId[] = [];
  if (Array.isArray(obj.selectedTracks)) {
    for (const item of obj.selectedTracks) {
      if (isRescueTrackId(item) && !selectedTracks.includes(item)) {
        selectedTracks.push(item);
      }
      if (selectedTracks.length >= MAX_SELECTED_RESCUE_TRACKS) break;
    }
  }
  if (selectedTracks.length === 0) {
    selectedTracks.push('math');
  }

  const referredCodes: string[] = [];
  if (Array.isArray(obj.referredCodes)) {
    for (const code of obj.referredCodes) {
      if (typeof code === 'string') {
        const clean = code.trim().slice(0, 24);
        if (clean && !referredCodes.includes(clean)) {
          referredCodes.push(clean);
        }
      }
      if (referredCodes.length >= 10) break;
    }
  }

  const planDuration: StudyPlanDuration = obj.planDuration === 7 ? 7 : 14;
  const examDaysLeft =
    typeof obj.examDaysLeft === 'number' && Number.isFinite(obj.examDaysLeft)
      ? Math.max(1, Math.min(180, Math.round(obj.examDaysLeft)))
      : 14;

  const completedDays: number[] = [];
  if (Array.isArray(obj.completedDays)) {
    for (const d of obj.completedDays) {
      if (
        typeof d === 'number' &&
        Number.isInteger(d) &&
        d >= 1 &&
        d <= 14 &&
        !completedDays.includes(d)
      ) {
        completedDays.push(d);
      }
    }
  }
  completedDays.sort((a, b) => a - b);

  const sm2Progress: Record<string, Sm2CardProgress> = {};
  if (obj.sm2Progress && typeof obj.sm2Progress === 'object' && !Array.isArray(obj.sm2Progress)) {
    let count = 0;
    for (const [key, val] of Object.entries(obj.sm2Progress)) {
      if (count >= 200) break;
      if (!/^[a-z0-9_-]{3,40}$/.test(key) || !val || typeof val !== 'object') {
        continue;
      }
      const p = val as Partial<Sm2CardProgress>;
      if (
        typeof p.repetitions === 'number' &&
        typeof p.intervalDays === 'number' &&
        typeof p.easeFactor === 'number' &&
        typeof p.dueAt === 'number' &&
        typeof p.lastReviewedAt === 'number'
      ) {
        sm2Progress[key] = {
          cardId: key,
          repetitions: Math.max(0, Math.min(100, Math.round(p.repetitions))),
          intervalDays: Math.max(0, Math.min(3650, Math.round(p.intervalDays))),
          easeFactor: Math.max(
            MIN_SM2_EASE_FACTOR,
            Math.min(4.0, round2(p.easeFactor)),
          ),
          dueAt: Number.isFinite(p.dueAt) ? p.dueAt : 0,
          lastReviewedAt: Number.isFinite(p.lastReviewedAt) ? p.lastReviewedAt : 0,
          lapses:
            typeof p.lapses === 'number' && Number.isFinite(p.lapses)
              ? Math.max(0, Math.min(200, Math.round(p.lapses)))
              : 0,
        };
        count += 1;
      }
    }
  }

  const diagnosticScores: Partial<Record<RescueTrackId, number>> = {};
  if (
    obj.diagnosticScores &&
    typeof obj.diagnosticScores === 'object' &&
    !Array.isArray(obj.diagnosticScores)
  ) {
    for (const [k, v] of Object.entries(obj.diagnosticScores)) {
      if (
        isRescueTrackId(k) &&
        typeof v === 'number' &&
        Number.isFinite(v) &&
        v >= 0 &&
        v <= 5
      ) {
        diagnosticScores[k] = Math.round(v);
      }
    }
  }

  return {
    selectedTracks,
    referredCodes,
    planDuration,
    examDaysLeft,
    completedDays,
    sm2Progress,
    diagnosticScores,
    updatedAt:
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
        ? obj.updatedAt
        : 0,
  };
}
