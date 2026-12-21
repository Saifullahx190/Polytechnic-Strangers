import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  HANGMAN_MAX_WRONG,
  HANGMAN_PRESET_WORDS,
  PICTIONARY_ROUND_DURATION_MS,
  PICTIONARY_WORD_BANK,
  advanceHangmanRematch,
  advancePictionaryRound,
  applyHangmanLetter,
  buildMaskedPictionaryWord,
  createHangmanGame,
  createPictionaryGame,
  finalizePictionaryTimeout,
  normalizePictionaryWord,
  serializeHangmanForSocket,
  serializePictionaryForSocket,
  setHangmanWord,
  submitPictionaryGuess,
  validateHangmanCustomWord,
} from './creativeGames.ts';
import {
  MAX_P2P_PACKET_BYTES,
  MAX_RTC_ICE_BYTES,
  MAX_RTC_SDP_BYTES,
  parseP2pDataPacket,
  validateRtcSignalPayload,
} from './webrtcSignaling.ts';

describe('WebRTC Signaling & P2P DataChannel Validation', () => {
  it('accepts valid SDP offer, SDP answer, and ICE candidate payloads', () => {
    const offer = validateRtcSignalPayload({
      kind: 'offer',
      sdp: 'v=0\r\no=- 123456 2 IN IP4 127.0.0.1\r\ns=-\r\n',
    });
    assert.ok(offer && offer.kind === 'offer');

    const answer = validateRtcSignalPayload({
      kind: 'answer',
      sdp: 'v=0\r\no=- 654321 2 IN IP4 127.0.0.1\r\ns=-\r\n',
    });
    assert.ok(answer && answer.kind === 'answer');

    const ice = validateRtcSignalPayload({
      kind: 'ice',
      candidate: 'candidate:1 1 udp 2122260223 192.168.1.5 54321 typ host',
      sdpMid: '0',
      sdpMLineIndex: 0,
    });
    assert.ok(ice && ice.kind === 'ice');
    assert.equal(ice.sdpMid, '0');
    assert.equal(ice.sdpMLineIndex, 0);
  });

  it('rejects malformed, oversized, or unknown signaling payloads', () => {
    assert.equal(validateRtcSignalPayload(null), null);
    assert.equal(validateRtcSignalPayload({ kind: 'bogus', sdp: 'v=0...' }), null);
    assert.equal(
      validateRtcSignalPayload({ kind: 'offer', sdp: 'not-valid-sdp-header-at-all' }),
      null,
    );
    assert.equal(
      validateRtcSignalPayload({
        kind: 'offer',
        sdp: 'v=0\r\n' + 'a'.repeat(MAX_RTC_SDP_BYTES + 10),
      }),
      null,
    );
    assert.equal(
      validateRtcSignalPayload({
        kind: 'ice',
        candidate: 'x'.repeat(MAX_RTC_ICE_BYTES + 10),
        sdpMid: '0',
        sdpMLineIndex: 0,
      }),
      null,
    );
    assert.equal(
      validateRtcSignalPayload({
        kind: 'ice',
        candidate: 'candidate:1',
        sdpMid: '0',
        sdpMLineIndex: 99,
      }),
      null,
    );
  });

  it('parses and validates P2P stroke, clear, and cursor packets while rejecting malicious frames', () => {
    const strokePkt = parseP2pDataPacket(
      JSON.stringify({
        kind: 'stroke',
        stroke: {
          id: 'st_1234',
          color: 'cyan',
          width: 2.6,
          points: [
            [0.1, 0.2],
            [0.4, 0.5],
          ],
        },
      }),
    );
    assert.ok(strokePkt && strokePkt.kind === 'stroke');
    assert.equal(strokePkt.stroke.points.length, 2);

    const cursorPkt = parseP2pDataPacket(
      JSON.stringify({ kind: 'cursor', x: 1.5, y: -0.2, active: true }),
    );
    assert.ok(cursorPkt && cursorPkt.kind === 'cursor');
    assert.equal(cursorPkt.x, 1);
    assert.equal(cursorPkt.y, 0);

    const clearPkt = parseP2pDataPacket(JSON.stringify({ kind: 'clear' }));
    assert.deepEqual(clearPkt, { kind: 'clear' });

    assert.equal(parseP2pDataPacket('not-json'), null);
    assert.equal(parseP2pDataPacket('{"kind":"exec","cmd":"rm"}'), null);
    assert.equal(parseP2pDataPacket('a'.repeat(MAX_P2P_PACKET_BYTES + 5)), null);
  });
});

describe('Blueprint Sketch & Guess (45-Second Pictionary)', () => {
  it('includes 40+ Polytechnic & Bangladesh words including required campus staples', () => {
    assert.ok(PICTIONARY_WORD_BANK.length >= 40);
    const words = new Set(PICTIONARY_WORD_BANK.map((w) => w.word.toLowerCase()));
    for (const required of [
      'multimeter',
      'tong cha',
      'lab report',
      'soldering iron',
      'rickshaw',
      'duet',
      'breadboard',
      'circuit',
      'hostel',
      'helmet',
      'oscilloscope',
      'wi-fi router',
    ]) {
      assert.ok(words.has(required), `Expected Pictionary word bank to contain "${required}"`);
    }
  });

  it('enforces double-blind secrecy: Drawer sees secret word, Guesser sees masked blanks only', () => {
    const now = 1_700_000_000_000;
    const state = createPictionaryGame('sockA', 'sockB', now, () => 0);
    assert.equal(state.endsAt - state.startedAt, PICTIONARY_ROUND_DURATION_MS);

    const drawerView = serializePictionaryForSocket(state, 'sockA');
    const guesserView = serializePictionaryForSocket(state, 'sockB');

    assert.equal(drawerView.role, 'drawer');
    assert.equal(drawerView.secretWord, state.secretWord);

    assert.equal(guesserView.role, 'guesser');
    assert.equal(guesserView.secretWord, null);
    assert.equal(guesserView.maskedWord, buildMaskedPictionaryWord(state.secretWord));
  });

  it('awards higher speed-based points for faster guesses and swaps roles on next round', () => {
    const start = 1_700_000_000_000;
    const fastGame = createPictionaryGame('sockA', 'sockB', start, () => 0);
    const slowGame = createPictionaryGame('sockA', 'sockB', start, () => 0);

    // Drawer cannot submit a guess
    const drawerAttempt = submitPictionaryGuess(fastGame, 'sockA', fastGame.secretWord, start + 2000);
    assert.equal(drawerAttempt.ok, false);

    // Wrong guess does not end round
    const wrongAttempt = submitPictionaryGuess(fastGame, 'sockB', 'wrong guess', start + 3000);
    assert.equal(wrongAttempt.ok, true);
    assert.equal(wrongAttempt.correct, false);
    assert.equal(fastGame.phase, 'drawing');

    // Fast guess (5s elapsed -> 40s remaining) vs slow guess (40s elapsed -> 5s remaining)
    const fastRes = submitPictionaryGuess(
      fastGame,
      'sockB',
      fastGame.secretWord.toUpperCase() + '!!',
      start + 5_000,
    );
    const slowRes = submitPictionaryGuess(
      slowGame,
      'sockB',
      normalizePictionaryWord(slowGame.secretWord),
      start + 40_000,
    );
    assert.equal(fastRes.correct, true);
    assert.equal(slowRes.correct, true);
    assert.equal(fastGame.phase, 'round_over');
    assert.ok(fastGame.lastGuesserPoints > slowGame.lastGuesserPoints);

    // Once round_over, guesser can see the revealed secretWord
    const revealedGuesserView = serializePictionaryForSocket(fastGame, 'sockB');
    assert.equal(revealedGuesserView.secretWord, fastGame.secretWord);
    assert.equal(revealedGuesserView.myScore, fastGame.lastGuesserPoints);

    // Next round auto-swaps Drawer & Guesser and preserves cumulative score
    const nextRound = advancePictionaryRound(fastGame, start + 10_000, () => 0.15);
    assert.equal(nextRound.round, 2);
    assert.equal(nextRound.drawerSocketId, 'sockB');
    assert.equal(nextRound.guesserSocketId, 'sockA');
    assert.notEqual(nextRound.wordId, fastGame.wordId);
    assert.equal(nextRound.scores['sockB'], fastGame.scores['sockB']);
  });

  it('finalizes round cleanly on 45s timeout', () => {
    const state = createPictionaryGame('sockA', 'sockB', 1000, () => 0);
    const timeoutRes = finalizePictionaryTimeout(state);
    assert.equal(timeoutRes.changed, true);
    assert.equal(state.phase, 'round_over');
    assert.equal(state.outcome, 'timeout');
    assert.equal(serializePictionaryForSocket(state, 'sockB').secretWord, state.secretWord);
  });
});

describe('Campus Word Guess (Hangman)', () => {
  it('validates custom 4–12 letter English words and rejects invalid inputs', () => {
    assert.equal(validateHangmanCustomWord('abc').ok, false);
    assert.equal(validateHangmanCustomWord('ABCDEFGHIJKLM').ok, false);
    assert.equal(validateHangmanCustomWord('LAB 123').ok, false);
    const valid = validateHangmanCustomWord('  circuit ', 'Electronics loop');
    assert.equal(valid.ok, true);
    if (valid.ok) {
      assert.equal(valid.word, 'CIRCUIT');
      assert.equal(valid.hint, 'Electronics loop');
    }
    assert.ok(HANGMAN_PRESET_WORDS.length >= 25);
  });

  it('keeps secret word hidden from guesser until win, awards point, and swaps roles on rematch', () => {
    const state = createHangmanGame('setter', 'guesser');
    assert.equal(state.phase, 'choosing');

    // Guesser cannot set the word
    assert.equal(setHangmanWord(state, 'guesser', 'DUET', 'Gazipur', true).ok, false);
    assert.equal(setHangmanWord(state, 'setter', 'DUET', 'Gazipur', true).ok, true);
    assert.equal(state.phase, 'guessing');

    const guesserBefore = serializeHangmanForSocket(state, 'guesser');
    assert.equal(guesserBefore.secretWord, null);
    assert.deepEqual(guesserBefore.displayLetters, [null, null, null, null]);

    const setterBefore = serializeHangmanForSocket(state, 'setter');
    assert.equal(setterBefore.secretWord, 'DUET');

    // Duplicate letter rejected
    assert.equal(applyHangmanLetter(state, 'guesser', 'D').hit, true);
    assert.equal(applyHangmanLetter(state, 'guesser', 'D').ok, false);

    // Complete word
    assert.equal(applyHangmanLetter(state, 'guesser', 'U').hit, true);
    assert.equal(applyHangmanLetter(state, 'guesser', 'E').hit, true);
    const winRes = applyHangmanLetter(state, 'guesser', 'T');
    assert.equal(winRes.finished, true);
    assert.equal(state.phase, 'won');
    assert.equal(state.scores['guesser'], 1);

    const guesserAfter = serializeHangmanForSocket(state, 'guesser');
    assert.equal(guesserAfter.secretWord, 'DUET');
    assert.deepEqual(guesserAfter.displayLetters, ['D', 'U', 'E', 'T']);

    // Rematch swaps Setter & Guesser while retaining cumulative score
    const rematch = advanceHangmanRematch(state);
    assert.equal(rematch.round, 2);
    assert.equal(rematch.setterSocketId, 'guesser');
    assert.equal(rematch.guesserSocketId, 'setter');
    assert.equal(rematch.scores['guesser'], 1);
  });

  it('ends in loss at 6 wrong tries and awards point to setter', () => {
    const state = createHangmanGame('setter', 'guesser');
    setHangmanWord(state, 'setter', 'DUET', '', true);

    const misses = ['A', 'B', 'C', 'F', 'G', 'H'];
    assert.equal(misses.length, HANGMAN_MAX_WRONG);
    for (let i = 0; i < misses.length; i++) {
      const res = applyHangmanLetter(state, 'guesser', misses[i]);
      assert.equal(res.ok, true);
      assert.equal(res.hit, false);
      assert.equal(res.finished, i === misses.length - 1);
    }

    assert.equal(state.phase, 'lost');
    assert.equal(state.scores['setter'], 1);
    const guesserView = serializeHangmanForSocket(state, 'guesser');
    assert.equal(guesserView.wrongCount, HANGMAN_MAX_WRONG);
    assert.equal(guesserView.secretWord, 'DUET');
  });
});
