import {
  CHAT_MODES,
  DEFAULT_PREFERENCES,
  DEPARTMENTS,
  INTERESTS,
  MATCH_MODES,
  MAX_INTERESTS,
  MAX_MESSAGE_LENGTH,
  QUICK_REACTIONS,
  SHIFTS,
  type ChatMode,
  type Department,
  type Interest,
  type MatchMode,
  type MatchPreferences,
  type QuickReaction,
  type Shift,
} from './constants.ts';
import { ANY_INSTITUTE, sanitizeInstituteName } from './institutes.ts';
import { sanitizeDivisionPreference } from './divisions.ts';

export function sanitizePreferences(input: unknown): MatchPreferences {
  if (!input || typeof input !== 'object') {
    return { ...DEFAULT_PREFERENCES, interests: [] };
  }

  const raw = input as Record<string, unknown>;

  const chatMode: ChatMode =
    typeof raw.chatMode === 'string' &&
    (CHAT_MODES as readonly string[]).includes(raw.chatMode)
      ? (raw.chatMode as ChatMode)
      : 'adda';

  const matchMode: MatchMode =
    typeof raw.matchMode === 'string' &&
    (MATCH_MODES as readonly string[]).includes(raw.matchMode)
      ? (raw.matchMode as MatchMode)
      : 'any';

  const institute: string = sanitizeInstituteName(raw.institute);
  const division = sanitizeDivisionPreference(raw.division);

  const department: Department =
    typeof raw.department === 'string' &&
    (DEPARTMENTS as readonly string[]).includes(raw.department)
      ? (raw.department as Department)
      : 'Any Department';

  const shift: Shift =
    typeof raw.shift === 'string' &&
    (SHIFTS as readonly string[]).includes(raw.shift)
      ? (raw.shift as Shift)
      : 'Any';

  const interests: Interest[] = [];
  if (Array.isArray(raw.interests)) {
    for (const item of raw.interests) {
      if (
        typeof item === 'string' &&
        (INTERESTS as readonly string[]).includes(item) &&
        !interests.includes(item as Interest)
      ) {
        interests.push(item as Interest);
        if (interests.length >= MAX_INTERESTS) break;
      }
    }
  }

  return {
    chatMode,
    matchMode,
    institute,
    division,
    department,
    shift,
    interests,
  };
}

export type MessageValidationResult =
  | { ok: true; text: string }
  | { ok: false; error: string };

/**
 * Removes ASCII control chars (optionally keeping newlines/tabs) and Unicode
 * bidirectional override controls to keep user text strictly plain and safe.
 */
export function stripControlAndBidi(
  input: string,
  allowNewlines = true,
): string {
  const controlPattern = allowNewlines
    ? /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u202A-\u202E\u2066-\u2069]/g
    : /[\x00-\x1F\x7F\u202A-\u202E\u2066-\u2069]/g;
  return input.replace(controlPattern, '');
}

export function sanitizeNickname(input: unknown, fallback = 'Friend'): string {
  if (typeof input !== 'string') return fallback;
  const cleaned = stripControlAndBidi(input, false)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function isValidEntityId(input: unknown): input is string {
  return typeof input === 'string' && /^[a-zA-Z0-9_-]{3,64}$/.test(input);
}

/**
 * Basic structural validation for text messages. Content moderation (phone
 * numbers, links, @handles, blocked words) runs server-side via safetyFilter.ts
 * so flagged spans are masked with "***" and strike limits are enforced.
 */
export function validateMessageText(input: unknown): MessageValidationResult {
  if (typeof input !== 'string') {
    return { ok: false, error: 'Message must be text.' };
  }

  const cleaned = stripControlAndBidi(input, true).trim();

  if (cleaned.length === 0) {
    return { ok: false, error: 'Message cannot be empty.' };
  }

  if (cleaned.length > MAX_MESSAGE_LENGTH) {
    return {
      ok: false,
      error: `Message is too long (max ${MAX_MESSAGE_LENGTH} characters).`,
    };
  }

  return { ok: true, text: cleaned };
}

export function isValidReaction(input: unknown): input is QuickReaction {
  return (
    typeof input === 'string' &&
    (QUICK_REACTIONS as readonly string[]).includes(input)
  );
}

export function formatMessageTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function truncateSnippet(text: string, maxLen = 84): string {
  const oneLine = stripControlAndBidi(text, false).replace(/\s+/g, ' ').trim();
  if (oneLine.length <= maxLen) return oneLine;
  return `${oneLine.slice(0, maxLen - 1)}…`;
}
