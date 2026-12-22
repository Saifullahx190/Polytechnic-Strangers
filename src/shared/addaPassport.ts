/**
 * Local "Adda Passport" Streak & Cosmetic Story Card Accent Engine
 *
 * 100% privacy-first & on-device (persisted in IndexedDB via `localVault`
 * and synchronized across tabs via `BroadcastChannel` — zero accounts, zero server tracking).
 *
 * - Daily streak rollover uses Bangladesh Standard Time (UTC+6, fixed +06:00).
 * - Tracks consecutive daily visits, peaceful completed chats, and Arcade wins.
 * - Unlocks 3 Blueprint Story Card border accents:
 *     1) Emerald Classic (unlocked by default)
 *     2) Night Owl Amber (unlocked at 3 peaceful chats OR Day 3 streak)
 *     3) DUET Titanium (unlocked at 1 Arcade win OR Day 7 streak)
 */

export type StoryCardBorderAccentId =
  | 'emerald_classic'
  | 'night_owl_amber'
  | 'duet_titanium';

export type PassportStreakTierId = 'fresher' | 'regular' | 'legend';

export interface AddaPassportData {
  currentStreak: number;
  longestStreak: number;
  lastVisitBdDate: string | null; // YYYY-MM-DD in Bangladesh Time (UTC+6)
  totalVisits: number;
  peacefulChats: number;
  arcadeWins: number;
  selectedAccent: StoryCardBorderAccentId;
  updatedAt: number;
}

export interface PassportStreakRankMeta {
  id: PassportStreakTierId;
  minDays: number;
  labelEn: string;
  labelBn: string;
  shortEn: string;
  shortBn: string;
}

export interface StoryCardBorderAccentMeta {
  id: StoryCardBorderAccentId;
  nameEn: string;
  nameBn: string;
  unlockHintEn: string;
  unlockHintBn: string;
  swatchHex: string;
  frameStroke: string;
  cornerStroke: string;
  glowTopRgba: string;
  glowMidRgba: string;
  headerTextHex: string;
  badgeFill: string;
  badgeStroke: string;
  badgeTextHex: string;
  arcStartHex: string;
  arcMidHex: string;
  arcEndHex: string;
  footerLabel: string;
}

export const BD_UTC_OFFSET_MS = 6 * 60 * 60 * 1000;

export const DEFAULT_ADDA_PASSPORT: AddaPassportData = {
  currentStreak: 1,
  longestStreak: 1,
  lastVisitBdDate: null,
  totalVisits: 0,
  peacefulChats: 0,
  arcadeWins: 0,
  selectedAccent: 'emerald_classic',
  updatedAt: 0,
};

export const PASSPORT_STREAK_RANKS: readonly PassportStreakRankMeta[] = [
  {
    id: 'fresher',
    minDays: 1,
    labelEn: 'Day 1 Fresher',
    labelBn: 'দিন ১ ফ্রেশার',
    shortEn: 'Fresher',
    shortBn: 'ফ্রেশার',
  },
  {
    id: 'regular',
    minDays: 3,
    labelEn: 'Day 3 Regular',
    labelBn: 'দিন ৩ রেগুলার',
    shortEn: 'Regular',
    shortBn: 'রেগুলার',
  },
  {
    id: 'legend',
    minDays: 7,
    labelEn: 'Day 7 Campus Legend',
    labelBn: 'দিন ৭ ক্যাম্পাস লিজেন্ড',
    shortEn: 'Campus Legend',
    shortBn: 'ক্যাম্পাস লিজেন্ড',
  },
];

export const STORY_CARD_BORDER_ACCENTS: readonly StoryCardBorderAccentMeta[] = [
  {
    id: 'emerald_classic',
    nameEn: 'Emerald Classic',
    nameBn: 'এমেরাল্ড ক্লাসিক',
    unlockHintEn: 'Unlocked by default',
    unlockHintBn: 'শুরু থেকেই আনলকড',
    swatchHex: '#10b981',
    frameStroke: 'rgba(16, 185, 129, 0.34)',
    cornerStroke: 'rgba(52, 211, 153, 0.72)',
    glowTopRgba: 'rgba(16, 185, 129, 0.22)',
    glowMidRgba: 'rgba(6, 182, 212, 0.06)',
    headerTextHex: '#34d399',
    badgeFill: 'rgba(16, 185, 129, 0.14)',
    badgeStroke: 'rgba(52, 211, 153, 0.45)',
    badgeTextHex: '#a7f3d0',
    arcStartHex: '#10b981',
    arcMidHex: '#2dd4bf',
    arcEndHex: '#38bdf8',
    footerLabel: 'EMERALD CLASSIC',
  },
  {
    id: 'night_owl_amber',
    nameEn: 'Night Owl Amber',
    nameBn: 'নাইট আউল অ্যাম্বার',
    unlockHintEn: '3 peaceful chats or Day 3 streak',
    unlockHintBn: '৩টি শান্তিপূর্ণ চ্যাট বা ৩ দিনের স্ট্রিক',
    swatchHex: '#f59e0b',
    frameStroke: 'rgba(245, 158, 11, 0.42)',
    cornerStroke: 'rgba(251, 191, 36, 0.80)',
    glowTopRgba: 'rgba(245, 158, 11, 0.22)',
    glowMidRgba: 'rgba(217, 119, 6, 0.07)',
    headerTextHex: '#fbbf24',
    badgeFill: 'rgba(245, 158, 11, 0.15)',
    badgeStroke: 'rgba(251, 191, 36, 0.5)',
    badgeTextHex: '#fde68a',
    arcStartHex: '#f59e0b',
    arcMidHex: '#fbbf24',
    arcEndHex: '#fb923c',
    footerLabel: 'NIGHT OWL AMBER',
  },
  {
    id: 'duet_titanium',
    nameEn: 'DUET Titanium',
    nameBn: 'ডুয়েট টাইটানিয়াম',
    unlockHintEn: '1 Arcade win or Day 7 streak',
    unlockHintBn: '১টি আর্কেড জয় বা ৭ দিনের স্ট্রিক',
    swatchHex: '#cbd5e1',
    frameStroke: 'rgba(203, 213, 225, 0.42)',
    cornerStroke: 'rgba(226, 232, 240, 0.85)',
    glowTopRgba: 'rgba(148, 163, 184, 0.22)',
    glowMidRgba: 'rgba(56, 189, 248, 0.08)',
    headerTextHex: '#e2e8f0',
    badgeFill: 'rgba(148, 163, 184, 0.16)',
    badgeStroke: 'rgba(226, 232, 240, 0.5)',
    badgeTextHex: '#f1f5f9',
    arcStartHex: '#e2e8f0',
    arcMidHex: '#94a3b8',
    arcEndHex: '#38bdf8',
    footerLabel: 'DUET TITANIUM',
  },
];

const ACCENT_MAP: Record<StoryCardBorderAccentId, StoryCardBorderAccentMeta> = {
  emerald_classic: STORY_CARD_BORDER_ACCENTS[0],
  night_owl_amber: STORY_CARD_BORDER_ACCENTS[1],
  duet_titanium: STORY_CARD_BORDER_ACCENTS[2],
};

const BD_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function getStoryCardBorderAccentMeta(
  id?: StoryCardBorderAccentId | null,
): StoryCardBorderAccentMeta {
  if (id && id in ACCENT_MAP) {
    return ACCENT_MAP[id];
  }
  return ACCENT_MAP.emerald_classic;
}

export function isValidStoryCardBorderAccent(
  val: unknown,
): val is StoryCardBorderAccentId {
  return (
    val === 'emerald_classic' ||
    val === 'night_owl_amber' ||
    val === 'duet_titanium'
  );
}

/**
 * Computes the calendar date key (`YYYY-MM-DD`) in Bangladesh Standard Time (UTC+6).
 * Strictly independent of the user's device timezone.
 */
export function getBdDateKey(nowMs = Date.now()): string {
  const shifted = new Date(nowMs + BD_UTC_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Exact whole-day difference (`nextKey - prevKey`) between two `YYYY-MM-DD` date keys.
 */
export function diffBdDateKeys(prevKey: string, nextKey: string): number | null {
  const mPrev = BD_DATE_RE.exec(prevKey);
  const mNext = BD_DATE_RE.exec(nextKey);
  if (!mPrev || !mNext) return null;

  const prevUtc = Date.UTC(
    Number(mPrev[1]),
    Number(mPrev[2]) - 1,
    Number(mPrev[3]),
  );
  const nextUtc = Date.UTC(
    Number(mNext[1]),
    Number(mNext[2]) - 1,
    Number(mNext[3]),
  );
  return Math.round((nextUtc - prevUtc) / 86_400_000);
}

export function isStoryCardAccentUnlocked(
  passport: AddaPassportData,
  accentId: StoryCardBorderAccentId,
): boolean {
  if (accentId === 'emerald_classic') return true;
  if (accentId === 'night_owl_amber') {
    return (
      passport.peacefulChats >= 3 ||
      passport.longestStreak >= 3 ||
      passport.currentStreak >= 3
    );
  }
  if (accentId === 'duet_titanium') {
    return (
      passport.arcadeWins >= 1 ||
      passport.longestStreak >= 7 ||
      passport.currentStreak >= 7
    );
  }
  return false;
}

export function getUnlockedStoryCardAccents(
  passport: AddaPassportData,
): StoryCardBorderAccentId[] {
  return STORY_CARD_BORDER_ACCENTS.filter((a) =>
    isStoryCardAccentUnlocked(passport, a.id),
  ).map((a) => a.id);
}

export function getPassportStreakRank(
  currentStreak: number,
): PassportStreakRankMeta {
  const safeDays = Math.max(1, Math.floor(currentStreak));
  if (safeDays >= 7) return PASSPORT_STREAK_RANKS[2];
  if (safeDays >= 3) return PASSPORT_STREAK_RANKS[1];
  return PASSPORT_STREAK_RANKS[0];
}

export function sanitizeAddaPassport(raw: unknown): AddaPassportData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_ADDA_PASSPORT };
  }
  const obj = raw as Partial<AddaPassportData>;
  const clampInt = (v: unknown, min: number, max: number, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v)
      ? Math.max(min, Math.min(max, Math.floor(v)))
      : fallback;

  const currentStreak = clampInt(obj.currentStreak, 1, 3650, 1);
  const longestStreak = Math.max(
    currentStreak,
    clampInt(obj.longestStreak, 1, 3650, currentStreak),
  );
  const lastVisitBdDate =
    typeof obj.lastVisitBdDate === 'string' && BD_DATE_RE.test(obj.lastVisitBdDate)
      ? obj.lastVisitBdDate
      : null;
  const totalVisits = clampInt(obj.totalVisits, 0, 100_000, 0);
  const peacefulChats = clampInt(obj.peacefulChats, 0, 100_000, 0);
  const arcadeWins = clampInt(obj.arcadeWins, 0, 100_000, 0);
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt >= 0
      ? obj.updatedAt
      : 0;

  const candidate: AddaPassportData = {
    currentStreak,
    longestStreak,
    lastVisitBdDate,
    totalVisits,
    peacefulChats,
    arcadeWins,
    selectedAccent: 'emerald_classic',
    updatedAt,
  };

  if (
    isValidStoryCardBorderAccent(obj.selectedAccent) &&
    isStoryCardAccentUnlocked(candidate, obj.selectedAccent)
  ) {
    candidate.selectedAccent = obj.selectedAccent;
  }

  return candidate;
}

/**
 * Records a daily visit using Bangladesh (UTC+6) calendar date rollover.
 * - First visit: starts at Day 1 streak, totalVisits = 1.
 * - Same BD day: idempotent (no streak inflation on page reloads).
 * - Next consecutive BD day (diff === 1): increments currentStreak & longestStreak.
 * - Missed >= 1 BD day (diff > 1): resets currentStreak to 1 while preserving longestStreak.
 * - Backwards device clock (diff < 0): leaves state untouched to prevent accidental reset.
 */
export function recordDailyVisit(
  passport: AddaPassportData,
  nowMs = Date.now(),
): { next: AddaPassportData; changed: boolean } {
  const clean = sanitizeAddaPassport(passport);
  const todayBd = getBdDateKey(nowMs);

  if (!clean.lastVisitBdDate) {
    return {
      changed: true,
      next: {
        ...clean,
        currentStreak: 1,
        longestStreak: Math.max(1, clean.longestStreak),
        lastVisitBdDate: todayBd,
        totalVisits: Math.max(1, clean.totalVisits + 1),
        updatedAt: nowMs,
      },
    };
  }

  const dayDiff = diffBdDateKeys(clean.lastVisitBdDate, todayBd);
  if (dayDiff === null || dayDiff <= 0) {
    return { next: clean, changed: false };
  }

  const nextStreak = dayDiff === 1 ? clean.currentStreak + 1 : 1;
  return {
    changed: true,
    next: {
      ...clean,
      currentStreak: nextStreak,
      longestStreak: Math.max(clean.longestStreak, nextStreak),
      lastVisitBdDate: todayBd,
      totalVisits: clean.totalVisits + 1,
      updatedAt: nowMs,
    },
  };
}

export function recordPeacefulChat(
  passport: AddaPassportData,
  nowMs = Date.now(),
): AddaPassportData {
  const clean = sanitizeAddaPassport(passport);
  return {
    ...clean,
    peacefulChats: clean.peacefulChats + 1,
    updatedAt: nowMs,
  };
}

export function recordArcadeWin(
  passport: AddaPassportData,
  nowMs = Date.now(),
): AddaPassportData {
  const clean = sanitizeAddaPassport(passport);
  return {
    ...clean,
    arcadeWins: clean.arcadeWins + 1,
    updatedAt: nowMs,
  };
}

export function selectStoryCardAccent(
  passport: AddaPassportData,
  accentId: StoryCardBorderAccentId,
  nowMs = Date.now(),
): { next: AddaPassportData; applied: boolean } {
  const clean = sanitizeAddaPassport(passport);
  if (!isStoryCardAccentUnlocked(clean, accentId)) {
    return { next: clean, applied: false };
  }
  return {
    applied: true,
    next: {
      ...clean,
      selectedAccent: accentId,
      updatedAt: nowMs,
    },
  };
}
