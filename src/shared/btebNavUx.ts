/**
 * Pure UX Ergonomics helpers for Polytechnic Strangers V7.0 Prompt 4:
 *   1. Clean 3-group BTEB Top Navigation registry & active-group resolution
 *   2. Smart 6-digit BTEB Roll Paste Sanitizer (Messenger / WhatsApp / Bangla digits)
 *   3. Network-Resilient Offline Banner state reducer
 *
 * Pure, zero-DOM, Node.js ESM-safe module with explicit `.ts` imports.
 */

import type { ToolkitRouteTabId } from './seoRoutes.ts';

export type BtebNavGroupId = 'results' | 'calculators' | 'study';

export type BtebNavItemId =
  | 'individual-result'
  | 'squad-check'
  | 'institute-results'
  | 'point-results'
  | 'latest-results'
  | 'gpa-calculator'
  | 'cgpa-calculator'
  | 'form-fillup-fee'
  | 'attendance-age'
  | 'pass-rescue'
  | 'exam-routine'
  | 'booklist'
  | 'bteb-guides'
  | 'flex-card'
  | 'fun-tools';

export interface BtebNavItemDefinition {
  id: BtebNavItemId;
  groupId: BtebNavGroupId;
  kind: 'toolkit' | 'guides';
  toolkitTab?: ToolkitRouteTabId;
  resultSubMode?: 'single' | 'batch';
  path: string;
  labelEn: string;
  labelBn: string;
  descEn: string;
  descBn: string;
  secondary?: boolean;
}

export interface BtebNavGroupDefinition {
  id: BtebNavGroupId;
  labelEn: string;
  labelBn: string;
  items: readonly BtebNavItemDefinition[];
}

export const BTEB_NAV_GROUPS: readonly BtebNavGroupDefinition[] = [
  {
    id: 'results',
    labelEn: 'Results',
    labelBn: 'রেজাল্ট',
    items: [
      {
        id: 'individual-result',
        groupId: 'results',
        kind: 'toolkit',
        toolkitTab: 'results',
        resultSubMode: 'single',
        path: '/bteb-result',
        labelEn: 'Individual Result',
        labelBn: 'একক রোল রেজাল্ট',
        descEn: 'Check any 6-digit roll across all published sheets',
        descBn: 'যেকোনো ৬-ডিজিট রোলের সব পর্বের রেজাল্ট',
      },
      {
        id: 'squad-check',
        groupId: 'results',
        kind: 'toolkit',
        toolkitTab: 'results',
        resultSubMode: 'batch',
        path: '/bteb-result',
        labelEn: 'Squad Check (10 Rolls)',
        labelBn: 'বন্ধুদের রেজাল্ট (১০ রোল)',
        descEn: 'Compare up to 10 friends’ results at once',
        descBn: 'একসাথে ১০ জন বন্ধুর রেজাল্ট দেখো',
      },
      {
        id: 'institute-results',
        groupId: 'results',
        kind: 'toolkit',
        toolkitTab: 'institutes',
        path: '/institute-results',
        labelEn: 'Institute Results',
        labelBn: 'ইনস্টিটিউট রেজাল্ট',
        descEn: 'Pass rates & roll lists for 127+ Polytechnics',
        descBn: '১২৭+ পলিটেকনিকের পাসের হার ও রোল তালিকা',
      },
      {
        id: 'point-results',
        groupId: 'results',
        kind: 'toolkit',
        toolkitTab: 'point-results',
        path: '/point-results',
        labelEn: 'Point / Merit Explorer',
        labelBn: 'পয়েন্ট ও মেরিট রেজাল্ট',
        descEn: 'Browse GPA 4.00 & merit tiers across sheets',
        descBn: 'জিপিএ ৪.০০ ও গ্রেড ভিত্তিক মেরিট তালিকা',
      },
      {
        id: 'latest-results',
        groupId: 'results',
        kind: 'toolkit',
        toolkitTab: 'latest-results',
        path: '/latest-results',
        labelEn: 'Latest Results',
        labelBn: 'সর্বশেষ রেজাল্ট',
        descEn: 'Newest published Regular, Irregular & Re-Results',
        descBn: 'নতুন প্রকাশিত রেগুলার ও ইরেগুলার শিট',
      },
    ],
  },
  {
    id: 'calculators',
    labelEn: 'Calculators',
    labelBn: 'ক্যালকুলেটর',
    items: [
      {
        id: 'gpa-calculator',
        groupId: 'calculators',
        kind: 'toolkit',
        toolkitTab: 'gpa',
        path: '/gpa-calculator',
        labelEn: 'Semester GPA Calculator',
        labelBn: 'সেমিস্টার জিপিএ ক্যালকুলেটর',
        descEn: 'Official 4.00 scale by subject marks or grade',
        descBn: 'নম্বর বা গ্রেড দিয়ে অফিসিয়াল ৪.০০ জিপিএ',
      },
      {
        id: 'cgpa-calculator',
        groupId: 'calculators',
        kind: 'toolkit',
        toolkitTab: 'cgpa',
        path: '/cgpa-calculator',
        labelEn: 'CGPA & Target Simulator',
        labelBn: 'সিজিপিএ ও টার্গেট সিমুলেটর',
        descEn: 'Probidhan 2022/2016 8-semester CGPA planner',
        descBn: 'প্রবিধান ২০২২ ও ২০১৬ চূড়ান্ত সিজিপিএ হিসাব',
      },
      {
        id: 'form-fillup-fee',
        groupId: 'calculators',
        kind: 'toolkit',
        toolkitTab: 'fee',
        path: '/form-fillup-fee',
        labelEn: 'Form Fill-up Fee',
        labelBn: 'ফর্ম ফিলাপ ফি',
        descEn: 'Regular & Referred board exam fee estimator',
        descBn: 'রেগুলার ও রেফার্ড পরীক্ষার ফি আনুমানিক হিসাব',
      },
      {
        id: 'attendance-age',
        groupId: 'calculators',
        kind: 'toolkit',
        toolkitTab: 'calculators',
        path: '/toolkit',
        labelEn: '75% Attendance & Age',
        labelBn: '৭৫% হাজিরা ও বয়স',
        descEn: 'Safe-bunk calculator & Govt job age check',
        descBn: 'কত ক্লাস করলে ৭৫% থাকবে ও চাকরির বয়স',
      },
    ],
  },
  {
    id: 'study',
    labelEn: 'Study & Routine',
    labelBn: 'পড়াশোনা ও রুটিন',
    items: [
      {
        id: 'pass-rescue',
        groupId: 'study',
        kind: 'toolkit',
        toolkitTab: 'rescue',
        path: '/toolkit',
        labelEn: 'Pass Rescue Plan',
        labelBn: 'পাস রেসকিউ প্ল্যান',
        descEn: 'Smart revision cards & 14-day referred study plan',
        descBn: 'স্মার্ট রিভিশন কার্ড ও ১৪ দিনের পাস প্ল্যান',
      },
      {
        id: 'exam-routine',
        groupId: 'study',
        kind: 'toolkit',
        toolkitTab: 'notices',
        path: '/exam-routine',
        labelEn: 'Exam Routines & Custom Builder',
        labelBn: 'পরীক্ষার রুটিন ও কাস্টম বিল্ডার',
        descEn: 'Build your own exam routine card & calendar file',
        descBn: 'নিজের পরীক্ষার রুটিন কার্ড ও ক্যালেন্ডার বানাও',
      },
      {
        id: 'booklist',
        groupId: 'study',
        kind: 'toolkit',
        toolkitTab: 'booklist',
        path: '/bteb-booklist',
        labelEn: 'Booklists (2022/2016)',
        labelBn: 'বুকলিস্ট ও কোড (২০২২/২০১৬)',
        descEn: 'All 8 departments & 5-digit subject code lookup',
        descBn: 'সব ডিপার্টমেন্টের বই ও বিষয় কোড খুঁজো',
      },
      {
        id: 'bteb-guides',
        groupId: 'study',
        kind: 'guides',
        path: '/guides',
        labelEn: 'BTEB Guides',
        labelBn: 'বিটিইবি গাইডস',
        descEn: 'Simple Bangla & English guides for BTEB rules',
        descBn: 'রেজাল্ট, সিজিপিএ ও রেফার্ডের সহজ গাইড',
      },
      {
        id: 'flex-card',
        groupId: 'study',
        kind: 'toolkit',
        toolkitTab: 'flex',
        path: '/toolkit',
        labelEn: 'Polytechnic ID Flex Card',
        labelBn: 'পলিটেকনিক আইডি কার্ড',
        descEn: 'Create a 9:16 story card for your campus',
        descBn: 'তোমার ক্যাম্পাসের ৯:১৬ স্টোরি কার্ড বানাও',
        secondary: true,
      },
      {
        id: 'fun-tools',
        groupId: 'study',
        kind: 'toolkit',
        toolkitTab: 'fun',
        path: '/toolkit',
        labelEn: 'Campus Vibe & Excuse',
        labelBn: 'ক্যাম্পাস ভাইব ও এক্সকিউজ',
        descEn: 'Fun semester fortune card & late-class excuse',
        descBn: 'মজার সেমিস্টার ফরচুন ও লেট এক্সকিউজ',
        secondary: true,
      },
    ],
  },
] as const;

const NAV_ITEM_BY_ID = new Map<BtebNavItemId, BtebNavItemDefinition>(
  BTEB_NAV_GROUPS.flatMap((group) => group.items.map((item) => [item.id, item])),
);

export function resolveNavItemRoute(
  itemId: BtebNavItemId,
): BtebNavItemDefinition | null {
  return NAV_ITEM_BY_ID.get(itemId) ?? null;
}

export type BtebActiveNavTarget =
  | { kind: 'toolkit'; tab: ToolkitRouteTabId; resultSubMode?: 'single' | 'batch' }
  | { kind: 'guides' };

export function getActiveNavGroupForTarget(
  target: BtebActiveNavTarget,
): BtebNavGroupId {
  if (target.kind === 'guides') return 'study';
  switch (target.tab) {
    case 'results':
    case 'institutes':
    case 'point-results':
    case 'latest-results':
      return 'results';
    case 'gpa':
    case 'cgpa':
    case 'fee':
    case 'calculators':
      return 'calculators';
    case 'rescue':
    case 'notices':
    case 'booklist':
    case 'flex':
    case 'fun':
      return 'study';
  }
}

export function isNavItemActive(
  item: BtebNavItemDefinition,
  target: BtebActiveNavTarget,
): boolean {
  if (item.kind === 'guides') {
    return target.kind === 'guides';
  }
  if (target.kind !== 'toolkit' || item.toolkitTab !== target.tab) {
    return false;
  }
  if (item.toolkitTab === 'results' && item.resultSubMode) {
    const activeSub = target.resultSubMode ?? 'single';
    return item.resultSubMode === activeSub;
  }
  return true;
}

/**
 * Sanitizes any pasted text from Messenger, WhatsApp, SMS, or URLs into a clean
 * 6-digit BTEB roll number (or up to 6 digits if partial).
 *
 * Examples:
 *  - "Roll: 874-009" -> "874009"
 *  - "রোলঃ ৮৭৪-০০৯" -> "874009"
 *  - "My roll is 654 321 (4th Sem)" -> "654321"
 *  - "https://polytechnicstrangers.bd/bteb-result?roll=551234" -> "551234"
 *  - "12-34" -> "1234"
 */
export function sanitizePastedRoll(raw: string): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Convert Bengali numerals (০-৯) to ASCII (0-9)
  const ascii = trimmed.replace(/[০-৯]/g, (ch) =>
    String(ch.charCodeAt(0) - 0x09e6),
  );

  // 1. Check for an explicit ?roll=123456 or #roll=123456 query parameter first
  const queryRoll = /(?:[?&#]|^)roll=(\d{6})(?:\D|$)/i.exec(ascii);
  if (queryRoll?.[1]) {
    return queryRoll[1];
  }

  // 2. Match a 6-digit roll that may contain internal dashes, spaces, or underscores
  //    (e.g. "Roll: 874-009", "654 321", "87-40-09") without accidentally swallowing
  //    separate numbers like "4th sem" in "My roll is 654 321 (4th Sem)".
  const groupedRollMatch = ascii.match(/(?<!\d)(\d(?:[-_\s]?\d){5})(?!\d)/);
  if (groupedRollMatch?.[1]) {
    return groupedRollMatch[1].replace(/\D/g, '');
  }

  // 3. Match any standalone 6-digit block
  const exactSix = ascii.match(/(?<!\d)(\d{6})(?!\d)/);
  if (exactSix?.[1]) {
    return exactSix[1];
  }

  // 4. Fallback: strip all non-digits and cap to 6 digits (handles partial input like "12-34")
  return ascii.replace(/\D/g, '').slice(0, 6);
}

// ============================================================================
// Network-Resilient Offline Indicator State Machine (Pure & Testable)
// ============================================================================

export interface OfflineStatusState {
  isOnline: boolean;
  dismissed: boolean;
}

export type OfflineStatusAction =
  | { type: 'online' }
  | { type: 'offline' }
  | { type: 'dismiss' };

export function createOfflineStatusState(
  initialOnline = true,
): OfflineStatusState {
  return {
    isOnline: Boolean(initialOnline),
    dismissed: false,
  };
}

export function reduceOfflineStatusState(
  state: OfflineStatusState,
  action: OfflineStatusAction,
): OfflineStatusState {
  switch (action.type) {
    case 'online':
      return { isOnline: true, dismissed: false };
    case 'offline':
      // Fresh offline drop resets dismissed so user always sees the calm reassurance banner
      return { isOnline: false, dismissed: state.isOnline ? false : state.dismissed };
    case 'dismiss':
      return state.isOnline ? state : { ...state, dismissed: true };
  }
}

export function getOfflineBannerModel(
  state: OfflineStatusState,
  lang: 'en' | 'bn',
): { visible: boolean; message: string } {
  if (state.isOnline || state.dismissed) {
    return { visible: false, message: '' };
  }
  return {
    visible: true,
    message:
      lang === 'bn'
        ? 'তুমি এখন অফলাইনে — সেভ করা রেজাল্ট, সিজিপিএ/জিপিএ ক্যালকুলেটর, বুকলিস্ট ও পাস রেসকিউ এখনো কাজ করবে!'
        : "You're offline — Cached results, CGPA/GPA calculators, Booklists & Pass Rescue still work!",
  };
}
