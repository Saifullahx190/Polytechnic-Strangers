import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DAILY_POLYTECHNIC_POLLS,
  DailyPollStore,
  getBangladeshDateKey,
  getDailyPollForDate,
  getNextBangladeshMidnightMs,
} from './dailyPoll.ts';
import {
  TRUTH_OR_DARE_PROMPTS,
  applyVibeCheckAnswer,
  computeVibeCompatibility,
  createTruthOrDareGame,
  createVibeCheckGame,
  serializeTruthOrDareForSocket,
  serializeVibeCheckForSocket,
  spinTruthOrDare,
} from './miniGames.ts';

test('getBangladeshDateKey flips cleanly at 18:00 UTC (00:00 UTC+6 BD time)', () => {
  const beforeBdMidnight = Date.parse('2026-05-10T17:59:59Z');
  const atBdMidnight = Date.parse('2026-05-10T18:00:00Z');

  assert.equal(getBangladeshDateKey(beforeBdMidnight), '2026-05-10');
  assert.equal(getBangladeshDateKey(atBdMidnight), '2026-05-11');

  const nextMidnight = getNextBangladeshMidnightMs(beforeBdMidnight);
  assert.equal(nextMidnight, atBdMidnight);
});

test('getDailyPollForDate rotates daily across the BD Polytechnic poll bank', () => {
  const day1 = Date.parse('2026-05-10T12:00:00Z');
  const day2 = day1 + 24 * 60 * 60 * 1000;
  const poll1 = getDailyPollForDate(day1);
  const poll2 = getDailyPollForDate(day2);

  assert.ok(DAILY_POLYTECHNIC_POLLS.length >= 10);
  assert.notEqual(poll1.id, poll2.id);
});

test('DailyPollStore enforces 1 vote per voter per BD day, computes exact %, and resets on day rollover', () => {
  const day1 = Date.parse('2026-05-10T12:00:00Z');
  const store = new DailyPollStore(day1);
  const initial = store.getSnapshot('user-A', day1);
  assert.equal(initial.totalVotes, 0);
  assert.equal(initial.hasVoted, false);

  const opt0 = initial.options[0].id;
  const opt1 = initial.options[1].id;

  const firstVote = store.castVote({
    voterKey: 'user-A',
    ip: '103.10.10.1',
    pollId: initial.pollId,
    optionId: opt0,
    nowMs: day1,
  });
  assert.equal(firstVote.ok, true);
  if (firstVote.ok) {
    assert.equal(firstVote.snapshot.totalVotes, 1);
    assert.equal(firstVote.snapshot.selectedOptionId, opt0);
    assert.equal(firstVote.snapshot.options[0].pct, 100);
  }

  // Same voter cannot vote twice on the same BD day
  const duplicateVote = store.castVote({
    voterKey: 'user-A',
    ip: '103.10.10.1',
    pollId: initial.pollId,
    optionId: opt1,
    nowMs: day1 + 5_000,
  });
  assert.equal(duplicateVote.ok, false);
  if (!duplicateVote.ok) {
    assert.equal(duplicateVote.reason, 'already_voted');
  }

  // Second voter splits 50/50
  const secondVote = store.castVote({
    voterKey: 'user-B',
    ip: '103.10.10.2',
    pollId: initial.pollId,
    optionId: opt1,
    nowMs: day1 + 10_000,
  });
  assert.equal(secondVote.ok, true);
  if (secondVote.ok) {
    assert.equal(secondVote.snapshot.totalVotes, 2);
    assert.equal(secondVote.snapshot.options[0].pct, 50);
    assert.equal(secondVote.snapshot.options[1].pct, 50);
  }

  // Rollover after BD midnight resets tallies and allows user-A to vote on the new question
  const day2 = Date.parse('2026-05-10T18:01:00Z');
  const nextDaySnapshot = store.getSnapshot('user-A', day2);
  assert.notEqual(nextDaySnapshot.pollId, initial.pollId);
  assert.equal(nextDaySnapshot.totalVotes, 0);
  assert.equal(nextDaySnapshot.hasVoted, false);
});

test('Truth or Dare spinner advances wheel cleanly to matching Truth/Dare slice and syncs both clients', () => {
  const truthAngles = new Set([330, 210, 90]);
  const dareAngles = new Set([270, 150, 30]);

  let state = createTruthOrDareGame('sockA', 'sockB');
  assert.equal(state.lastSpin, null);

  state = spinTruthOrDare(state, 'sockA', 'sockB', 'truth', 1000, () => 0.1);
  assert.equal(state.spinCount, 1);
  assert.equal(state.lastSpin?.mode, 'truth');
  assert.ok(state.wheelDegrees >= 1080);
  assert.ok(truthAngles.has(state.wheelDegrees % 360));

  const prevDegrees = state.wheelDegrees;
  const firstTarget = state.lastSpin!.targetSocketId;

  // Next spin as Dare alternates target and increases wheelDegrees by >= 1080
  state = spinTruthOrDare(state, 'sockB', 'sockA', 'dare', 2000, () => 0.2);
  assert.equal(state.spinCount, 2);
  assert.equal(state.lastSpin?.mode, 'dare');
  assert.ok(state.wheelDegrees >= prevDegrees + 1080);
  assert.ok(dareAngles.has(state.wheelDegrees % 360));
  assert.notEqual(state.lastSpin?.targetSocketId, firstTarget);

  const viewA = serializeTruthOrDareForSocket(state, 'sockA', 'sockB');
  const viewB = serializeTruthOrDareForSocket(state, 'sockB', 'sockA');
  assert.equal(viewA.lastSpin?.text, viewB.lastSpin?.text);
  assert.equal(viewA.wheelDegrees, viewB.wheelDegrees);
  assert.notEqual(viewA.lastSpin?.targetRole, viewB.lastSpin?.targetRole);
});

test('Truth or Dare avoids repeating prompts until pool is exhausted', () => {
  const truthCount = TRUTH_OR_DARE_PROMPTS.filter((p) => p.mode === 'truth').length;
  let state = createTruthOrDareGame('sockA', 'sockB');
  const seen = new Set<string>();

  for (let i = 0; i < truthCount; i += 1) {
    state = spinTruthOrDare(state, 'sockA', 'sockB', 'truth', 1000 + i, () => 0);
    seen.add(state.lastSpin!.promptId);
  }
  assert.equal(seen.size, truthCount);

  // One more spin recycles cleanly without crashing
  state = spinTruthOrDare(state, 'sockA', 'sockB', 'truth', 9999, () => 0);
  assert.equal(state.lastSpin?.mode, 'truth');
});

test('3-Question Vibe Check keeps answers strictly double-blind until both lock all 3, then computes Compatibility %', () => {
  let state = createVibeCheckGame('sockA', 'sockB');
  assert.equal(state.questions.length, 3);
  assert.equal(state.revealed, false);

  // sockA locks all 3 choices: A, B, A
  const r1 = applyVibeCheckAnswer(state, 'sockA', 0, 'A', ['sockA', 'sockB']);
  assert.equal(r1.ok, true);
  if (r1.ok) state = r1.state;
  const r2 = applyVibeCheckAnswer(state, 'sockA', 1, 'B', ['sockA', 'sockB']);
  assert.equal(r2.ok, true);
  if (r2.ok) state = r2.state;
  const r3 = applyVibeCheckAnswer(state, 'sockA', 2, 'A', ['sockA', 'sockB']);
  assert.equal(r3.ok, true);
  if (r3.ok) {
    assert.equal(r3.revealedNow, false);
    state = r3.state;
  }

  // Strictly double-blind: sockB MUST NOT see sockA's picks yet!
  const hiddenViewB = serializeVibeCheckForSocket(state, 'sockB', 'sockA');
  assert.equal(hiddenViewB.revealed, false);
  assert.equal(hiddenViewB.strangerPicks, null);
  assert.equal(hiddenViewB.compatibilityPct, null);
  assert.equal(hiddenViewB.strangerAnsweredCount, 3);
  assert.equal(hiddenViewB.strangerLocked, true);

  // sockB picks A, A, A (2 out of 3 match => 67%)
  const b1 = applyVibeCheckAnswer(state, 'sockB', 0, 'A', ['sockA', 'sockB']);
  if (b1.ok) state = b1.state;
  const b2 = applyVibeCheckAnswer(state, 'sockB', 1, 'A', ['sockA', 'sockB']);
  if (b2.ok) state = b2.state;
  const b3 = applyVibeCheckAnswer(state, 'sockB', 2, 'A', ['sockA', 'sockB']);
  assert.equal(b3.ok, true);
  if (b3.ok) {
    assert.equal(b3.revealedNow, true);
    state = b3.state;
  }

  const revealedA = serializeVibeCheckForSocket(state, 'sockA', 'sockB');
  const revealedB = serializeVibeCheckForSocket(state, 'sockB', 'sockA');
  assert.equal(revealedA.revealed, true);
  assert.equal(revealedB.revealed, true);
  assert.equal(revealedA.compatibilityPct, 67);
  assert.equal(revealedB.compatibilityPct, 67);
  assert.deepEqual(revealedA.strangerPicks, ['A', 'A', 'A']);
  assert.deepEqual(revealedB.strangerPicks, ['A', 'B', 'A']);

  // Further edits rejected after reveal
  const late = applyVibeCheckAnswer(state, 'sockA', 0, 'B', ['sockA', 'sockB']);
  assert.equal(late.ok, false);

  // Compatibility edge cases: 0%, 33%, 67%, 100%
  assert.equal(computeVibeCompatibility(['A', 'A', 'A'], ['B', 'B', 'B']).compatibilityPct, 0);
  assert.equal(computeVibeCompatibility(['A', 'A', 'A'], ['A', 'B', 'B']).compatibilityPct, 33);
  assert.equal(computeVibeCompatibility(['A', 'A', 'A'], ['A', 'A', 'B']).compatibilityPct, 67);
  assert.equal(computeVibeCompatibility(['A', 'B', 'A'], ['A', 'B', 'A']).compatibilityPct, 100);

  // Rematch serves 3 fresh non-overlapping questions
  const rematch = createVibeCheckGame('sockA', 'sockB', state);
  assert.equal(rematch.round, 2);
  assert.equal(rematch.revealed, false);
  const firstIds = new Set(state.questions.map((q) => q.id));
  for (const q of rematch.questions) {
    assert.equal(firstIds.has(q.id), false);
  }
});
