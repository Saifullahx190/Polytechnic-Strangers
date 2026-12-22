import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ADDA_PASSPORT,
  diffBdDateKeys,
  getBdDateKey,
  getPassportStreakRank,
  getUnlockedStoryCardAccents,
  isStoryCardAccentUnlocked,
  recordArcadeWin,
  recordDailyVisit,
  recordPeacefulChat,
  sanitizeAddaPassport,
  selectStoryCardAccent,
} from './addaPassport';
import { buildStoryCardSummary } from '../utils/storyCardExport';
import { LocalVaultClient, type AsyncKvBackend, type StorageLike } from '../utils/localVault';
import { parseTabSyncMessage } from '../utils/tabSync';

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (k) => (store.has(k) ? store.get(k)! : null),
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
}

function createMemoryAsyncBackend(): AsyncKvBackend {
  const data = new Map<string, unknown>();
  return {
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

describe('Bangladesh UTC+6 Daily Streak Rollover (Adda Passport)', () => {
  it('computes Bangladesh UTC+6 date keys accurately across midnight BST boundary', () => {
    // 2026-06-15 17:59:59 UTC == 2026-06-15 23:59:59 BST (+06:00)
    const beforeMidnightBst = Date.UTC(2026, 5, 15, 17, 59, 59);
    // 2026-06-15 18:00:00 UTC == 2026-06-16 00:00:00 BST (+06:00)
    const atMidnightBst = Date.UTC(2026, 5, 15, 18, 0, 0);

    assert.equal(getBdDateKey(beforeMidnightBst), '2026-06-15');
    assert.equal(getBdDateKey(atMidnightBst), '2026-06-16');
    assert.equal(diffBdDateKeys('2026-06-15', '2026-06-16'), 1);
    assert.equal(diffBdDateKeys('2026-06-15', '2026-06-18'), 3);
  });

  it('tracks consecutive daily visits idempotently, advances ranks, and resets streak on missed days while keeping longestStreak', () => {
    const day1Morning = Date.UTC(2026, 5, 15, 4, 0, 0); // 10:00 AM BST Jun 15
    const day1Evening = Date.UTC(2026, 5, 15, 16, 30, 0); // 10:30 PM BST Jun 15
    const day2 = Date.UTC(2026, 5, 16, 4, 0, 0); // Jun 16 BST
    const day3 = Date.UTC(2026, 5, 17, 4, 0, 0); // Jun 17 BST
    const day7 = Date.UTC(2026, 5, 21, 4, 0, 0); // Jun 21 BST
    const missedDay = Date.UTC(2026, 5, 24, 4, 0, 0); // Jun 24 BST (skipped 2 days)

    // First visit
    const r1 = recordDailyVisit(DEFAULT_ADDA_PASSPORT, day1Morning);
    assert.equal(r1.changed, true);
    assert.equal(r1.next.currentStreak, 1);
    assert.equal(r1.next.totalVisits, 1);
    assert.equal(getPassportStreakRank(r1.next.currentStreak).labelEn, 'Day 1 Fresher');

    // Same BD day reload -> idempotent (no inflation)
    const r1SameDay = recordDailyVisit(r1.next, day1Evening);
    assert.equal(r1SameDay.changed, false);
    assert.equal(r1SameDay.next.currentStreak, 1);
    assert.equal(r1SameDay.next.totalVisits, 1);

    // Consecutive Day 2 & Day 3 -> unlocks Day 3 Regular
    const r2 = recordDailyVisit(r1.next, day2);
    assert.equal(r2.next.currentStreak, 2);
    const r3 = recordDailyVisit(r2.next, day3);
    assert.equal(r3.next.currentStreak, 3);
    assert.equal(r3.next.longestStreak, 3);
    assert.equal(getPassportStreakRank(r3.next.currentStreak).labelEn, 'Day 3 Regular');

    // Simulate days 4, 5, 6, 7 -> unlocks Day 7 Campus Legend
    let curr = r3.next;
    for (let d = 18; d <= 21; d++) {
      curr = recordDailyVisit(curr, Date.UTC(2026, 5, d, 4, 0, 0)).next;
    }
    assert.equal(curr.currentStreak, 7);
    assert.equal(curr.longestStreak, 7);
    assert.equal(getPassportStreakRank(curr.currentStreak).labelEn, 'Day 7 Campus Legend');

    // Backwards device clock -> ignored safely
    const backwards = recordDailyVisit(curr, day2);
    assert.equal(backwards.changed, false);
    assert.equal(backwards.next.currentStreak, 7);

    // Missed days -> currentStreak resets to 1, longestStreak stays 7
    const afterGap = recordDailyVisit(curr, missedDay);
    assert.equal(afterGap.changed, true);
    assert.equal(afterGap.next.currentStreak, 1);
    assert.equal(afterGap.next.longestStreak, 7);
    assert.equal(day7 > day3, true);
  });
});

describe('Unlockable Story Card Border Accents & Vault/BroadcastChannel Integration', () => {
  it('enforces exact unlock thresholds for Emerald Classic, Night Owl Amber, and DUET Titanium', () => {
    const fresh = { ...DEFAULT_ADDA_PASSPORT };
    assert.deepEqual(getUnlockedStoryCardAccents(fresh), ['emerald_classic']);
    assert.equal(isStoryCardAccentUnlocked(fresh, 'night_owl_amber'), false);
    assert.equal(isStoryCardAccentUnlocked(fresh, 'duet_titanium'), false);

    // Selecting locked accent is rejected
    const blockedSelect = selectStoryCardAccent(fresh, 'night_owl_amber');
    assert.equal(blockedSelect.applied, false);
    assert.equal(blockedSelect.next.selectedAccent, 'emerald_classic');

    // Path A for Night Owl Amber: 3 peaceful chats
    let pChats = fresh;
    pChats = recordPeacefulChat(pChats, 1000);
    pChats = recordPeacefulChat(pChats, 2000);
    assert.equal(isStoryCardAccentUnlocked(pChats, 'night_owl_amber'), false);
    pChats = recordPeacefulChat(pChats, 3000);
    assert.equal(isStoryCardAccentUnlocked(pChats, 'night_owl_amber'), true);
    const selectAmber = selectStoryCardAccent(pChats, 'night_owl_amber', 3500);
    assert.equal(selectAmber.applied, true);
    assert.equal(selectAmber.next.selectedAccent, 'night_owl_amber');

    // Path B for Night Owl Amber: Day 3 streak (even with 0 chats)
    const day3Only = sanitizeAddaPassport({ currentStreak: 3, longestStreak: 3 });
    assert.equal(isStoryCardAccentUnlocked(day3Only, 'night_owl_amber'), true);
    assert.equal(isStoryCardAccentUnlocked(day3Only, 'duet_titanium'), false);

    // Path A for DUET Titanium: 1 Arcade win
    const withWin = recordArcadeWin(fresh, 4000);
    assert.equal(isStoryCardAccentUnlocked(withWin, 'duet_titanium'), true);
    const selectTitanium = selectStoryCardAccent(withWin, 'duet_titanium', 4500);
    assert.equal(selectTitanium.applied, true);
    assert.equal(selectTitanium.next.selectedAccent, 'duet_titanium');

    // Path B for DUET Titanium: Day 7 streak (even with 0 Arcade wins)
    const day7Only = sanitizeAddaPassport({ currentStreak: 7, longestStreak: 7 });
    assert.equal(isStoryCardAccentUnlocked(day7Only, 'duet_titanium'), true);

    // Story Card summary preserves selected borderAccent cleanly
    const summary = buildStoryCardSummary({
      durationMs: 180_000,
      messagesExchanged: 24,
      chemistryPoints: 72,
      miniGameWins: 1,
      chatMode: 'study',
      departmentLabel: 'CST',
      borderAccent: 'duet_titanium',
    });
    assert.equal(summary.borderAccent, 'duet_titanium');
  });

  it('persists Passport milestones via LocalVaultClient and validates passport_updated BroadcastChannel payloads', async () => {
    const vault = new LocalVaultClient({
      localStorage: createMemoryStorage(),
      backendOverride: createMemoryAsyncBackend(),
    });

    const v1 = await vault.recordPassportVisit(Date.UTC(2026, 5, 15, 5, 0, 0));
    assert.equal(v1.changed, true);
    assert.equal(v1.passport.currentStreak, 1);

    const afterWin = await vault.recordPassportArcadeWin(Date.UTC(2026, 5, 15, 6, 0, 0));
    assert.equal(afterWin.arcadeWins, 1);

    const selected = await vault.selectPassportAccent('duet_titanium');
    assert.equal(selected.applied, true);
    assert.equal(selected.passport.selectedAccent, 'duet_titanium');

    const reloaded = await vault.loadPassport();
    assert.equal(reloaded.arcadeWins, 1);
    assert.equal(reloaded.selectedAccent, 'duet_titanium');

    // BroadcastChannel schema guard accepts valid passport_updated & rejects locked/tampered accent
    const parsed = parseTabSyncMessage({
      type: 'passport_updated',
      senderId: 'tab_peer123',
      sentAt: 1000,
      passport: {
        currentStreak: 1,
        longestStreak: 1,
        peacefulChats: 0,
        arcadeWins: 0,
        selectedAccent: 'duet_titanium', // Locked! Sanitizer must downgrade to emerald_classic
      },
    });
    assert.ok(parsed);
    assert.equal(parsed.type, 'passport_updated');
    if (parsed.type === 'passport_updated') {
      assert.equal(parsed.passport.selectedAccent, 'emerald_classic');
    }
  });
});
