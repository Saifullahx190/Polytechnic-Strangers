import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  BTEB_MAX_BATCH_CHECK_ROLLS,
  BtebResultStore,
  parseBatchRollsInput,
  parseBtebResultSheet,
} from './btebResults.ts';
import { decodeBtebSubjectCode } from './btebSubjectCodes.ts';
import {
  BOOKLIST_DEPARTMENTS,
  BTEB_PROBIDHAN_2022_BOOKLIST,
  filterBtebBooklist,
} from './btebBooklist.ts';
import {
  calculateBtebCgpa,
  calculateTargetCgpaPlan,
  evaluateCareerCompass,
} from './btebToolkit.ts';
import {
  BtebNoticesStore,
  getExamCountdownDays,
  validateBtebNoticeInput,
  validateHttpsNoticeUrl,
} from './btebNotices.ts';
import {
  loadBtebNoticesFromDisk,
  saveBtebNoticesToDisk,
} from '../../server/btebNoticesPersistence.ts';

test('auto-detect multi-sheet lookup finds every matching semester and builds anonymized institute snapshot', () => {
  const store = new BtebResultStore();

  const sem2Sheet = parseBtebResultSheet(`
    50116 - Dhaka Polytechnic Institute
    654321 (3.65)
    654322 (3.80)
    654323 { 25911(T), 28521(P) }
    50117 - Sylhet Polytechnic Institute
    654399 (3.40)
  `);
  const sem4Sheet = parseBtebResultSheet(`
    50116 - Dhaka Polytechnic Institute
    654321 (3.85)
    654322 { 28542(T) }
    654323 (3.55)
    654324 (3.90)
  `);

  store.upsertDataset({
    exam: 'Diploma in Engineering',
    semester: 2,
    regulation: '2022',
    parsed: sem2Sheet,
    now: 1_700_000_000_000,
  });
  store.upsertDataset({
    exam: 'Diploma in Engineering',
    semester: 4,
    regulation: '2022',
    parsed: sem4Sheet,
    now: 1_700_000_100_000,
  });

  const outcome = store.lookupAllSheets('654321');
  assert.equal(outcome.status, 'found');
  if (outcome.status === 'found') {
    assert.equal(outcome.searchedSheetsCount, 2);
    assert.equal(outcome.matches.length, 2);
    // Ordered highest semester first
    assert.equal(outcome.matches[0].dataset.semester, 4);
    assert.equal(outcome.matches[0].entry.gpa, 3.85);
    assert.equal(outcome.matches[1].dataset.semester, 2);
    assert.equal(outcome.matches[1].entry.gpa, 3.65);

    // Zero-PII anonymized institute snapshot (Sem 4 DPI: 3 passed, 1 referred => 75%)
    const snap4 = outcome.matches[0].instituteSnapshot;
    assert.ok(snap4);
    assert.equal(snap4.instituteCode, '50116');
    assert.equal(snap4.instituteName, 'Dhaka Polytechnic Institute');
    assert.equal(snap4.passedCount, 3);
    assert.equal(snap4.referredCount, 1);
    assert.equal(snap4.totalRolls, 4);
    assert.equal(snap4.passRatePct, 75);

    // Sem 2 DPI: 2 passed, 1 referred => 67%
    const snap2 = outcome.matches[1].instituteSnapshot;
    assert.ok(snap2);
    assert.equal(snap2.passRatePct, 67);
    assert.equal(snap2.totalRolls, 3);
  }

  const missing = store.lookupAllSheets('999999');
  assert.equal(missing.status, 'not_found');
  assert.equal(missing.searchedSheetsCount, 2);
});

test('batch squad lookup parses Bengali digits, deduplicates, enforces strict 10-roll cap', () => {
  const raw =
    '৬৫৪৩২১, 654322 654323\n654321 654324 654325 654326 654327 654328 654329 654330 654331 654332';
  const parsed = parseBatchRollsInput(raw);
  assert.equal(parsed.length, BTEB_MAX_BATCH_CHECK_ROLLS);
  assert.equal(parsed[0], '654321');
  assert.equal(new Set(parsed).size, 10);

  const store = new BtebResultStore();
  store.upsertDataset({
    exam: 'Diploma in Engineering',
    semester: 4,
    regulation: '2022',
    parsed: parseBtebResultSheet(`
      50116 - Dhaka Polytechnic Institute
      654321 (3.85)
      654322 { 25911(T), 28542(T,P) }
    `),
  });

  const batchAuto = store.lookupBatchRolls([
    '654321',
    '654322',
    '777777',
    'invalid',
  ]);
  assert.equal(batchAuto.mode, 'auto');
  assert.equal(batchAuto.results.length, 3);
  assert.equal(batchAuto.results[0].status, 'PASSED');
  assert.equal(batchAuto.results[0].entry?.gpa, 3.85);
  assert.equal(batchAuto.results[1].status, 'REFERRED');
  assert.deepEqual(batchAuto.results[1].entry?.referredSubjects, [
    '25911(T)',
    '28542(T,P)',
  ]);
  assert.equal(batchAuto.results[2].status, 'NOT_FOUND');

  // Filtered mode when sheet does not exist returns NOT_FOUND gracefully
  const batchFilteredMiss = store.lookupBatchRolls(['654321'], {
    exam: 'Diploma in Engineering',
    semester: 6,
    regulation: '2022',
  });
  assert.equal(batchFilteredMiss.mode, 'filtered');
  assert.equal(batchFilteredMiss.searchedSheetsCount, 0);
  assert.equal(batchFilteredMiss.results[0].status, 'NOT_FOUND');
});

test('referred subject code decoder resolves Probidhan 2022 & 2016 codes in O(1)', () => {
  const math1 = decodeBtebSubjectCode('25911(T)');
  assert.ok(math1);
  assert.equal(math1.nameEn, 'Mathematics-I');
  assert.equal(math1.regulation, '2022');

  const python = decodeBtebSubjectCode('28521(T,P)');
  assert.ok(python);
  assert.equal(python.nameEn, 'Python Programming');

  const java2016 = decodeBtebSubjectCode('66651(T)');
  assert.ok(java2016);
  assert.equal(java2016.nameEn, 'Programming in Java');
  assert.equal(java2016.regulation, '2016');

  assert.equal(decodeBtebSubjectCode('99999(T)'), null);
  assert.equal(decodeBtebSubjectCode(''), null);
});

test('Probidhan 2022 Booklist directory covers all 8 departments and filters accurately', () => {
  assert.equal(BOOKLIST_DEPARTMENTS.length, 8);
  assert.ok(BTEB_PROBIDHAN_2022_BOOKLIST.length >= 150);

  // Filter by department + semester
  const cstSem2 = filterBtebBooklist({
    department: 'cst',
    semester: 2,
    query: '',
  });
  assert.ok(cstSem2.some((b) => b.code === '28521' && b.titleEn === 'Python Programming'));
  assert.ok(cstSem2.every((b) => b.department === 'cst' && b.semester === 2));

  // Instant code search across all departments deduplicates shared common codes
  const mathMatches = filterBtebBooklist({
    department: 'all',
    semester: 'all',
    query: '25911',
  });
  assert.equal(mathMatches.length, 1);
  assert.equal(mathMatches[0].titleEn, 'Mathematics-I');

  // Bangla search query works
  const banglaMatches = filterBtebBooklist({
    department: 'all',
    semester: 'all',
    query: 'পাইথন',
  });
  assert.ok(banglaMatches.length >= 2);
});

test('Target CGPA Simulator classifies Achievable, Stretch, and Exceeds 4.00 for Probidhan 2022 & 2016', () => {
  // Probidhan 2022: 5/5/10/10/20/20/20/10%. First 5 semesters completed = 50% weight.
  // Suppose first 5 semesters are all 3.40 -> earned = 1.70, remaining = 50%.
  const sum2022 = calculateBtebCgpa('2022', [
    '3.40',
    '3.40',
    '3.40',
    '3.40',
    '3.40',
    '',
    '',
    '',
  ]);
  assert.equal(sum2022.completedWeightPct, 50);

  // Target 3.50 -> needs (3.50 - 1.70)/0.50 = 3.60 -> achievable
  const planAchievable = calculateTargetCgpaPlan(sum2022, '3.50');
  assert.equal(planAchievable.status, 'achievable');
  assert.equal(planAchievable.difficulty, 'achievable');
  assert.equal(planAchievable.requiredAvgGpa?.toFixed(2), '3.60');

  // Target 3.60 -> needs (3.60 - 1.70)/0.50 = 3.80 -> stretch (>= 3.70)
  const planStretch = calculateTargetCgpaPlan(sum2022, '3.60');
  assert.equal(planStretch.status, 'achievable');
  assert.equal(planStretch.difficulty, 'stretch');
  assert.equal(planStretch.requiredAvgGpa?.toFixed(2), '3.80');

  // Target 3.80 -> needs (3.80 - 1.70)/0.50 = 4.20 -> exceeds_max (> 4.00), maxPossible = 3.70
  const planExceeds = calculateTargetCgpaPlan(sum2022, '3.80');
  assert.equal(planExceeds.status, 'impossible');
  assert.equal(planExceeds.difficulty, 'exceeds_max');
  assert.equal(planExceeds.maxPossibleFinalCgpa.toFixed(2), '3.70');

  // Probidhan 2016: 5/5/5/10/15/20/25/15%. First 4 semesters = 25% weight.
  const sum2016 = calculateBtebCgpa('2016', [
    '3.00',
    '3.00',
    '3.00',
    '3.00',
    '',
    '',
    '',
    '',
  ]);
  assert.equal(sum2016.completedWeightPct, 25);
  // Earned = 0.75, remaining = 75%. Target 3.60 -> needs (3.60 - 0.75)/0.75 = 3.80 -> stretch
  const plan2016 = calculateTargetCgpaPlan(sum2016, '3.60');
  assert.equal(plan2016.status, 'achievable');
  assert.equal(plan2016.difficulty, 'stretch');
  assert.equal(plan2016.requiredAvgGpa?.toFixed(2), '3.80');
});

test('Career Readiness Compass evaluates DUET, Govt SAE, and Tech Industry tracks deterministically', () => {
  const duetRes = evaluateCareerCompass({
    q1_goal: 'bsc_duet',
    q2_math_physics: 'strong',
    q3_cgpa: 'high',
    q4_hours: 'heavy',
    q5_portfolio: 'not_yet',
    q6_timeline: 'two_years',
  });
  assert.equal(duetRes.recommendedTrack, 'duet');
  assert.equal(duetRes.answeredCount, 6);
  assert.ok(duetRes.readinessPct >= 80);
  assert.equal(duetRes.milestones.length, 5);

  const techRes = evaluateCareerCompass({
    q1_goal: 'software_field',
    q2_math_physics: 'practical',
    q3_cgpa: 'recover',
    q4_hours: 'steady',
    q5_portfolio: 'yes_built',
    q6_timeline: 'immediate',
  });
  assert.equal(techRes.recommendedTrack, 'tech_industry');

  const govtRes = evaluateCareerCompass({
    q1_goal: 'sub_asst',
    q2_math_physics: 'moderate',
    q3_cgpa: 'mid',
    q4_hours: 'heavy',
    q5_portfolio: 'not_yet',
    q6_timeline: 'one_year',
  });
  assert.equal(govtRes.recommendedTrack, 'govt_job');
});

test('fail-closed BTEB Notice URL validation blocks unsafe schemes & private hosts and persists atomically', () => {
  // Reject unsafe schemes & internal hosts
  assert.equal(validateHttpsNoticeUrl('http://bteb.gov.bd').ok, false);
  assert.equal(validateHttpsNoticeUrl('javascript:alert(1)').ok, false);
  assert.equal(validateHttpsNoticeUrl('data:text/html,hi').ok, false);
  assert.equal(validateHttpsNoticeUrl('https://localhost/admin').ok, false);
  assert.equal(validateHttpsNoticeUrl('https://127.0.0.1/secret').ok, false);
  assert.equal(validateHttpsNoticeUrl('https://user:pass@bteb.gov.bd').ok, false);

  // Accept valid official HTTPS URL
  const goodUrl = validateHttpsNoticeUrl('https://bteb.gov.bd/site/view/notices');
  assert.equal(goodUrl.ok, true);

  // Validate full payload
  const badPayload = validateBtebNoticeInput({
    title: 'Diploma Exam 2026',
    category: 'exam_routine',
    examDate: '2026-07-15',
    officialUrl: 'http://insecure.example.com',
  });
  assert.equal(badPayload.ok, false);

  const goodPayload = validateBtebNoticeInput({
    title: 'Diploma in Engineering 4th Sem Exam Routine 2026',
    category: 'exam_routine',
    examDate: '2026-07-15',
    meta: 'Probidhan 2022',
    officialUrl: 'https://bteb.gov.bd/site/view/notices',
  });
  assert.equal(goodPayload.ok, true);

  // BST countdown math (2026-07-10 20:00 UTC == 2026-07-11 02:00 BST -> 4 days until 2026-07-15)
  const sampleNowUtc = Date.UTC(2026, 6, 10, 20, 0, 0);
  assert.equal(getExamCountdownDays('2026-07-15', sampleNowUtc), 4);
  assert.equal(getExamCountdownDays('2026-07-11', sampleNowUtc), 0);

  // Atomic disk persistence round-trip in isolated temp directory
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-bteb-notices-'));
  try {
    const storeA = new BtebNoticesStore();
    if (goodPayload.ok) {
      storeA.add(goodPayload.data, 1_750_000_000_000);
    }
    const saved = saveBtebNoticesToDisk(storeA, tmpDir);
    assert.equal(saved, true);

    const storeB = new BtebNoticesStore();
    const loadedCount = loadBtebNoticesFromDisk(storeB, tmpDir);
    assert.equal(loadedCount, 1);
    const items = storeB.list();
    assert.equal(items.length, 1);
    assert.equal(items[0].title, 'Diploma in Engineering 4th Sem Exam Routine 2026');
    assert.equal(items[0].officialUrl, 'https://bteb.gov.bd/site/view/notices');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
