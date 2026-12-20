import { ANY_INSTITUTE, isValidInstitute } from './institutes.ts';
import { DEPARTMENTS, type Department } from './constants.ts';
import { stripControlAndBidi } from './validation.ts';

export const CONFESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours strictly ephemeral
export const MAX_ACTIVE_CONFESSIONS = 200; // Bounded ring cap
export const CONFESSION_MIN_LENGTH = 15;
export const CONFESSION_MAX_LENGTH = 280;
export const CONFESSION_IP_COOLDOWN_MS = 10 * 60 * 1000; // 1 confession per 10 min per IP
export const CONFESSION_AUTO_HIDE_REPORTS = 2; // Auto-hide after 2 distinct IPs/sessions report

export const CONFESSION_CATEGORIES = [
  'crush',
  'lab_pain',
  'hostel',
  'duet_career',
  'funny',
] as const;

export type ConfessionCategory = (typeof CONFESSION_CATEGORIES)[number];

export const CONFESSION_REACTIONS = ['heart', 'laugh', 'fire', 'hug'] as const;

export type ConfessionReactionKey = (typeof CONFESSION_REACTIONS)[number];

export type ConfessionSortMode = 'newest' | 'relatable';

export interface ConfessionCategoryMeta {
  id: ConfessionCategory;
  emoji: string;
  labelEn: string;
  labelBn: string;
  accentHex: string;
}

export const CONFESSION_CATEGORY_META: Record<
  ConfessionCategory,
  ConfessionCategoryMeta
> = {
  crush: {
    id: 'crush',
    emoji: '💘',
    labelEn: 'Crush',
    labelBn: 'ক্রাশ',
    accentHex: '#f43f5e',
  },
  lab_pain: {
    id: 'lab_pain',
    emoji: '🔧',
    labelEn: 'Lab Pain',
    labelBn: 'ল্যাব প্যারা',
    accentHex: '#f59e0b',
  },
  hostel: {
    id: 'hostel',
    emoji: '🏠',
    labelEn: 'Hostel / Mess',
    labelBn: 'মেস লাইফ',
    accentHex: '#38bdf8',
  },
  duet_career: {
    id: 'duet_career',
    emoji: '🎓',
    labelEn: 'DUET / Career',
    labelBn: 'ডুয়েট / ক্যারিয়ার',
    accentHex: '#a78bfa',
  },
  funny: {
    id: 'funny',
    emoji: '😂',
    labelEn: 'Funny / Adda',
    labelBn: 'আড্ডা',
    accentHex: '#14b8a6',
  },
};

export const CONFESSION_REACTION_EMOJI: Record<ConfessionReactionKey, string> = {
  heart: '❤️',
  laugh: '😂',
  fire: '🔥',
  hug: '🫂',
};

export interface ConfessionReactionsCount {
  heart: number;
  laugh: number;
  fire: number;
  hug: number;
}

export interface CampusConfessionPublic {
  id: string;
  text: string;
  institute: string;
  department: Department | null;
  category: ConfessionCategory;
  createdAt: number;
  expiresAt: number;
  reactions: ConfessionReactionsCount;
  totalReactions: number;
}

export interface AdminConfessionRecord extends CampusConfessionPublic {
  reportCount: number;
  hidden: boolean;
  posterIp: string;
}

interface InternalConfessionRecord {
  id: string;
  text: string;
  institute: string;
  department: Department | null;
  category: ConfessionCategory;
  createdAt: number;
  expiresAt: number;
  posterIp: string;
  reactions: ConfessionReactionsCount;
  // voterKey -> reaction chosen (guarantees 1 reaction per browser/voter per card)
  voterReactions: Map<string, ConfessionReactionKey>;
  // distinct reporter keys (IP or session) -> auto-hide at 2
  reporterKeys: Set<string>;
  hidden: boolean;
}

export function isValidConfessionCategory(
  value: unknown,
): value is ConfessionCategory {
  return (
    typeof value === 'string' &&
    (CONFESSION_CATEGORIES as readonly string[]).includes(value)
  );
}

export function isValidConfessionReaction(
  value: unknown,
): value is ConfessionReactionKey {
  return (
    typeof value === 'string' &&
    (CONFESSION_REACTIONS as readonly string[]).includes(value)
  );
}

export function sanitizeConfessionInstitute(raw: unknown): string {
  if (typeof raw !== 'string') return ANY_INSTITUTE;
  const trimmed = stripControlAndBidi(raw, false).trim();
  if (!trimmed || trimmed === ANY_INSTITUTE) return ANY_INSTITUTE;
  return isValidInstitute(trimmed) ? trimmed : ANY_INSTITUTE;
}

export function sanitizeConfessionDepartment(raw: unknown): Department | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'Any Department') return null;
  return (DEPARTMENTS as readonly string[]).includes(trimmed)
    ? (trimmed as Department)
    : null;
}

export type ValidateConfessionInputResult =
  | {
      ok: true;
      text: string;
      institute: string;
      department: Department | null;
      category: ConfessionCategory;
    }
  | { ok: false; error: string };

export function validateConfessionInput(input: {
  text: unknown;
  institute?: unknown;
  department?: unknown;
  category?: unknown;
}): ValidateConfessionInputResult {
  if (typeof input.text !== 'string') {
    return { ok: false, error: 'Please write your campus confession first.' };
  }
  const cleaned = stripControlAndBidi(input.text, true)
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (cleaned.length < CONFESSION_MIN_LENGTH) {
    return {
      ok: false,
      error: `Confession must be at least ${CONFESSION_MIN_LENGTH} characters.`,
    };
  }
  if (cleaned.length > CONFESSION_MAX_LENGTH) {
    return {
      ok: false,
      error: `Keep your confession within ${CONFESSION_MAX_LENGTH} characters.`,
    };
  }
  if (!isValidConfessionCategory(input.category)) {
    return { ok: false, error: 'Please pick a valid confession category.' };
  }

  return {
    ok: true,
    text: cleaned,
    institute: sanitizeConfessionInstitute(input.institute),
    department: sanitizeConfessionDepartment(input.department),
    category: input.category,
  };
}

export function formatConfessionExpiresIn(
  expiresAt: number,
  nowMs = Date.now(),
  lang: 'en' | 'bn' = 'en',
): string {
  const remainingMs = Math.max(0, expiresAt - nowMs);
  const totalMinutes = Math.max(1, Math.ceil(remainingMs / 60_000));
  if (totalMinutes < 60) {
    return lang === 'bn'
      ? `${totalMinutes}মি বাকি`
      : `Expires in ${totalMinutes}m`;
  }
  const hours = Math.min(24, Math.ceil(totalMinutes / 60));
  return lang === 'bn' ? `${hours}ঘণ্টা বাকি` : `Expires in ${hours}h`;
}

export function filterAndSortConfessions(
  items: readonly CampusConfessionPublic[],
  options: {
    institute?: string;
    category?: ConfessionCategory | 'all';
    sort?: ConfessionSortMode;
  },
): CampusConfessionPublic[] {
  const inst = options.institute ?? ANY_INSTITUTE;
  const cat = options.category ?? 'all';
  const sort = options.sort ?? 'newest';

  const filtered = items.filter((item) => {
    if (inst !== ANY_INSTITUTE && item.institute !== inst) return false;
    if (cat !== 'all' && item.category !== cat) return false;
    return true;
  });

  if (sort === 'relatable') {
    return filtered.sort(
      (a, b) =>
        b.totalReactions - a.totalReactions || b.createdAt - a.createdAt,
    );
  }
  return filtered.sort((a, b) => b.createdAt - a.createdAt);
}

export class CampusConfessionStore {
  private items: InternalConfessionRecord[] = [];
  private readonly lastPostByIp = new Map<string, number>();
  private readonly maxItems: number;
  private readonly ttlMs: number;
  private readonly cooldownMs: number;
  private counter = 0;

  constructor(options?: {
    maxItems?: number;
    ttlMs?: number;
    cooldownMs?: number;
  }) {
    this.maxItems = options?.maxItems ?? MAX_ACTIVE_CONFESSIONS;
    this.ttlMs = options?.ttlMs ?? CONFESSION_TTL_MS;
    this.cooldownMs = options?.cooldownMs ?? CONFESSION_IP_COOLDOWN_MS;
  }

  private toPublic(rec: InternalConfessionRecord): CampusConfessionPublic {
    const totalReactions =
      rec.reactions.heart +
      rec.reactions.laugh +
      rec.reactions.fire +
      rec.reactions.hug;
    return {
      id: rec.id,
      text: rec.text,
      institute: rec.institute,
      department: rec.department,
      category: rec.category,
      createdAt: rec.createdAt,
      expiresAt: rec.expiresAt,
      reactions: { ...rec.reactions },
      totalReactions,
    };
  }

  prune(now = Date.now()): number {
    const before = this.items.length;
    this.items = this.items.filter((item) => item.expiresAt > now);
    for (const [ip, ts] of this.lastPostByIp.entries()) {
      if (now - ts >= this.cooldownMs) {
        this.lastPostByIp.delete(ip);
      }
    }
    return before - this.items.length;
  }

  getIpCooldownRemainingMs(ip: string, now = Date.now()): number {
    const normalized = ip.trim();
    if (!normalized || normalized === 'unknown') return 0;
    const last = this.lastPostByIp.get(normalized);
    if (last === undefined) return 0;
    const remaining = this.cooldownMs - (now - last);
    if (remaining <= 0) {
      this.lastPostByIp.delete(normalized);
      return 0;
    }
    return remaining;
  }

  addConfession(params: {
    posterIp: string;
    text: string;
    institute: string;
    department: Department | null;
    category: ConfessionCategory;
    now?: number;
  }):
    | { ok: true; confession: CampusConfessionPublic }
    | { ok: false; cooldownRemainingMs: number } {
    const now = params.now ?? Date.now();
    this.prune(now);

    const remaining = this.getIpCooldownRemainingMs(params.posterIp, now);
    if (remaining > 0) {
      return { ok: false, cooldownRemainingMs: remaining };
    }

    this.counter += 1;
    const record: InternalConfessionRecord = {
      id: `cf_${now}_${this.counter}`,
      text: params.text,
      institute: params.institute,
      department: params.department,
      category: params.category,
      createdAt: now,
      expiresAt: now + this.ttlMs,
      posterIp: params.posterIp,
      reactions: { heart: 0, laugh: 0, fire: 0, hug: 0 },
      voterReactions: new Map(),
      reporterKeys: new Set(),
      hidden: false,
    };

    this.items.unshift(record);
    if (this.items.length > this.maxItems) {
      this.items.length = this.maxItems;
    }

    const ipKey = params.posterIp.trim();
    if (ipKey && ipKey !== 'unknown') {
      if (this.lastPostByIp.size >= 25_000) {
        const oldest = this.lastPostByIp.keys().next().value;
        if (oldest !== undefined) this.lastPostByIp.delete(oldest);
      }
      this.lastPostByIp.set(ipKey, now);
    }

    return { ok: true, confession: this.toPublic(record) };
  }

  getPublicList(now = Date.now()): CampusConfessionPublic[] {
    this.prune(now);
    const out: CampusConfessionPublic[] = [];
    for (const item of this.items) {
      if (!item.hidden) {
        out.push(this.toPublic(item));
      }
    }
    return out;
  }

  getAdminList(now = Date.now()): AdminConfessionRecord[] {
    this.prune(now);
    return this.items.map((item) => ({
      ...this.toPublic(item),
      reportCount: item.reporterKeys.size,
      hidden: item.hidden,
      posterIp: item.posterIp,
    }));
  }

  react(params: {
    confessionId: string;
    reaction: ConfessionReactionKey;
    voterKey: string;
    now?: number;
  }):
    | { ok: true; confession: CampusConfessionPublic; alreadyReacted: boolean }
    | { ok: false; error: string } {
    const now = params.now ?? Date.now();
    this.prune(now);

    const target = this.items.find(
      (item) => item.id === params.confessionId && !item.hidden,
    );
    if (!target) {
      return { ok: false, error: 'Confession not found or expired.' };
    }

    const voter = params.voterKey.trim();
    if (!voter) {
      return { ok: false, error: 'Unable to record reaction.' };
    }

    const existing = target.voterReactions.get(voter);
    if (existing) {
      return {
        ok: true,
        confession: this.toPublic(target),
        alreadyReacted: true,
      };
    }

    // Cap per-card voter tracking map defensively for extreme viral posts
    if (target.voterReactions.size < 20_000) {
      target.voterReactions.set(voter, params.reaction);
    }
    target.reactions[params.reaction] += 1;

    return {
      ok: true,
      confession: this.toPublic(target),
      alreadyReacted: false,
    };
  }

  report(params: {
    confessionId: string;
    reporterKey: string;
    now?: number;
  }):
    | {
        ok: true;
        autoHidden: boolean;
        reportCount: number;
        alreadyReported: boolean;
      }
    | { ok: false; error: string } {
    const now = params.now ?? Date.now();
    this.prune(now);

    const target = this.items.find((item) => item.id === params.confessionId);
    if (!target) {
      return { ok: false, error: 'Confession not found or expired.' };
    }

    const key = params.reporterKey.trim();
    if (!key) {
      return { ok: false, error: 'Invalid reporter identity.' };
    }

    if (target.reporterKeys.has(key)) {
      return {
        ok: true,
        autoHidden: target.hidden,
        reportCount: target.reporterKeys.size,
        alreadyReported: true,
      };
    }

    target.reporterKeys.add(key);
    let autoHidden = target.hidden;
    if (target.reporterKeys.size >= CONFESSION_AUTO_HIDE_REPORTS) {
      target.hidden = true;
      autoHidden = true;
    }

    return {
      ok: true,
      autoHidden,
      reportCount: target.reporterKeys.size,
      alreadyReported: false,
    };
  }

  deleteById(confessionId: string): boolean {
    const idx = this.items.findIndex((item) => item.id === confessionId);
    if (idx === -1) return false;
    this.items.splice(idx, 1);
    return true;
  }

  size(now = Date.now()): number {
    this.prune(now);
    return this.items.filter((i) => !i.hidden).length;
  }
}
