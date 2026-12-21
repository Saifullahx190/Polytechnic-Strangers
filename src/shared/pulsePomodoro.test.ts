import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BANGLADESH_DIVISIONS,
  computeDivisionPulse,
  resolveInstituteDivision,
  sanitizeDivisionPreference,
} from './divisions.ts';
import {
  POMODORO_BREAK_MS,
  POMODORO_FOCUS_MS,
  computePomodoroProgress,
  createPomodoroFocus,
  formatPomodoroClock,
  serializePomodoroForSocket,
  transitionPomodoroToBreak,
} from './pomodoro.ts';
import {
  MAX_ACTIVE_BURST_PARTICLES,
  REACTION_BURST_EMOJIS,
  appendCappedParticles,
  createReactionBurstParticles,
  isValidBurstEmoji,
  mapStampIdToBurstEmoji,
} from './reactionBursts.ts';
import { DEFAULT_PREFERENCES } from './constants.ts';
import { Matchmaker } from './matchmaker.ts';
import { sanitizePreferences } from './validation.ts';

test('BANGLADESH_DIVISIONS defines all 8 divisions with blueprint geometry and campus counts', () => {
  assert.equal(BANGLADESH_DIVISIONS.length, 8);
  const ids = new Set(BANGLADESH_DIVISIONS.map((d) => d.id));
  for (const expected of [
    'dhaka',
    'chattogram',
    'rajshahi',
    'khulna',
    'sylhet',
    'barishal',
    'rangpur',
    'mymensingh',
  ]) {
    assert.ok(ids.has(expected as typeof BANGLADESH_DIVISIONS[number]['id']), `Missing ${expected}`);
  }
  for (const div of BANGLADESH_DIVISIONS) {
    assert.ok(div.svgPath.startsWith('M '), `Invalid SVG path for ${div.id}`);
    assert.ok(div.nameEn.length > 0 && div.nameBn.length > 0);
    assert.ok(div.directoryCampusCount > 0, `Directory count should be > 0 for ${div.id}`);
  }
});

test('resolveInstituteDivision maps listed Govt/Private and custom campuses accurately', () => {
  assert.equal(resolveInstituteDivision('Dhaka Polytechnic Institute'), 'dhaka');
  assert.equal(resolveInstituteDivision('Daffodil Polytechnic Institute'), 'dhaka');
  assert.equal(resolveInstituteDivision('Chattogram Polytechnic Institute'), 'chattogram');
  assert.equal(resolveInstituteDivision('Sylhet Polytechnic Institute'), 'sylhet');
  assert.equal(resolveInstituteDivision('Infra Polytechnic Institute'), 'barishal');
  assert.equal(resolveInstituteDivision('Mangrove Institute of Science & Technology'), 'khulna');
  assert.equal(resolveInstituteDivision('Mirpur Ideal Technical Institute'), 'dhaka');
  assert.equal(resolveInstituteDivision('Cumilla Modern Polytechnic'), 'chattogram');
  assert.equal(resolveInstituteDivision('Any Polytechnic'), null);
});

test('computeDivisionPulse aggregates anonymized counts and normalized intensities across 8 divisions', () => {
  const pulse = computeDivisionPulse([
    { institute: 'Dhaka Polytechnic Institute', division: 'any' },
    { institute: 'Daffodil Polytechnic Institute', division: 'any' },
    { institute: 'Dhaka Polytechnic Institute', division: 'any' },
    { institute: 'Any Polytechnic', division: 'chattogram' },
    { institute: 'Any Polytechnic', division: 'any' },
  ]);

  assert.equal(pulse.length, 8);
  const dhaka = pulse.find((p) => p.id === 'dhaka')!;
  const ctg = pulse.find((p) => p.id === 'chattogram')!;
  const sylhet = pulse.find((p) => p.id === 'sylhet')!;

  assert.equal(dhaka.onlineCount, 3);
  assert.equal(dhaka.activeCampusCount, 2);
  assert.equal(dhaka.intensity, 1);

  assert.equal(ctg.onlineCount, 1);
  assert.equal(ctg.activeCampusCount, 0);
  assert.ok(ctg.intensity > 0 && ctg.intensity < 1);

  assert.equal(sylhet.onlineCount, 0);
  assert.equal(sylhet.intensity, 0);
});

test('regional division matchmaking pairs same-division peers first and falls back cleanly', () => {
  const mm = new Matchmaker();

  // Peer A wants Chattogram division
  const res1 = mm.enqueue('sockA', {
    ...DEFAULT_PREFERENCES,
    division: 'chattogram',
  }, 1000, 'tokA');
  assert.equal(res1.matched, false);

  // Peer B is from Dhaka (should not match strictly before fallback)
  const res2 = mm.enqueue('sockB', {
    ...DEFAULT_PREFERENCES,
    institute: 'Dhaka Polytechnic Institute',
  }, 1100, 'tokB');
  assert.equal(res2.matched, false);

  // Peer C is from Chattogram Polytechnic Institute -> immediate exact regional match with Peer A!
  const res3 = mm.enqueue('sockC', {
    ...DEFAULT_PREFERENCES,
    institute: 'Chattogram Polytechnic Institute',
  }, 1200, 'tokC');
  assert.equal(res3.matched, true);
  if (res3.matched) {
    assert.equal(res3.entryA.socketId, 'sockA');
    assert.equal(res3.entryB.socketId, 'sockC');
    assert.equal(res3.infoForA.matchedDivision, 'chattogram');
    assert.equal(res3.infoForA.isFallbackMatch, false);
  }

  // Fallback check: Peer D wants Sylhet, only Peer B (Dhaka) is waiting -> fallback matches cleanly
  const res4 = mm.enqueue('sockD', {
    ...DEFAULT_PREFERENCES,
    division: 'sylhet',
  }, 2000, 'tokD');
  assert.equal(res4.matched, false);

  const fallback = mm.tryMatchWithFallback('sockD', 7500);
  assert.equal(fallback.matched, true);
  if (fallback.matched) {
    assert.equal(fallback.infoForB.isFallbackMatch, true);
    assert.ok(fallback.infoForB.fallbackNote?.includes('Sylhet'));
  }
});

test('sanitizePreferences preserves valid division and rejects invalid values', () => {
  assert.equal(sanitizeDivisionPreference('Rajshahi Division'), 'rajshahi');
  assert.equal(sanitizeDivisionPreference('invalid_div'), 'any');
  const prefs = sanitizePreferences({ division: 'khulna' });
  assert.equal(prefs.division, 'khulna');
  const badPrefs = sanitizePreferences({ division: 'mars' });
  assert.equal(badPrefs.division, 'any');
});

test('Pomodoro state machine transitions 25m focus -> 5m break and formats MM:SS clock', () => {
  const start = 1_700_000_000_000;
  const focus = createPomodoroFocus('sockA', 1, start);
  assert.equal(focus.phase, 'focus');
  assert.equal(focus.cycle, 1);
  assert.equal(focus.durationMs, POMODORO_FOCUS_MS);
  assert.equal(focus.endsAt, start + POMODORO_FOCUS_MS);

  const viewA = serializePomodoroForSocket(focus, 'sockA', start + 1000)!;
  const viewB = serializePomodoroForSocket(focus, 'sockB', start + 1000)!;
  assert.equal(viewA.startedBy, 'you');
  assert.equal(viewB.startedBy, 'stranger');

  const brk = transitionPomodoroToBreak(focus, focus.endsAt);
  assert.equal(brk.phase, 'break');
  assert.equal(brk.cycle, 1);
  assert.equal(brk.durationMs, POMODORO_BREAK_MS);

  assert.equal(formatPomodoroClock(25 * 60 * 1000), '25:00');
  assert.equal(formatPomodoroClock(61_000), '01:01');
  assert.equal(formatPomodoroClock(0), '00:00');
  assert.equal(computePomodoroProgress(12.5 * 60_000, 25 * 60_000), 0.5);
});

test('Reaction bursts validate emojis and strictly enforce MAX_ACTIVE_BURST_PARTICLES cap', () => {
  for (const e of REACTION_BURST_EMOJIS) {
    assert.equal(isValidBurstEmoji(e), true);
  }
  assert.equal(isValidBurstEmoji('💣'), false);
  assert.equal(isValidBurstEmoji(123), false);
  assert.equal(mapStampIdToBurstEmoji('tong_tea_break'), '☕');
  assert.equal(mapStampIdToBurstEmoji('duet_mission'), '🎓');

  let active = createReactionBurstParticles('🔥', 6, 1000, 7);
  assert.equal(active.length, 6);
  for (let i = 0; i < 10; i++) {
    const next = createReactionBurstParticles('⚡', 5, 1100 + i * 50, i + 1);
    active = appendCappedParticles(active, next, MAX_ACTIVE_BURST_PARTICLES);
  }
  assert.equal(active.length, MAX_ACTIVE_BURST_PARTICLES);
});
