import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BLUEPRINT_COMMANDS,
  canEnterMatchmaking,
  evaluateChatMatchedEvent,
  filterBlueprintCommands,
  formatLatencyMs,
  fuzzyScoreCommand,
  getEngineLatencyTier,
} from './blueprintOs.js';

describe('Blueprint OS Command Palette fuzzy search', () => {
  it('returns all commands in canonical order when query is empty or whitespace', () => {
    const all = filterBlueprintCommands(BLUEPRINT_COMMANDS, '   ');
    assert.equal(all.length, BLUEPRINT_COMMANDS.length);
    assert.equal(all[0].id, 'start-adda');
  });

  it('matches English, Bangla, and engineering aliases accurately', () => {
    const duetMatches = filterBlueprintCommands(BLUEPRINT_COMMANDS, 'duet');
    assert.ok(duetMatches.length > 0);
    assert.equal(duetMatches[0].id, 'study-duet');

    const banglaCode = filterBlueprintCommands(BLUEPRINT_COMMANDS, 'কোডপ্যাড');
    assert.ok(banglaCode.length > 0);
    assert.equal(banglaCode[0].id, 'codepad-lab');

    const logicGate = filterBlueprintCommands(BLUEPRINT_COMMANDS, 'xor');
    assert.ok(logicGate.length > 0);
    assert.equal(logicGate[0].id, 'logic-lab');

    const btebResult = filterBlueprintCommands(BLUEPRINT_COMMANDS, 'roll');
    assert.ok(btebResult.length > 0);
    assert.equal(btebResult[0].id, 'bteb-result');

    const cgpa = filterBlueprintCommands(BLUEPRINT_COMMANDS, 'probidhan');
    assert.ok(cgpa.length > 0);
    assert.equal(cgpa[0].id, 'cgpa-calc');
  });

  it('supports subsequence fuzzy matching and ranks prefix matches higher', () => {
    const cpdMatches = filterBlueprintCommands(BLUEPRINT_COMMANDS, 'cpd');
    assert.ok(cpdMatches.some((item) => item.id === 'codepad-lab'));

    const exact = BLUEPRINT_COMMANDS.find((c) => c.id === 'tong-adda')!;
    const exactScore = fuzzyScoreCommand('tong', exact);
    const subseqScore = fuzzyScoreCommand('tga', exact);
    assert.ok(exactScore > subseqScore);
    assert.ok(subseqScore > 0);
  });

  it('returns empty list for completely unmatched tokens', () => {
    assert.deepEqual(filterBlueprintCommands(BLUEPRINT_COMMANDS, 'zzzzzz9999'), []);
  });
});

describe('Matchmaking & chat:matched race-condition guards', () => {
  it('blocks rapid double-tap Start Chat when already matching', () => {
    assert.equal(canEnterMatchmaking('landing'), true);
    assert.equal(canEnterMatchmaking('chat'), true);
    assert.equal(canEnterMatchmaking('matching'), false);
  });

  it('ignores duplicate chat:matched events for the same active roomId', () => {
    const decision = evaluateChatMatchedEvent({
      currentScreen: 'chat',
      activeRoomId: 'room-42',
      incomingRoomId: 'room-42',
      isDirectChat: false,
    });
    assert.equal(decision, 'ignore_duplicate');
  });

  it('rejects stale non-direct chat:matched events after the student cancelled to landing', () => {
    const decision = evaluateChatMatchedEvent({
      currentScreen: 'landing',
      activeRoomId: null,
      incomingRoomId: 'room-99',
      isDirectChat: false,
    });
    assert.equal(decision, 'reject_stale');
  });

  it('accepts direct friend chat invites even from landing or toolkit screens', () => {
    const decision = evaluateChatMatchedEvent({
      currentScreen: 'landing',
      activeRoomId: null,
      incomingRoomId: 'direct-room-7',
      isDirectChat: true,
    });
    assert.equal(decision, 'accept');
  });

  it('accepts normal matchmaking transitions and Next-stranger room transitions', () => {
    assert.equal(
      evaluateChatMatchedEvent({
        currentScreen: 'matching',
        activeRoomId: null,
        incomingRoomId: 'room-101',
      }),
      'accept',
    );
    assert.equal(
      evaluateChatMatchedEvent({
        currentScreen: 'chat',
        activeRoomId: 'room-101',
        incomingRoomId: 'room-102',
      }),
      'accept',
    );
  });
});

describe('Blueprint OS engine latency formatting & tiers', () => {
  it('classifies optimal, steady, high, and offline latency tiers accurately', () => {
    assert.equal(getEngineLatencyTier(24, true), 'optimal');
    assert.equal(getEngineLatencyTier(140, true), 'steady');
    assert.equal(getEngineLatencyTier(320, true), 'high');
    assert.equal(getEngineLatencyTier(24, false), 'offline');
    assert.equal(getEngineLatencyTier(null, true), 'offline');
  });

  it('formats live ms values cleanly and shows em-dash when disconnected', () => {
    assert.equal(formatLatencyMs(28.4, true), '28ms');
    assert.equal(formatLatencyMs(0.2, true), '1ms');
    assert.equal(formatLatencyMs(45, false), '—');
    assert.equal(formatLatencyMs(null, true), '—');
  });
});
