import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ADDA_STREAK_RANKS,
  CHAMPIONSHIP_POINTS,
  CampusChampionshipStore,
  DEPT_BATTLE_BUCKETS,
  getAddaStreakRank,
  getBangladeshDayKey,
  getBangladeshWeekKey,
  getNextAddaStreakMilestone,
  mapDepartmentToBattleId,
} from './championship.ts';
import {
  VIVA_DEPARTMENTS,
  VIVA_QUESTION_BANK,
  VIVA_QUESTIONS_PER_MATCH,
  advanceVivaQuestion,
  applyVivaAnswer,
  createVivaDuelGame,
  isValidVivaDepartment,
  pickVivaDepartment,
  resolveVivaQuestionTimeout,
  serializeVivaDuelForSocket,
} from './vivaDuel.ts';
import { buildStoryCardSummary } from '../utils/storyCardExport.ts';

describe('Campus Championship & Department Battle Engine', () => {
  it('maps Polytechnic departments cleanly into 6 battle buckets', () => {
    assert.equal(mapDepartmentToBattleId('CST / Computer'), 'cst');
    assert.equal(mapDepartmentToBattleId('Electrical'), 'eee');
    assert.equal(mapDepartmentToBattleId('Civil'), 'civil');
    assert.equal(mapDepartmentToBattleId('Mechanical'), 'mechanical');
    assert.equal(mapDepartmentToBattleId('Electronics'), 'electronics');
    assert.equal(mapDepartmentToBattleId('Power'), 'others');
    assert.equal(mapDepartmentToBattleId('RAC'), 'others');
    assert.equal(mapDepartmentToBattleId('Textile'), 'others');
    assert.equal(mapDepartmentToBattleId('Any Department'), null);
    assert.equal(DEPT_BATTLE_BUCKETS.length, 6);
  });

  it('rolls over daily boards at 00:00 BD Time (UTC+6) and weekly boards on BD Monday', () => {
    // 2026-05-10 17:59:59 UTC == 2026-05-10 23:59:59 BD (Sunday night)
    const sunNightUtc = Date.UTC(2026, 4, 10, 17, 59, 59);
    // 2026-05-10 18:00:01 UTC == 2026-05-11 00:00:01 BD (Monday morning)
    const monMorningUtc = Date.UTC(2026, 4, 10, 18, 0, 1);

    assert.equal(getBangladeshDayKey(sunNightUtc), '2026-05-10');
    assert.equal(getBangladeshDayKey(monMorningUtc), '2026-05-11');
    assert.notEqual(
      getBangladeshWeekKey(sunNightUtc),
      getBangladeshWeekKey(monMorningUtc),
    );

    const store = new CampusChampionshipStore(sunNightUtc);
    const awarded = store.awardPoints({
      ipKey: '10.0.0.1',
      reason: 'peaceful_chat_2m',
      institute: 'Dhaka Polytechnic Institute',
      department: 'CST / Computer',
      nowMs: sunNightUtc,
    });
    assert.equal(awarded.awarded, true);
    assert.equal(awarded.points, CHAMPIONSHIP_POINTS.peaceful_chat_2m);

    // After BD Monday midnight rollover, both daily and weekly reset cleanly
    const snapAfter = store.getSnapshot([], [], monMorningUtc);
    assert.equal(snapAfter.daily.campuses.length, 0);
    assert.equal(snapAfter.weekly.campuses.length, 0);
  });

  it('enforces strict anti-bot cooldowns, hourly caps, and room deduplication', () => {
    const base = Date.UTC(2026, 4, 12, 10, 0, 0);
    const store = new CampusChampionshipStore(base);

    // First flex share succeeds (+5 pts)
    const first = store.awardPoints({
      ipKey: '203.0.113.5',
      reason: 'flex_share',
      institute: 'Daffodil Polytechnic Institute',
      department: 'CST / Computer',
      nowMs: base,
    });
    assert.equal(first.awarded, true);
    assert.equal(first.points, 5);

    // Immediate spam retry blocked by 5-minute cooldown
    const spam = store.awardPoints({
      ipKey: '203.0.113.5',
      reason: 'flex_share',
      institute: 'Daffodil Polytechnic Institute',
      department: 'CST / Computer',
      nowMs: base + 10_000,
    });
    assert.equal(spam.awarded, false);
    assert.equal(spam.reasonRejected, 'cooldown');

    // 2nd & 3rd spaced by 6 minutes succeed, 4th within the same hour hits hourly cap (max 3/hr)
    assert.equal(
      store.awardPoints({
        ipKey: '203.0.113.5',
        reason: 'flex_share',
        institute: 'Daffodil Polytechnic Institute',
        nowMs: base + 6 * 60_000,
      }).awarded,
      true,
    );
    assert.equal(
      store.awardPoints({
        ipKey: '203.0.113.5',
        reason: 'flex_share',
        institute: 'Daffodil Polytechnic Institute',
        nowMs: base + 12 * 60_000,
      }).awarded,
      true,
    );
    const capped = store.awardPoints({
      ipKey: '203.0.113.5',
      reason: 'flex_share',
      institute: 'Daffodil Polytechnic Institute',
      nowMs: base + 18 * 60_000,
    });
    assert.equal(capped.awarded, false);
    assert.equal(capped.reasonRejected, 'hourly_cap');

    // Room dedupe rejects double-counting the same peaceful chat
    const chat1 = store.awardPoints({
      ipKey: '203.0.113.9',
      reason: 'peaceful_chat_2m',
      institute: 'Dhaka Polytechnic Institute',
      department: 'Electrical',
      dedupeKey: 'room-42:sockA',
      nowMs: base,
    });
    assert.equal(chat1.awarded, true);
    const chatDup = store.awardPoints({
      ipKey: '203.0.113.9',
      reason: 'peaceful_chat_2m',
      institute: 'Dhaka Polytechnic Institute',
      department: 'Electrical',
      dedupeKey: 'room-42:sockA',
      nowMs: base + 120_000,
    });
    assert.equal(chatDup.awarded, false);
    assert.equal(chatDup.reasonRejected, 'duplicate');
  });

  it('ranks Top-10 campuses (Govt + Private) and all 6 departments accurately', () => {
    const base = Date.UTC(2026, 4, 12, 12, 0, 0);
    const store = new CampusChampionshipStore(base);

    store.awardPoints({
      ipKey: 'ip-1',
      reason: 'peaceful_chat_2m',
      institute: 'Dhaka Polytechnic Institute',
      department: 'CST / Computer',
      nowMs: base,
    });
    store.awardPoints({
      ipKey: 'ip-2',
      reason: 'arcade_win',
      institute: 'Shyamoli Ideal Polytechnic Institute',
      department: 'Electrical',
      nowMs: base,
    });

    const snap = store.getSnapshot(
      ['Dhaka Polytechnic Institute', 'Shyamoli Ideal Polytechnic Institute'],
      ['CST / Computer', 'Electrical'],
      base,
    );
    assert.equal(snap.daily.campuses[0].institute, 'Dhaka Polytechnic Institute');
    assert.equal(snap.daily.campuses[0].points, 17); // 15 + 2 live
    assert.equal(snap.daily.campuses[1].institute, 'Shyamoli Ideal Polytechnic Institute');
    assert.equal(snap.daily.campuses[1].points, 12); // 10 + 2 live
    assert.equal(snap.daily.departments.length, 6);
    assert.equal(snap.daily.departments[0].id, 'cst');
    assert.equal(snap.daily.departments[1].id, 'eee');
  });
});

describe('Live Adda Streak Ranks & 9:16 Story Card Integration', () => {
  it('transitions accurately at 2m, 5m, 10m, and 20m milestones', () => {
    assert.equal(ADDA_STREAK_RANKS.length, 4);
    assert.equal(getAddaStreakRank(119_999), null);
    assert.equal(getAddaStreakRank(2 * 60_000)?.id, 'cha_starter');
    assert.equal(getAddaStreakRank(5 * 60_000)?.id, 'lab_partner');
    assert.equal(getAddaStreakRank(10 * 60_000)?.id, 'circuit_matched');
    assert.equal(getAddaStreakRank(20 * 60_000)?.id, 'legendary_adda');

    const next = getNextAddaStreakMilestone(60_000);
    assert.equal(next?.nextRank.id, 'cha_starter');
    assert.equal(next?.remainingMs, 60_000);
    assert.equal(getNextAddaStreakMilestone(25 * 60_000), null);
  });

  it('includes highest achieved Adda Streak Rank on the Story Card summary', () => {
    const rank = getAddaStreakRank(11 * 60_000);
    assert.ok(rank);
    const summary = buildStoryCardSummary({
      durationMs: 11 * 60_000,
      messagesExchanged: 34,
      chemistryPoints: 82,
      miniGameWins: 2,
      chatMode: 'adda',
      departmentLabel: 'CST',
      highestStreakRank: {
        emoji: rank.emoji,
        labelEn: rank.labelEn,
        minMinutes: rank.minMinutes,
      },
    });
    assert.equal(summary.streakRankLabel, '⚡ Circuit Matched · 10m+');
  });
});

describe('BTEB Viva Rapid-Fire Duel Engine', () => {
  it('contains 60 curated bilingual questions (exact 10 per department)', () => {
    assert.equal(VIVA_DEPARTMENTS.length, 6);
    assert.equal(VIVA_QUESTION_BANK.length, 60);
    for (const dept of VIVA_DEPARTMENTS) {
      assert.equal(isValidVivaDepartment(dept.id), true);
      const deptQuestions = VIVA_QUESTION_BANK.filter(
        (q) => q.department === dept.id,
      );
      assert.equal(deptQuestions.length, 10, `Expected 10 questions for ${dept.id}`);
      for (const q of deptQuestions) {
        assert.ok(q.promptEn.length > 8);
        assert.ok(q.promptBn.length > 8);
        assert.equal(q.optionsEn.length, 4);
        assert.equal(q.optionsBn.length, 4);
        assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3);
      }
    }
    assert.equal(isValidVivaDepartment('hacked_dept'), false);
  });

  it('enforces double-blind secrecy, speed-weighted scoring, timeout & 5-question winner', () => {
    const participants: [string, string] = ['sockA', 'sockB'];
    const t0 = 1_700_000_000_000;
    let state = createVivaDuelGame('sockA', 'sockB');
    assert.equal(state.phase, 'picking_dept');

    // Both pick CST
    const p1 = pickVivaDepartment(state, 'sockA', 'cst', participants, t0, () => 0.1);
    assert.equal(p1.ok, true);
    if (!p1.ok) return;
    assert.equal(p1.startedNow, false);
    state = p1.state;

    const p2 = pickVivaDepartment(state, 'sockB', 'cst', participants, t0, () => 0.1);
    assert.equal(p2.ok, true);
    if (!p2.ok) return;
    assert.equal(p2.startedNow, true);
    state = p2.state;
    assert.equal(state.phase, 'question');
    assert.equal(state.questions.length, VIVA_QUESTIONS_PER_MATCH);

    // Double-blind check: client serialization must NOT leak correctIndex or reveal during question
    const viewA = serializeVivaDuelForSocket(state, 'sockA', 'sockB');
    assert.equal(viewA.reveal, null);
    assert.equal('correctIndex' in (viewA.question ?? {}), false);

    // sockA answers correctly fast (+18 pts), sockB answers wrong (0 pts)
    const q0Correct = state.questions[0].correctIndex;
    const q0Wrong = (q0Correct + 1) % 4;
    const a1 = applyVivaAnswer(state, 'sockA', q0Correct, participants, t0 + 2000);
    assert.equal(a1.ok, true);
    if (!a1.ok) return;
    assert.equal(a1.revealNow, false);
    state = a1.state;

    // Peer still cannot see reveal until both answer or timeout
    const viewBPre = serializeVivaDuelForSocket(state, 'sockB', 'sockA');
    assert.equal(viewBPre.reveal, null);
    assert.equal(viewBPre.strangerAnswered, true);

    const a2 = applyVivaAnswer(state, 'sockB', q0Wrong, participants, t0 + 4000);
    assert.equal(a2.ok, true);
    if (!a2.ok) return;
    assert.equal(a2.revealNow, true);
    state = a2.state;
    assert.equal(state.phase, 'reveal');

    const viewAReveal = serializeVivaDuelForSocket(state, 'sockA', 'sockB');
    assert.equal(viewAReveal.reveal?.correctIndex, q0Correct);
    assert.equal(viewAReveal.reveal?.yourPointsEarned, 18); // 10 base + 8s remaining
    assert.equal(viewAReveal.reveal?.strangerPointsEarned, 0);

    // Advance remaining 4 questions via timeout and verify match finishes with sockA winning
    for (let i = 1; i < VIVA_QUESTIONS_PER_MATCH; i += 1) {
      const adv = advanceVivaQuestion(state, participants, t0 + i * 15_000);
      assert.equal(adv.finishedNow, false);
      state = adv.state;
      const to = resolveVivaQuestionTimeout(state);
      assert.equal(to.changed, true);
      state = to.state;
    }

    const finalAdv = advanceVivaQuestion(state, participants, t0 + 90_000);
    assert.equal(finalAdv.finishedNow, true);
    assert.equal(finalAdv.state.phase, 'finished');
    assert.equal(finalAdv.state.winnerSocketId, 'sockA');
    assert.equal(finalAdv.state.isDraw, false);

    const finalViewA = serializeVivaDuelForSocket(finalAdv.state, 'sockA', 'sockB');
    assert.equal(finalViewA.matchStatus, 'won');
    assert.equal(finalViewA.correctCounts.you, 1);
  });
});
