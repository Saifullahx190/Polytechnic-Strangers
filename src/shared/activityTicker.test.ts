import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ActivityTickerBuffer,
  BASELINE_AMBIENT_ITEMS,
  getRadarMatchStage,
  shortenInstituteForTicker,
} from './activityTicker';
import { ANY_INSTITUTE, OTHER_INSTITUTE } from './institutes';

describe('shortenInstituteForTicker (Zero-PII compact campus labels)', () => {
  it('shortens well-known polytechnics cleanly and drops generic placeholders', () => {
    assert.deepEqual(shortenInstituteForTicker('Dhaka Polytechnic Institute'), {
      en: 'Dhaka Poly',
      bn: 'ঢাকা পলি',
    });
    assert.deepEqual(shortenInstituteForTicker('Chattogram Polytechnic Institute'), {
      en: 'CTG Poly',
      bn: 'চট্টগ্রাম পলি',
    });
    assert.equal(shortenInstituteForTicker(ANY_INSTITUTE), null);
    assert.equal(shortenInstituteForTicker(OTHER_INSTITUTE), null);
    assert.equal(shortenInstituteForTicker('   '), null);
    assert.equal(shortenInstituteForTicker(null), null);

    // Strips control/bidi chars and truncates long custom institute names cleanly
    const custom = shortenInstituteForTicker('Bogura\u202E Model Polytechnic Institute');
    assert.ok(custom);
    assert.equal(custom.en.includes('\u202E'), false);
    assert.ok(custom.en.length <= 22);
  });
});

describe('ActivityTickerBuffer (Bounded Zero-PII Ring Buffer)', () => {
  it('records anonymized milestones without leaking PII, enforces ring capacity, and returns newest-first snapshots', () => {
    const baseTime = 1_750_000_000_000;
    const buffer = new ActivityTickerBuffer({
      capacity: 5,
      ttlMs: 60_000,
      dedupeWindowMs: 4_000,
    });

    const m1 = buffer.recordMatch({
      instituteA: 'Dhaka Polytechnic Institute',
      instituteB: 'Chattogram Polytechnic Institute',
      now: baseTime,
    });
    assert.ok(m1);
    assert.equal(m1.textEn, 'Dhaka Poly & CTG Poly just matched');

    const m2 = buffer.recordVivaLead('CST / Computer', baseTime + 1_000);
    assert.ok(m2);
    assert.equal(m2.textEn, 'CST leads in Viva Duel');

    const m3 = buffer.recordConfessionPosted('lab_pain', baseTime + 2_000);
    assert.ok(m3);
    assert.equal(m3.textEn, 'New Lab Pain confession posted');

    const m4 = buffer.recordBtebResultLookup(4, baseTime + 3_000);
    assert.ok(m4);
    assert.equal(m4.textEn, 'BTEB 4th Sem result checked');
    assert.equal(/\d{6}/.test(m4.textEn), false);

    const m5 = buffer.recordTongActive(baseTime + 4_000);
    assert.ok(m5);

    // 6th item evicts the oldest (m1) because capacity is 5
    const m6 = buffer.recordMatch({
      instituteA: 'Rajshahi Polytechnic Institute',
      instituteB: 'Rajshahi Polytechnic Institute',
      now: baseTime + 5_000,
    });
    assert.ok(m6);
    assert.equal(m6.textEn, 'Rajshahi Poly peers just matched');
    assert.equal(buffer.size(), 5);

    const snap = buffer.getSnapshot(10, baseTime + 5_000);
    assert.equal(snap.length, 5);
    assert.equal(snap[0].id, m6.id);
    assert.equal(snap.some((item) => item.id === m1.id), false);
  });

  it('deduplicates burst identical events inside the dedupe window and prunes expired items after TTL', () => {
    const baseTime = 1_750_000_000_000;
    const buffer = new ActivityTickerBuffer({
      capacity: 10,
      ttlMs: 10_000,
      dedupeWindowMs: 4_000,
    });

    const first = buffer.recordVivaLead('Electrical', baseTime);
    const dup = buffer.recordVivaLead('Electrical', baseTime + 1_500);
    const afterWindow = buffer.recordVivaLead('Electrical', baseTime + 4_500);

    assert.ok(first);
    assert.equal(dup, null);
    assert.ok(afterWindow);
    assert.equal(buffer.size(), 2);

    // Advance past TTL of first item (10s) but not second (14.5s)
    const snapMid = buffer.getSnapshot(10, baseTime + 11_000);
    assert.equal(snapMid.length, 1);
    assert.equal(snapMid[0].id, afterWindow.id);

    // Advance past TTL of all items
    const snapEmpty = buffer.getSnapshot(10, baseTime + 20_000);
    assert.equal(snapEmpty.length, 0);
    assert.ok(BASELINE_AMBIENT_ITEMS.length >= 3);
  });
});

describe('getRadarMatchStage', () => {
  it('advances cleanly across the 3 Blueprint Radar matchmaking stages', () => {
    assert.equal(getRadarMatchStage(0), 0);
    assert.equal(getRadarMatchStage(2), 0);
    assert.equal(getRadarMatchStage(3), 1);
    assert.equal(getRadarMatchStage(5), 1);
    assert.equal(getRadarMatchStage(6), 2);
    assert.equal(getRadarMatchStage(42), 2);
  });
});
