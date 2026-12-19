export const CHEMISTRY_STAMP_UNLOCK_POINTS = 15;
export const MAX_CHEMISTRY_POINTS = 100;

export type ChemistryTier = 'spark' | 'warming' | 'vibing' | 'legendary';

export interface ChemistryState {
  points: number;
  tier: ChemistryTier;
  stampsUnlocked: boolean;
}

export const VIBE_STAMPS = [
  {
    id: 'pro_coder',
    titleEn: 'Pro Coder Energy',
    titleBn: 'প্রো কোডার এনার্জি',
    subtitleEn: 'Logic clean, caffeine high',
    subtitleBn: 'লজিক ক্লিন, ক্যাফেইন হাই',
    accentBg: 'bg-cyan-500/15 dark:bg-cyan-500/20',
    accentBorder: 'border-cyan-500/40',
    accentText: 'text-cyan-700 dark:text-cyan-300',
    tag: 'CST',
  },
  {
    id: 'backbencher',
    titleEn: 'Backbencher Legend',
    titleBn: 'ব্যাকবেঞ্চার লিজেন্ড',
    subtitleEn: 'Last bench, first in adda',
    subtitleBn: 'শেষ বেঞ্চ, আড্ডায় ফার্স্ট',
    accentBg: 'bg-amber-500/15 dark:bg-amber-500/20',
    accentBorder: 'border-amber-500/40',
    accentText: 'text-amber-700 dark:text-amber-300',
    tag: 'LEGEND',
  },
  {
    id: 'lab_partner',
    titleEn: 'Lab Partner Material',
    titleBn: 'ল্যাব পার্টনার ম্যাটেরিয়াল',
    subtitleEn: 'Zero burnt resistors guaranteed',
    subtitleBn: 'সার্কিট ও ল্যাব রিপোর্ট সলিড',
    accentBg: 'bg-emerald-500/15 dark:bg-emerald-500/20',
    accentBorder: 'border-emerald-500/40',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    tag: 'LAB',
  },
  {
    id: 'chaa_adda',
    titleEn: 'Chaa-Adda Vibe',
    titleBn: 'চা-আড্ডা ভাইব',
    subtitleEn: 'Campus tong-er best conversation',
    subtitleBn: 'ক্যাম্পাস টং-এর সেরা আড্ডা',
    accentBg: 'bg-orange-500/15 dark:bg-orange-500/20',
    accentBorder: 'border-orange-500/40',
    accentText: 'text-orange-700 dark:text-orange-300',
    tag: 'ADDA',
  },
  {
    id: 'duet_bound',
    titleEn: 'DUET Bound',
    titleBn: 'ডুয়েট বাউন্ড',
    subtitleEn: 'Gazipur dream unlocked',
    subtitleBn: 'গাজীপুরের স্বপ্ন চালু',
    accentBg: 'bg-violet-500/15 dark:bg-violet-500/20',
    accentBorder: 'border-violet-500/40',
    accentText: 'text-violet-700 dark:text-violet-300',
    tag: 'DUET',
  },
] as const;

export type VibeStampId = (typeof VIBE_STAMPS)[number]['id'];

const VALID_STAMP_IDS = new Set<string>(VIBE_STAMPS.map((s) => s.id));

export function isValidVibeStampId(value: unknown): value is VibeStampId {
  return typeof value === 'string' && VALID_STAMP_IDS.has(value);
}

export function getVibeStamp(id: VibeStampId) {
  return VIBE_STAMPS.find((s) => s.id === id) ?? VIBE_STAMPS[0];
}

export function computeChemistryState(rawPoints: number): ChemistryState {
  const points = Math.max(0, Math.min(MAX_CHEMISTRY_POINTS, Math.round(rawPoints)));
  const tier: ChemistryTier =
    points >= 80
      ? 'legendary'
      : points >= 45
        ? 'vibing'
        : points >= CHEMISTRY_STAMP_UNLOCK_POINTS
          ? 'warming'
          : 'spark';
  return {
    points,
    tier,
    stampsUnlocked: points >= CHEMISTRY_STAMP_UNLOCK_POINTS,
  };
}
