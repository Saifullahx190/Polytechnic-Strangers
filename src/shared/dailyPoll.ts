export interface DailyPollOptionDef {
  id: string;
  label: string;
}

export interface DailyPollQuestion {
  id: string;
  question: string;
  options: readonly DailyPollOptionDef[];
}

export interface DailyPollOptionResult {
  id: string;
  label: string;
  votes: number;
  pct: number;
}

export interface DailyPollPublicUpdate {
  dateKey: string;
  pollId: string;
  question: string;
  options: DailyPollOptionResult[];
  totalVotes: number;
  nextRotationAt: number;
}

export interface DailyPollSnapshot extends DailyPollPublicUpdate {
  hasVoted: boolean;
  selectedOptionId: string | null;
}

export type DailyPollVoteResult =
  | { ok: true; snapshot: DailyPollSnapshot; publicUpdate: DailyPollPublicUpdate }
  | {
      ok: false;
      reason: 'stale_poll' | 'invalid_option' | 'already_voted' | 'ip_limit';
      message: string;
      snapshot: DailyPollSnapshot;
    };

export const BANGLADESH_UTC_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DAILY_VOTERS = 50_000;
// Allows shared hostel/campus Wi-Fi NAT while stopping single-IP ballot stuffing
const MAX_VOTES_PER_IP_PER_DAY = 12;

export const DAILY_POLYTECHNIC_POLLS: readonly DailyPollQuestion[] = [
  {
    id: 'shift-battle',
    question: '১ম শিফট নাকি ২য় শিফট — কোনটা সেরা?',
    options: [
      { id: '1st', label: '১ম শিফট (সকালের ফ্রেশ মুড)' },
      { id: '2nd', label: '২য় শিফট (ঘুম + দুপুরের আড্ডা)' },
      { id: 'both', label: 'দুটোই সেরা, ভালো বন্ধু থাকলেই চলে' },
    ],
  },
  {
    id: 'after-diploma-target',
    question: 'ডিপ্লোমা শেষে তোমার মেইন টার্গেট কী?',
    options: [
      { id: 'duet', label: 'DUET Admission' },
      { id: 'job', label: 'Govt / Private Job' },
      { id: 'freelance', label: 'Freelancing / Tech Career' },
      { id: 'abroad', label: 'Abroad (BSc / Work)' },
    ],
  },
  {
    id: 'sleepiest-lab',
    question: 'ল্যাব ক্লাসে সবচেয়ে বেশি ঘুম আসে কোনটায়?',
    options: [
      { id: 'circuit', label: 'Circuit / Electronics Lab' },
      { id: 'drawing', label: 'Engineering Drawing / Workshop' },
      { id: 'computer', label: 'Computer Lab (AC-তে আরাম!)' },
      { id: 'tea', label: 'ঘুম না, শুধু চা-বিরতির অপেক্ষা' },
    ],
  },
  {
    id: 'board-exam-style',
    question: 'BTEB বোর্ড পরীক্ষার আগে তোমার পড়াশোনার স্টাইল কোনটা?',
    options: [
      { id: 'regular', label: 'সারা সেমিস্টার রেগুলার পড়া' },
      { id: 'suggestion', label: 'পরীক্ষার ৭ দিন আগে সুপার সাজেশন' },
      { id: 'oneshot', label: 'পরীক্ষার আগের রাতে ওয়ান-শট ম্যাজিক' },
      { id: 'group', label: 'বন্ধুর নোট + গ্রুপ স্টাডি' },
    ],
  },
  {
    id: 'canteen-combo',
    question: 'ক্যাম্পাস ক্যান্টিনে সেরা আড্ডা কম্বো কোনটা?',
    options: [
      { id: 'milk-tea', label: 'দুধ চা + গরম সিঙ্গারা' },
      { id: 'rong-cha', label: 'রং চা + পরোটা-ভাজি' },
      { id: 'jhalmuri', label: 'কফি + ক্যাম্পাসের ঝালমুড়ি' },
      { id: 'budget', label: 'মাসের শেষে বাজেট নাই — শুধু আড্ডা!' },
    ],
  },
  {
    id: 'scariest-moment',
    question: 'সেমিস্টারের সবচেয়ে ভয়ংকর মুহূর্ত কোনটা?',
    options: [
      { id: 'viva', label: 'এক্সটারনাল ল্যাব ভাইভা বোর্ড' },
      { id: 'result', label: 'রেজাল্ট পাবলিশ হওয়ার রাত' },
      { id: 'late', label: 'সকাল ৮টার ক্লাসে লেট এন্ট্রি' },
      { id: 'project', label: 'সাবমিশনের আগের রাতে প্রজেক্ট ক্র্যাশ' },
    ],
  },
  {
    id: 'toughest-subject',
    question: 'কোন সাবজেক্টে সবচেয়ে বেশি রেফার্ড খাওয়ার ভয় থাকে?',
    options: [
      { id: 'math', label: 'Mathematics (1 / 2 / 3)' },
      { id: 'physics', label: 'Physics / Chemistry' },
      { id: 'electronics', label: 'Circuit / Digital Electronics' },
      { id: 'programming', label: 'Programming / Data Structure' },
    ],
  },
  {
    id: 'best-diploma-memory',
    question: 'ডিপ্লোমা লাইফের সেরা স্মৃতি কোনটা?',
    options: [
      { id: 'attachment', label: '৮ম সেমিস্টার ইন্ডাস্ট্রিয়াল এটাচমেন্ট' },
      { id: 'mess', label: 'মেস / হোস্টেলের রাত ৩টার আড্ডা' },
      { id: 'rain', label: 'বর্ষায় ক্যাম্পাসে চা-সিঙ্গারা' },
      { id: 'sheet', label: 'রাত জেগে ড্রয়িং শিট বানানো' },
    ],
  },
  {
    id: 'industrial-attachment',
    question: 'ইন্ডাস্ট্রিয়াল এটাচমেন্ট কোথায় করতে চাও?',
    options: [
      { id: 'dhaka-tech', label: 'ঢাকার টপ টেক / সফটওয়্যার ফার্ম' },
      { id: 'plant', label: 'পাওয়ার প্ল্যান্ট / বড় ইন্ডাস্ট্রি' },
      { id: 'remote', label: 'রিমোট ইন্টার্নশিপ + ফ্রিল্যান্সিং' },
      { id: 'senior', label: 'সিনিয়রদের রেফার্ড করা বেস্ট প্লেস' },
    ],
  },
  {
    id: 'proxy-experience',
    question: 'ক্লাসে প্রক্সি দেওয়ার অভিজ্ঞতা কেমন?',
    options: [
      { id: 'pro', label: 'প্রফেশনাল প্রক্সি মাস্টার' },
      { id: 'helper', label: 'মাঝে মাঝে বন্ধুদের বাঁচিয়ে দেই' },
      { id: 'caught', label: 'স্যারের হাতে ধরা পড়ে গেছিলাম!' },
      { id: 'innocent', label: 'কখনো প্রক্সি দেইনি (ভালো স্টুডেন্ট)' },
    ],
  },
  {
    id: 'late-night-study',
    question: 'রাতে পড়াশোনা বা কোডিংয়ের সাথে কী চলে?',
    options: [
      { id: 'lofi', label: 'লো-ফাই মিউজিক + কফি' },
      { id: 'silence', label: 'একদম নীরবতা' },
      { id: 'youtube', label: 'ইউটিউব টিউটোরিয়াল + প্র্যাকটিস' },
      { id: 'scroll', label: 'পড়তে বসে স্ক্রলিং শুরু হয়ে যায়' },
    ],
  },
  {
    id: 'polytechnic-superpower',
    question: 'পলিটেকনিক স্টুডেন্টদের সবচেয়ে বড় সুপারপাওয়ার কী?',
    options: [
      { id: 'overnight', label: 'এক রাতে পুরো সিলেবাস শেষ করা' },
      { id: 'lastmin', label: 'শেষ মুহূর্তে প্রজেক্ট রেডি করা' },
      { id: 'practical', label: 'হ্যান্ডস-অন প্র্যাকটিক্যাল স্কিল' },
      { id: 'adda', label: 'কম বাজেটে সেরা ক্যাম্পাস আড্ডা' },
    ],
  },
];

/**
 * Returns the calendar date string (YYYY-MM-DD) in Bangladesh Standard Time (UTC+6),
 * independent of the VPS or browser local timezone.
 */
export function getBangladeshDateKey(nowMs = Date.now()): string {
  const shifted = new Date(nowMs + BANGLADESH_UTC_OFFSET_MS);
  return shifted.toISOString().slice(0, 10);
}

/**
 * Returns the integer day number since Unix epoch in Bangladesh Time (UTC+6).
 */
export function getBangladeshDayIndex(nowMs = Date.now()): number {
  return Math.floor((nowMs + BANGLADESH_UTC_OFFSET_MS) / DAY_MS);
}

/**
 * Returns the epoch timestamp (ms) of the next midnight in Bangladesh Time (UTC+6).
 */
export function getNextBangladeshMidnightMs(nowMs = Date.now()): number {
  const nextDayIndex = getBangladeshDayIndex(nowMs) + 1;
  return nextDayIndex * DAY_MS - BANGLADESH_UTC_OFFSET_MS;
}

/**
 * Deterministically picks today's national Polytechnic poll using Bangladesh Time (UTC+6).
 */
export function getDailyPollForDate(nowMs = Date.now()): DailyPollQuestion {
  const dayIndex = getBangladeshDayIndex(nowMs);
  const len = DAILY_POLYTECHNIC_POLLS.length;
  const idx = ((dayIndex % len) + len) % len;
  return DAILY_POLYTECHNIC_POLLS[idx];
}

export class DailyPollStore {
  private currentDateKey: string;
  private countsByOption: Record<string, number> = {};
  private votesByVoterKey = new Map<string, string>();
  private votesByIp = new Map<string, number>();

  constructor(nowMs = Date.now()) {
    this.currentDateKey = '';
    this.ensureCurrentDay(nowMs);
  }

  public ensureCurrentDay(nowMs = Date.now()): boolean {
    const dateKey = getBangladeshDateKey(nowMs);
    if (dateKey === this.currentDateKey) return false;

    const poll = getDailyPollForDate(nowMs);
    this.currentDateKey = dateKey;
    this.countsByOption = {};
    for (const opt of poll.options) {
      this.countsByOption[opt.id] = 0;
    }
    this.votesByVoterKey.clear();
    this.votesByIp.clear();
    return true;
  }

  public getPublicSnapshot(nowMs = Date.now()): DailyPollPublicUpdate {
    this.ensureCurrentDay(nowMs);
    const poll = getDailyPollForDate(nowMs);
    let totalVotes = 0;
    for (const opt of poll.options) {
      totalVotes += this.countsByOption[opt.id] ?? 0;
    }

    const options: DailyPollOptionResult[] = poll.options.map((opt) => {
      const votes = this.countsByOption[opt.id] ?? 0;
      const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
      return {
        id: opt.id,
        label: opt.label,
        votes,
        pct,
      };
    });

    return {
      dateKey: this.currentDateKey,
      pollId: poll.id,
      question: poll.question,
      options,
      totalVotes,
      nextRotationAt: getNextBangladeshMidnightMs(nowMs),
    };
  }

  public getSnapshot(voterKey?: string, nowMs = Date.now()): DailyPollSnapshot {
    const pub = this.getPublicSnapshot(nowMs);
    const selectedOptionId =
      voterKey && this.votesByVoterKey.has(voterKey)
        ? (this.votesByVoterKey.get(voterKey) ?? null)
        : null;
    return {
      ...pub,
      hasVoted: selectedOptionId !== null,
      selectedOptionId,
    };
  }

  public castVote(params: {
    voterKey: string;
    ip?: string;
    pollId: string;
    optionId: string;
    nowMs?: number;
  }): DailyPollVoteResult {
    const nowMs = params.nowMs ?? Date.now();
    this.ensureCurrentDay(nowMs);
    const poll = getDailyPollForDate(nowMs);

    if (params.pollId !== poll.id) {
      return {
        ok: false,
        reason: 'stale_poll',
        message: "Today's poll has rotated. Please vote on the active question.",
        snapshot: this.getSnapshot(params.voterKey, nowMs),
      };
    }

    const validOption = poll.options.some((opt) => opt.id === params.optionId);
    if (!validOption) {
      return {
        ok: false,
        reason: 'invalid_option',
        message: 'Invalid poll option selected.',
        snapshot: this.getSnapshot(params.voterKey, nowMs),
      };
    }

    if (this.votesByVoterKey.has(params.voterKey)) {
      return {
        ok: false,
        reason: 'already_voted',
        message: 'You already voted in today’s campus poll.',
        snapshot: this.getSnapshot(params.voterKey, nowMs),
      };
    }

    if (params.ip) {
      const ipCount = this.votesByIp.get(params.ip) ?? 0;
      if (ipCount >= MAX_VOTES_PER_IP_PER_DAY) {
        return {
          ok: false,
          reason: 'ip_limit',
          message: 'Daily poll vote limit reached from this network.',
          snapshot: this.getSnapshot(params.voterKey, nowMs),
        };
      }
      this.votesByIp.set(params.ip, ipCount + 1);
    }

    // Enforce bounded memory on extreme traffic spikes
    if (this.votesByVoterKey.size >= MAX_DAILY_VOTERS) {
      const oldestKey = this.votesByVoterKey.keys().next().value;
      if (oldestKey) this.votesByVoterKey.delete(oldestKey);
    }

    this.votesByVoterKey.set(params.voterKey, params.optionId);
    this.countsByOption[params.optionId] =
      (this.countsByOption[params.optionId] ?? 0) + 1;

    const publicUpdate = this.getPublicSnapshot(nowMs);
    return {
      ok: true,
      publicUpdate,
      snapshot: {
        ...publicUpdate,
        hasVoted: true,
        selectedOptionId: params.optionId,
      },
    };
  }
}
