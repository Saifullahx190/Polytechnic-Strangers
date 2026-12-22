import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEGACY_FRIENDS_KEY,
  LEGACY_SAVED_CHATS_KEY,
  LEGACY_SAVE_QUOTA_KEY,
  LOCAL_VAULT_DB_NAME,
  LocalVaultClient,
  MAX_TOOLKIT_RESULT_HISTORY,
  TOOLKIT_HISTORY_FALLBACK_KEY,
  type AsyncKvBackend,
  type StorageLike,
} from './localVault';
import {
  TAB_SYNC_CHANNEL_NAME,
  TabSyncClient,
  parseTabSyncMessage,
  type BroadcastChannelLike,
  type TabSyncMessage,
} from './tabSync';
import {
  fireBackgroundMatchNotification,
  getMatchNotificationPermission,
  isMatchNotificationSupported,
  requestMatchNotificationPermission,
  shouldFireMatchNotification,
  type NotificationConstructorLike,
  type NotificationInstanceLike,
} from './matchNotifications';
import { MAX_DAILY_SAVES, SAVED_CHAT_TTL_MS, type ChatMessage, type FriendRecord, type SavedChatRecord } from '../shared/constants';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    store,
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };
}

function createMemoryAsyncBackend(initial: Record<string, unknown> = {}): AsyncKvBackend & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>(Object.entries(initial));
  return {
    data,
    async get<T>(key: string): Promise<T | undefined> {
      return data.get(key) as T | undefined;
    },
    async set<T>(key: string, value: T): Promise<void> {
      data.set(key, structuredClone(value));
    },
    async delete(key: string): Promise<void> {
      data.delete(key);
    },
  };
}

function makeSampleMessage(id: string, text: string, timestamp: number): ChatMessage {
  return {
    id,
    sender: 'you',
    text,
    timestamp,
    reactions: {},
  };
}

describe('LocalVaultClient (IndexedDB + Legacy Migration + Fallback)', () => {
  it('migrates legacy localStorage friends, unexpired 24h chats, quota, and toolkit history once into IndexedDB', async () => {
    const now = 1_750_000_000_000;
    const today = new Date(now);
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    const legacyFriend: FriendRecord = {
      token: 'friendToken_123456',
      nickname: 'Rafi CST',
      institute: 'Dhaka Polytechnic Institute',
      department: 'CST',
      shift: '1st Shift',
      addedAt: now - 5_000,
    };

    const expiredChat: SavedChatRecord = {
      id: 'expired_1',
      savedAt: now - SAVED_CHAT_TTL_MS - 10_000,
      expiresAt: now - 1_000,
      title: 'Old expired adda',
      contextLine: 'DPI',
      messages: [makeSampleMessage('m0', 'old', now - SAVED_CHAT_TTL_MS)],
    };

    const activeChat: SavedChatRecord = {
      id: 'active_1',
      savedAt: now - 2_000,
      expiresAt: now + SAVED_CHAT_TTL_MS - 2_000,
      title: 'DUET prep notes',
      contextLine: 'CST · 7th Sem',
      messages: [makeSampleMessage('m1', 'Notes shared!', now - 2_000)],
    };

    const legacyStorage = createMemoryStorage({
      [LEGACY_FRIENDS_KEY]: JSON.stringify([legacyFriend, { token: 'bad', nickname: 'invalid' }]),
      [LEGACY_SAVED_CHATS_KEY]: JSON.stringify([expiredChat, activeChat]),
      [LEGACY_SAVE_QUOTA_KEY]: JSON.stringify({ dateKey: todayKey, count: 2 }),
      [TOOLKIT_HISTORY_FALLBACK_KEY]: JSON.stringify({
        probidhan: '2016',
        semesterInputs: ['3.50', '3.60', '', '', '', '', '', ''],
        targetCgpa: '3.80',
        recentResults: [],
        updatedAt: now - 1000,
      }),
    });

    const idb = createMemoryAsyncBackend();
    const vault = new LocalVaultClient({
      localStorage: legacyStorage,
      backendOverride: idb,
    });

    assert.equal(LOCAL_VAULT_DB_NAME, 'ps_local_vault_v1');
    assert.equal(vault.isUsingIndexedDb(), true);

    await vault.ensureMigrated(now);

    const friends = await vault.loadFriends();
    assert.equal(friends.length, 1);
    assert.equal(friends[0].token, 'friendToken_123456');

    const chats = await vault.loadSavedChats(now);
    assert.equal(chats.length, 1);
    assert.equal(chats[0].id, 'active_1');

    const remaining = await vault.getRemainingDailySaves(now);
    assert.equal(remaining, MAX_DAILY_SAVES - 2);

    const toolkit = await vault.loadToolkitHistory();
    assert.equal(toolkit.probidhan, '2016');
    assert.equal(toolkit.semesterInputs[0], '3.50');
    assert.equal(toolkit.targetCgpa, '3.80');

    // Marker prevents legacy localStorage from overwriting later IndexedDB updates
    assert.equal(idb.data.get('migrated_v1'), true);
    await vault.saveFriends([]);
    legacyStorage.setItem(LEGACY_FRIENDS_KEY, JSON.stringify([legacyFriend]));
    const vaultReloaded = new LocalVaultClient({
      localStorage: legacyStorage,
      backendOverride: idb,
    });
    const afterReload = await vaultReloaded.loadFriends();
    assert.equal(afterReload.length, 0);
  });

  it('enforces daily save limit, supports delete, and persists/dedupes BTEB toolkit history', async () => {
    const now = 1_750_000_000_000;
    const idb = createMemoryAsyncBackend();
    const storage = createMemoryStorage();
    const vault = new LocalVaultClient({ localStorage: storage, backendOverride: idb });

    const msg = makeSampleMessage('msg1', 'Assalamu Alaikum! Exam kobe?', now);
    let lastId = '';
    for (let i = 0; i < MAX_DAILY_SAVES; i++) {
      const res = await vault.saveChatLocally([msg], 'Dhaka Polytechnic', now + i * 1000);
      assert.equal(res.ok, true);
      if (res.ok) {
        assert.equal(res.remainingToday, MAX_DAILY_SAVES - (i + 1));
        lastId = res.record.id;
      }
    }

    const overLimit = await vault.saveChatLocally([msg], 'Dhaka Polytechnic', now + 10_000);
    assert.equal(overLimit.ok, false);

    const remainingChats = await vault.deleteSavedChat(lastId, now + 10_000);
    assert.equal(remainingChats.length, MAX_DAILY_SAVES - 1);

    await vault.saveToolkitCgpaDraft({
      probidhan: '2022',
      semesterInputs: ['3.85', '3.90', '', '', '', '', '', ''],
      targetCgpa: '3.90',
      now,
    });

    // Insert 12 distinct results + 1 duplicate to verify dedupe & max-10 cap
    for (let i = 0; i < MAX_TOOLKIT_RESULT_HISTORY + 2; i++) {
      await vault.appendToolkitResultHistory({
        roll: String(600000 + i),
        exam: 'Diploma in Engineering',
        semester: 4,
        regulation: '2022',
        status: 'PASSED',
        gpa: '3.75',
        checkedAt: now + i * 100,
      });
    }
    const afterDup = await vault.appendToolkitResultHistory({
      roll: '600005',
      exam: 'Diploma in Engineering',
      semester: 4,
      regulation: '2022',
      status: 'PASSED',
      gpa: '3.82',
      checkedAt: now + 99_999,
    });

    assert.equal(afterDup.recentResults.length, MAX_TOOLKIT_RESULT_HISTORY);
    assert.equal(afterDup.recentResults[0].roll, '600005');
    assert.equal(afterDup.recentResults[0].gpa, '3.82');
    assert.equal(
      afterDup.recentResults.filter((r) => r.roll === '600005').length,
      1,
    );
  });

  it('gracefully falls back to localStorage when IndexedDB is unavailable or throws', async () => {
    const now = 1_750_000_000_000;
    const storage = createMemoryStorage();
    const failingBackend: AsyncKvBackend = {
      async get() {
        throw new Error('QuotaExceededError / Private browsing');
      },
      async set() {
        throw new Error('QuotaExceededError / Private browsing');
      },
      async delete() {
        throw new Error('QuotaExceededError / Private browsing');
      },
    };

    const vault = new LocalVaultClient({
      localStorage: storage,
      backendOverride: failingBackend,
    });

    const friend: FriendRecord = {
      token: 'fallbackToken_9876',
      nickname: 'Nadia EEE',
      institute: 'Chattogram Polytechnic Institute',
      department: 'EEE',
      shift: '2nd Shift',
      addedAt: now,
    };

    await vault.saveFriends([friend]);
    assert.equal(vault.isUsingIndexedDb(), false);

    const loaded = await vault.loadFriends();
    assert.equal(loaded.length, 1);
    assert.equal(loaded[0].nickname, 'Nadia EEE');

    const saveRes = await vault.saveChatLocally(
      [makeSampleMessage('m1', 'Saved via fallback!', now)],
      'CPI',
      now,
    );
    assert.equal(saveRes.ok, true);
    assert.ok(storage.getItem(LEGACY_SAVED_CHATS_KEY));

    // Also works when both IndexedDB and localStorage are null (pure memory fallback)
    const memoryOnlyVault = new LocalVaultClient({
      indexedDB: null,
      localStorage: null,
    });
    assert.equal(memoryOnlyVault.isUsingIndexedDb(), false);
    await memoryOnlyVault.saveFriends([friend]);
    const memFriends = await memoryOnlyVault.loadFriends();
    assert.equal(memFriends.length, 1);
  });
});

describe('TabSyncClient & BroadcastChannel Message Guards', () => {
  it('validates allowed message schemas and rejects malformed/oversized payloads', () => {
    assert.equal(parseTabSyncMessage(null), null);
    assert.equal(parseTabSyncMessage('not-an-object'), null);
    assert.equal(parseTabSyncMessage({ type: 'theme', theme: 'dark', senderId: 'bad!' }), null);
    assert.equal(parseTabSyncMessage({ type: 'theme', theme: 'neon', senderId: 'tab_valid123' }), null);
    assert.equal(parseTabSyncMessage({ type: 'lang', lang: 'fr', senderId: 'tab_valid123' }), null);
    assert.equal(parseTabSyncMessage({ type: 'queue_claim', phase: 'hacked', senderId: 'tab_valid123' }), null);
    assert.equal(parseTabSyncMessage({ type: 'unknown_event', senderId: 'tab_valid123' }), null);

    const oversizedFriends = Array.from({ length: 251 }, (_, i) => ({
      token: `friendTok_${i}_12345`,
      nickname: `Friend ${i}`,
      institute: null,
      department: null,
      shift: null,
      addedAt: 1000,
    }));
    assert.equal(
      parseTabSyncMessage({
        type: 'friends_updated',
        friends: oversizedFriends,
        senderId: 'tab_valid123',
      }),
      null,
    );

    const validTheme = parseTabSyncMessage({
      type: 'theme',
      theme: 'light',
      senderId: 'tab_valid123',
      sentAt: 12345,
    });
    assert.deepEqual(validTheme, {
      type: 'theme',
      theme: 'light',
      senderId: 'tab_valid123',
      sentAt: 12345,
    });

    const validQueue = parseTabSyncMessage({
      type: 'queue_claim',
      phase: 'matching',
      senderId: 'tab_valid123',
      sentAt: 12345,
    });
    assert.deepEqual(validQueue, {
      type: 'queue_claim',
      phase: 'matching',
      senderId: 'tab_valid123',
      sentAt: 12345,
    });
  });

  it('syncs messages between peer tabs, ignores self-echoes, and calls channel.close() on dispose', () => {
    const bus = new Set<BroadcastChannelLike & { closed: boolean }>();
    const createChannel = (name: string): BroadcastChannelLike => {
      assert.equal(name, TAB_SYNC_CHANNEL_NAME);
      const ch: BroadcastChannelLike & { closed: boolean } = {
        closed: false,
        onmessage: null,
        postMessage(message: unknown) {
          if (ch.closed) return;
          for (const peer of bus) {
            if (!peer.closed && peer.onmessage) {
              peer.onmessage({ data: structuredClone(message) });
            }
          }
        },
        close() {
          ch.closed = true;
          bus.delete(ch);
        },
      };
      bus.add(ch);
      return ch;
    };

    const tabA = new TabSyncClient({ tabId: 'tab_alpha123', createChannel });
    const tabB = new TabSyncClient({ tabId: 'tab_beta456', createChannel });

    const receivedByA: TabSyncMessage[] = [];
    const receivedByB: TabSyncMessage[] = [];
    tabA.subscribe((m) => receivedByA.push(m));
    tabB.subscribe((m) => receivedByB.push(m));

    tabA.broadcastTheme('light');
    tabA.broadcastLang('bn');
    tabA.broadcastQueueClaim('matching');
    tabA.broadcastSavedChatsUpdated();

    // Tab A must NOT receive its own echoed messages
    assert.equal(receivedByA.length, 0);
    assert.equal(receivedByB.length, 4);
    assert.equal(receivedByB[0].type, 'theme');
    assert.equal(receivedByB[1].type, 'lang');
    assert.equal(receivedByB[2].type, 'queue_claim');
    assert.equal(receivedByB[3].type, 'saved_chats_updated');

    // Disposing Tab B closes its channel cleanly and stops delivery
    assert.equal(bus.size, 2);
    tabB.dispose();
    assert.equal(bus.size, 1);
    assert.equal(tabB.isSupported(), false);

    tabA.broadcastTheme('dark');
    assert.equal(receivedByB.length, 4);

    tabA.dispose();
    assert.equal(bus.size, 0);
  });
});

describe('Match Notifications Helper (Strict Background-Only Opt-In Guard)', () => {
  function createMockNotificationApi(
    initialPermission: NotificationPermission,
    requestResult: NotificationPermission = 'granted',
  ) {
    let permission: NotificationPermission = initialPermission;
    const created: Array<{
      title: string;
      options?: NotificationOptions;
      instance: NotificationInstanceLike & { closed: boolean };
    }> = [];

    class MockNotification implements NotificationInstanceLike {
      static get permission(): NotificationPermission {
        return permission;
      }
      static async requestPermission(): Promise<NotificationPermission> {
        permission = requestResult;
        return permission;
      }
      onclick: (() => void) | null = null;
      closed = false;
      close() {
        this.closed = true;
      }
      constructor(title: string, options?: NotificationOptions) {
        created.push({ title, options, instance: this });
      }
    }

    return {
      api: MockNotification as unknown as NotificationConstructorLike,
      created,
    };
  }

  it('enforces shouldFireMatchNotification ONLY when enabled, granted, and document.hidden === true', () => {
    assert.equal(
      shouldFireMatchNotification({ enabled: true, permission: 'granted', documentHidden: true }),
      true,
    );
    assert.equal(
      shouldFireMatchNotification({ enabled: true, permission: 'granted', documentHidden: false }),
      false,
    );
    assert.equal(
      shouldFireMatchNotification({ enabled: false, permission: 'granted', documentHidden: true }),
      false,
    );
    assert.equal(
      shouldFireMatchNotification({ enabled: true, permission: 'default', documentHidden: true }),
      false,
    );
    assert.equal(
      shouldFireMatchNotification({ enabled: true, permission: 'denied', documentHidden: true }),
      false,
    );
    assert.equal(
      shouldFireMatchNotification({ enabled: true, permission: 'unsupported', documentHidden: true }),
      false,
    );
  });

  it('fires background match notification when hidden, focuses & closes on click, and stays silent when visible or unsupported', async () => {
    assert.equal(isMatchNotificationSupported(null), false);
    assert.equal(getMatchNotificationPermission(null), 'unsupported');
    assert.equal(await requestMatchNotificationPermission(null), 'unsupported');

    const { api, created } = createMockNotificationApi('default', 'granted');
    assert.equal(isMatchNotificationSupported(api), true);
    assert.equal(getMatchNotificationPermission(api), 'default');

    // Must not fire before permission granted
    assert.equal(
      fireBackgroundMatchNotification(
        { enabled: true, lang: 'en', partnerLabel: 'DPI · CST' },
        { notificationApi: api, documentHidden: true },
      ),
      false,
    );
    assert.equal(created.length, 0);

    // Request permission -> granted
    const perm = await requestMatchNotificationPermission(api);
    assert.equal(perm, 'granted');

    // Must NOT fire when tab is active/visible (documentHidden === false)
    assert.equal(
      fireBackgroundMatchNotification(
        { enabled: true, lang: 'en', partnerLabel: 'DPI · CST' },
        { notificationApi: api, documentHidden: false },
      ),
      false,
    );
    assert.equal(created.length, 0);

    // MUST fire when enabled + granted + hidden
    let focused = false;
    const fired = fireBackgroundMatchNotification(
      { enabled: true, lang: 'bn', partnerLabel: 'Dhaka Polytechnic' },
      {
        notificationApi: api,
        documentHidden: true,
        onFocusWindow: () => {
          focused = true;
        },
      },
    );
    assert.equal(fired, true);
    assert.equal(created.length, 1);
    assert.ok(created[0].title.includes('ম্যাচ পাওয়া গেছে'));
    assert.ok(created[0].options?.body?.includes('Dhaka Polytechnic'));

    // Clicking notification focuses window and closes notification
    created[0].instance.onclick?.();
    assert.equal(focused, true);
    assert.equal(created[0].instance.closed, true);
  });
});
