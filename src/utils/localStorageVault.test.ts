import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeFriendsBackupCode,
  encodeFriendsBackupCode,
  formatExpiryRemaining,
  getRemainingDailySaves,
  loadSavedChats,
  saveChatLocally,
  deleteSavedChat,
} from './localStorageVault';
import { MAX_DAILY_SAVES, SAVED_CHAT_TTL_MS, type ChatMessage, type FriendRecord } from '../shared/constants';

function installMockLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  (globalThis as unknown as { window?: { localStorage: typeof mockStorage } }).window = {
    localStorage: mockStorage,
  };
  return mockStorage;
}

function makeMessage(id: string, text: string, timestamp: number): ChatMessage {
  return {
    id,
    sender: 'you',
    text,
    timestamp,
    reactions: {},
  };
}

test('round-trips backup codes including Bengali nicknames and trims fields safely', () => {
  const myToken = 'ps_owner_token_12345';
  const friends: FriendRecord[] = [
    {
      token: 'ps_friend_token_abc',
      nickname: 'তানভীর ভাই (DPI)',
      institute: 'Dhaka Polytechnic Institute',
      department: 'CST / Computer',
      shift: '1st Shift',
      addedAt: 1700000000000,
    },
    {
      token: 'ps_friend_token_def',
      nickname: 'Rafi CST',
      institute: null,
      department: 'CST / Computer',
      shift: null,
      addedAt: 1700000050000,
    },
  ];

  const code = encodeFriendsBackupCode(myToken, friends);
  assert.ok(code.startsWith('PS1.'));

  const decoded = decodeFriendsBackupCode(code);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.token, myToken);
    assert.equal(decoded.friends.length, 2);
    assert.equal(decoded.friends[0].nickname, 'তানভীর ভাই (DPI)');
    assert.equal(decoded.friends[0].institute, 'Dhaka Polytechnic Institute');
    assert.equal(decoded.friends[1].nickname, 'Rafi CST');
  }
});

test('rejects invalid, truncated, or corrupted backup codes and filters self/duplicate friends', () => {
  assert.equal(decodeFriendsBackupCode('NOT_A_CODE').ok, false);
  assert.equal(decodeFriendsBackupCode('PS1.%%%invalid%%%').ok, false);

  const badVersion = `PS1.${Buffer.from(
    JSON.stringify({ v: 2, token: 'ps_owner_token_12345', friends: [] }),
  ).toString('base64url')}`;
  assert.equal(decodeFriendsBackupCode(badVersion).ok, false);

  const withSelfAndDup = `PS1.${Buffer.from(
    JSON.stringify({
      v: 1,
      token: 'ps_owner_token_12345',
      friends: [
        { token: 'ps_owner_token_12345', nickname: 'Myself', addedAt: 10 },
        { token: 'ps_valid_friend_123', nickname: 'Friend 1', addedAt: 20 },
        { token: 'ps_valid_friend_123', nickname: 'Duplicate', addedAt: 30 },
        { token: 'bad', nickname: 'Too short', addedAt: 40 },
      ],
    }),
  ).toString('base64url')}`;
  const parsed = decodeFriendsBackupCode(withSelfAndDup);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.friends.length, 1);
    assert.equal(parsed.friends[0].nickname, 'Friend 1');
  }
});

test('formats remaining expiry time accurately', () => {
  const now = 1_000_000;
  assert.equal(formatExpiryRemaining(now + 23 * 60 * 60_000 + 45 * 60_000, now), '23h 45m left');
  assert.equal(formatExpiryRemaining(now + 18 * 60_000, now), '18m left');
  assert.equal(formatExpiryRemaining(now + 10_000, now), '1m left');
});

test('enforces 5 saves/day limit and auto-expires saved chats after 24 hours', () => {
  installMockLocalStorage();
  const baseNow = new Date('2026-12-19T10:00:00Z').getTime();

  assert.equal(getRemainingDailySaves(baseNow), MAX_DAILY_SAVES);

  for (let i = 1; i <= MAX_DAILY_SAVES; i++) {
    const res = saveChatLocally([makeMessage(`m${i}`, `Hello #${i}`, baseNow)], 'CST / Computer', baseNow + i);
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.remainingToday, MAX_DAILY_SAVES - i);
    }
  }

  const sixth = saveChatLocally([makeMessage('m6', 'Should fail', baseNow)], null, baseNow + 10);
  assert.equal(sixth.ok, false);

  const loadedNow = loadSavedChats(baseNow + 100);
  assert.equal(loadedNow.length, MAX_DAILY_SAVES);

  const afterDelete = deleteSavedChat(loadedNow[0].id, baseNow + 100);
  assert.equal(afterDelete.length, MAX_DAILY_SAVES - 1);

  // Advance past 24 hours — all saved chats auto-purge and daily quota resets
  const nextDay = baseNow + SAVED_CHAT_TTL_MS + 60_000;
  assert.equal(loadSavedChats(nextDay).length, 0);
  assert.equal(getRemainingDailySaves(nextDay), MAX_DAILY_SAVES);
});
