/**
 * Bounded Server-Side Anonymized Activity Ring Buffer (Zero-PII)
 *
 * Feeds the calm single-line Ambient Activity Ticker on the Landing Page.
 * Coalesced inside the existing 3-second BroadcastCoalescer (`stats:campus_pulse`)
 * so it adds zero extra WebSocket ticks or server timers.
 *
 * Privacy Contract:
 * - NEVER stores user IDs, socket IDs, IPs, nicknames, roll numbers, or raw chat/confession text.
 * - Accepts ONLY whitelisted campus names, department codes, confession categories, or fixed milestone labels.
 */

import type { Department } from './constants.ts';
import { getShortDepartmentName } from './departmentTheme.ts';
import { ANY_INSTITUTE, OTHER_INSTITUTE } from './institutes.ts';
import {
  CONFESSION_CATEGORY_META,
  type ConfessionCategory,
} from './confessions.ts';
import { stripControlAndBidi } from './validation.ts';

export type ActivityEventKind =
  | 'match'
  | 'viva'
  | 'arcade'
  | 'confession'
  | 'toolkit'
  | 'tong';

export interface AmbientActivityItem {
  id: string;
  kind: ActivityEventKind;
  textEn: string;
  textBn: string;
  createdAt: number;
}

export const DEFAULT_ACTIVITY_BUFFER_CAPACITY = 20;
export const DEFAULT_ACTIVITY_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const DEFAULT_ACTIVITY_SNAPSHOT_LIMIT = 8;
export const ACTIVITY_DEDUPE_WINDOW_MS = 4_000;

const CAMPUS_SHORT_OVERRIDES: Record<string, { en: string; bn: string }> = {
  'Dhaka Polytechnic Institute': { en: 'Dhaka Poly', bn: 'ঢাকা পলি' },
  'Dhaka Mohila Polytechnic Institute': { en: 'Dhaka Mohila Poly', bn: 'ঢাকা মহিলা পলি' },
  'Chattogram Polytechnic Institute': { en: 'CTG Poly', bn: 'চট্টগ্রাম পলি' },
  'Rajshahi Polytechnic Institute': { en: 'Rajshahi Poly', bn: 'রাজশাহী পলি' },
  'Khulna Polytechnic Institute': { en: 'Khulna Poly', bn: 'খুলনা পলি' },
  'Sylhet Polytechnic Institute': { en: 'Sylhet Poly', bn: 'সিলেট পলি' },
  'Barishal Polytechnic Institute': { en: 'Barishal Poly', bn: 'বরিশাল পলি' },
  'Rangpur Polytechnic Institute': { en: 'Rangpur Poly', bn: 'রংপুর পলি' },
  'Mymensingh Polytechnic Institute': { en: 'Mymensingh Poly', bn: 'ময়মনসিংহ পলি' },
  'Cumilla Polytechnic Institute': { en: 'Cumilla Poly', bn: 'কুমিল্লা পলি' },
  'Bogura Polytechnic Institute': { en: 'Bogura Poly', bn: 'বগুড়া পলি' },
  'Feni Polytechnic Institute': { en: 'Feni Poly', bn: 'ফেনী পলি' },
  'Feni Computer Institute': { en: 'Feni Computer', bn: 'ফেনী কম্পিউটার' },
  'Daffodil Polytechnic Institute': { en: 'Daffodil Poly', bn: 'ড্যাফোডিল পলি' },
  'Shyamoli Ideal Polytechnic Institute': { en: 'Shyamoli Ideal', bn: 'শ্যামলী আইডিয়াল' },
  'Graphic Arts Institute': { en: 'Graphic Arts', bn: 'গ্রাফিক আর্টস' },
  'Bangladesh Sweden Polytechnic Institute': { en: 'BSPI Kaptai', bn: 'বিএসপিআই কাপ্তাই' },
};

/**
 * Shortens an official Polytechnic Institute name cleanly for compact ticker display.
 * Returns null for generic/blank selections so no noisy labels leak into the strip.
 */
export function shortenInstituteForTicker(
  institute: string | null | undefined,
): { en: string; bn: string } | null {
  if (typeof institute !== 'string') return null;
  const cleaned = stripControlAndBidi(institute, false).replace(/\s+/g, ' ').trim();
  if (!cleaned || cleaned === ANY_INSTITUTE || cleaned === OTHER_INSTITUTE) {
    return null;
  }
  const override = CAMPUS_SHORT_OVERRIDES[cleaned];
  if (override) return override;

  const compact = cleaned
    .replace(/\bPolytechnic Institute\b/i, 'Poly')
    .replace(/\bInstitute of Science & Technology\b/i, 'IST')
    .replace(/\bInstitute of Technology\b/i, 'IT')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const clipped = compact.length > 22 ? `${compact.slice(0, 21).trimEnd()}…` : compact;
  return { en: clipped, bn: clipped };
}

/**
 * Honest baseline milestones shown only when the server has just booted
 * and zero live events have accumulated yet (never fakes user activity).
 */
export const BASELINE_AMBIENT_ITEMS: readonly AmbientActivityItem[] = [
  {
    id: 'base_network',
    kind: 'match',
    textEn: '127+ Govt & Private Polytechnics across 8 divisions',
    textBn: '৮ বিভাগের ১২৭+ সরকারি ও বেসরকারি পলিটেকনিক যুক্ত',
    createdAt: 0,
  },
  {
    id: 'base_e2ee',
    kind: 'arcade',
    textEn: 'End-to-end encrypted 1-on-1 chats with 12 live Arcade games',
    textBn: 'এন্ড-টু-এন্ড এনক্রিপ্টেড ১-অন-১ চ্যাট ও ১২টি লাইভ আর্কেড গেম',
    createdAt: 0,
  },
  {
    id: 'base_toolkit',
    kind: 'toolkit',
    textEn: 'Offline-ready BTEB CGPA, 75% Attendance & Result Finder',
    textBn: 'অফলাইন-রেডি BTEB CGPA, ৭৫% হাজিরা ও রেজাল্ট ফাইন্ডার',
    createdAt: 0,
  },
];

export class ActivityTickerBuffer {
  private readonly capacity: number;
  private readonly ttlMs: number;
  private readonly dedupeWindowMs: number;
  private readonly items: AmbientActivityItem[] = [];
  private seq = 0;

  constructor(options?: {
    capacity?: number;
    ttlMs?: number;
    dedupeWindowMs?: number;
  }) {
    this.capacity = Math.max(4, Math.min(100, options?.capacity ?? DEFAULT_ACTIVITY_BUFFER_CAPACITY));
    this.ttlMs = Math.max(10_000, options?.ttlMs ?? DEFAULT_ACTIVITY_TTL_MS);
    this.dedupeWindowMs = Math.max(0, options?.dedupeWindowMs ?? ACTIVITY_DEDUPE_WINDOW_MS);
  }

  private push(
    kind: ActivityEventKind,
    textEn: string,
    textBn: string,
    now = Date.now(),
  ): AmbientActivityItem | null {
    const cleanEn = stripControlAndBidi(textEn, false).replace(/\s+/g, ' ').trim().slice(0, 84);
    const cleanBn = stripControlAndBidi(textBn, false).replace(/\s+/g, ' ').trim().slice(0, 96);
    if (!cleanEn || !cleanBn) return null;

    this.prune(now);

    const latest = this.items[0];
    if (
      latest &&
      latest.kind === kind &&
      latest.textEn === cleanEn &&
      now - latest.createdAt < this.dedupeWindowMs
    ) {
      return null;
    }

    this.seq += 1;
    const item: AmbientActivityItem = {
      id: `act_${now.toString(36)}_${this.seq.toString(36)}`,
      kind,
      textEn: cleanEn,
      textBn: cleanBn,
      createdAt: now,
    };

    this.items.unshift(item);
    if (this.items.length > this.capacity) {
      this.items.length = this.capacity;
    }
    return item;
  }

  recordMatch(params: {
    instituteA?: string | null;
    instituteB?: string | null;
    departmentA?: Department | null;
    departmentB?: Department | null;
    studyMode?: boolean;
    now?: number;
  }): AmbientActivityItem | null {
    const now = params.now ?? Date.now();
    const instA = shortenInstituteForTicker(params.instituteA);
    const instB = shortenInstituteForTicker(params.instituteB);

    if (instA && instB) {
      if (instA.en === instB.en) {
        return this.push(
          'match',
          `${instA.en} peers just matched`,
          `${instA.bn}-এর দুই শিক্ষার্থী যুক্ত হয়েছে`,
          now,
        );
      }
      return this.push(
        'match',
        `${instA.en} & ${instB.en} just matched`,
        `${instA.bn} ও ${instB.bn} এইমাত্র ম্যাচ হয়েছে`,
        now,
      );
    }

    const deptA =
      params.departmentA && params.departmentA !== 'Any Department'
        ? getShortDepartmentName(params.departmentA)
        : null;
    const deptB =
      params.departmentB && params.departmentB !== 'Any Department'
        ? getShortDepartmentName(params.departmentB)
        : null;

    if (params.studyMode) {
      if (deptA) {
        return this.push(
          'match',
          `${deptA} Study / DUET session started`,
          `${deptA} স্টাডি ও ডুয়েট সেশন শুরু হয়েছে`,
          now,
        );
      }
      return this.push(
        'match',
        'New Study / DUET peer session started',
        'নতুন স্টাডি ও ডুয়েট পিয়ার সেশন শুরু হয়েছে',
        now,
      );
    }

    if (deptA && deptB && deptA === deptB) {
      return this.push(
        'match',
        `${deptA} peers just connected`,
        `${deptA} ডিপার্টমেন্টের দুইজন যুক্ত হয়েছে`,
        now,
      );
    }

    if (instA || instB) {
      const single = instA ?? instB!;
      return this.push(
        'match',
        `${single.en} student just matched`,
        `${single.bn}-এর একজন শিক্ষার্থী ম্যাচ হয়েছে`,
        now,
      );
    }

    return this.push(
      'match',
      '2 Polytechnic students just matched',
      'দুইজন পলিটেকনিক শিক্ষার্থী এইমাত্র ম্যাচ হয়েছে',
      now,
    );
  }

  recordVivaLead(
    department?: Department | null,
    now = Date.now(),
  ): AmbientActivityItem | null {
    const deptShort =
      department && department !== 'Any Department'
        ? getShortDepartmentName(department)
        : null;
    if (deptShort) {
      return this.push(
        'viva',
        `${deptShort} leads in Viva Duel`,
        `ভাইভা ডুয়েলে ${deptShort} এগিয়ে`,
        now,
      );
    }
    return this.push(
      'viva',
      'BTEB Viva Rapid-Fire Duel completed',
      'BTEB ভাইভা র‍্যাপিড-ফায়ার ডুয়েল সম্পন্ন হয়েছে',
      now,
    );
  }

  recordConfessionPosted(
    category: ConfessionCategory,
    now = Date.now(),
  ): AmbientActivityItem | null {
    const meta = CONFESSION_CATEGORY_META[category];
    const enLabel = meta?.labelEn ?? 'Campus';
    const bnLabel = meta?.labelBn ?? 'ক্যাম্পাস';
    return this.push(
      'confession',
      `New ${enLabel} confession posted`,
      `নতুন ${bnLabel} কনফেশন পোস্ট হয়েছে`,
      now,
    );
  }

  recordBtebResultLookup(
    semester?: number | null,
    now = Date.now(),
  ): AmbientActivityItem | null {
    const validSem =
      typeof semester === 'number' && Number.isInteger(semester) && semester >= 1 && semester <= 8
        ? semester
        : null;
    if (validSem) {
      const suffix =
        validSem === 1 ? '1st' : validSem === 2 ? '2nd' : validSem === 3 ? '3rd' : `${validSem}th`;
      return this.push(
        'toolkit',
        `BTEB ${suffix} Sem result checked`,
        `BTEB ${validSem}ম সেমিস্টারের রেজাল্ট দেখা হয়েছে`,
        now,
      );
    }
    return this.push(
      'toolkit',
      'BTEB Result checked in Student Toolkit',
      'স্টুডেন্ট টুলকিটে BTEB রেজাল্ট দেখা হয়েছে',
      now,
    );
  }

  recordTongActive(now = Date.now()): AmbientActivityItem | null {
    return this.push(
      'tong',
      '4-Seat Tong Adda table is buzzing',
      '৪-সিটের টং আড্ডার টেবিল জমে উঠেছে',
      now,
    );
  }

  prune(now = Date.now()): number {
    const cutoff = now - this.ttlMs;
    const before = this.items.length;
    for (let i = this.items.length - 1; i >= 0; i--) {
      if (this.items[i].createdAt < cutoff) {
        this.items.splice(i, 1);
      }
    }
    return before - this.items.length;
  }

  getSnapshot(limit = DEFAULT_ACTIVITY_SNAPSHOT_LIMIT, now = Date.now()): AmbientActivityItem[] {
    this.prune(now);
    const safeLimit = Math.max(1, Math.min(this.capacity, limit));
    return this.items.slice(0, safeLimit).map((item) => ({ ...item }));
  }

  size(): number {
    return this.items.length;
  }
}

/**
 * Computes the live Blueprint Radar matchmaking stage index (0, 1, or 2)
 * cleanly from elapsed seconds in queue.
 */
export function getRadarMatchStage(elapsedSec: number): 0 | 1 | 2 {
  if (elapsedSec < 3) return 0;
  if (elapsedSec < 6) return 1;
  return 2;
}
