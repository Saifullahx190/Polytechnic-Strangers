import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Matchmaker,
  arePreferencesCompatible,
  computeSharedInterests,
} from './matchmaker';
import { ANY_INSTITUTE, INSTITUTE_DIVISIONS, OTHER_INSTITUTE } from './institutes';
import type { MatchPreferences } from './constants';

const basePrefs: MatchPreferences = {
  matchMode: 'any',
  institute: ANY_INSTITUTE,
  department: 'Any Department',
  shift: 'Any',
  interests: [],
};

test('matches two users in Any Polytechnic mode', () => {
  const mm = new Matchmaker();
  const r1 = mm.enqueue('sock-a', { ...basePrefs }, 1000);
  assert.equal(r1.matched, false);
  assert.equal(mm.size(), 1);

  const r2 = mm.enqueue('sock-b', { ...basePrefs }, 2000);
  assert.equal(r2.matched, true);
  assert.equal(mm.size(), 0);
  if (r2.matched) {
    assert.equal(r2.entryA.socketId, 'sock-a');
    assert.equal(r2.entryB.socketId, 'sock-b');
    assert.equal(r2.infoForA.isFallbackMatch, false);
  }
});

test('enforces Same Department strictly when selected with a specific department', () => {
  const mm = new Matchmaker();
  mm.enqueue(
    'civil-student',
    { ...basePrefs, matchMode: 'same_department', department: 'Civil' },
    1000,
  );

  const cstAttempt = mm.enqueue(
    'cst-student',
    { ...basePrefs, matchMode: 'any', department: 'CST / Computer' },
    2000,
  );
  assert.equal(cstAttempt.matched, false);
  assert.equal(mm.size(), 2);

  const secondCivil = mm.enqueue(
    'civil-student-2',
    { ...basePrefs, matchMode: 'any', department: 'Civil' },
    3000,
  );
  assert.equal(secondCivil.matched, true);
  if (secondCivil.matched) {
    assert.equal(secondCivil.entryA.socketId, 'civil-student');
    assert.equal(secondCivil.infoForA.matchedDepartment, 'Civil');
    assert.equal(secondCivil.infoForB.matchedDepartment, 'Civil');
    assert.equal(secondCivil.infoForA.isFallbackMatch, false);
  }
  assert.equal(mm.size(), 1);
});

test('enforces Same Institute initially and falls back cleanly after 5s timeout', () => {
  const mm = new Matchmaker();
  const r1 = mm.enqueue(
    'dhaka-student',
    {
      ...basePrefs,
      matchMode: 'same_institute',
      institute: 'Dhaka Polytechnic Institute',
    },
    1000,
  );
  assert.equal(r1.matched, false);

  const r2 = mm.enqueue(
    'sylhet-student',
    {
      ...basePrefs,
      matchMode: 'any',
      institute: 'Sylhet Polytechnic Institute',
    },
    2000,
  );
  assert.equal(r2.matched, false);
  assert.equal(mm.size(), 2);

  // Trigger 5-second fallback for dhaka-student
  const fallback = mm.tryMatchWithFallback('dhaka-student', 6000);
  assert.equal(fallback.matched, true);
  if (fallback.matched) {
    const dhakaInfo =
      fallback.entryA.socketId === 'dhaka-student'
        ? fallback.infoForA
        : fallback.infoForB;
    const sylhetInfo =
      fallback.entryA.socketId === 'sylhet-student'
        ? fallback.infoForA
        : fallback.infoForB;

    assert.equal(dhakaInfo.isFallbackMatch, true);
    assert.ok(dhakaInfo.fallbackNote?.includes('5s'));
    assert.equal(dhakaInfo.strangerInstitute, 'Sylhet Polytechnic Institute');
    assert.equal(sylhetInfo.isFallbackMatch, false);
  }
});

test('matches two students from the same institute immediately', () => {
  const mm = new Matchmaker();
  mm.enqueue(
    'dpi-1',
    {
      ...basePrefs,
      matchMode: 'same_institute',
      institute: 'Dhaka Polytechnic Institute',
    },
    1000,
  );
  const res = mm.enqueue(
    'dpi-2',
    {
      ...basePrefs,
      matchMode: 'same_institute',
      institute: 'Dhaka Polytechnic Institute',
    },
    1500,
  );
  assert.equal(res.matched, true);
  if (res.matched) {
    assert.equal(res.infoForA.matchedInstitute, 'Dhaka Polytechnic Institute');
    assert.equal(res.infoForB.matchedInstitute, 'Dhaka Polytechnic Institute');
    assert.equal(res.infoForA.isFallbackMatch, false);
  }
});

test('respects shift preference compatibility', () => {
  assert.equal(
    arePreferencesCompatible(
      { ...basePrefs, shift: '1st Shift' },
      { ...basePrefs, shift: '2nd Shift' },
    ),
    false,
  );
  assert.equal(
    arePreferencesCompatible(
      { ...basePrefs, shift: '1st Shift' },
      { ...basePrefs, shift: 'Any' },
    ),
    true,
  );
  assert.equal(
    arePreferencesCompatible(
      { ...basePrefs, shift: '2nd Shift' },
      { ...basePrefs, shift: '2nd Shift' },
    ),
    true,
  );
});

test('prioritizes candidate with more shared interests', () => {
  const mm = new Matchmaker();
  const r1 = mm.enqueue(
    'waiter-no-overlap',
    {
      matchMode: 'same_department',
      institute: ANY_INSTITUTE,
      department: 'CST / Computer',
      shift: '1st Shift',
      interests: ['Cricket', 'Movies'],
    },
    1000,
  );
  const r2 = mm.enqueue(
    'waiter-coding-adda',
    {
      matchMode: 'same_department',
      institute: ANY_INSTITUTE,
      department: 'CST / Computer',
      shift: '2nd Shift',
      interests: ['Coding', 'Adda', 'Robotics'],
    },
    2000,
  );
  assert.equal(r1.matched, false);
  assert.equal(r2.matched, false);
  assert.equal(mm.size(), 2);

  const incoming = mm.enqueue(
    'incoming-coder',
    {
      matchMode: 'same_department',
      institute: ANY_INSTITUTE,
      department: 'CST / Computer',
      shift: 'Any',
      interests: ['Coding', 'Adda'],
    },
    3000,
  );
  assert.equal(incoming.matched, true);
  if (incoming.matched) {
    assert.equal(incoming.entryA.socketId, 'waiter-coding-adda');
    assert.deepEqual(incoming.infoForB.sharedInterests, ['Coding', 'Adda']);
  }
});

test('contains all 8 Bangladesh divisions and 110+ Govt & Private institutes including Private/Other', () => {
  assert.equal(INSTITUTE_DIVISIONS.length, 8);
  const totalInstitutes = INSTITUTE_DIVISIONS.reduce(
    (sum, g) => sum + g.institutes.length,
    0,
  );
  assert.ok(totalInstitutes >= 110);
  assert.equal(OTHER_INSTITUTE, 'Private / Other Polytechnic Institute');
});

test('computes shared interests accurately', () => {
  assert.deepEqual(
    computeSharedInterests(['Coding', 'Cricket', 'Memes'], ['Memes', 'Coding']),
    ['Coding', 'Memes'],
  );
});

test('never matches the same userToken with itself', () => {
  const mm = new Matchmaker();
  const r1 = mm.enqueue('sock-tab-1', { ...basePrefs }, 1000, 'ps_sameuser123');
  assert.equal(r1.matched, false);

  const r2 = mm.enqueue('sock-tab-2', { ...basePrefs }, 2000, 'ps_sameuser123');
  assert.equal(r2.matched, false);
  assert.equal(mm.size(), 2);

  const fallback = mm.tryMatchWithFallback('sock-tab-1', 7000);
  assert.equal(fallback.matched, false);
  assert.equal(mm.size(), 2);
});

test('prevents blocked pairs from re-matching in both normal and fallback queues', () => {
  const mm = new Matchmaker();
  const blockedKey = (a: string, b: string) => [a, b].sort().join('::');
  const blockedSet = new Set<string>([blockedKey('ps_alice123', 'ps_bob12345')]);
  const isBlocked = (a: string, b: string) => blockedSet.has(blockedKey(a, b));

  const r1 = mm.enqueue('sock-a', { ...basePrefs }, 1000, 'ps_alice123', isBlocked);
  assert.equal(r1.matched, false);

  const r2 = mm.enqueue('sock-b', { ...basePrefs }, 2000, 'ps_bob12345', isBlocked);
  assert.equal(r2.matched, false);
  assert.equal(mm.size(), 2);

  const fallback = mm.tryMatchWithFallback('sock-a', 7000, isBlocked);
  assert.equal(fallback.matched, false);

  const r3 = mm.enqueue('sock-c', { ...basePrefs }, 8000, 'ps_carol123', isBlocked);
  assert.equal(r3.matched, true);
  if (r3.matched) {
    assert.equal(r3.entryA.userToken, 'ps_alice123');
    assert.equal(r3.entryB.userToken, 'ps_carol123');
  }
});

test('pruneStale removes disconnected and expired queue entries', () => {
  const mm = new Matchmaker();
  mm.enqueue(
    'sock-dead',
    { ...basePrefs, matchMode: 'same_department', department: 'Civil' },
    1000,
    'ps_dead_user',
  );
  mm.enqueue(
    'sock-expired',
    { ...basePrefs, matchMode: 'same_department', department: 'Electrical' },
    1000,
    'ps_old_user',
  );
  mm.enqueue(
    'sock-fresh',
    { ...basePrefs, matchMode: 'same_department', department: 'CST / Computer' },
    100_000,
    'ps_fresh_user',
  );
  assert.equal(mm.size(), 3);

  const removed = mm.pruneStale(
    (id) => id !== 'sock-dead',
    100_000,
    50_000,
  );
  assert.equal(removed, 2);
  assert.equal(mm.size(), 1);
  assert.equal(mm.has('sock-fresh'), true);
});

