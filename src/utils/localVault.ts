/**
 * High-Speed Offline-First IndexedDB Vault (`ps_local_vault_v1`)
 *
 * - Stores 24-hour local chat transcripts, saved friends, daily save quota,
 *   and BTEB Toolkit history asynchronously in IndexedDB so JSON serialization
 *   never blocks the main UI thread on mobile devices.
 * - Automatically performs one-time transparent migration from legacy `localStorage`
 *   keys (`ps_friends_list`, `ps_saved_chats`, `ps_save_quota`) on first open.
 * - Falls back seamlessly to `localStorage` (or in-memory if storage is blocked in
 *   strict private/incognito modes) without throwing.
 */

import {
  MAX_DAILY_SAVES,
  SAVED_CHAT_TTL_MS,
  type ChatMessage,
  type FriendRecord,
  type SavedChatRecord,
} from '../shared/constants';
import { sanitizeNickname, stripControlAndBidi } from '../shared/validation';
import type { ProbidhanYear } from '../shared/btebToolkit';
import type {
  BtebAutoLookupOutcome,
  BtebDatasetSummary,
  BtebExam,
  BtebRegulation,
  BtebSemester,
  BtebSheetAnalyticsSummary,
} from '../shared/btebResults';
import {
  recordArcadeWin,
  recordDailyVisit,
  recordPeacefulChat,
  sanitizeAddaPassport,
  selectStoryCardAccent,
  type AddaPassportData,
  type StoryCardBorderAccentId,
} from '../shared/addaPassport';
import { sanitizeVibeTags, type VibeTagId } from '../shared/vibeMatch';
import {
  sanitizeCustomExamRoutineData,
  type CustomExamRoutineData,
} from '../shared/btebAcademicTools';
import {
  sanitizePassRescueState,
  type PassRescueVaultState,
} from '../shared/passRescue';
import {
  sanitizeNightOwlFmPrefs,
  type NightOwlFmPreferences,
} from '../shared/nightOwlFm';

export const LOCAL_VAULT_DB_NAME = 'ps_local_vault_v1';
export const LOCAL_VAULT_STORE_NAME = 'kv';
export const LOCAL_VAULT_DB_VERSION = 1;

export const LEGACY_FRIENDS_KEY = 'ps_friends_list';
export const LEGACY_SAVED_CHATS_KEY = 'ps_saved_chats';
export const LEGACY_SAVE_QUOTA_KEY = 'ps_save_quota';
export const TOOLKIT_HISTORY_FALLBACK_KEY = 'ps_toolkit_history_v1';
export const PASSPORT_FALLBACK_KEY = 'ps_adda_passport_v1';
export const VIBE_TAGS_FALLBACK_KEY = 'ps_vibe_tags_v1';
export const CAREER_COMPASS_FALLBACK_KEY = 'ps_career_compass_v1';
export const CUSTOM_ROUTINE_FALLBACK_KEY = 'ps_custom_exam_routine_v1';
export const PASS_RESCUE_FALLBACK_KEY = 'ps_pass_rescue_v1';
export const BTEB_FAVORITES_FALLBACK_KEY = 'ps_bteb_favorites_v1';
export const NIGHT_OWL_FM_FALLBACK_KEY = 'ps_night_owl_fm_v1';
export const OFFLINE_RESULT_CACHE_FALLBACK_KEY = 'ps_offline_result_cache_v1';

const VAULT_KEY_FRIENDS = 'friends';
const VAULT_KEY_SAVED_CHATS = 'saved_chats';
const VAULT_KEY_SAVE_QUOTA = 'save_quota';
const VAULT_KEY_TOOLKIT_HISTORY = 'toolkit_history';
const VAULT_KEY_PASSPORT = 'adda_passport';
const VAULT_KEY_VIBE_TAGS = 'vibe_tags';
const VAULT_KEY_CAREER_COMPASS = 'career_compass';
const VAULT_KEY_CUSTOM_ROUTINE = 'custom_exam_routine';
const VAULT_KEY_PASS_RESCUE = 'pass_rescue';
const VAULT_KEY_BTEB_FAVORITES = 'bteb_favorites';
const VAULT_KEY_NIGHT_OWL_FM = 'night_owl_fm';
const VAULT_KEY_OFFLINE_RESULT_CACHE = 'offline_result_cache';
const VAULT_KEY_MIGRATED_V1 = 'migrated_v1';

export const MAX_TOOLKIT_RESULT_HISTORY = 10;
export const MAX_BTEB_FAVORITES = 20;
export const MAX_OFFLINE_ROLL_SNAPSHOTS = 25;
export const MAX_OFFLINE_INSTITUTE_SNAPSHOTS = 10;

export interface OfflineRollSnapshot {
  roll: string;
  outcome: BtebAutoLookupOutcome;
  cachedAt: number;
}

export interface OfflineInstituteSnapshot {
  cacheKey: string;
  datasets: BtebDatasetSummary[];
  analytics: BtebSheetAnalyticsSummary | null;
  cachedAt: number;
}

export interface OfflineResultVaultCache {
  rolls: Record<string, OfflineRollSnapshot>;
  institutes: Record<string, OfflineInstituteSnapshot>;
}

export type BtebFavoriteKind = 'roll' | 'squad' | 'institute';

export interface BtebFavoriteItem {
  id: string;
  kind: BtebFavoriteKind;
  label: string;
  value: string;
  subtitle?: string;
  pinnedAt: number;
}

export interface DailySaveQuota {
  dateKey: string;
  count: number;
}

export interface ToolkitResultLookupEntry {
  roll: string;
  exam: BtebExam;
  semester: BtebSemester;
  regulation: BtebRegulation;
  status: 'PASSED' | 'REFERRED' | 'NOT_FOUND' | 'UNKNOWN';
  gpa?: string | null;
  checkedAt: number;
}

export interface ToolkitHistoryData {
  probidhan: ProbidhanYear;
  semesterInputs: string[];
  targetCgpa: string;
  recentResults: ToolkitResultLookupEntry[];
  updatedAt: number;
}

export const DEFAULT_TOOLKIT_HISTORY: ToolkitHistoryData = {
  probidhan: '2022',
  semesterInputs: ['', '', '', '', '', '', '', ''],
  targetCgpa: '3.75',
  recentResults: [],
  updatedAt: 0,
};

export interface CareerCompassVaultData {
  answers: Record<string, string>;
  completedMilestones: string[];
  updatedAt: number;
}

export const DEFAULT_CAREER_COMPASS_DATA: CareerCompassVaultData = {
  answers: {},
  completedMilestones: [],
  updatedAt: 0,
};

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface AsyncKvBackend {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface VaultRuntimeEnv {
  indexedDB?: IDBFactory | null;
  localStorage?: StorageLike | null;
  backendOverride?: AsyncKvBackend | null;
}

export type SaveChatVaultResult =
  | { ok: true; record: SavedChatRecord; remainingToday: number; chats: SavedChatRecord[] }
  | { ok: false; error: string };

function getTodayKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getDefaultStorage(override?: StorageLike | null): StorageLike | null {
  if (override !== undefined) return override;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Incognito or sandboxed iframe may block localStorage getter
  }
  return null;
}

function getDefaultIndexedDb(override?: IDBFactory | null): IDBFactory | null {
  if (override !== undefined) return override;
  try {
    if (typeof globalThis !== 'undefined' && globalThis.indexedDB) {
      return globalThis.indexedDB;
    }
  } catch {
    // Private mode / blocked IndexedDB
  }
  return null;
}

export function sanitizeFriendsList(raw: unknown): FriendRecord[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: FriendRecord[] = [];
  for (const item of raw) {
    if (
      !item ||
      typeof item !== 'object' ||
      typeof (item as FriendRecord).token !== 'string' ||
      typeof (item as FriendRecord).nickname !== 'string' ||
      typeof (item as FriendRecord).addedAt !== 'number'
    ) {
      continue;
    }
    const f = item as FriendRecord;
    if (!/^[a-zA-Z0-9_-]{8,80}$/.test(f.token) || seen.has(f.token)) continue;
    seen.add(f.token);
    out.push({
      token: f.token,
      nickname: sanitizeNickname(f.nickname, 'Campus Friend'),
      institute: typeof f.institute === 'string' ? f.institute.slice(0, 80) : null,
      department: typeof f.department === 'string' ? f.department.slice(0, 40) : null,
      shift: typeof f.shift === 'string' ? f.shift.slice(0, 20) : null,
      addedAt: f.addedAt,
    });
  }
  return out;
}

export function sanitizeSavedChatsList(
  raw: unknown,
  now = Date.now(),
): { active: SavedChatRecord[]; pruned: boolean } {
  if (!Array.isArray(raw)) return { active: [], pruned: false };
  const active = raw.filter(
    (chat): chat is SavedChatRecord =>
      Boolean(chat) &&
      typeof chat === 'object' &&
      typeof (chat as SavedChatRecord).id === 'string' &&
      typeof (chat as SavedChatRecord).savedAt === 'number' &&
      typeof (chat as SavedChatRecord).expiresAt === 'number' &&
      (chat as SavedChatRecord).expiresAt > now &&
      Array.isArray((chat as SavedChatRecord).messages),
  );
  active.sort((a, b) => b.savedAt - a.savedAt);
  return { active, pruned: active.length !== raw.length };
}

export function sanitizeToolkitHistory(raw: unknown): ToolkitHistoryData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_TOOLKIT_HISTORY, semesterInputs: [...DEFAULT_TOOLKIT_HISTORY.semesterInputs], recentResults: [] };
  }
  const obj = raw as Partial<ToolkitHistoryData>;
  const probidhan: ProbidhanYear = obj.probidhan === '2016' ? '2016' : '2022';
  const semesterInputs = Array.from({ length: 8 }, (_, idx) => {
    const val = Array.isArray(obj.semesterInputs) ? obj.semesterInputs[idx] : '';
    return typeof val === 'string' ? val.trim().slice(0, 8) : '';
  });
  const targetCgpa =
    typeof obj.targetCgpa === 'string' && obj.targetCgpa.trim().length <= 8
      ? obj.targetCgpa.trim()
      : '3.75';

  const recentResults: ToolkitResultLookupEntry[] = [];
  if (Array.isArray(obj.recentResults)) {
    for (const item of obj.recentResults) {
      if (recentResults.length >= MAX_TOOLKIT_RESULT_HISTORY) break;
      if (
        !item ||
        typeof item !== 'object' ||
        typeof item.roll !== 'string' ||
        !/^\d{6}$/.test(item.roll) ||
        typeof item.exam !== 'string' ||
        typeof item.semester !== 'number' ||
        typeof item.regulation !== 'string'
      ) {
        continue;
      }
      recentResults.push({
        roll: item.roll,
        exam: item.exam as BtebExam,
        semester: item.semester as BtebSemester,
        regulation: (item.regulation === '2016' || item.regulation === '2010'
          ? item.regulation
          : '2022') as BtebRegulation,
        status:
          item.status === 'PASSED' ||
          item.status === 'REFERRED' ||
          item.status === 'NOT_FOUND'
            ? item.status
            : 'UNKNOWN',
        gpa: typeof item.gpa === 'string' ? item.gpa.slice(0, 8) : null,
        checkedAt:
          typeof item.checkedAt === 'number' && Number.isFinite(item.checkedAt)
            ? item.checkedAt
            : Date.now(),
      });
    }
  }

  return {
    probidhan,
    semesterInputs,
    targetCgpa,
    recentResults,
    updatedAt:
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
        ? obj.updatedAt
        : 0,
  };
}

export function sanitizeBtebFavorites(raw: unknown): BtebFavoriteItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: BtebFavoriteItem[] = [];
  for (const item of raw) {
    if (out.length >= MAX_BTEB_FAVORITES) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Partial<BtebFavoriteItem>;
    if (
      obj.kind !== 'roll' &&
      obj.kind !== 'squad' &&
      obj.kind !== 'institute'
    ) {
      continue;
    }
    const id =
      typeof obj.id === 'string'
        ? stripControlAndBidi(obj.id, false).trim().slice(0, 120)
        : '';
    const value =
      typeof obj.value === 'string'
        ? stripControlAndBidi(obj.value, false).trim().slice(0, 140)
        : '';
    const label =
      typeof obj.label === 'string'
        ? stripControlAndBidi(obj.label, false).trim().slice(0, 96)
        : '';
    if (!id || !value || !label || seen.has(id)) continue;
    seen.add(id);
    const subtitle =
      typeof obj.subtitle === 'string'
        ? stripControlAndBidi(obj.subtitle, false).trim().slice(0, 80) ||
          undefined
        : undefined;
    out.push({
      id,
      kind: obj.kind,
      label,
      value,
      subtitle,
      pinnedAt:
        typeof obj.pinnedAt === 'number' && Number.isFinite(obj.pinnedAt)
          ? obj.pinnedAt
          : Date.now(),
    });
  }
  out.sort((a, b) => b.pinnedAt - a.pinnedAt);
  return out;
}

function createIndexedDbBackend(factory: IDBFactory): AsyncKvBackend {
  let dbPromise: Promise<IDBDatabase> | null = null;

  const openDb = (): Promise<IDBDatabase> => {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      try {
        const req = factory.open(LOCAL_VAULT_DB_NAME, LOCAL_VAULT_DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(LOCAL_VAULT_STORE_NAME)) {
            db.createObjectStore(LOCAL_VAULT_STORE_NAME);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
        req.onblocked = () => reject(new Error('IndexedDB open blocked'));
      } catch (err) {
        reject(err);
      }
    });
    return dbPromise;
  };

  return {
    async get<T>(key: string): Promise<T | undefined> {
      const db = await openDb();
      return new Promise<T | undefined>((resolve, reject) => {
        try {
          const tx = db.transaction(LOCAL_VAULT_STORE_NAME, 'readonly');
          const store = tx.objectStore(LOCAL_VAULT_STORE_NAME);
          const req = store.get(key);
          req.onsuccess = () => resolve(req.result as T | undefined);
          req.onerror = () => reject(req.error ?? new Error('IDB get failed'));
        } catch (err) {
          reject(err);
        }
      });
    },
    async set<T>(key: string, value: T): Promise<void> {
      const db = await openDb();
      return new Promise<void>((resolve, reject) => {
        try {
          const tx = db.transaction(LOCAL_VAULT_STORE_NAME, 'readwrite');
          const store = tx.objectStore(LOCAL_VAULT_STORE_NAME);
          const req = store.put(value, key);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error ?? new Error('IDB put failed'));
        } catch (err) {
          reject(err);
        }
      });
    },
    async delete(key: string): Promise<void> {
      const db = await openDb();
      return new Promise<void>((resolve, reject) => {
        try {
          const tx = db.transaction(LOCAL_VAULT_STORE_NAME, 'readwrite');
          const store = tx.objectStore(LOCAL_VAULT_STORE_NAME);
          const req = store.delete(key);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error ?? new Error('IDB delete failed'));
        } catch (err) {
          reject(err);
        }
      });
    },
  };
}

function readJsonFromStorage<T>(storage: StorageLike | null, key: string): T | undefined {
  if (!storage) return undefined;
  try {
    const raw = storage.getItem(key);
    if (!raw) return undefined;
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

function writeJsonToStorage(storage: StorageLike | null, key: string, value: unknown): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export class LocalVaultClient {
  private readonly storage: StorageLike | null;
  private idbBackend: AsyncKvBackend | null;
  private idbDisabled = false;
  private migrationPromise: Promise<void> | null = null;
  private readonly memoryFallback = new Map<string, unknown>();

  constructor(env?: VaultRuntimeEnv) {
    this.storage = getDefaultStorage(env?.localStorage);
    if (env?.backendOverride !== undefined) {
      this.idbBackend = env.backendOverride;
    } else {
      const factory = getDefaultIndexedDb(env?.indexedDB);
      this.idbBackend = factory ? createIndexedDbBackend(factory) : null;
    }
  }

  isUsingIndexedDb(): boolean {
    return Boolean(this.idbBackend) && !this.idbDisabled;
  }

  /**
   * Transparently migrates legacy `localStorage` data (`ps_friends_list`, `ps_saved_chats`,
   * `ps_save_quota`, `ps_toolkit_history_v1`) into IndexedDB once on first access.
   */
  async ensureMigrated(now = Date.now()): Promise<void> {
    if (!this.isUsingIndexedDb()) return;
    if (this.migrationPromise) return this.migrationPromise;

    this.migrationPromise = (async () => {
      try {
        const alreadyMigrated = await this.idbBackend!.get<boolean>(VAULT_KEY_MIGRATED_V1);
        if (alreadyMigrated) return;

        // Migrate friends if IndexedDB does not have them yet
        const existingFriends = await this.idbBackend!.get<FriendRecord[]>(VAULT_KEY_FRIENDS);
        if (!existingFriends) {
          const legacyFriends = readJsonFromStorage<unknown>(this.storage, LEGACY_FRIENDS_KEY);
          const cleanFriends = sanitizeFriendsList(legacyFriends);
          if (cleanFriends.length > 0) {
            await this.idbBackend!.set(VAULT_KEY_FRIENDS, cleanFriends);
          }
        }

        // Migrate active (unexpired) 24h saved chats
        const existingChats = await this.idbBackend!.get<SavedChatRecord[]>(VAULT_KEY_SAVED_CHATS);
        if (!existingChats) {
          const legacyChats = readJsonFromStorage<unknown>(this.storage, LEGACY_SAVED_CHATS_KEY);
          const { active } = sanitizeSavedChatsList(legacyChats, now);
          if (active.length > 0) {
            await this.idbBackend!.set(VAULT_KEY_SAVED_CHATS, active);
          }
        }

        // Migrate daily save quota
        const existingQuota = await this.idbBackend!.get<DailySaveQuota>(VAULT_KEY_SAVE_QUOTA);
        if (!existingQuota) {
          const legacyQuota = readJsonFromStorage<Partial<DailySaveQuota>>(
            this.storage,
            LEGACY_SAVE_QUOTA_KEY,
          );
          if (
            legacyQuota &&
            typeof legacyQuota.dateKey === 'string' &&
            typeof legacyQuota.count === 'number'
          ) {
            await this.idbBackend!.set(VAULT_KEY_SAVE_QUOTA, {
              dateKey: legacyQuota.dateKey,
              count: legacyQuota.count,
            });
          }
        }

        // Migrate toolkit history if present in localStorage fallback
        const existingToolkit = await this.idbBackend!.get<ToolkitHistoryData>(
          VAULT_KEY_TOOLKIT_HISTORY,
        );
        if (!existingToolkit) {
          const legacyToolkit = readJsonFromStorage<unknown>(
            this.storage,
            TOOLKIT_HISTORY_FALLBACK_KEY,
          );
          if (legacyToolkit) {
            await this.idbBackend!.set(
              VAULT_KEY_TOOLKIT_HISTORY,
              sanitizeToolkitHistory(legacyToolkit),
            );
          }
        }

        await this.idbBackend!.set(VAULT_KEY_MIGRATED_V1, true);
      } catch {
        // IndexedDB failed (e.g., private browsing / quota denied) -> fall back gracefully
        this.idbDisabled = true;
      }
    })();

    return this.migrationPromise;
  }

  private async readValue<T>(vaultKey: string, fallbackKey: string): Promise<T | undefined> {
    await this.ensureMigrated();
    if (this.isUsingIndexedDb()) {
      try {
        const val = await this.idbBackend!.get<T>(vaultKey);
        if (val !== undefined) return val;
      } catch {
        this.idbDisabled = true;
      }
    }
    const fromStorage = readJsonFromStorage<T>(this.storage, fallbackKey);
    if (fromStorage !== undefined) return fromStorage;
    return this.memoryFallback.get(vaultKey) as T | undefined;
  }

  private async writeValue<T>(
    vaultKey: string,
    fallbackKey: string,
    value: T,
    mirrorToLocalStorage = false,
  ): Promise<boolean> {
    await this.ensureMigrated();
    this.memoryFallback.set(vaultKey, value);
    let persisted = false;

    if (this.isUsingIndexedDb()) {
      try {
        await this.idbBackend!.set(vaultKey, value);
        persisted = true;
      } catch {
        this.idbDisabled = true;
      }
    }

    if (!persisted || mirrorToLocalStorage) {
      const ok = writeJsonToStorage(this.storage, fallbackKey, value);
      persisted = persisted || ok;
    }

    return persisted;
  }

  async loadFriends(): Promise<FriendRecord[]> {
    const raw = await this.readValue<unknown>(VAULT_KEY_FRIENDS, LEGACY_FRIENDS_KEY);
    return sanitizeFriendsList(raw);
  }

  async saveFriends(friends: FriendRecord[]): Promise<FriendRecord[]> {
    const clean = sanitizeFriendsList(friends);
    // Mirror friends to localStorage as well so synchronous first paint stays instant
    await this.writeValue(VAULT_KEY_FRIENDS, LEGACY_FRIENDS_KEY, clean, true);
    return clean;
  }

  async loadSavedChats(now = Date.now()): Promise<SavedChatRecord[]> {
    const raw = await this.readValue<unknown>(VAULT_KEY_SAVED_CHATS, LEGACY_SAVED_CHATS_KEY);
    const { active, pruned } = sanitizeSavedChatsList(raw, now);
    if (pruned) {
      await this.writeValue(VAULT_KEY_SAVED_CHATS, LEGACY_SAVED_CHATS_KEY, active, false);
    }
    return active;
  }

  async getSaveQuota(now = Date.now()): Promise<DailySaveQuota> {
    const today = getTodayKey(now);
    const raw = await this.readValue<Partial<DailySaveQuota>>(
      VAULT_KEY_SAVE_QUOTA,
      LEGACY_SAVE_QUOTA_KEY,
    );
    if (raw && raw.dateKey === today && typeof raw.count === 'number') {
      return { dateKey: today, count: raw.count };
    }
    return { dateKey: today, count: 0 };
  }

  async getRemainingDailySaves(now = Date.now()): Promise<number> {
    const quota = await this.getSaveQuota(now);
    return Math.max(0, MAX_DAILY_SAVES - quota.count);
  }

  async saveChatLocally(
    messages: ChatMessage[],
    contextLine: string | null,
    now = Date.now(),
  ): Promise<SaveChatVaultResult> {
    if (messages.length === 0) {
      return { ok: false, error: 'There are no messages to save yet.' };
    }

    const quota = await this.getSaveQuota(now);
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

    const current = await this.loadSavedChats(now);
    const next = [record, ...current];
    const nextQuota: DailySaveQuota = {
      dateKey: quota.dateKey,
      count: quota.count + 1,
    };

    const savedChatsOk = await this.writeValue(
      VAULT_KEY_SAVED_CHATS,
      LEGACY_SAVED_CHATS_KEY,
      next,
      false,
    );
    await this.writeValue(VAULT_KEY_SAVE_QUOTA, LEGACY_SAVE_QUOTA_KEY, nextQuota, true);

    if (!savedChatsOk && !this.isUsingIndexedDb()) {
      return {
        ok: false,
        error: 'Browser storage is full. Delete older saved chats and try again.',
      };
    }

    return {
      ok: true,
      record,
      remainingToday: Math.max(0, MAX_DAILY_SAVES - nextQuota.count),
      chats: next,
    };
  }

  async deleteSavedChat(chatId: string, now = Date.now()): Promise<SavedChatRecord[]> {
    const current = await this.loadSavedChats(now);
    const next = current.filter((c) => c.id !== chatId);
    await this.writeValue(VAULT_KEY_SAVED_CHATS, LEGACY_SAVED_CHATS_KEY, next, false);
    return next;
  }

  async loadToolkitHistory(): Promise<ToolkitHistoryData> {
    const raw = await this.readValue<unknown>(
      VAULT_KEY_TOOLKIT_HISTORY,
      TOOLKIT_HISTORY_FALLBACK_KEY,
    );
    return sanitizeToolkitHistory(raw);
  }

  async saveToolkitCgpaDraft(params: {
    probidhan: ProbidhanYear;
    semesterInputs: string[];
    targetCgpa: string;
    now?: number;
  }): Promise<ToolkitHistoryData> {
    const existing = await this.loadToolkitHistory();
    const next = sanitizeToolkitHistory({
      ...existing,
      probidhan: params.probidhan,
      semesterInputs: params.semesterInputs,
      targetCgpa: params.targetCgpa,
      updatedAt: params.now ?? Date.now(),
    });
    await this.writeValue(
      VAULT_KEY_TOOLKIT_HISTORY,
      TOOLKIT_HISTORY_FALLBACK_KEY,
      next,
      false,
    );
    return next;
  }

  async appendToolkitResultHistory(
    entry: ToolkitResultLookupEntry,
  ): Promise<ToolkitHistoryData> {
    const existing = await this.loadToolkitHistory();
    const deduped = existing.recentResults.filter(
      (r) =>
        !(
          r.roll === entry.roll &&
          r.semester === entry.semester &&
          r.regulation === entry.regulation &&
          r.exam === entry.exam
        ),
    );
    const next = sanitizeToolkitHistory({
      ...existing,
      recentResults: [entry, ...deduped].slice(0, MAX_TOOLKIT_RESULT_HISTORY),
      updatedAt: entry.checkedAt,
    });
    await this.writeValue(
      VAULT_KEY_TOOLKIT_HISTORY,
      TOOLKIT_HISTORY_FALLBACK_KEY,
      next,
      false,
    );
    return next;
  }

  async loadPassport(): Promise<AddaPassportData> {
    const raw = await this.readValue<unknown>(
      VAULT_KEY_PASSPORT,
      PASSPORT_FALLBACK_KEY,
    );
    return sanitizeAddaPassport(raw);
  }

  async savePassport(passport: AddaPassportData): Promise<AddaPassportData> {
    const clean = sanitizeAddaPassport(passport);
    await this.writeValue(VAULT_KEY_PASSPORT, PASSPORT_FALLBACK_KEY, clean, false);
    return clean;
  }

  async recordPassportVisit(now = Date.now()): Promise<{
    passport: AddaPassportData;
    changed: boolean;
  }> {
    const existing = await this.loadPassport();
    const { next, changed } = recordDailyVisit(existing, now);
    if (changed) {
      await this.writeValue(VAULT_KEY_PASSPORT, PASSPORT_FALLBACK_KEY, next, false);
    }
    return { passport: next, changed };
  }

  async recordPassportPeacefulChat(now = Date.now()): Promise<AddaPassportData> {
    const existing = await this.loadPassport();
    const next = recordPeacefulChat(existing, now);
    await this.writeValue(VAULT_KEY_PASSPORT, PASSPORT_FALLBACK_KEY, next, false);
    return next;
  }

  async recordPassportArcadeWin(now = Date.now()): Promise<AddaPassportData> {
    const existing = await this.loadPassport();
    const next = recordArcadeWin(existing, now);
    await this.writeValue(VAULT_KEY_PASSPORT, PASSPORT_FALLBACK_KEY, next, false);
    return next;
  }

  async selectPassportAccent(
    accentId: StoryCardBorderAccentId,
    now = Date.now(),
  ): Promise<{ passport: AddaPassportData; applied: boolean }> {
    const existing = await this.loadPassport();
    const { next, applied } = selectStoryCardAccent(existing, accentId, now);
    if (applied) {
      await this.writeValue(VAULT_KEY_PASSPORT, PASSPORT_FALLBACK_KEY, next, false);
    }
    return { passport: next, applied };
  }

  async loadVibeTags(): Promise<VibeTagId[]> {
    const raw = await this.readValue<unknown>(
      VAULT_KEY_VIBE_TAGS,
      VIBE_TAGS_FALLBACK_KEY,
    );
    return sanitizeVibeTags(raw);
  }

  async saveVibeTags(tags: readonly VibeTagId[]): Promise<VibeTagId[]> {
    const clean = sanitizeVibeTags(tags);
    await this.writeValue(VAULT_KEY_VIBE_TAGS, VIBE_TAGS_FALLBACK_KEY, clean, false);
    return clean;
  }

  async loadCareerCompass(): Promise<CareerCompassVaultData> {
    const raw = await this.readValue<unknown>(
      VAULT_KEY_CAREER_COMPASS,
      CAREER_COMPASS_FALLBACK_KEY,
    );
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { answers: {}, completedMilestones: [], updatedAt: 0 };
    }
    const obj = raw as Partial<CareerCompassVaultData>;
    const answers: Record<string, string> = {};
    if (obj.answers && typeof obj.answers === 'object' && !Array.isArray(obj.answers)) {
      for (const [k, v] of Object.entries(obj.answers)) {
        if (
          typeof k === 'string' &&
          typeof v === 'string' &&
          /^[a-z0-9_]{2,24}$/.test(k) &&
          /^[a-z0-9_]{2,24}$/.test(v)
        ) {
          answers[k] = v;
        }
      }
    }
    const completedMilestones = Array.isArray(obj.completedMilestones)
      ? obj.completedMilestones
          .filter((id): id is string => typeof id === 'string' && /^[a-z0-9_]{2,24}$/.test(id))
          .slice(0, 20)
      : [];
    return {
      answers,
      completedMilestones,
      updatedAt:
        typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
          ? obj.updatedAt
          : 0,
    };
  }

  async saveCareerCompass(
    data: Omit<CareerCompassVaultData, 'updatedAt'> & { updatedAt?: number },
  ): Promise<CareerCompassVaultData> {
    const clean: CareerCompassVaultData = {
      answers: { ...data.answers },
      completedMilestones: [...new Set(data.completedMilestones)].slice(0, 20),
      updatedAt: data.updatedAt ?? Date.now(),
    };
    await this.writeValue(
      VAULT_KEY_CAREER_COMPASS,
      CAREER_COMPASS_FALLBACK_KEY,
      clean,
      false,
    );
    return clean;
  }

  async loadCustomExamRoutine(): Promise<CustomExamRoutineData> {
    const raw = await this.readValue<unknown>(
      VAULT_KEY_CUSTOM_ROUTINE,
      CUSTOM_ROUTINE_FALLBACK_KEY,
    );
    return sanitizeCustomExamRoutineData(raw);
  }

  async saveCustomExamRoutine(
    data: Omit<CustomExamRoutineData, 'updatedAt'> & { updatedAt?: number },
  ): Promise<CustomExamRoutineData> {
    const clean = sanitizeCustomExamRoutineData({
      ...data,
      updatedAt: data.updatedAt ?? Date.now(),
    });
    await this.writeValue(
      VAULT_KEY_CUSTOM_ROUTINE,
      CUSTOM_ROUTINE_FALLBACK_KEY,
      clean,
      false,
    );
    return clean;
  }

  async loadPassRescueState(): Promise<PassRescueVaultState> {
    const raw = await this.readValue<unknown>(
      VAULT_KEY_PASS_RESCUE,
      PASS_RESCUE_FALLBACK_KEY,
    );
    return sanitizePassRescueState(raw);
  }

  async savePassRescueState(
    data: Omit<PassRescueVaultState, 'updatedAt'> & { updatedAt?: number },
  ): Promise<PassRescueVaultState> {
    const clean = sanitizePassRescueState({
      ...data,
      updatedAt: data.updatedAt ?? Date.now(),
    });
    await this.writeValue(
      VAULT_KEY_PASS_RESCUE,
      PASS_RESCUE_FALLBACK_KEY,
      clean,
      false,
    );
    return clean;
  }

  async loadBtebFavorites(): Promise<BtebFavoriteItem[]> {
    const raw = await this.readValue<unknown>(
      VAULT_KEY_BTEB_FAVORITES,
      BTEB_FAVORITES_FALLBACK_KEY,
    );
    return sanitizeBtebFavorites(raw);
  }

  async saveBtebFavorites(items: BtebFavoriteItem[]): Promise<BtebFavoriteItem[]> {
    const clean = sanitizeBtebFavorites(items);
    await this.writeValue(
      VAULT_KEY_BTEB_FAVORITES,
      BTEB_FAVORITES_FALLBACK_KEY,
      clean,
      false,
    );
    return clean;
  }

  async toggleBtebFavorite(
    item: Omit<BtebFavoriteItem, 'pinnedAt'> & { pinnedAt?: number },
  ): Promise<{ favorites: BtebFavoriteItem[]; pinned: boolean }> {
    const existing = await this.loadBtebFavorites();
    const alreadyPinned = existing.some((f) => f.id === item.id);
    if (alreadyPinned) {
      const next = await this.saveBtebFavorites(
        existing.filter((f) => f.id !== item.id),
      );
      return { favorites: next, pinned: false };
    }
    const candidate: BtebFavoriteItem = {
      ...item,
      pinnedAt: item.pinnedAt ?? Date.now(),
    };
    const next = await this.saveBtebFavorites(
      [candidate, ...existing].slice(0, MAX_BTEB_FAVORITES),
    );
    return { favorites: next, pinned: true };
  }

  async removeBtebFavorite(id: string): Promise<BtebFavoriteItem[]> {
    const existing = await this.loadBtebFavorites();
    return this.saveBtebFavorites(existing.filter((f) => f.id !== id));
  }

  async loadNightOwlFmPrefs(): Promise<NightOwlFmPreferences> {
    const raw = await this.readValue<unknown>(
      VAULT_KEY_NIGHT_OWL_FM,
      NIGHT_OWL_FM_FALLBACK_KEY,
    );
    return sanitizeNightOwlFmPrefs(raw);
  }

  async saveNightOwlFmPrefs(
    prefs: Omit<NightOwlFmPreferences, 'updatedAt'> & { updatedAt?: number },
  ): Promise<NightOwlFmPreferences> {
    const clean = sanitizeNightOwlFmPrefs({
      ...prefs,
      updatedAt: prefs.updatedAt ?? Date.now(),
    });
    await this.writeValue(
      VAULT_KEY_NIGHT_OWL_FM,
      NIGHT_OWL_FM_FALLBACK_KEY,
      clean,
      false,
    );
    return clean;
  }

  private async loadOfflineResultCache(): Promise<OfflineResultVaultCache> {
    const raw = await this.readValue<unknown>(
      VAULT_KEY_OFFLINE_RESULT_CACHE,
      OFFLINE_RESULT_CACHE_FALLBACK_KEY,
    );
    if (!raw || typeof raw !== 'object') {
      return { rolls: {}, institutes: {} };
    }
    const obj = raw as Record<string, unknown>;
    const rolls: Record<string, OfflineRollSnapshot> = {};
    if (obj.rolls && typeof obj.rolls === 'object') {
      for (const [k, v] of Object.entries(obj.rolls as Record<string, unknown>)) {
        if (
          /^\d{6}$/.test(k) &&
          v &&
          typeof v === 'object' &&
          'outcome' in v &&
          typeof (v as { cachedAt?: unknown }).cachedAt === 'number'
        ) {
          rolls[k] = v as OfflineRollSnapshot;
        }
      }
    }
    const institutes: Record<string, OfflineInstituteSnapshot> = {};
    if (obj.institutes && typeof obj.institutes === 'object') {
      for (const [k, v] of Object.entries(
        obj.institutes as Record<string, unknown>,
      )) {
        if (
          k.length > 0 &&
          k.length <= 120 &&
          v &&
          typeof v === 'object' &&
          Array.isArray((v as { datasets?: unknown }).datasets) &&
          typeof (v as { cachedAt?: unknown }).cachedAt === 'number'
        ) {
          institutes[k] = v as OfflineInstituteSnapshot;
        }
      }
    }
    return { rolls, institutes };
  }

  private async saveOfflineResultCache(
    cache: OfflineResultVaultCache,
  ): Promise<void> {
    await this.writeValue(
      VAULT_KEY_OFFLINE_RESULT_CACHE,
      OFFLINE_RESULT_CACHE_FALLBACK_KEY,
      cache,
      false,
    );
  }

  async saveOfflineRollSnapshot(
    roll: string,
    outcome: BtebAutoLookupOutcome,
    cachedAt = Date.now(),
  ): Promise<OfflineRollSnapshot | null> {
    const cleanRoll = roll.trim();
    if (!/^\d{6}$/.test(cleanRoll)) return null;
    const cache = await this.loadOfflineResultCache();
    const entry: OfflineRollSnapshot = {
      roll: cleanRoll,
      outcome,
      cachedAt,
    };
    cache.rolls[cleanRoll] = entry;
    const sortedEntries = Object.entries(cache.rolls).sort(
      (a, b) => b[1].cachedAt - a[1].cachedAt,
    );
    cache.rolls = Object.fromEntries(
      sortedEntries.slice(0, MAX_OFFLINE_ROLL_SNAPSHOTS),
    );
    await this.saveOfflineResultCache(cache);
    return entry;
  }

  async loadOfflineRollSnapshot(
    roll: string,
  ): Promise<OfflineRollSnapshot | null> {
    const cleanRoll = roll.trim();
    if (!/^\d{6}$/.test(cleanRoll)) return null;
    const cache = await this.loadOfflineResultCache();
    return cache.rolls[cleanRoll] ?? null;
  }

  async saveOfflineInstituteSnapshot(
    cacheKey: string,
    payload: {
      datasets: BtebDatasetSummary[];
      analytics: BtebSheetAnalyticsSummary | null;
    },
    cachedAt = Date.now(),
  ): Promise<OfflineInstituteSnapshot | null> {
    const cleanKey = (cacheKey || 'latest').trim().slice(0, 120);
    if (!cleanKey) return null;
    const cache = await this.loadOfflineResultCache();
    const entry: OfflineInstituteSnapshot = {
      cacheKey: cleanKey,
      datasets: payload.datasets,
      analytics: payload.analytics,
      cachedAt,
    };
    cache.institutes[cleanKey] = entry;
    const sortedEntries = Object.entries(cache.institutes).sort(
      (a, b) => b[1].cachedAt - a[1].cachedAt,
    );
    cache.institutes = Object.fromEntries(
      sortedEntries.slice(0, MAX_OFFLINE_INSTITUTE_SNAPSHOTS),
    );
    await this.saveOfflineResultCache(cache);
    return entry;
  }

  async loadOfflineInstituteSnapshot(
    cacheKey = 'latest',
  ): Promise<OfflineInstituteSnapshot | null> {
    const cleanKey = (cacheKey || 'latest').trim().slice(0, 120);
    if (!cleanKey) return null;
    const cache = await this.loadOfflineResultCache();
    return cache.institutes[cleanKey] ?? null;
  }
}

export const localVault = new LocalVaultClient();
