/**
 * Strict, Zero-XSS URL Deep-Link Parser & Share URL Builder
 * for BTEB Result Finder (`/bteb-result?roll=874009`),
 * Institute Analytics (`/institute-results?code=64024`),
 * and Custom Exam Routines (`/exam-routine`).
 *
 * Pure, zero-DOM, Node.js ESM-safe module.
 */

const BENGALI_DIGITS_MAP: Readonly<Record<string, string>> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

function convertBengaliDigitsToAscii(raw: string): string {
  return raw.replace(/[০-৯]/g, (ch) => BENGALI_DIGITS_MAP[ch] ?? ch);
}

/**
 * Strictly validates a deep-linked BTEB roll query parameter.
 * Accepts ONLY exact 6-digit numeric strings (ASCII or Bengali digits).
 * Rejects any HTML, punctuation, spaces, non-digit characters, or wrong length.
 */
export function parseDeepLinkRoll(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length !== 6) return null;
  const ascii = convertBengaliDigitsToAscii(trimmed);
  if (!/^\d{6}$/.test(ascii)) return null;
  return ascii;
}

/**
 * Strictly validates a deep-linked 5-digit BTEB Institute Code query parameter.
 * Accepts ONLY exact 5-digit numeric strings (ASCII or Bengali digits).
 */
export function parseDeepLinkInstituteCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length !== 5) return null;
  const ascii = convertBengaliDigitsToAscii(trimmed);
  if (!/^\d{5}$/.test(ascii)) return null;
  return ascii;
}

/**
 * Parses a deep-linked squad rolls query parameter (`?rolls=123456,654321`).
 * Strictly accepts only comma-separated 6-digit rolls (up to maxCount).
 */
export function parseDeepLinkSquadRolls(
  raw: unknown,
  maxCount = 10,
): readonly string[] {
  if (typeof raw !== 'string') return [];
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 120) return [];
  const parts = trimmed.split(',');
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const valid = parseDeepLinkRoll(part);
    if (!valid) return []; // strict: reject malformed/injected parameter
    if (!seen.has(valid)) {
      seen.add(valid);
      out.push(valid);
      if (out.length >= maxCount) break;
    }
  }
  return out;
}

function normalizeBaseOrigin(origin: string): string {
  const trimmed = (origin || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(trimmed)) {
    return trimmed;
  }
  return 'https://polytechnicstrangers.bd';
}

export function buildRollDeepLinkUrl(origin: string, roll: string): string {
  const base = normalizeBaseOrigin(origin);
  const valid = parseDeepLinkRoll(roll);
  if (!valid) return `${base}/bteb-result`;
  return `${base}/bteb-result?roll=${valid}`;
}

export function buildSquadDeepLinkUrl(
  origin: string,
  rolls: readonly string[],
): string {
  const base = normalizeBaseOrigin(origin);
  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const r of rolls) {
    const valid = parseDeepLinkRoll(r);
    if (valid && !seen.has(valid)) {
      seen.add(valid);
      cleaned.push(valid);
      if (cleaned.length >= 10) break;
    }
  }
  if (cleaned.length === 0) return `${base}/bteb-result`;
  return `${base}/bteb-result?rolls=${cleaned.join(',')}`;
}

export function buildInstituteDeepLinkUrl(
  origin: string,
  codeOrName: string,
): string {
  const base = normalizeBaseOrigin(origin);
  const code = parseDeepLinkInstituteCode(codeOrName);
  if (code) {
    return `${base}/institute-results?code=${code}`;
  }
  const safeName = (codeOrName || '').trim().slice(0, 80);
  if (!safeName) return `${base}/institute-results`;
  return `${base}/institute-results?q=${encodeURIComponent(safeName)}`;
}

export function buildExamRoutineDeepLinkUrl(origin: string): string {
  return `${normalizeBaseOrigin(origin)}/exam-routine`;
}
