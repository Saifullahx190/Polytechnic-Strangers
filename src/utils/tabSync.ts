/**
 * Multi-Tab Coordination via Native `BroadcastChannel` API
 *
 * Synchronizes:
 * - Theme (`light` | `dark`)
 * - UI Language (`en` | `bn`)
 * - Saved Friends list updates
 * - Saved Chats refresh notifications
 * - Active Matchmaking Queue / Chat Session Lock (prevents duplicate tabs from
 *   conflicting or wasting WebSocket queue slots)
 *
 * Strictly validates all incoming BroadcastChannel messages, ignores self-originated
 * events, falls back cleanly when BroadcastChannel is unsupported, and calls
 * `channel.close()` deterministically on dispose().
 */

import type { FriendRecord } from '../shared/constants';
import type { UiLanguage } from '../shared/i18n';
import type { ThemeMode } from '../hooks/useTheme';
import { sanitizeFriendsList } from './localVault';
import {
  sanitizeAddaPassport,
  type AddaPassportData,
} from '../shared/addaPassport';
import {
  MAX_VIBE_TAGS,
  sanitizeVibeTags,
  type VibeTagId,
} from '../shared/vibeMatch';

export const TAB_SYNC_CHANNEL_NAME = 'ps_tab_sync_v1';

export type QueueLockPhase = 'idle' | 'matching' | 'chat';

export type TabSyncMessage =
  | {
      type: 'theme';
      theme: ThemeMode;
      senderId: string;
      sentAt: number;
    }
  | {
      type: 'lang';
      lang: UiLanguage;
      senderId: string;
      sentAt: number;
    }
  | {
      type: 'friends_updated';
      friends: FriendRecord[];
      senderId: string;
      sentAt: number;
    }
  | {
      type: 'saved_chats_updated';
      senderId: string;
      sentAt: number;
    }
  | {
      type: 'queue_claim';
      phase: QueueLockPhase;
      senderId: string;
      sentAt: number;
    }
  | {
      type: 'queue_ping';
      senderId: string;
      sentAt: number;
    }
  | {
      type: 'passport_updated';
      passport: AddaPassportData;
      senderId: string;
      sentAt: number;
    }
  | {
      type: 'vibe_tags_updated';
      tags: VibeTagId[];
      senderId: string;
      sentAt: number;
    }
  | {
      type: 'rescue_state_updated';
      senderId: string;
      sentAt: number;
    }
  | {
      type: 'bteb_favorites_updated';
      senderId: string;
      sentAt: number;
    };

export interface BroadcastChannelLike {
  onmessage: ((event: { data: unknown }) => void) | null;
  postMessage(message: unknown): void;
  close(): void;
}

export type BroadcastChannelFactory = (name: string) => BroadcastChannelLike;

const SENDER_ID_RE = /^[a-zA-Z0-9_-]{6,64}$/;

export function createTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `tab_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Strictly validates an untrusted message received over BroadcastChannel.
 */
export function parseTabSyncMessage(raw: unknown): TabSyncMessage | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  if (typeof obj.senderId !== 'string' || !SENDER_ID_RE.test(obj.senderId)) {
    return null;
  }
  const sentAt =
    typeof obj.sentAt === 'number' && Number.isFinite(obj.sentAt)
      ? obj.sentAt
      : Date.now();

  switch (obj.type) {
    case 'theme':
      if (obj.theme !== 'light' && obj.theme !== 'dark') return null;
      return { type: 'theme', theme: obj.theme, senderId: obj.senderId, sentAt };

    case 'lang':
      if (obj.lang !== 'en' && obj.lang !== 'bn') return null;
      return { type: 'lang', lang: obj.lang, senderId: obj.senderId, sentAt };

    case 'friends_updated':
      if (!Array.isArray(obj.friends) || obj.friends.length > 250) return null;
      return {
        type: 'friends_updated',
        friends: sanitizeFriendsList(obj.friends),
        senderId: obj.senderId,
        sentAt,
      };

    case 'saved_chats_updated':
      return { type: 'saved_chats_updated', senderId: obj.senderId, sentAt };

    case 'queue_claim':
      if (obj.phase !== 'idle' && obj.phase !== 'matching' && obj.phase !== 'chat') {
        return null;
      }
      return { type: 'queue_claim', phase: obj.phase, senderId: obj.senderId, sentAt };

    case 'queue_ping':
      return { type: 'queue_ping', senderId: obj.senderId, sentAt };

    case 'passport_updated':
      if (!obj.passport || typeof obj.passport !== 'object' || Array.isArray(obj.passport)) {
        return null;
      }
      return {
        type: 'passport_updated',
        passport: sanitizeAddaPassport(obj.passport),
        senderId: obj.senderId,
        sentAt,
      };

    case 'vibe_tags_updated':
      if (!Array.isArray(obj.tags) || obj.tags.length > MAX_VIBE_TAGS) {
        return null;
      }
      return {
        type: 'vibe_tags_updated',
        tags: sanitizeVibeTags(obj.tags),
        senderId: obj.senderId,
        sentAt,
      };

    case 'rescue_state_updated':
      return { type: 'rescue_state_updated', senderId: obj.senderId, sentAt };

    case 'bteb_favorites_updated':
      return { type: 'bteb_favorites_updated', senderId: obj.senderId, sentAt };

    default:
      return null;
  }
}

export class TabSyncClient {
  readonly tabId: string;
  private channel: BroadcastChannelLike | null = null;
  private disposed = false;
  private readonly listeners = new Set<(msg: TabSyncMessage) => void>();

  constructor(options?: {
    tabId?: string;
    channelName?: string;
    createChannel?: BroadcastChannelFactory | null;
  }) {
    this.tabId = options?.tabId ?? createTabId();
    const channelName = options?.channelName ?? TAB_SYNC_CHANNEL_NAME;

    if (options?.createChannel !== undefined) {
      if (options.createChannel) {
        try {
          this.channel = options.createChannel(channelName);
        } catch {
          this.channel = null;
        }
      }
    } else if (typeof globalThis !== 'undefined' && typeof globalThis.BroadcastChannel === 'function') {
      try {
        this.channel = new globalThis.BroadcastChannel(
          channelName,
        ) as unknown as BroadcastChannelLike;
      } catch {
        this.channel = null;
      }
    }

    if (this.channel) {
      this.channel.onmessage = (event) => {
        if (this.disposed) return;
        const msg = parseTabSyncMessage(event?.data);
        if (!msg || msg.senderId === this.tabId) return;
        for (const listener of this.listeners) {
          listener(msg);
        }
      };
    }
  }

  isSupported(): boolean {
    return this.channel !== null && !this.disposed;
  }

  subscribe(listener: (msg: TabSyncMessage) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private post(payload: TabSyncMessage): boolean {
    if (!this.channel || this.disposed) return false;
    try {
      this.channel.postMessage(payload);
      return true;
    } catch {
      return false;
    }
  }

  broadcastTheme(theme: ThemeMode): boolean {
    return this.post({
      type: 'theme',
      theme,
      senderId: this.tabId,
      sentAt: Date.now(),
    });
  }

  broadcastLang(lang: UiLanguage): boolean {
    return this.post({
      type: 'lang',
      lang,
      senderId: this.tabId,
      sentAt: Date.now(),
    });
  }

  broadcastFriendsUpdated(friends: FriendRecord[]): boolean {
    return this.post({
      type: 'friends_updated',
      friends: sanitizeFriendsList(friends),
      senderId: this.tabId,
      sentAt: Date.now(),
    });
  }

  broadcastSavedChatsUpdated(): boolean {
    return this.post({
      type: 'saved_chats_updated',
      senderId: this.tabId,
      sentAt: Date.now(),
    });
  }

  broadcastQueueClaim(phase: QueueLockPhase): boolean {
    return this.post({
      type: 'queue_claim',
      phase,
      senderId: this.tabId,
      sentAt: Date.now(),
    });
  }

  broadcastQueuePing(): boolean {
    return this.post({
      type: 'queue_ping',
      senderId: this.tabId,
      sentAt: Date.now(),
    });
  }

  broadcastPassportUpdated(passport: AddaPassportData): boolean {
    return this.post({
      type: 'passport_updated',
      passport: sanitizeAddaPassport(passport),
      senderId: this.tabId,
      sentAt: Date.now(),
    });
  }

  broadcastVibeTagsUpdated(tags: readonly VibeTagId[]): boolean {
    return this.post({
      type: 'vibe_tags_updated',
      tags: sanitizeVibeTags(tags),
      senderId: this.tabId,
      sentAt: Date.now(),
    });
  }

  broadcastRescueStateUpdated(): boolean {
    return this.post({
      type: 'rescue_state_updated',
      senderId: this.tabId,
      sentAt: Date.now(),
    });
  }

  broadcastBtebFavoritesUpdated(): boolean {
    return this.post({
      type: 'bteb_favorites_updated',
      senderId: this.tabId,
      sentAt: Date.now(),
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.listeners.clear();
    if (this.channel) {
      this.channel.onmessage = null;
      try {
        this.channel.close();
      } catch {
        // Ignore already-closed channel
      }
      this.channel = null;
    }
  }
}
