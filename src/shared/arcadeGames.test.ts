import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  REFLEX_MAX_WAIT_MS,
  REFLEX_MIN_WAIT_MS,
  RPS_WINS_TO_CLINCH,
  WYR_DILEMMA_BANK,
  advanceReflexRound,
  advanceRpsRound,
  applyReflexTap,
  applyRpsMove,
  applyWyrPick,
  createReflexGame,
  createRpsGame,
  createWyrGame,
  evaluateRpsRound,
  isValidRpsMove,
  pickReflexWaitDelayMs,
  resolveReflexTimeout,
  serializeReflexForSocket,
  serializeRpsForSocket,
  serializeWyrForSocket,
  triggerReflexGo,
} from './arcadeGames.ts';

describe('Rock-Paper-Scissors (Best of 3)', () => {
  const players: [string, string] = ['sockA', 'sockB'];

  it('evaluates full rock-paper-scissors victory matrix accurately', () => {
    assert.equal(evaluateRpsRound('rock', 'scissors'), 'A');
    assert.equal(evaluateRpsRound('paper', 'rock'), 'A');
    assert.equal(evaluateRpsRound('scissors', 'paper'), 'A');
    assert.equal(evaluateRpsRound('scissors', 'rock'), 'B');
    assert.equal(evaluateRpsRound('rock', 'paper'), 'B');
    assert.equal(evaluateRpsRound('paper', 'scissors'), 'B');
    assert.equal(evaluateRpsRound('rock', 'rock'), 'draw');
    assert.equal(evaluateRpsRound('paper', 'paper'), 'draw');
    assert.equal(evaluateRpsRound('scissors', 'scissors'), 'draw');
    assert.equal(isValidRpsMove('rock'), true);
    assert.equal(isValidRpsMove('lizard'), false);
  });

  it('enforces strict double-blind secrecy until both players lock moves', () => {
    const initial = createRpsGame('sockA', 'sockB');
    const step1 = applyRpsMove(initial, 'sockA', 'rock', players, 1000);
    assert.equal(step1.ok, true);
    if (!step1.ok) return;
    assert.equal(step1.revealedNow, false);

    // Peer B must NOT see A's move before B locks in
    const viewForB = serializeRpsForSocket(step1.state, 'sockB', 'sockA');
    assert.equal(viewForB.strangerLocked, true);
    assert.equal(viewForB.youLocked, false);
    assert.equal(viewForB.reveal, null);
    assert.equal(JSON.stringify(viewForB).includes('rock'), false);

    // Peer A sees own pending move & strangerLocked=false
    const viewForA = serializeRpsForSocket(step1.state, 'sockA', 'sockB');
    assert.equal(viewForA.yourPendingMove, 'rock');
    assert.equal(viewForA.strangerLocked, false);
    assert.equal(viewForA.reveal, null);

    // Double-submission by A is rejected
    const dup = applyRpsMove(step1.state, 'sockA', 'paper', players, 1010);
    assert.equal(dup.ok, false);
  });

  it('plays a complete Best-of-3 match (draws do not clinch) and supports rematch', () => {
    let state = createRpsGame('sockA', 'sockB');

    // Round 1: Draw (rock vs rock)
    let r = applyRpsMove(state, 'sockA', 'rock', players, 1000);
    assert.equal(r.ok, true);
    if (!r.ok) return;
    r = applyRpsMove(r.state, 'sockB', 'rock', players, 1050);
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.revealedNow, true);
    assert.equal(r.matchFinishedNow, false);
    assert.equal(r.state.roundWinsBySocket.sockA, 0);
    assert.equal(r.state.roundWinsBySocket.sockB, 0);

    // Advance to Round 2: A wins (paper vs rock)
    state = advanceRpsRound(r.state, players);
    assert.equal(state.subRound, 2);
    assert.equal(state.reveal, null);
    r = applyRpsMove(state, 'sockA', 'paper', players, 2000);
    if (!r.ok) return;
    r = applyRpsMove(r.state, 'sockB', 'rock', players, 2050);
    if (!r.ok) return;
    assert.equal(r.matchFinishedNow, false);
    assert.equal(r.state.roundWinsBySocket.sockA, 1);

    // Advance to Round 3: A wins again (scissors vs paper) -> clinches Best of 3!
    state = advanceRpsRound(r.state, players);
    r = applyRpsMove(state, 'sockA', 'scissors', players, 3000);
    if (!r.ok) return;
    r = applyRpsMove(r.state, 'sockB', 'paper', players, 3050);
    if (!r.ok) return;
    assert.equal(r.matchFinishedNow, true);
    assert.equal(r.state.matchFinished, true);
    assert.equal(r.state.roundWinsBySocket.sockA, RPS_WINS_TO_CLINCH);

    const viewA = serializeRpsForSocket(r.state, 'sockA', 'sockB');
    const viewB = serializeRpsForSocket(r.state, 'sockB', 'sockA');
    assert.equal(viewA.matchStatus, 'won');
    assert.equal(viewB.matchStatus, 'lost');
    assert.equal(viewA.score.you, 1);
    assert.equal(viewB.score.stranger, 1);

    // Rematch preserves cumulative match score and resets round wins
    const rematch = createRpsGame('sockA', 'sockB', r.state);
    assert.equal(rematch.matchNumber, 2);
    assert.equal(rematch.subRound, 1);
    assert.equal(rematch.roundWinsBySocket.sockA, 0);
    assert.equal(rematch.matchScoreBySocket.sockA, 1);
  });
});

describe('Reflex Tap Duel (Millisecond Speed Battle)', () => {
  const players: [string, string] = ['sockA', 'sockB'];

  it('picks random wait delay strictly within 2000–5000ms and never leaks timing to client', () => {
    for (const r of [0, 0.25, 0.5, 0.9999]) {
      const ms = pickReflexWaitDelayMs(() => r);
      assert.ok(ms >= REFLEX_MIN_WAIT_MS && ms <= REFLEX_MAX_WAIT_MS);
    }

    const state = createReflexGame('sockA', 'sockB', undefined, () => 0.42);
    const viewA = serializeReflexForSocket(state, 'sockA', 'sockB');
    assert.equal(viewA.phase, 'waiting');
    assert.equal('waitDelayMs' in viewA, false);
    assert.equal('goTriggeredAt' in viewA, false);
  });

  it('penalizes false starts during waiting phase by awarding round to opponent', () => {
    const state = createReflexGame('sockA', 'sockB', undefined, () => 0.5);
    const early = applyReflexTap(state, 'sockA', players, 5000);
    assert.equal(early.ok, true);
    if (!early.ok) return;
    assert.equal(early.falseStart, true);
    assert.equal(early.roundResolved, true);
    assert.equal(early.state.phase, 'round_result');
    assert.equal(early.state.roundWinsBySocket.sockB, 1);
    assert.equal(early.state.roundWinsBySocket.sockA, 0);

    const viewA = serializeReflexForSocket(early.state, 'sockA', 'sockB');
    const viewB = serializeReflexForSocket(early.state, 'sockB', 'sockA');
    assert.equal(viewA.lastRound?.falseStartBy, 'you');
    assert.equal(viewA.lastRound?.roundOutcome, 'lost');
    assert.equal(viewB.lastRound?.falseStartBy, 'stranger');
    assert.equal(viewB.lastRound?.roundOutcome, 'won');
  });

  it('compares exact server-authoritative milliseconds and clinches Best of 3 at 2 wins', () => {
    let state = createReflexGame('sockA', 'sockB', undefined, () => 0.2);

    // Round 1: server flashes GO at t=10000; A taps at 10224 (224ms), B taps at 10310 (310ms)
    state = triggerReflexGo(state, 10_000);
    const tap1 = applyReflexTap(state, 'sockA', players, 10_224);
    assert.equal(tap1.ok, true);
    if (!tap1.ok) return;
    assert.equal(tap1.firstGoTap, true);
    assert.equal(tap1.roundResolved, false);

    const tap2 = applyReflexTap(tap1.state, 'sockB', players, 10_310);
    assert.equal(tap2.ok, true);
    if (!tap2.ok) return;
    assert.equal(tap2.roundResolved, true);
    assert.equal(tap2.matchFinishedNow, false);

    const viewA1 = serializeReflexForSocket(tap2.state, 'sockA', 'sockB');
    assert.equal(viewA1.lastRound?.yourMs, 224);
    assert.equal(viewA1.lastRound?.strangerMs, 310);
    assert.equal(viewA1.lastRound?.roundOutcome, 'won');

    // Round 2: A taps at 180ms, B never taps -> timeout awards round & match to A
    state = advanceReflexRound(tap2.state, players, () => 0.3);
    assert.equal(state.phase, 'waiting');
    state = triggerReflexGo(state, 20_000);
    const tapR2 = applyReflexTap(state, 'sockA', players, 20_180);
    assert.equal(tapR2.ok, true);
    if (!tapR2.ok) return;
    const timedOut = resolveReflexTimeout(tapR2.state, players);
    assert.equal(timedOut.phase, 'finished');
    assert.equal(timedOut.matchWinnerSocketId, 'sockA');

    const finalA = serializeReflexForSocket(timedOut, 'sockA', 'sockB');
    assert.equal(finalA.matchStatus, 'won');
    assert.equal(finalA.score.you, 1);
  });
});

describe('Would You Rather — Polytechnic Edition', () => {
  const players: [string, string] = ['sockA', 'sockB'];

  it('contains 25+ relatable Bangla/Banglish Polytechnic dilemmas including the 3 flagship prompts', () => {
    assert.ok(WYR_DILEMMA_BANK.length >= 25);
    const joined = WYR_DILEMMA_BANK.map((d) => `${d.optionA} ${d.optionB}`).join(' | ');
    assert.ok(joined.includes('সকাল ৮টার ১ম ক্লাস'));
    assert.ok(joined.includes('DUET'));
    assert.ok(joined.includes('ল্যাব পার্টনার'));
  });

  it('keeps picks strictly double-blind until both players choose, then detects Match vs Opposite', () => {
    const state = createWyrGame('sockA', 'sockB', undefined, () => 0);
    const pickA = applyWyrPick(state, 'sockA', 'A', players);
    assert.equal(pickA.ok, true);
    if (!pickA.ok) return;
    assert.equal(pickA.revealedNow, false);

    // B must not see A's choice yet
    const viewBPre = serializeWyrForSocket(pickA.state, 'sockB', 'sockA');
    assert.equal(viewBPre.strangerPicked, true);
    assert.equal(viewBPre.strangerPick, null);
    assert.equal(viewBPre.revealed, false);

    // B picks A -> Match!
    const pickB = applyWyrPick(pickA.state, 'sockB', 'A', players);
    assert.equal(pickB.ok, true);
    if (!pickB.ok) return;
    assert.equal(pickB.revealedNow, true);

    const viewBPost = serializeWyrForSocket(pickB.state, 'sockB', 'sockA');
    assert.equal(viewBPost.revealed, true);
    assert.equal(viewBPost.matched, true);
    assert.equal(viewBPost.strangerPick, 'A');
    assert.equal(viewBPost.matchedCount, 1);
    assert.equal(viewBPost.totalCompleted, 1);

    // Next dilemma does not repeat used dilemma & detects Opposite picks
    const nextState = createWyrGame('sockA', 'sockB', pickB.state, () => 0);
    assert.notEqual(nextState.dilemma.id, state.dilemma.id);
    const p1 = applyWyrPick(nextState, 'sockA', 'A', players);
    if (!p1.ok) return;
    const p2 = applyWyrPick(p1.state, 'sockB', 'B', players);
    if (!p2.ok) return;
    assert.equal(p2.state.matched, false);
    assert.equal(p2.state.matchedCount, 1);
    assert.equal(p2.state.totalCompleted, 2);
  });
});
