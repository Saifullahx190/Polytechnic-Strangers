import {
  BLOCKED_WORDS,
  MEDIUM_RISK_BLUR_PATTERNS,
  OBFUSCATED_CREEP_PATTERNS,
} from './blockedWords.ts';

export const SAFETY_WARNING_MESSAGE =
  'Phone numbers, links, sexual solicitation, and abusive words are not allowed';

export const STRIKE_LIMIT = 3;
export const COOLDOWN_DURATION_MS = 5 * 60 * 1000; // 5 minutes (2nd strike)
export const STRIKE_BAN_DURATION_MS = 30 * 60 * 1000; // 30 minutes (3rd strike)

export type SafetyTriggerReason = 'phone' | 'link' | 'handle' | 'abuse';
export type SafetyRiskLevel = 'none' | 'medium' | 'high';

export interface SafetyFilterResult {
  sanitizedText: string;
  triggered: boolean;
  reasons: SafetyTriggerReason[];
  riskLevel: SafetyRiskLevel;
  flaggedBlur: boolean;
  blurReason: string | null;
}

const BENGALI_DIGIT_MAP: Record<string, string> = {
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

/**
 * Converts Bengali digits (০-৯) to ASCII digits (0-9) while preserving exact
 * string length so character indices map 1:1 back to the original text.
 */
function normalizeDigitsPreserveLength(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    out += BENGALI_DIGIT_MAP[ch] ?? ch;
  }
  return out;
}

function escapeRegexChar(ch: string): string {
  return ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Builds a regex that matches a blocked word even when letters are repeated
 * (e.g. "fuuuck", "shiiit", "besshya", "মাগীী").
 * Uses Unicode-aware boundaries for ASCII terms and substring safety for Bengali.
 */
function compileBlockedWordPattern(rawWord: string): RegExp {
  const trimmed = rawWord.trim();
  const isPureAsciiWord = /^[a-z0-9\s]+$/i.test(trimmed);

  let body = '';
  const chars = Array.from(trimmed);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (/\s/.test(ch)) {
      body += '[\\s._-]*';
    } else if (/[a-zA-Z]/.test(ch)) {
      body += `${escapeRegexChar(ch)}+`;
    } else {
      body += `${escapeRegexChar(ch)}+`;
    }
  }

  if (isPureAsciiWord) {
    return new RegExp(`(?<![a-z0-9])${body}(?![a-z0-9])`, 'gi');
  }
  return new RegExp(body, 'giu');
}

interface MaskSpan {
  start: number;
  end: number;
  reason: SafetyTriggerReason;
}

// 1. Phone numbers (scan on digit-normalized text with 1:1 index mapping)
//    - Bangladeshi mobile numbers: +8801[3-9]xxxxxxxx, 8801[3-9]xxxxxxxx, 01[3-9]xxxxxxxx
//      with arbitrary spaces, dashes, dots, underscores, or parentheses between digits.
//    - Generic 10-14 digit phone sequences with optional separators.
const BD_PHONE_REGEX =
  /(?:\+?[\s.-]*8[\s.-]*8[\s.-]*)?0[\s.-]*1[\s.-]*[3-9](?:[\s()._-]*\d){8}(?!\d)/g;
const GENERIC_LONG_PHONE_REGEX =
  /(?<!\d)(?:\+\s*)?\d(?:[\s.-]*\d){9,13}(?!\d)/g;

// 2. Standard URLs & disguised links (e.g. "fb . com", "t . me", "wa . me", "youtube . com")
const URL_AND_DOMAIN_REGEX =
  /(?:https?\s*:\s*\/\s*\/\s*\S+|www\s*\.\s*\S+|\b(?:fb|facebook|ig|insta|instagram|t|telegram|wa|whatsapp|snap|snapchat|discord|tiktok|youtube|youtu|bit|tinyurl|goo|shorturl|[a-z0-9-]{2,})\s*(?:\.|dot|\(\.\)|\[\.\])\s*(?:com|net|org|bd|io|me|ly|xyz|gg|app|dev|site|info|co|be|gl|tv|link|online|vip|bet|live|club)\b(?:\s*\/\s*\S*)?)/gi;

// 3. Disguised social app link keywords & standalone mentions like "insta" / "fb.me"
const DISGUISED_SOCIAL_REGEX =
  /\b(?:wa\s*\.\s*me|t\s*\.\s*me|fb\s*\.\s*me|fb\s*\.\s*com|ig\s*\.\s*me|insta(?:gram)?)\b(?:\s*\/\s*\S*)?/gi;

// 4. Social media handles like "@username" (avoids catching standalone "@")
const HANDLE_REGEX = /(?<![a-z0-9._%+-])@[a-z0-9_][a-z0-9._]{1,29}\b/gi;

function collectMatches(
  text: string,
  regex: RegExp,
  reason: SafetyTriggerReason,
  spans: MaskSpan[],
) {
  regex.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match[0].length === 0) {
      regex.lastIndex += 1;
      continue;
    }
    spans.push({
      start: match.index,
      end: match.index + match[0].length,
      reason,
    });
  }
}

function matchesMediumRiskPattern(text: string): boolean {
  for (const pattern of MEDIUM_RISK_BLUR_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(text)) {
      return true;
    }
  }
  return false;
}

export function createSafetyFilter(
  blockedWords: readonly string[] = BLOCKED_WORDS,
) {
  const compiledWords = blockedWords
    .map((w) => w.trim())
    .filter((w) => w.length > 0)
    .map((word) => compileBlockedWordPattern(word));

  return function filterMessageText(input: string): SafetyFilterResult {
    const spans: MaskSpan[] = [];
    const digitNormalized = normalizeDigitsPreserveLength(input);

    // Phone numbers (handles Bengali digits ০১৩-০১৯ and obfuscated spaces/dashes/dots)
    collectMatches(digitNormalized, BD_PHONE_REGEX, 'phone', spans);
    collectMatches(digitNormalized, GENERIC_LONG_PHONE_REGEX, 'phone', spans);

    // Links, disguised links ("fb . com", "t . me", "wa . me", "insta")
    collectMatches(input, URL_AND_DOMAIN_REGEX, 'link', spans);
    collectMatches(input, DISGUISED_SOCIAL_REGEX, 'link', spans);

    // Social media handles (@username)
    collectMatches(input, HANDLE_REGEX, 'handle', spans);

    // Blocked English / Banglish / Bengali words (with repeated-letter tolerance)
    for (const pattern of compiledWords) {
      collectMatches(input, pattern, 'abuse', spans);
    }

    // Obfuscated creep & sexual solicitation patterns (e.g. s*x, s.e.x, s3x, h0rny, n*de)
    for (const pattern of OBFUSCATED_CREEP_PATTERNS) {
      collectMatches(input, pattern, 'abuse', spans);
    }

    const mediumRiskHit = matchesMediumRiskPattern(input);

    if (spans.length === 0) {
      if (mediumRiskHit) {
        return {
          sanitizedText: input,
          triggered: false,
          reasons: [],
          riskLevel: 'medium',
          flaggedBlur: true,
          blurReason: 'Potentially inappropriate',
        };
      }
      return {
        sanitizedText: input,
        triggered: false,
        reasons: [],
        riskLevel: 'none',
        flaggedBlur: false,
        blurReason: null,
      };
    }

    // Collect unique reasons
    const reasonSet = new Set<SafetyTriggerReason>();
    for (const span of spans) {
      reasonSet.add(span.reason);
    }

    // Merge overlapping spans so each masked run becomes a single clean "***"
    spans.sort((a, b) => a.start - b.start || b.end - a.end);
    const merged: { start: number; end: number }[] = [];
    for (const span of spans) {
      const prev = merged[merged.length - 1];
      if (prev && span.start <= prev.end) {
        prev.end = Math.max(prev.end, span.end);
      } else {
        merged.push({ start: span.start, end: span.end });
      }
    }

    let result = '';
    let cursor = 0;
    for (const range of merged) {
      result += input.slice(cursor, range.start);
      result += '***';
      cursor = range.end;
    }
    result += input.slice(cursor);

    const hasAbuse = reasonSet.has('abuse');
    const flaggedBlur = hasAbuse || mediumRiskHit;

    return {
      sanitizedText: result,
      triggered: true,
      reasons: Array.from(reasonSet),
      riskLevel: hasAbuse ? 'high' : mediumRiskHit ? 'medium' : 'none',
      flaggedBlur,
      blurReason: flaggedBlur ? 'Potentially inappropriate' : null,
    };
  };
}

export const filterMessageWithServerRules = createSafetyFilter(BLOCKED_WORDS);
