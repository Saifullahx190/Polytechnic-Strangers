import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TONG_KICK_COOLDOWN_MS,
  TONG_MAX_SEATS,
  TONG_SEAT_STYLES,
  TONG_TOPICS,
  TONG_VOTE_KICK_THRESHOLD,
  TongAddaManager,
  computeTongMessageGroupPosition,
  isValidTongTopic,
  type TongChatMessage,
} from './tongAdda';

test('TONG_TOPICS contains 5 polytechnic-native topics and 4 distinct seat styles', () => {
  assert.equal(TONG_TOPICS.length, 5);
  assert.equal(TONG_MAX_SEATS, 4);
  assert.equal(Object.keys(TONG_SEAT_STYLES).length, 4);
  assert.equal(isValidTongTopic('general'), true);
  assert.equal(isValidTongTopic('cst_coding'), true);
  assert.equal(isValidTongTopic('unknown_topic'), false);
});

test('TongAddaManager auto-fills up to 4 seats, creates new table on 5th student, and deletes empty tables', () => {
  const manager = new TongAddaManager();
  const t0 = 1_700_000_000_000;

  const r1 = manager.joinTable({
    socketId: 's1',
    cooldownKey: '10.0.0.1',
    topic: 'general',
    department: 'Computer Science & Technology (CST)',
    institute: 'Dhaka Polytechnic Institute',
    now: t0,
  });
  assert.equal(r1.ok, true);
  if (!r1.ok) return;
  assert.equal(r1.mySeat, 1);
  assert.equal(manager.activeTableCount(), 1);

  const r2 = manager.joinTable({
    socketId: 's2',
    cooldownKey: '10.0.0.2',
    topic: 'general',
    department: 'Electrical Technology (EEE)',
    institute: 'Chattogram Polytechnic Institute',
    now: t0 + 100,
  });
  const r3 = manager.joinTable({
    socketId: 's3',
    cooldownKey: '10.0.0.3',
    topic: 'general',
    department: 'Civil Technology',
    institute: 'Rajshahi Polytechnic Institute',
    now: t0 + 200,
  });
  const r4 = manager.joinTable({
    socketId: 's4',
    cooldownKey: '10.0.0.4',
    topic: 'general',
    department: 'Mechanical Technology',
    institute: 'Khulna Polytechnic Institute',
    now: t0 + 300,
  });

  assert.equal(r2.ok && r2.tableId === r1.tableId && r2.mySeat === 2, true);
  assert.equal(r3.ok && r3.tableId === r1.tableId && r3.mySeat === 3, true);
  assert.equal(r4.ok && r4.tableId === r1.tableId && r4.mySeat === 4, true);
  assert.equal(manager.activeTableCount(), 1);
  assert.equal(manager.activeMemberCount(), 4);

  // 5th student overflows into a fresh table automatically
  const r5 = manager.joinTable({
    socketId: 's5',
    cooldownKey: '10.0.0.5',
    topic: 'general',
    department: 'Computer Science & Technology (CST)',
    institute: 'Sylhet Polytechnic Institute',
    now: t0 + 400,
  });
  assert.equal(r5.ok, true);
  if (!r5.ok) return;
  assert.notEqual(r5.tableId, r1.tableId);
  assert.equal(r5.mySeat, 1);
  assert.equal(manager.activeTableCount(), 2);

  // Topic counts reflect all 5 active students
  const counts = manager.getTopicCounts();
  assert.equal(counts.totalActive, 5);
  assert.equal(counts.byTopic.general, 5);
  assert.equal(counts.byTopic.cst_coding, 0);

  // Removing the lone student deletes their empty table immediately
  const leave5 = manager.leaveTable('s5');
  assert.equal(leave5?.deleted, true);
  assert.equal(manager.activeTableCount(), 1);
  assert.equal(manager.activeMemberCount(), 4);
});

test('TongAddaManager democratic Vote Kick requires 2 distinct voters and applies a 5-minute cooldown', () => {
  const manager = new TongAddaManager();
  const t0 = 1_700_000_000_000;

  manager.joinTable({
    socketId: 's1',
    cooldownKey: '10.1.0.1',
    topic: 'cst_coding',
    department: 'Computer Science & Technology (CST)',
    institute: 'Dhaka Polytechnic Institute',
    now: t0,
  });
  manager.joinTable({
    socketId: 's2',
    cooldownKey: '10.1.0.2',
    topic: 'cst_coding',
    department: 'Computer Science & Technology (CST)',
    institute: 'Dhaka Polytechnic Institute',
    now: t0 + 10,
  });
  manager.joinTable({
    socketId: 's3',
    cooldownKey: '10.1.0.3',
    topic: 'cst_coding',
    department: 'Computer Science & Technology (CST)',
    institute: 'Dhaka Polytechnic Institute',
    now: t0 + 20,
  });

  // Self-kick is rejected
  const selfVote = manager.castVoteKick({
    voterSocketId: 's2',
    targetSeat: 2,
    now: t0 + 30,
  });
  assert.equal(selfVote.ok, false);

  // First vote from Seat 1 against Seat 2 -> 1/2 (not kicked yet)
  const vote1 = manager.castVoteKick({
    voterSocketId: 's1',
    targetSeat: 2,
    now: t0 + 40,
  });
  assert.equal(vote1.ok, true);
  if (!vote1.ok) return;
  assert.equal(vote1.kicked, false);
  assert.equal(vote1.voteCount, 1);
  assert.equal(TONG_VOTE_KICK_THRESHOLD, 2);

  // Duplicate vote from Seat 1 does NOT double-count
  const dupVote = manager.castVoteKick({
    voterSocketId: 's1',
    targetSeat: 2,
    now: t0 + 50,
  });
  assert.equal(dupVote.ok, true);
  if (!dupVote.ok) return;
  assert.equal(dupVote.kicked, false);
  assert.equal(dupVote.voteCount, 1);

  // Second distinct vote from Seat 3 -> immediate kick + 5-minute cooldown
  const vote2 = manager.castVoteKick({
    voterSocketId: 's3',
    targetSeat: 2,
    now: t0 + 60,
  });
  assert.equal(vote2.ok, true);
  if (!vote2.ok) return;
  assert.equal(vote2.kicked, true);
  assert.equal(vote2.kickedSocketId, 's2');
  assert.equal(vote2.cooldownUntil, t0 + 60 + TONG_KICK_COOLDOWN_MS);
  assert.equal(manager.getMemberContext('s2'), null);

  // Rejoining during cooldown is blocked (even with a new socket on the same IP)
  const blockedRejoin = manager.joinTable({
    socketId: 's2-new',
    cooldownKey: '10.1.0.2',
    topic: 'general',
    department: 'Computer Science & Technology (CST)',
    institute: 'Dhaka Polytechnic Institute',
    now: t0 + 60_000,
  });
  assert.equal(blockedRejoin.ok, false);
  if (!blockedRejoin.ok) {
    assert.ok((blockedRejoin.cooldownRemainingMs ?? 0) > 0);
  }

  // After 5-minute cooldown expires, student can join cleanly again
  const allowedRejoin = manager.joinTable({
    socketId: 's2-after',
    cooldownKey: '10.1.0.2',
    topic: 'general',
    department: 'Computer Science & Technology (CST)',
    institute: 'Dhaka Polytechnic Institute',
    now: t0 + 60 + TONG_KICK_COOLDOWN_MS + 1_000,
  });
  assert.equal(allowedRejoin.ok, true);
});

test('TongAddaManager excludeTableId switches student cleanly away from their current table', () => {
  const manager = new TongAddaManager();
  const t0 = 1_700_000_000_000;

  const first = manager.joinTable({
    socketId: 'a',
    cooldownKey: '10.2.0.1',
    topic: 'gaming_chill',
    department: 'Computer Science & Technology (CST)',
    institute: 'Any Polytechnic',
    now: t0,
  });
  assert.equal(first.ok, true);
  if (!first.ok) return;

  const switched = manager.joinTable({
    socketId: 'a',
    cooldownKey: '10.2.0.1',
    topic: 'gaming_chill',
    department: 'Computer Science & Technology (CST)',
    institute: 'Any Polytechnic',
    excludeTableId: first.tableId,
    now: t0 + 100,
  });
  assert.equal(switched.ok, true);
  if (!switched.ok) return;
  assert.notEqual(switched.tableId, first.tableId);
  assert.equal(manager.activeTableCount(), 1);
});

test('computeTongMessageGroupPosition groups consecutive messages from the same seat within 3 minutes', () => {
  const base = 1_700_000_000_000;
  const msgs: TongChatMessage[] = [
    {
      id: 'm1',
      seat: 1,
      isYou: true,
      text: 'Hello',
      timestamp: base,
    },
    {
      id: 'm2',
      seat: 1,
      isYou: true,
      text: 'Anyone from DPI?',
      timestamp: base + 15_000,
    },
    {
      id: 'm3',
      seat: 2,
      isYou: false,
      text: 'Yes bro!',
      timestamp: base + 30_000,
    },
    {
      id: 'm4',
      seat: 0,
      isYou: false,
      isSystem: true,
      text: 'Seat 3 joined',
      timestamp: base + 40_000,
    },
  ];

  assert.equal(computeTongMessageGroupPosition(msgs, 0), 'first');
  assert.equal(computeTongMessageGroupPosition(msgs, 1), 'last');
  assert.equal(computeTongMessageGroupPosition(msgs, 2), 'single');
  assert.equal(computeTongMessageGroupPosition(msgs, 3), 'single');
});
