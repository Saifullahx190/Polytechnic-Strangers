import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROBIDHAN_WEIGHTS,
  calculateBtebCgpa,
  calculateTargetCgpaPlan,
  getBtebLetterGrade,
  isToolkitLocation,
  parseGpaInput,
  validateFlexCodename,
} from './btebToolkit';

test('Official BTEB Probidhan 2022 and 2016 weights each sum to exactly 100%', () => {
  const sum2022 = PROBIDHAN_WEIGHTS['2022'].reduce((acc, w) => acc + w, 0);
  const sum2016 = PROBIDHAN_WEIGHTS['2016'].reduce((acc, w) => acc + w, 0);
  assert.equal(sum2022, 100);
  assert.equal(sum2016, 100);
  assert.deepEqual(PROBIDHAN_WEIGHTS['2022'], [5, 5, 10, 10, 20, 20, 20, 10]);
  assert.deepEqual(PROBIDHAN_WEIGHTS['2016'], [5, 5, 5, 10, 15, 20, 25, 15]);
});

test('Probidhan 2022 full 8-semester CGPA calculation matches exact weighted formula', () => {
  // 5%*3.20 + 5%*3.40 + 10%*3.50 + 10%*3.60 + 20%*3.70 + 20%*3.80 + 20%*3.90 + 10%*4.00
  // = 0.16 + 0.17 + 0.35 + 0.36 + 0.74 + 0.76 + 0.78 + 0.40 = 3.72
  const res = calculateBtebCgpa('2022', [
    '3.20',
    '3.40',
    '3.50',
    '3.60',
    '3.70',
    '3.80',
    '3.90',
    '4.00',
  ]);
  assert.equal(res.completedCount, 8);
  assert.equal(res.completedWeightPct, 100);
  assert.equal(res.remainingWeightPct, 0);
  assert.ok(res.currentCgpa !== null);
  assert.ok(Math.abs(res.currentCgpa - 3.72) < 0.0001);
  assert.ok(Math.abs(res.projectedTotal - 3.72) < 0.0001);
  assert.equal(res.grade.letter, 'A-');
});

test('Probidhan 2016 full 8-semester CGPA calculation matches exact weighted formula', () => {
  // 5%*3.00 + 5%*3.20 + 5%*3.40 + 10%*3.50 + 15%*3.60 + 20%*3.80 + 25%*3.90 + 15%*4.00
  // = 0.15 + 0.16 + 0.17 + 0.35 + 0.54 + 0.76 + 0.975 + 0.60 = 3.705
  const res = calculateBtebCgpa('2016', [
    '3.00',
    '3.20',
    '3.40',
    '3.50',
    '3.60',
    '3.80',
    '3.90',
    '4.00',
  ]);
  assert.equal(res.completedCount, 8);
  assert.ok(res.currentCgpa !== null);
  assert.ok(Math.abs(res.currentCgpa - 3.705) < 0.0001);
  assert.equal(res.grade.letter, 'A-');
});

test('Partial-semester calculation normalizes cumulative CGPA by completed weight and computes projected total', () => {
  // Probidhan 2022 Semesters 1–4: weights 5, 5, 10, 10 => 30% completed
  // Weighted sum = 3.50*0.05 + 3.60*0.05 + 3.75*0.10 + 3.80*0.10 = 0.175 + 0.18 + 0.375 + 0.38 = 1.11
  // Normalized CGPA = 1.11 / 0.30 = 3.70
  const res = calculateBtebCgpa('2022', [
    '3.50',
    '3.60',
    '3.75',
    '3.80',
    '',
    '',
    '',
    '',
  ]);
  assert.equal(res.completedCount, 4);
  assert.equal(res.completedWeightPct, 30);
  assert.equal(res.remainingWeightPct, 70);
  assert.ok(res.currentCgpa !== null);
  assert.ok(Math.abs(res.currentCgpa - 3.7) < 0.0001);
  assert.ok(Math.abs(res.projectedTotal - 1.11) < 0.0001);
  assert.equal(res.grade.letter, 'A-');
});

test('Target CGPA Planner accurately distinguishes achievable, impossible (>4.00), already achieved, and completed states', () => {
  // Probidhan 2022: Sem 1–4 completed => projectedTotal = 1.11, remainingWeightPct = 70%
  const partial = calculateBtebCgpa('2022', [
    '3.50',
    '3.60',
    '3.75',
    '3.80',
    '',
    '',
    '',
    '',
  ]);

  // Target 3.80 => needed = 3.80 - 1.11 = 2.69 across 0.70 => 3.842857...
  const achievable = calculateTargetCgpaPlan(partial, '3.80');
  assert.equal(achievable.status, 'achievable');
  assert.ok(achievable.requiredAvgGpa !== null);
  assert.ok(Math.abs(achievable.requiredAvgGpa - 2.69 / 0.7) < 0.0001);

  // Target 3.95 => needed = 3.95 - 1.11 = 2.84 across 0.70 => 4.057... (impossible > 4.00)
  const impossible = calculateTargetCgpaPlan(partial, '3.95');
  assert.equal(impossible.status, 'impossible');
  assert.ok((impossible.requiredAvgGpa ?? 0) > 4.0);
  assert.ok(Math.abs(impossible.maxPossibleFinalCgpa - 3.91) < 0.0001);

  // Target 1.00 => already secured by 1.11 earned weighted sum
  const secured = calculateTargetCgpaPlan(partial, '1.00');
  assert.equal(secured.status, 'already_achieved');
  assert.equal(secured.requiredAvgGpa, 0);

  // Invalid target (>4.00)
  const invalidTarget = calculateTargetCgpaPlan(partial, '4.50');
  assert.equal(invalidTarget.status, 'invalid_target');

  // All 8 semesters completed
  const done = calculateBtebCgpa('2022', [
    '3.5',
    '3.5',
    '3.5',
    '3.5',
    '3.5',
    '3.5',
    '3.5',
    '3.5',
  ]);
  assert.equal(calculateTargetCgpaPlan(done, '3.80').status, 'all_completed');
});

test('GPA input validation enforces strict 0.00–4.00 bounds and supports Bengali digits', () => {
  assert.equal(parseGpaInput('').status, 'empty');
  assert.deepEqual(parseGpaInput('4.00'), { status: 'valid', value: 4 });
  assert.deepEqual(parseGpaInput('0.00'), { status: 'valid', value: 0 });
  assert.deepEqual(parseGpaInput('৩.৭৫'), { status: 'valid', value: 3.75 });
  assert.equal(parseGpaInput('4.01').status, 'invalid');
  assert.equal(parseGpaInput('-1.5').status, 'invalid');
  assert.equal(parseGpaInput('abc').status, 'invalid');
  assert.equal(getBtebLetterGrade(4.0).letter, 'A+');
  assert.equal(getBtebLetterGrade(3.75).letter, 'A');
  assert.equal(getBtebLetterGrade(2.0).letter, 'D');
  assert.equal(getBtebLetterGrade(1.75).letter, 'F');
});

test('validateFlexCodename allows clean codenames and blocks phone numbers, links, @handles, and slurs', () => {
  assert.equal(validateFlexCodename('Engineer #404').ok, true);
  assert.equal(validateFlexCodename('সিএসটি হ্যাকার ৯৯').ok, true);
  assert.equal(validateFlexCodename('01712345678').ok, false);
  assert.equal(validateFlexCodename('Call 018-9988-7766').ok, false);
  assert.equal(validateFlexCodename('@myinsta_bd').ok, false);
  assert.equal(validateFlexCodename('fb.com/myprofile').ok, false);
  assert.equal(validateFlexCodename('s.e.x chat').ok, false);
  assert.equal(validateFlexCodename('madarchod').ok, false);
  assert.equal(validateFlexCodename('x').ok, false);
});

test('isToolkitLocation detects /toolkit, ?view=toolkit, and #toolkit bookmark URLs', () => {
  assert.equal(isToolkitLocation('/toolkit', '', ''), true);
  assert.equal(isToolkitLocation('/toolkit/', '', ''), true);
  assert.equal(isToolkitLocation('/', '?view=toolkit', ''), true);
  assert.equal(isToolkitLocation('/', '', '#toolkit'), true);
  assert.equal(isToolkitLocation('/', '?inst=dpi', ''), false);
  assert.equal(isToolkitLocation('/admin', '', ''), false);
});
