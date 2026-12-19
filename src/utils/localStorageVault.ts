import {
  MAX_DAILY_SAVES,
  SAVED_CHAT_TTL_MS,
  type ChatMessage,
  type FriendRecord,
  type SavedChatRecord,
} from '../shared/constants';
import { sanitizeNickname, stripControlAndBidi } from '../shared/validation';

const USER_TOKEN_KEY = 'ps_user_token';
const FRIENDS_KEY = 'ps_friends_list';
const SAVED_CHATS_KEY = 'ps_saved_chats';
const SAVE_QUOTA_KEY = 'ps_save_quota';

interface BackupPayload {
  v: 1;
  token: string;
  friends: FriendRecord[];
}

interface DailySaveQuota {
  dateKey: string;
  count: number;
}

function getTodayKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function generateUserToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ps_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `ps_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
}

export function loadOrCreateUserToken(): string {
  if (typeof window === 'undefined') return generateUserToken();
  try {
    const existing = window.localStorage.getItem(USER_TOKEN_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      return existing;
    }
    const created = generateUserToken();
    window.localStorage.setItem(USER_TOKEN_KEY, created);
    return created;
  } catch {
    return generateUserToken();
  }
}

export function persistUserToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(USER_TOKEN_KEY, token);
  } catch {
    // Ignore storage errors
  }
}

export function loadFriends(): FriendRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FRIENDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (f): f is FriendRecord =>
          f &&
          typeof f === 'object' &&
          typeof f.token === 'string' &&
          typeof f.nickname === 'string' &&
          typeof f.addedAt === 'number',
      )
      .map((f) => ({
        ...f,
        nickname: sanitizeNickname(f.nickname, 'Campus Friend'),
      }));
  } catch {
    return [];
  }
}

export function saveFriends(friends: FriendRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FRIENDS_KEY, JSON.stringify(friends));
  } catch {
    // Ignore storage errors
  }
}

// UTF-8 safe base64 encoding/decoding so Bengali nicknames survive backup round-trips
function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const full = padded + '='.repeat(padLen);
  if (typeof atob === 'function') {
    const binary = atob(full);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }
  return new Uint8Array(Buffer.from(full, 'base64'));
}

export function encodeFriendsBackupCode(
  token: string,
  friends: FriendRecord[],
): string {
  const payload: BackupPayload = {
    v: 1,
    token,
    friends: friends.map((f) => ({
      token: f.token,
      nickname: sanitizeNickname(f.nickname, 'Campus Friend'),
      institute: f.institute ?? null,
      department: f.department ?? null,
      shift: f.shift ?? null,
      addedAt: f.addedAt,
    })),
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return `PS1.${bytesToBase64Url(bytes)}`;
}

export type DecodeBackupResult =
  | { ok: true; token: string; friends: FriendRecord[] }
  | { ok: false; error: string };

export function decodeFriendsBackupCode(rawCode: string): DecodeBackupResult {
  const trimmed = rawCode.trim();
  if (!trimmed.startsWith('PS1.')) {
    return {
      ok: false,
      error: 'Invalid backup code format. Codes start with "PS1."',
    };
  }

  try {
    const bytes = base64UrlToBytes(trimmed.slice(4));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<BackupPayload>;

    if (
      parsed.v !== 1 ||
      typeof parsed.token !== 'string' ||
      !/^[a-zA-Z0-9_-]{8,80}$/.test(parsed.token) ||
      !Array.isArray(parsed.friends)
    ) {
      return { ok: false, error: 'Backup code data is incomplete or corrupted.' };
    }

    const friends: FriendRecord[] = [];
    const seen = new Set<string>();
    for (const item of parsed.friends) {
      if (
        !item ||
        typeof item !== 'object' ||
        typeof item.token !== 'string' ||
        !/^[a-zA-Z0-9_-]{8,80}$/.test(item.token) ||
        seen.has(item.token) ||
        item.token === parsed.token
      ) {
        continue;
      }
      seen.add(item.token);
      friends.push({
        token: item.token,
        nickname: sanitizeNickname(item.nickname, 'Campus Friend'),
        institute:
          typeof item.institute === 'string'
            ? stripControlAndBidi(item.institute, false).trim().slice(0, 80) || null
            : null,
        department:
          typeof item.department === 'string'
            ? stripControlAndBidi(item.department, false).trim().slice(0, 40) || null
            : null,
        shift:
          typeof item.shift === 'string'
            ? stripControlAndBidi(item.shift, false).trim().slice(0, 20) || null
            : null,
        addedAt: typeof item.addedAt === 'number' ? item.addedAt : Date.now(),
      });
    }

    return { ok: true, token: parsed.token, friends };
  } catch {
    return {
      ok: false,
      error: 'Could not read that backup code. Please check for missing characters.',
    };
  }
}

export function loadSavedChats(now = Date.now()): SavedChatRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_CHATS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const active = parsed.filter(
      (chat): chat is SavedChatRecord =>
        chat &&
        typeof chat === 'object' &&
        typeof chat.id === 'string' &&
        typeof chat.savedAt === 'number' &&
        typeof chat.expiresAt === 'number' &&
        chat.expiresAt > now &&
        Array.isArray(chat.messages),
    );
    // Auto-purge expired chats from localStorage on read
    if (active.length !== parsed.length) {
      window.localStorage.setItem(SAVED_CHATS_KEY, JSON.stringify(active));
    }
    return active.sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

function getSaveQuota(now = Date.now()): DailySaveQuota {
  const today = getTodayKey(now);
  if (typeof window === 'undefined') return { dateKey: today, count: 0 };
  try {
    const raw = window.localStorage.getItem(SAVE_QUOTA_KEY);
    if (!raw) return { dateKey: today, count: 0 };
    const parsed = JSON.parse(raw) as Partial<DailySaveQuota>;
    if (parsed.dateKey === today && typeof parsed.count === 'number') {
      return { dateKey: today, count: parsed.count };
    }
  } catch {
    // Ignore read errors
  }
  return { dateKey: today, count: 0 };
}

export function getRemainingDailySaves(now = Date.now()): number {
  const quota = getSaveQuota(now);
  return Math.max(0, MAX_DAILY_SAVES - quota.count);
}

export type SaveChatResult =
  | { ok: true; record: SavedChatRecord; remainingToday: number }
  | { ok: false; error: string };

export function saveChatLocally(
  messages: ChatMessage[],
  contextLine: string | null,
  now = Date.now(),
): SaveChatResult {
  if (messages.length === 0) {
    return { ok: false, error: 'There are no messages to save yet.' };
  }

  const quota = getSaveQuota(now);
  if (quota.count >= MAX_DAILY_SAVES) {
    return {
      ok: false,
      error: `Daily limit reached (${MAX_DAILY_SAVES} saves/day). Try again tomorrow.`,
    };
  }

  const firstText = stripControlAndBidi(messages[0].text, false)
    .replace(/\s+/g, ' ')
    .trim();
  const title =
    firstText.length > 36 ? `${firstText.slice(0, 35)}…` : firstText || 'Saved Chat';

  const record: SavedChatRecord = {
    id: `save_${now}_${Math.random().toString(36).slice(2, 7)}`,
    savedAt: now,
    expiresAt: now + SAVED_CHAT_TTL_MS,
    title,
    contextLine,
    messages: messages.map((m) => ({
      ...m,
      reactions: { ...m.reactions },
      replyTo: m.replyTo ? { ...m.replyTo } : undefined,
    })),
  };

  const current = loadSavedChats(now);
  const next = [record, ...current];
  const nextQuota: DailySaveQuota = {
    dateKey: quota.dateKey,
    count: quota.count + 1,
  };

  try {
    window.localStorage.setItem(SAVED_CHATS_KEY, JSON.stringify(next));
    window.localStorage.setItem(SAVE_QUOTA_KEY, JSON.stringify(nextQuota));
  } catch {
    return {
      ok: false,
      error: 'Browser storage is full. Delete older saved chats and try again.',
    };
  }

  return {
    ok: true,
    record,
    remainingToday: Math.max(0, MAX_DAILY_SAVES - nextQuota.count),
  };
}

export function deleteSavedChat(chatId: string, now = Date.now()): SavedChatRecord[] {
  const next = loadSavedChats(now).filter((c) => c.id !== chatId);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SAVED_CHATS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function formatExpiryRemaining(expiresAt: number, now = Date.now()): string {
  const diffMs = Math.max(0, expiresAt - now);
  const totalMin = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${Math.max(1, mins)}m left`;
}
