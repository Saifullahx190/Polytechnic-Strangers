import type { Department } from './constants.ts';
import type { SemesterNumber } from './btebToolkit.ts';

// ============================================================================
// 1. SMART AGE CALCULATOR (DUET Admission & BD Govt Job Forms)
// ============================================================================

export type AgeCalcResult =
  | {
      ok: true;
      years: number;
      months: number;
      days: number;
      totalDays: number;
      totalMonths: number;
      nextBirthdayDays: number;
      isBirthdayToday: boolean;
      nextAge: number;
      dobIso: string;
      targetDateIso: string;
    }
  | {
      ok: false;
      errorCode: 'invalid_dob' | 'invalid_target' | 'dob_after_target';
    };

interface ParsedDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  utcMs: number;
  iso: string;
}

const MS_PER_DAY = 86_400_000;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month1To12: number): number {
  switch (month1To12) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

function parseIsoDateStrict(iso: string): ParsedDateParts | null {
  const trimmed = iso.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);

  if (year < 1900 || year > 2150) return null;
  if (month < 1 || month > 12) return null;
  const maxDay = daysInMonth(year, month);
  if (day < 1 || day > maxDay) return null;

  const utcMs = Date.UTC(year, month - 1, day);
  return { year, month, day, utcMs, iso: trimmed };
}

export function getTodayIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Pure UTC-calendar age calculation with exact leap-year & month-end borrowing.
 */
export function calculateExactAge(
  dobIso: string,
  targetIso?: string,
): AgeCalcResult {
  const dob = parseIsoDateStrict(dobIso);
  if (!dob) {
    return { ok: false, errorCode: 'invalid_dob' };
  }

  const resolvedTargetIso =
    targetIso && targetIso.trim().length > 0 ? targetIso : getTodayIsoDate();
  const target = parseIsoDateStrict(resolvedTargetIso);
  if (!target) {
    return { ok: false, errorCode: 'invalid_target' };
  }

  if (dob.utcMs > target.utcMs) {
    return { ok: false, errorCode: 'dob_after_target' };
  }

  let years = target.year - dob.year;
  let months = target.month - dob.month;
  let days = target.day - dob.day;

  if (days < 0) {
    months -= 1;
    const prevMonth = target.month === 1 ? 12 : target.month - 1;
    const prevMonthYear = target.month === 1 ? target.year - 1 : target.year;
    days += daysInMonth(prevMonthYear, prevMonth);
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalDays = Math.round((target.utcMs - dob.utcMs) / MS_PER_DAY);
  const totalMonths = years * 12 + months;

  // Next birthday countdown relative to target date (handles Feb 29 -> Feb 28 in non-leap years)
  const birthdayDayInYear = (yr: number) =>
    dob.month === 2 && dob.day === 29 && !isLeapYear(yr) ? 28 : dob.day;

  const isBirthdayToday =
    target.month === dob.month && target.day === birthdayDayInYear(target.year);

  let nextBirthdayDays = 0;
  if (!isBirthdayToday) {
    let nextYear = target.year;
    let nextBdayMs = Date.UTC(nextYear, dob.month - 1, birthdayDayInYear(nextYear));
    if (nextBdayMs <= target.utcMs) {
      nextYear += 1;
      nextBdayMs = Date.UTC(nextYear, dob.month - 1, birthdayDayInYear(nextYear));
    }
    nextBirthdayDays = Math.round((nextBdayMs - target.utcMs) / MS_PER_DAY);
  }

  return {
    ok: true,
    years,
    months,
    days,
    totalDays,
    totalMonths,
    nextBirthdayDays,
    isBirthdayToday,
    nextAge: years + 1,
    dobIso: dob.iso,
    targetDateIso: target.iso,
  };
}

// ============================================================================
// 2. BTEB 75% ATTENDANCE CALCULATOR
// ============================================================================

export const BTEB_REQUIRED_ATTENDANCE_PCT = 75;

export type AttendanceCalcResult =
  | {
      ok: true;
      totalHeld: number;
      attended: number;
      missed: number;
      percentage: number;
      status: 'safe' | 'warning';
      neededConsecutive: number;
      safeToSkip: number;
    }
  | {
      ok: false;
      errorCode: 'invalid_total' | 'invalid_attended' | 'attended_exceeds_total';
    };

/**
 * Computes live BTEB attendance % and exact integer classes needed to hit 75%
 * or exact consecutive classes safe to skip while staying >= 75%.
 */
export function calculateBtebAttendance(
  totalHeldRaw: number,
  attendedRaw: number,
): AttendanceCalcResult {
  if (
    !Number.isFinite(totalHeldRaw) ||
    !Number.isInteger(totalHeldRaw) ||
    totalHeldRaw < 1 ||
    totalHeldRaw > 10_000
  ) {
    return { ok: false, errorCode: 'invalid_total' };
  }

  if (
    !Number.isFinite(attendedRaw) ||
    !Number.isInteger(attendedRaw) ||
    attendedRaw < 0 ||
    attendedRaw > 10_000
  ) {
    return { ok: false, errorCode: 'invalid_attended' };
  }

  if (attendedRaw > totalHeldRaw) {
    return { ok: false, errorCode: 'attended_exceeds_total' };
  }

  const totalHeld = totalHeldRaw;
  const attended = attendedRaw;
  const missed = totalHeld - attended;
  const percentage = Math.round((attended / totalHeld) * 1000) / 10;

  // Exact rational check: attended / totalHeld >= 3 / 4  <=>  4 * attended >= 3 * totalHeld
  const isSafe = 4 * attended >= 3 * totalHeld;

  // If < 75%: (attended + x) / (totalHeld + x) >= 3/4  =>  x >= 3*totalHeld - 4*attended
  const neededConsecutive = isSafe ? 0 : Math.max(0, 3 * totalHeld - 4 * attended);

  // If >= 75%: attended / (totalHeld + y) >= 3/4  =>  y <= floor((4*attended - 3*totalHeld) / 3)
  const safeToSkip = isSafe
    ? Math.max(0, Math.floor((4 * attended - 3 * totalHeld) / 3))
    : 0;

  return {
    ok: true,
    totalHeld,
    attended,
    missed,
    percentage,
    status: isSafe ? 'safe' : 'warning',
    neededConsecutive,
    safeToSkip,
  };
}

// ============================================================================
// 3. SEMESTER VIBE FORTUNE GENERATOR (9:16 Story Card PNG)
// ============================================================================

export interface SemesterFortuneResult {
  id: string;
  badgeCode: string;
  titleEn: string;
  titleBn: string;
  fortuneEn: string;
  fortuneBn: string;
  chaTolerance: number; // 50..100
  lastNightPower: number; // 50..100
  vivaLuck: number; // 50..100
}

interface FortuneTemplate {
  id: string;
  badgeCode: string;
  titleEn: string;
  titleBn: string;
  fortuneEn: string;
  fortuneBn: string;
}

const FORTUNE_TEMPLATES: readonly FortuneTemplate[] = [
  {
    id: 'midnight-compiler',
    badgeCode: 'VIBE-01',
    titleEn: 'Midnight Lab Legend',
    titleBn: 'রাতজাগা ল্যাব লিজেন্ড',
    fortuneEn:
      'Your practical file will be signed on the first try — right after one cup of tong cha and 15 minutes of speed-writing.',
    fortuneBn:
      'টংয়ের এক কাপ চা আর ১৫ মিনিটের স্পিড-রাইটিংয়ের পর তোমার প্র্যাক্টিক্যাল খাতা প্রথম চান্সেই সাইন হয়ে যাবে!',
  },
  {
    id: 'viva-charmer',
    badgeCode: 'VIBE-02',
    titleEn: 'Board Viva Survivor',
    titleBn: 'বোর্ড ভাইভা সারভাইভার',
    fortuneEn:
      'External sir will ask the exact one chapter you skimmed on the bus. Confidence level: pure Diploma Engineer.',
    fortuneBn:
      'এক্সটার্নাল স্যার ঠিক ওই অধ্যায়টাই ধরবেন যেটা তুমি বাসে বসে চোখ বুলিয়েছ। কনফিডেন্স লেভেল: পিওর ডিপ্লোমা ইঞ্জিনিয়ার!',
  },
  {
    id: 'cha-architect',
    badgeCode: 'VIBE-03',
    titleEn: 'Tong Cha Strategist',
    titleBn: 'টং চা স্ট্র্যাটেজিস্ট',
    fortuneEn:
      'Three cups of campus gate cha this week will unlock a sudden GPA comeback nobody in your shift saw coming.',
    fortuneBn:
      'ক্যাম্পাস গেটের তিন কাপ চা এই সপ্তাহে এমন এক সিজিপিএ কামব্যাক আনবে যে পুরো শিফট অবাক হয়ে যাবে!',
  },
  {
    id: 'last-night-rocket',
    badgeCode: 'VIBE-04',
    titleEn: 'One-Night Syllabus Crusher',
    titleBn: 'এক রাতের সিলেবাস ক্রাশার',
    fortuneEn:
      'Eight chapters in six hours? Impossible for mortals, routine Tuesday night for your semester squad.',
    fortuneBn:
      'ছয় ঘণ্টায় আট অধ্যায়? সাধারণ মানুষের কাছে অসম্ভব, কিন্তু তোমার সেমিস্টার স্কোয়াডের কাছে সাধারণ রাতের রুটিন!',
  },
  {
    id: 'attendance-ninja',
    badgeCode: 'VIBE-05',
    titleEn: '75.1% Precision Ninja',
    titleBn: '৭৫.১% নিখুঁত নিনজা',
    fortuneEn:
      'You will balance bunking, lab reports, and BTEB 75% attendance with surgical precision this semester.',
    fortuneBn:
      'ক্লাস ফাঁকি, ল্যাব রিপোর্ট আর বিটিইবি ৭৫% উপস্থিতি — তিনটাই তুমি এই সেমিস্টারে নিখুঁত ইঞ্জিনিয়ারিং ব্যালেন্সে সামলে নেবে!',
  },
  {
    id: 'duet-dreamer',
    badgeCode: 'VIBE-06',
    titleEn: 'DUET Blueprint Runner',
    titleBn: 'ডুয়েট ব্লুপ্রিন্ট রানার',
    fortuneEn:
      'A surprise study session at midnight will make tough math click effortlessly. Keep the momentum rolling.',
    fortuneBn:
      'রাতের একটা হুটহাট স্টাডি সেশনে কঠিন অঙ্ক একদম পানির মতো সহজ হয়ে যাবে। ছন্দটা ধরে রাখো!',
  },
  {
    id: 'workshop-wizard',
    badgeCode: 'VIBE-07',
    titleEn: 'Workshop & Circuit Wizard',
    titleBn: 'ওয়ার্কশপ ও সার্কিট জাদুকর',
    fortuneEn:
      'Even when the breadboard refuses to blink, one tap on the jumper wire will save your entire lab group.',
    fortuneBn:
      'ব্রেডবোর্ডের লাইট না জ্বললেও তোমার এক টোকায় সার্কিট রান করবে — পুরো ল্যাব গ্রুপের হিরো তুমিই!',
  },
  {
    id: 'zero-referred',
    badgeCode: 'VIBE-08',
    titleEn: 'Zero-Referred Champion',
    titleBn: 'জিরো-রেফার্ড চ্যাম্পিয়ন',
    fortuneEn:
      'Clean pass energy detected! No referred codes on the board sheet — just steady GPA growth and celebratory cha.',
    fortuneBn:
      'ক্লিন পাস ভাইব! বোর্ড শিটে কোনো রেফার্ড নেই — শুধু দারুণ জিপিএ আর বন্ধুদের সাথে টংয়ের চা ট্রিট!',
  },
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function generateSemesterFortune(
  department: Department,
  semester: SemesterNumber,
  rollSeed: number = 0,
): SemesterFortuneResult {
  const key = `${department}|sem-${semester}|seed-${rollSeed}`;
  const hash = hashString(key);
  const template = FORTUNE_TEMPLATES[hash % FORTUNE_TEMPLATES.length];

  const chaTolerance = 62 + (hash % 38); // 62..99
  const lastNightPower = 58 + (Math.floor(hash / 7) % 42); // 58..99
  const vivaLuck = 55 + (Math.floor(hash / 19) % 45); // 55..99

  return {
    ...template,
    chaTolerance,
    lastNightPower,
    vivaLuck,
  };
}

// ============================================================================
// 4. LATE-CLASS / LAB EXCUSE GENERATOR (Clean, Lighthearted Bangla/Banglish)
// ============================================================================

export interface PolyExcuseItem {
  id: string;
  tag: 'Lab' | 'Theory' | 'Workshop' | 'Viva';
  textBn: string;
  textEn: string;
}

export const LATE_CLASS_EXCUSES: readonly PolyExcuseItem[] = [
  {
    id: 'print-shop-queue',
    tag: 'Lab',
    textBn:
      'স্যার, ক্যাম্পাস গেটের প্রিন্টের দোকানে পুরো ২য় শিফট ল্যাব রিপোর্ট প্রিন্ট করতে দাঁড়িয়ে ছিল — সিরিয়াল পেতেই ২০ মিনিট চলে গেছে!',
    textEn:
      'Sir, the entire 2nd shift was queued at the campus gate print shop for lab sheets — took 20 minutes just to print!',
  },
  {
    id: 'bus-signal-jam',
    tag: 'Theory',
    textBn:
      'স্যার, রাস্তায় এমন জ্যাম ছিল যে বাসের চেয়ে হেঁটে আসা দ্রুত ছিল, তাই নেমে দৌড়ে ক্লাসে আসলাম!',
    textEn:
      'Sir, traffic was so stuck that walking beat the bus — hopped off and sprinted straight to class!',
  },
  {
    id: 'rain-umbrella',
    tag: 'Theory',
    textBn:
      'স্যার, হঠাৎ বৃষ্টিতে প্র্যাক্টিক্যাল খাতা বাঁচাতে গিয়ে ১০ মিনিট দোকানের ছাউনির নিচে আটকে ছিলাম!',
    textEn:
      'Sir, sudden rain hit on the way and I had to shelter for 10 minutes to keep my practical file dry!',
  },
  {
    id: 'cover-page-stapler',
    tag: 'Lab',
    textBn:
      'স্যার, ল্যাব রিপোর্টের কভার পেজে রোল নম্বর ঠিক করতে গিয়ে স্টেপলারের পিন শেষ হয়ে গিয়েছিল!',
    textEn:
      'Sir, while fixing my roll number on the lab report cover page, the stapler ran out of pins!',
  },
  {
    id: 'loadshedding-iron',
    tag: 'Workshop',
    textBn:
      'স্যার, সকালে কারেন্ট চলে যাওয়ায় ওয়ার্কশপ অ্যাপ্রন খুঁজে বের করতে ৫ মিনিট দেরি হয়ে গেছে!',
    textEn:
      'Sir, morning load-shedding slowed me down by 5 minutes while finding my workshop apron!',
  },
  {
    id: 'wrong-lab-floor',
    tag: 'Lab',
    textBn:
      'স্যার, রুটিন আপডেট খেয়াল না করে আগে পুরোনো ল্যাব রুমে গিয়ে বসে ছিলাম — পরে সিঁড়ি ভেঙে দৌড়ে আসলাম!',
    textEn:
      'Sir, I missed the routine room swap and waited in the old lab before sprinting up the stairs here!',
  },
  {
    id: 'calculator-borrow',
    tag: 'Viva',
    textBn:
      'স্যার, সায়েন্টিফিক ক্যালকুলেটরটা বন্ধুর রুম থেকে নিতে গিয়ে ৫ মিনিট পিছিয়ে গেছি, এখন একদম রেডি!',
    textEn:
      'Sir, ran back to borrow a scientific calculator from a classmate — 5 minutes behind, fully ready now!',
  },
  {
    id: 'auto-tire-wait',
    tag: 'Theory',
    textBn:
      'স্যার, ক্যাম্পাসের মোড়ে অটোর চাকা পাংচার হয়ে যাওয়ায় বাকি পথ হেঁটে এসেছি!',
    textEn:
      'Sir, the auto got a flat tire near the campus intersection so I walked the rest of the way!',
  },
  {
    id: 'breadboard-wire',
    tag: 'Workshop',
    textBn:
      'স্যার, ল্যাবের জন্য জাম্পার ওয়্যার আর রেজিস্টর নিতে দোকানে ঢুকেছিলাম, খুজতে একটু সময় লেগেছে!',
    textEn:
      'Sir, stopped by the electronics shop to grab jumper wires and resistors for today’s practical!',
  },
  {
    id: 'mess-breakfast',
    tag: 'Theory',
    textBn:
      'স্যার, মেসের বুয়া আজকে খিচুড়ি বানাতে ১০ মিনিট দেরি করেছে — না খেয়েই ল্যাব ক্লাস ধরতে দৌড় দিলাম!',
    textEn:
      'Sir, hostel breakfast was delayed by 10 minutes — skipped it and ran straight here so I wouldn’t miss the lecture!',
  },
];

export function pickRandomExcuse(lastId?: string): PolyExcuseItem {
  const pool = lastId
    ? LATE_CLASS_EXCUSES.filter((item) => item.id !== lastId)
    : LATE_CLASS_EXCUSES;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] ?? LATE_CLASS_EXCUSES[0];
}
