// ---------------------------------------------------------------------------
// BTEB Exam Routine & Official Notice Board (Admin-Managed, HTTPS-Only)
// ---------------------------------------------------------------------------

import { stripControlAndBidi } from './validation.ts';

export type BtebNoticeCategory = 'exam_routine' | 'official_notice' | 'result_alert';

export interface BtebNoticeItem {
  id: string;
  title: string;
  category: BtebNoticeCategory;
  /** Optional ISO date string `YYYY-MM-DD` for live exam countdown */
  examDate?: string;
  /** Optional short semester / regulation tag (e.g. "Probidhan 2022 · Sem 1–7") */
  meta?: string;
  /** Strictly validated https:// official notice URL */
  officialUrl?: string;
  publishedAt: number;
}

export const MAX_BTEB_NOTICES = 30;

const VALID_ID_RE = /^[a-zA-Z0-9_-]{4,64}$/;
const VALID_ISO_DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const PRIVATE_OR_LOCAL_HOST_RE =
  /^(?:localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|\[::1\]|172\.(?:1[6-9]|2\d|3[01])\.)/i;

/**
 * Strictly validates an external notice URL:
 * - MUST be `https://` (rejects `http:`, `javascript:`, `data:`, `file:`, etc.)
 * - MUST NOT contain embedded credentials or localhost / private / link-local IPs
 * - Bounded length <= 320 chars
 */
export function validateHttpsNoticeUrl(
  raw: unknown,
): { ok: true; url: string | undefined } | { ok: false; error: string } {
  if (raw === undefined || raw === null) return { ok: true, url: undefined };
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Official URL must be a string.' };
  }
  const trimmed = stripControlAndBidi(raw, false).trim();
  if (!trimmed) return { ok: true, url: undefined };
  if (trimmed.length > 320) {
    return { ok: false, error: 'Official URL exceeds 320 characters.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Invalid URL format. Must start with https://.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only https:// URLs are permitted for notices.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URLs with embedded credentials are not allowed.' };
  }
  if (!parsed.hostname || !parsed.hostname.includes('.') || PRIVATE_OR_LOCAL_HOST_RE.test(parsed.hostname)) {
    return { ok: false, error: 'Official URL must target a valid public HTTPS domain.' };
  }
  return { ok: true, url: parsed.toString() };
}

export function isValidNoticeCategory(val: unknown): val is BtebNoticeCategory {
  return val === 'exam_routine' || val === 'official_notice' || val === 'result_alert';
}

export function isValidNoticeId(val: unknown): val is string {
  return typeof val === 'string' && VALID_ID_RE.test(val);
}

export function validateBtebNoticeInput(
  raw: unknown,
):
  | {
      ok: true;
      data: {
        title: string;
        category: BtebNoticeCategory;
        examDate?: string;
        meta?: string;
        officialUrl?: string;
      };
    }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid notice payload.' };
  }
  const body = raw as Record<string, unknown>;
  const rawTitle = typeof body.title === 'string' ? body.title : '';
  const title = stripControlAndBidi(rawTitle, false)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
  if (title.length < 4) {
    return { ok: false, error: 'Notice title must be at least 4 characters.' };
  }

  const category = body.category;
  if (!isValidNoticeCategory(category)) {
    return {
      ok: false,
      error: 'Category must be exam_routine, official_notice, or result_alert.',
    };
  }

  let examDate: string | undefined;
  if (typeof body.examDate === 'string' && body.examDate.trim()) {
    const cleanedDate = body.examDate.trim();
    if (!VALID_ISO_DATE_RE.test(cleanedDate)) {
      return { ok: false, error: 'Exam date must be formatted as YYYY-MM-DD.' };
    }
    examDate = cleanedDate;
  }

  let meta: string | undefined;
  if (typeof body.meta === 'string' && body.meta.trim()) {
    const cleanedMeta = stripControlAndBidi(body.meta, false)
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80);
    if (cleanedMeta) meta = cleanedMeta;
  }

  const urlCheck = validateHttpsNoticeUrl(body.officialUrl);
  if (!urlCheck.ok) {
    return { ok: false, error: urlCheck.error };
  }

  return {
    ok: true,
    data: {
      title,
      category,
      examDate,
      meta,
      officialUrl: urlCheck.url,
    },
  };
}

/**
 * Computes countdown days from today (Bangladesh UTC+6 calendar date) to an ISO exam date.
 * Returns `null` if date is invalid, `0` if today, positive integer if upcoming, negative if past.
 */
export function getExamCountdownDays(
  isoDate: string | undefined,
  nowMs: number = Date.now(),
): number | null {
  if (!isoDate || !VALID_ISO_DATE_RE.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map((n) => Number.parseInt(n, 10));
  const targetDayUtc = Date.UTC(y, m - 1, d);
  // Compute current Bangladesh (UTC+6) midnight in UTC epoch
  const bdOffsetMs = 6 * 60 * 60 * 1000;
  const shifted = new Date(nowMs + bdOffsetMs);
  const todayBstDayUtc = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate(),
  );
  return Math.round((targetDayUtc - todayBstDayUtc) / (24 * 60 * 60 * 1000));
}

export const DEFAULT_OFFICIAL_BTEB_LINKS: readonly BtebNoticeItem[] = [
  {
    id: 'official_bteb_portal',
    title: 'Bangladesh Technical Education Board (BTEB) Official Notice Portal',
    category: 'official_notice',
    meta: 'Official Government Portal',
    officialUrl: 'https://bteb.gov.bd/',
    publishedAt: 1735689600000,
  },
  {
    id: 'official_bteb_diploma_notices',
    title: 'Diploma in Engineering Exam Routines, Form Fill-Up & Board Circulars',
    category: 'exam_routine',
    meta: 'Probidhan 2022 & 2016',
    officialUrl: 'https://bteb.gov.bd/site/view/notices',
    publishedAt: 1735689600000,
  },
];

export class BtebNoticesStore {
  private items: BtebNoticeItem[] = [];

  public list(): BtebNoticeItem[] {
    return [...this.items].sort((a, b) => b.publishedAt - a.publishedAt);
  }

  public add(
    input: {
      title: string;
      category: BtebNoticeCategory;
      examDate?: string;
      meta?: string;
      officialUrl?: string;
    },
    nowMs: number = Date.now(),
  ): BtebNoticeItem {
    const id = `ntc_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const record: BtebNoticeItem = {
      id,
      title: input.title,
      category: input.category,
      publishedAt: nowMs,
    };
    if (input.examDate) record.examDate = input.examDate;
    if (input.meta) record.meta = input.meta;
    if (input.officialUrl) record.officialUrl = input.officialUrl;

    this.items.unshift(record);
    if (this.items.length > MAX_BTEB_NOTICES) {
      this.items = this.items.slice(0, MAX_BTEB_NOTICES);
    }
    return { ...record };
  }

  public delete(id: string): boolean {
    if (!isValidNoticeId(id)) return false;
    const prevLen = this.items.length;
    this.items = this.items.filter((item) => item.id !== id);
    return this.items.length !== prevLen;
  }

  public hydrate(raw: unknown): void {
    this.items = [];
    if (!raw || typeof raw !== 'object') return;
    const list = (raw as { notices?: unknown }).notices;
    if (!Array.isArray(list)) return;

    const seen = new Set<string>();
    for (const entry of list) {
      if (this.items.length >= MAX_BTEB_NOTICES) break;
      if (!entry || typeof entry !== 'object') continue;
      const rec = entry as Partial<BtebNoticeItem>;
      if (!isValidNoticeId(rec.id) || seen.has(rec.id)) continue;
      const validated = validateBtebNoticeInput(rec);
      if (!validated.ok) continue;
      seen.add(rec.id);
      this.items.push({
        id: rec.id,
        ...validated.data,
        publishedAt:
          typeof rec.publishedAt === 'number' && Number.isFinite(rec.publishedAt)
            ? rec.publishedAt
            : Date.now(),
      });
    }
  }

  public toSerializable(): { version: 1; notices: BtebNoticeItem[] } {
    return {
      version: 1,
      notices: this.list(),
    };
  }
}
