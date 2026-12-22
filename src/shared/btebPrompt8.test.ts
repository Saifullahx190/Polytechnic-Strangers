import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BtebResultStore,
  buildBtebDatasetId,
  isValidBtebRoll,
  normalizeBtebRollInput,
  parseBtebResultSheet,
} from './btebResults.ts';
import {
  calculateBtebAttendance,
  calculateExactAge,
  generateSemesterFortune,
  pickRandomExcuse,
} from './btebUtilities.ts';

describe('BTEB Result Sheet Parser & Store', () => {
  it('parses standard BTEB passed, referred, and CSV entries cleanly', () => {
    const sampleSheet = `
      BANGLADESH TECHNICAL EDUCATION BOARD — 4TH SEMESTER RESULT
      654321 (3.75)   654322(4.00)
      654323 {66651(T), 65921(P)}
      654324, 3.42
      654325, REFERRED, 66652(T); 65931(T)
      12345 (3.90)
      654326 (4.75)
    `;

    const parsed = parseBtebResultSheet(sampleSheet);
    assert.equal(parsed.totalRolls, 5);
    assert.equal(parsed.passedCount, 3);
    assert.equal(parsed.referredCount, 2);
    assert.equal(parsed.truncated, false);

    assert.deepEqual(parsed.entries['654321'], {
      roll: '654321',
      status: 'PASSED',
      gpa: 3.75,
      referredSubjects: [],
    });
    assert.deepEqual(parsed.entries['654322'], {
      roll: '654322',
      status: 'PASSED',
      gpa: 4,
      referredSubjects: [],
    });
    assert.deepEqual(parsed.entries['654323'], {
      roll: '654323',
      status: 'REFERRED',
      gpa: null,
      referredSubjects: ['66651(T)', '65921(P)'],
    });
    assert.deepEqual(parsed.entries['654324'], {
      roll: '654324',
      status: 'PASSED',
      gpa: 3.42,
      referredSubjects: [],
    });
    assert.deepEqual(parsed.entries['654325'], {
      roll: '654325',
      status: 'REFERRED',
      gpa: null,
      referredSubjects: ['66652(T)', '65931(T)'],
    });
    // Invalid 5-digit roll and out-of-range 4.75 GPA must be ignored
    assert.equal(parsed.entries['12345'], undefined);
    assert.equal(parsed.entries['654326'], undefined);
  });

  it('enforces bounded maxEntries cap and prevents prototype pollution', () => {
    const raw = '100001 (3.50) 100002 (3.60) 100003 (3.70)';
    const parsed = parseBtebResultSheet(raw, 2);
    assert.equal(parsed.totalRolls, 2);
    assert.equal(parsed.truncated, true);
    assert.equal(Object.getPrototypeOf(parsed.entries), null);
  });

  it('normalizes Bengali digit roll input and validates 6-digit rolls', () => {
    assert.equal(normalizeBtebRollInput('৬৫৪৩২১'), '654321');
    assert.equal(normalizeBtebRollInput('roll: 65-43-2199'), '654321');
    assert.equal(isValidBtebRoll('654321'), true);
    assert.equal(isValidBtebRoll('65432'), false);
    assert.equal(isValidBtebRoll('65432a'), false);
  });

  it('supports lookup, serialization round-trip, and deletion in BtebResultStore', () => {
    const store = new BtebResultStore();
    const emptyRes = store.lookupResult({
      roll: '654321',
      exam: 'Diploma in Engineering',
      semester: 4,
      regulation: '2022',
    });
    assert.equal(emptyRes.status, 'sheet_not_uploaded');

    const parsed = parseBtebResultSheet(
      '654321 (3.85) 654322 {66651(T), 65921(T)}',
    );
    const summary = store.upsertDataset({
      exam: 'Diploma in Engineering',
      semester: 4,
      regulation: '2022',
      title: 'Test Sheet 2026',
      parsed,
      now: 1700000000000,
    });
    assert.equal(
      summary.id,
      buildBtebDatasetId('Diploma in Engineering', 4, '2022'),
    );

    const foundPass = store.lookupResult({
      roll: '654321',
      exam: 'Diploma in Engineering',
      semester: 4,
      regulation: '2022',
    });
    assert.equal(foundPass.status, 'found');
    if (foundPass.status === 'found') {
      assert.equal(foundPass.entry.gpa, 3.85);
    }

    const notInSheet = store.lookupResult({
      roll: '999999',
      exam: 'Diploma in Engineering',
      semester: 4,
      regulation: '2022',
    });
    assert.equal(notInSheet.status, 'not_in_sheet');

    // Hydrate into fresh store
    const payload = JSON.parse(JSON.stringify(store.toSerializablePayload()));
    const restored = new BtebResultStore();
    restored.hydrateFromJson(payload);
    const restoredLookup = restored.lookupResult({
      roll: '654322',
      exam: 'Diploma in Engineering',
      semester: 4,
      regulation: '2022',
    });
    assert.equal(restoredLookup.status, 'found');
    if (restoredLookup.status === 'found') {
      assert.equal(restoredLookup.entry.status, 'REFERRED');
      assert.deepEqual(restoredLookup.entry.referredSubjects, [
        '66651(T)',
        '65921(T)',
      ]);
    }

    assert.equal(restored.deleteDataset(summary.id), true);
    assert.equal(restored.listDatasetSummaries().length, 0);
  });
});

describe('Smart Age Calculator', () => {
  it('computes exact years, months, days, total days, and next birthday countdown', () => {
    const res = calculateExactAge('2004-08-15', '2026-03-01');
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.years, 21);
      assert.equal(res.months, 6);
      assert.equal(res.days, 14);
      assert.equal(res.isBirthdayToday, false);
      assert.equal(res.nextBirthdayDays, 167);
      assert.ok(res.totalDays > 7800);
    }
  });

  it('handles birthday today and leap-year Feb 29 dates accurately', () => {
    const bdayToday = calculateExactAge('2004-02-29', '2025-02-28');
    assert.equal(bdayToday.ok, true);
    if (bdayToday.ok) {
      assert.equal(bdayToday.isBirthdayToday, true);
      assert.equal(bdayToday.nextBirthdayDays, 0);
    }
  });

  it('rejects invalid calendar dates and future DOBs', () => {
    const badFeb = calculateExactAge('2005-02-30', '2026-03-01');
    assert.equal(badFeb.ok, false);
    if (!badFeb.ok) assert.equal(badFeb.errorCode, 'invalid_dob');

    const futureDob = calculateExactAge('2027-01-01', '2026-03-01');
    assert.equal(futureDob.ok, false);
    if (!futureDob.ok) assert.equal(futureDob.errorCode, 'dob_after_target');
  });
});

describe('BTEB 75% Attendance Calculator', () => {
  it('calculates exact consecutive classes needed when below 75%', () => {
    // 28 / 40 = 70% -> need 8 consecutive classes -> 36 / 48 = 75%
    const res = calculateBtebAttendance(40, 28);
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.percentage, 70);
      assert.equal(res.status, 'warning');
      assert.equal(res.neededConsecutive, 8);
      assert.equal(res.safeToSkip, 0);
    }
  });

  it('calculates exact classes safe to skip when at or above 75%', () => {
    // 36 / 40 = 90% -> can skip 8 classes -> 36 / 48 = 75%
    const res = calculateBtebAttendance(40, 36);
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.percentage, 90);
      assert.equal(res.status, 'safe');
      assert.equal(res.neededConsecutive, 0);
      assert.equal(res.safeToSkip, 8);
    }

    // Exact 75% boundary: 30 / 40 -> safe, 0 safeToSkip
    const exact = calculateBtebAttendance(40, 30);
    assert.equal(exact.ok, true);
    if (exact.ok) {
      assert.equal(exact.status, 'safe');
      assert.equal(exact.safeToSkip, 0);
      assert.equal(exact.neededConsecutive, 0);
    }
  });

  it('validates invalid attendance bounds', () => {
    const over = calculateBtebAttendance(30, 35);
    assert.equal(over.ok, false);
    if (!over.ok) assert.equal(over.errorCode, 'attended_exceeds_total');

    const zeroTotal = calculateBtebAttendance(0, 0);
    assert.equal(zeroTotal.ok, false);
    if (!zeroTotal.ok) assert.equal(zeroTotal.errorCode, 'invalid_total');
  });
});

describe('Semester Vibe Fortune & Late-Class Excuse Generator', () => {
  it('generates deterministic Bangla & English fortunes with bounded engineering meters', () => {
    const f1 = generateSemesterFortune('CST / Computer', 4, 0);
    const f2 = generateSemesterFortune('CST / Computer', 4, 0);
    assert.deepEqual(f1, f2);
    assert.ok(f1.fortuneBn.length > 10);
    assert.ok(f1.fortuneEn.length > 10);
    assert.ok(f1.chaTolerance >= 50 && f1.chaTolerance <= 100);
    assert.ok(f1.lastNightPower >= 50 && f1.lastNightPower <= 100);
    assert.ok(f1.vivaLuck >= 50 && f1.vivaLuck <= 100);
  });

  it('avoids repeating the immediate previous excuse', () => {
    const first = pickRandomExcuse();
    const second = pickRandomExcuse(first.id);
    assert.notEqual(second.id, first.id);
    assert.ok(second.textBn.length > 10);
    assert.ok(second.textEn.length > 10);
  });
});
