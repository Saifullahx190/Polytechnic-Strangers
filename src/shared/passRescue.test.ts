import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DAY_MS,
  DEFAULT_SM2_EASE_FACTOR,
  HARD_REQUEUE_MS,
  MAX_SELECTED_RESCUE_TRACKS,
  MIN_SM2_EASE_FACTOR,
  RESCUE_TRACKS,
  calculateBtebPassStrategy,
  computeRescueDeckStats,
  generateMicroStudyPlan,
  mapReferredCodesToRescueTracks,
  previewSm2Intervals,
  reviewSm2Card,
  sanitizePassRescueState,
  selectDueCards,
} from './passRescue.ts';
import {
  RESCUE_DIAGNOSTIC_QUESTIONS,
  RESCUE_FLASHCARDS,
  getDiagnosticQuestionsForTrack,
  getFlashcardsForTracks,
} from './passRescueDecks.ts';
import {
  LocalVaultClient,
  PASS_RESCUE_FALLBACK_KEY,
  type StorageLike,
} from '../utils/localVault.ts';
import {
  TabSyncClient,
  parseTabSyncMessage,
  type BroadcastChannelLike,
} from '../utils/tabSync.ts';

function createMockStorage(): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };
}

describe('SM-2 Spaced Repetition Algorithm', () => {
  it('progresses Good ratings along 1d -> 6d -> round(6 * EF)', () => {
    const t0 = 1_700_000_000_000;
    const r1 = reviewSm2Card(undefined, 'math_01', 'good', t0);
    assert.equal(r1.repetitions, 1);
    assert.equal(r1.intervalDays, 1);
    assert.equal(r1.easeFactor, DEFAULT_SM2_EASE_FACTOR);
    assert.equal(r1.dueAt, t0 + 1 * DAY_MS);

    const t1 = t0 + DAY_MS;
    const r2 = reviewSm2Card(r1, 'math_01', 'good', t1);
    assert.equal(r2.repetitions, 2);
    assert.equal(r2.intervalDays, 6);
    assert.equal(r2.dueAt, t1 + 6 * DAY_MS);

    const t2 = t1 + 6 * DAY_MS;
    const r3 = reviewSm2Card(r2, 'math_01', 'good', t2);
    assert.equal(r3.repetitions, 3);
    assert.equal(r3.intervalDays, Math.round(6 * r3.easeFactor));
    assert.equal(r3.dueAt, t2 + r3.intervalDays * DAY_MS);
  });

  it('handles Hard ratings with 10m gentle re-queue, lapse count & 1.3 ease floor', () => {
    const t0 = 1_700_000_000_000;
    let prog = reviewSm2Card(undefined, 'phys_01', 'good', t0);
    prog = reviewSm2Card(prog, 'phys_01', 'hard', t0 + DAY_MS);
    assert.equal(prog.repetitions, 0);
    assert.equal(prog.lapses, 1);
    assert.equal(prog.intervalDays, 1);
    assert.equal(prog.dueAt, t0 + DAY_MS + HARD_REQUEUE_MS);
    assert.ok(prog.easeFactor < DEFAULT_SM2_EASE_FACTOR);

    // Repeated Hard ratings must never drop easeFactor below MIN_SM2_EASE_FACTOR (1.3)
    for (let i = 0; i < 15; i += 1) {
      prog = reviewSm2Card(prog, 'phys_01', 'hard', t0 + i * 1000);
    }
    assert.equal(prog.easeFactor, MIN_SM2_EASE_FACTOR);
  });

  it('boosts Easy ratings cleanly and previews next intervals accurately', () => {
    const t0 = 1_700_000_000_000;
    const preview0 = previewSm2Intervals(undefined, 'prog_01', t0);
    assert.equal(preview0.goodDays, 1);
    assert.equal(preview0.easyDays, 4);

    const r1 = reviewSm2Card(undefined, 'prog_01', 'easy', t0);
    assert.equal(r1.intervalDays, 4);
    assert.ok(r1.easeFactor > DEFAULT_SM2_EASE_FACTOR);

    const r2 = reviewSm2Card(r1, 'prog_01', 'easy', t0 + 4 * DAY_MS);
    assert.equal(r2.intervalDays, 10);
  });

  it('orders due cards first, then unseen, then upcoming cards', () => {
    const now = 1_700_000_000_000;
    const cards = [{ id: 'c_future' }, { id: 'c_unseen' }, { id: 'c_due_old' }, { id: 'c_due_new' }];
    const progress = {
      c_future: {
        cardId: 'c_future',
        repetitions: 2,
        intervalDays: 6,
        easeFactor: 2.5,
        dueAt: now + 3 * DAY_MS,
        lastReviewedAt: now - DAY_MS,
        lapses: 0,
      },
      c_due_old: {
        cardId: 'c_due_old',
        repetitions: 1,
        intervalDays: 1,
        easeFactor: 2.3,
        dueAt: now - 5000,
        lastReviewedAt: now - DAY_MS,
        lapses: 0,
      },
      c_due_new: {
        cardId: 'c_due_new',
        repetitions: 1,
        intervalDays: 1,
        easeFactor: 2.4,
        dueAt: now - 1000,
        lastReviewedAt: now - DAY_MS,
        lapses: 0,
      },
    };
    const ordered = selectDueCards(cards, progress, now);
    assert.deepEqual(
      ordered.map((c) => c.id),
      ['c_due_old', 'c_due_new', 'c_unseen', 'c_future'],
    );

    const stats = computeRescueDeckStats(cards, progress, now);
    assert.equal(stats.total, 4);
    assert.equal(stats.dueNow, 3); // 2 due + 1 unseen
    assert.equal(stats.unseen, 1);
    assert.equal(stats.mastered, 1); // c_future has rep>=2 & interval>=6
  });
});

describe('Referred BTEB Code -> Rescue Track Mapper', () => {
  it('maps 5-digit BTEB referred tokens with (T)/(P) suffixes to matching rescue tracks', () => {
    const tracks = mapReferredCodesToRescueTracks([
      '25911(T)',
      '28521(T,P)',
      '26711(T)',
      '26431(P)',
    ]);
    assert.deepEqual(tracks, [
      'math',
      'programming',
      'electricity_digital',
      'civil_mech',
    ]);
  });

  it('deduplicates, caps at 4 tracks, and falls back to math on unrecognized input', () => {
    const capped = mapReferredCodesToRescueTracks([
      '25911(T)',
      '25921(T)', // duplicate math
      '25912(T)', // physics
      '28531(T)', // programming
      '26831(T)', // electricity_digital
      '27031(T)', // civil_mech (5th unique -> capped at 4)
    ]);
    assert.equal(capped.length, MAX_SELECTED_RESCUE_TRACKS);
    assert.deepEqual(capped, ['math', 'physics', 'programming', 'electricity_digital']);

    assert.deepEqual(mapReferredCodesToRescueTracks([]), ['math']);
    assert.deepEqual(mapReferredCodesToRescueTracks(['99999']), ['math']);
  });
});

describe('BTEB 40% Pass-Mark & 3.00+ GPA Strategist (TC / TF / PC / PF)', () => {
  it('computes exact TF marks for 40% pass and 60% (3.00 GPA) on a 4-credit 200-mark subject', () => {
    const res = calculateBtebPassStrategy({
      tcMax: 60,
      tcObtained: 36,
      tfMax: 90,
      pcMax: 25,
      pcObtained: 20,
      pfMax: 25,
      pfObtained: 20,
    });
    assert.equal(res.totalMax, 200);
    assert.equal(res.minTfToPass, 36); // 40% of 90
    assert.equal(res.minPfToPass, 10); // 40% of 25
    assert.equal(res.tcPassed, true);
    assert.equal(res.pcPassed, true);
    assert.equal(res.passAchievable, true);
    // Overall pass = 80; TC(36)+PC(20)+PF(20)=76 -> total needs 4, but TF min 40% is 36
    assert.equal(res.tfNeededForPass, 36);
    // 60% of 200 = 120; 120 - 76 = 44
    assert.equal(res.tfNeededForGpa3, 44);
    assert.equal(res.gpa3Achievable, true);
    assert.ok(res.exam8020.totalStrategyMarks >= res.minTfToPass);
  });

  it('flags tcPassed=false when TC is below 40% and detects unattainable 3.00 GPA on low TC', () => {
    const lowTc = calculateBtebPassStrategy({
      tcMax: 40,
      tcObtained: 10, // min is 16
      tfMax: 60,
      pcMax: 0,
      pcObtained: 0,
      pfMax: 0,
    });
    assert.equal(lowTc.tcPassed, false);
    assert.equal(lowTc.passAchievable, false);

    // 2-credit 100 marks with TC=16 (passes TC 40%), total for 3.00 = 60 -> needs TF=44 <= 60 (achievable)
    const tightTheory = calculateBtebPassStrategy({
      tcMax: 40,
      tcObtained: 16,
      tfMax: 60,
      pcMax: 0,
      pcObtained: 0,
      pfMax: 0,
    });
    assert.equal(tightTheory.tcPassed, true);
    assert.equal(tightTheory.tfNeededForPass, 24);
    assert.equal(tightTheory.tfNeededForGpa3, 44);
    assert.equal(tightTheory.gpa3Achievable, true);
  });
});

describe('Adaptive 7-Day / 14-Day Micro-Study Plan Generator', () => {
  it('generates exact 7-day and 14-day 25-minute plans rotating across selected subjects', () => {
    const plan7 = generateMicroStudyPlan(['math', 'programming'], 7, 6);
    assert.equal(plan7.length, 7);
    assert.equal(plan7[0].day, 1);
    assert.equal(plan7[6].day, 7);
    assert.equal(plan7[0].trackId, 'math');
    assert.equal(plan7[1].trackId, 'programming');
    assert.ok(plan7.every((t) => t.minutes === 25 && t.titleBn.length > 0 && t.focusEn.length > 0));

    const plan14 = generateMicroStudyPlan(['math', 'physics', 'electricity_digital'], 14, 14);
    assert.equal(plan14.length, 14);
    assert.equal(plan14[13].phaseEn, 'Timed Sprint');
  });
});

describe('Curated Bilingual Rescue Decks & 5-Question Diagnostics Integrity', () => {
  it('provides high-yield bilingual flashcards and 5 valid diagnostic questions per track', () => {
    assert.equal(RESCUE_TRACKS.length, 5);
    assert.ok(RESCUE_FLASHCARDS.length >= 30);
    assert.equal(RESCUE_DIAGNOSTIC_QUESTIONS.length, 25);

    const seenCardIds = new Set<string>();
    for (const track of RESCUE_TRACKS) {
      const cards = getFlashcardsForTracks([track.id]);
      assert.ok(cards.length >= 6, `Expected >=6 cards for ${track.id}`);
      for (const c of cards) {
        assert.ok(!seenCardIds.has(c.id), `Duplicate card id ${c.id}`);
        seenCardIds.add(c.id);
        assert.ok(c.frontEn.length > 5 && c.frontBn.length > 5);
        assert.ok(c.backEn.length > 3 && c.tipBn.length > 5);
      }

      const qs = getDiagnosticQuestionsForTrack(track.id);
      assert.equal(qs.length, 5, `Expected 5 diagnostic Qs for ${track.id}`);
      for (const q of qs) {
        assert.equal(q.options.length, 4);
        assert.ok(
          q.options.some((o) => o.id === q.correctOptionId),
          `Missing correct option for ${q.id}`,
        );
        assert.ok(q.hintEn.length > 10 && q.hintBn.length > 10);
      }
    }
  });
});

describe('LocalVault IndexedDB Fallback & BroadcastChannel TabSync', () => {
  it('persists and sanitizes Pass Rescue state via localStorage fallback when IndexedDB is unavailable', async () => {
    const storage = createMockStorage();
    const vault = new LocalVaultClient({
      indexedDB: null,
      localStorage: storage,
    });
    assert.equal(vault.isUsingIndexedDb(), false);

    const cardProg = reviewSm2Card(undefined, 'math_01', 'good', 1_700_000_000_000);
    await vault.savePassRescueState({
      selectedTracks: ['math', 'programming'],
      referredCodes: ['25911(T)', '28521(P)'],
      planDuration: 14,
      examDaysLeft: 12,
      completedDays: [1, 2],
      sm2Progress: { math_01: cardProg },
      diagnosticScores: { math: 4 },
    });

    assert.ok(storage.store.has(PASS_RESCUE_FALLBACK_KEY));
    const reloaded = await vault.loadPassRescueState();
    assert.deepEqual(reloaded.selectedTracks, ['math', 'programming']);
    assert.deepEqual(reloaded.completedDays, [1, 2]);
    assert.equal(reloaded.sm2Progress.math_01.repetitions, 1);
    assert.equal(reloaded.diagnosticScores.math, 4);

    // Sanitizer guards against corrupt/out-of-bounds payloads
    const sanitized = sanitizePassRescueState({
      selectedTracks: ['invalid_track'],
      planDuration: 99,
      examDaysLeft: -5,
      completedDays: [0, 3, 99, 3],
      diagnosticScores: { math: 10, physics: 3 },
    });
    assert.deepEqual(sanitized.selectedTracks, ['math']);
    assert.equal(sanitized.planDuration, 14);
    assert.equal(sanitized.examDaysLeft, 1);
    assert.deepEqual(sanitized.completedDays, [3]);
    assert.equal(sanitized.diagnosticScores.math, undefined);
    assert.equal(sanitized.diagnosticScores.physics, 3);
  });

  it('validates and broadcasts rescue_state_updated over TabSyncClient', () => {
    const parsed = parseTabSyncMessage({
      type: 'rescue_state_updated',
      senderId: 'tab_alpha123',
      sentAt: 1_700_000_000_000,
    });
    assert.deepEqual(parsed, {
      type: 'rescue_state_updated',
      senderId: 'tab_alpha123',
      sentAt: 1_700_000_000_000,
    });

    const channels: BroadcastChannelLike[] = [];
    const factory = (): BroadcastChannelLike => {
      const ch: BroadcastChannelLike = {
        onmessage: null,
        postMessage(message: unknown) {
          for (const peer of channels) {
            if (peer !== ch) peer.onmessage?.({ data: message });
          }
        },
        close() {
          const idx = channels.indexOf(ch);
          if (idx >= 0) channels.splice(idx, 1);
        },
      };
      channels.push(ch);
      return ch;
    };

    const tabA = new TabSyncClient({ tabId: 'tab_sender01', createChannel: factory });
    const tabB = new TabSyncClient({ tabId: 'tab_recver02', createChannel: factory });
    const received: string[] = [];
    tabB.subscribe((msg) => received.push(msg.type));

    assert.equal(tabA.broadcastRescueStateUpdated(), true);
    assert.deepEqual(received, ['rescue_state_updated']);

    tabA.dispose();
    tabB.dispose();
  });
});
