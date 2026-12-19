import test from 'node:test';
import assert from 'node:assert/strict';
import { DEPARTMENTS } from './constants.ts';
import { getDepartmentAccent, getShortDepartmentName } from './departmentTheme.ts';
import { computeCampusPulse } from './campusPulse.ts';
import { POLYTECHNIC_ICEBREAKERS, pickNextIcebreaker } from './icebreakers.ts';
import {
  TRIVIA_QUESTIONS_PER_MATCH,
  advanceTriviaQuestion,
  applyTicTacToeMove,
  applyTriviaAnswer,
  createTicTacToeGame,
  createTriviaDuel,
  serializeTicTacToeForSocket,
  serializeTriviaForSocket,
} from './miniGames.ts';

test('every Polytechnic department resolves to a valid accent theme', () => {
  for (const dept of DEPARTMENTS) {
    const accent = getDepartmentAccent(dept);
    assert.ok(accent.solidBg.length > 0);
    assert.ok(accent.accentText.length > 0);
    assert.ok(accent.softBorder.length > 0);
  }
  assert.equal(getDepartmentAccent('CST / Computer').id, 'cst');
  assert.equal(getDepartmentAccent('Electrical').id, 'electrical');
  assert.equal(getDepartmentAccent('Civil').id, 'civil');
  assert.equal(getDepartmentAccent('Mechanical').id, 'mechanical');
  assert.equal(getDepartmentAccent('Architecture').id, 'architecture');
  assert.equal(getShortDepartmentName('CST / Computer'), 'CST');
});

test('computeCampusPulse ranks active departments and excludes Any Department', () => {
  const pulse = computeCampusPulse(
    [
      'Any Department',
      'CST / Computer',
      'Electrical',
      'CST / Computer',
      'Civil',
      'CST / Computer',
      'Electrical',
      null,
    ],
    8,
    3,
  );
  assert.equal(pulse.totalActive, 8);
  assert.deepEqual(pulse.topDepartments, [
    { department: 'CST / Computer', count: 3 },
    { department: 'Electrical', count: 2 },
    { department: 'Civil', count: 1 },
  ]);
});

test('pickNextIcebreaker cycles through all prompts before repeating', () => {
  const used = new Set<string>();
  const seen = new Set<string>();
  for (let i = 0; i < POLYTECHNIC_ICEBREAKERS.length; i++) {
    const prompt = pickNextIcebreaker(used, () => 0);
    assert.equal(seen.has(prompt.id), false);
    seen.add(prompt.id);
  }
  assert.equal(seen.size, POLYTECHNIC_ICEBREAKERS.length);
  // Picking once more cleanly resets the deck
  const next = pickNextIcebreaker(used, () => 0);
  assert.ok(next.text.length > 0);
  assert.equal(used.size, 1);
});

test('Tic-Tac-Toe enforces turns, detects wins, updates score, and swaps starter on rematch', () => {
  let state = createTicTacToeGame('sock-a', 'sock-b');
  assert.equal(state.symbolBySocket['sock-a'], 'X');
  assert.equal(state.turnSocketId, 'sock-a');

  // Out-of-turn move rejected
  const badTurn = applyTicTacToeMove(state, 'sock-b', 0, 'sock-a');
  assert.equal(badTurn.ok, false);

  // Play to X win on top row: A(0), B(3), A(1), B(4), A(2)
  const moves: [string, string, number][] = [
    ['sock-a', 'sock-b', 0],
    ['sock-b', 'sock-a', 3],
    ['sock-a', 'sock-b', 1],
    ['sock-b', 'sock-a', 4],
    ['sock-a', 'sock-b', 2],
  ];
  for (const [actor, peer, cell] of moves) {
    const res = applyTicTacToeMove(state, actor, cell, peer);
    assert.equal(res.ok, true);
    if (res.ok) state = res.state;
  }

  assert.equal(state.winnerSocketId, 'sock-a');
  assert.deepEqual(state.winningLine, [0, 1, 2]);
  assert.equal(state.scoresBySocket['sock-a'], 1);

  const viewA = serializeTicTacToeForSocket(state, 'sock-a', 'sock-b');
  const viewB = serializeTicTacToeForSocket(state, 'sock-b', 'sock-a');
  assert.equal(viewA.status, 'won');
  assert.equal(viewB.status, 'lost');
  assert.equal(viewA.score.you, 1);
  assert.equal(viewB.score.stranger, 1);

  // Rematch preserves cumulative score and flips starting X to sock-b
  const rematch = createTicTacToeGame('sock-a', 'sock-b', state);
  assert.equal(rematch.round, 2);
  assert.equal(rematch.symbolBySocket['sock-b'], 'X');
  assert.equal(rematch.turnSocketId, 'sock-b');
  assert.equal(rematch.scoresBySocket['sock-a'], 1);
});

test('Trivia Duel hides answer until both submit, scores accurately, and completes after 5 questions', () => {
  let state = createTriviaDuel('sock-a', 'sock-b', undefined, () => 0.1);
  assert.equal(state.questions.length, TRIVIA_QUESTIONS_PER_MATCH);

  const initialViewA = serializeTriviaForSocket(state, 'sock-a', 'sock-b');
  assert.equal(initialViewA.reveal, null);
  assert.equal(initialViewA.question !== null, true);

  for (let q = 0; q < TRIVIA_QUESTIONS_PER_MATCH; q++) {
    const correct = state.questions[q].correctIndex;
    const wrong = (correct + 1) % 4;

    const r1 = applyTriviaAnswer(state, 'sock-a', correct, ['sock-a', 'sock-b']);
    assert.equal(r1.ok, true);
    if (r1.ok) {
      assert.equal(r1.roundResolved, false);
      state = r1.state;
    }

    // Duplicate answer by sock-a is rejected
    const dup = applyTriviaAnswer(state, 'sock-a', wrong, ['sock-a', 'sock-b']);
    assert.equal(dup.ok, false);

    const r2 = applyTriviaAnswer(state, 'sock-b', wrong, ['sock-a', 'sock-b']);
    assert.equal(r2.ok, true);
    if (r2.ok) {
      assert.equal(r2.roundResolved, true);
      state = r2.state;
    }

    const revealView = serializeTriviaForSocket(state, 'sock-a', 'sock-b');
    assert.equal(revealView.reveal?.correctIndex, correct);
    assert.equal(revealView.score.you, q + 1);
    assert.equal(revealView.score.stranger, 0);

    state = advanceTriviaQuestion(state);
  }

  assert.equal(state.finished, true);
  const finalView = serializeTriviaForSocket(state, 'sock-a', 'sock-b');
  assert.equal(finalView.finished, true);
  assert.equal(finalView.score.you, TRIVIA_QUESTIONS_PER_MATCH);
  assert.equal(finalView.score.stranger, 0);
});
