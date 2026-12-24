import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BTEB_GRADE_SCALE,
  buildSubjectRowsFromBooklist,
  calculateSubjectWiseSemesterGpa,
  clampSubjectCredits,
  gpaToBtebLetter,
  letterToBtebGrade,
  marksToBtebGrade,
  type SubjectGpaRowInput,
} from './btebSubjectGpa.ts';
import {
  LATEST_RESULTS_FAQS,
  LATEST_RESULTS_PUBLISH_GUIDE_STEPS,
  buildLatestResultsFeed,
} from './latestResultsFeed.ts';
import { resolveCommunityLinks } from './sponsor.ts';
import {
  buildSitemapXml,
  getSeoPathForToolkitTab,
  isKnownAppRoute,
  resolveSeoRouteMeta,
  resolveToolkitTabFromPath,
} from './seoRoutes.ts';
import { isToolkitLocation } from './btebToolkit.ts';
import type { BtebDatasetSummary } from './btebResults.ts';

test('Official BTEB 4.00 grading scale maps every boundary percentage accurately', () => {
  assert.equal(BTEB_GRADE_SCALE.length, 10);

  const expectedCases: Array<[number, string, number, boolean]> = [
    [100, 'A+', 4.0, false],
    [80, 'A+', 4.0, false],
    [79.9, 'A', 3.75, false],
    [75, 'A', 3.75, false],
    [74, 'A-', 3.5, false],
    [70, 'A-', 3.5, false],
    [65, 'B+', 3.25, false],
    [60, 'B', 3.0, false],
    [55, 'B-', 2.75, false],
    [50, 'C+', 2.5, false],
    [45, 'C', 2.25, false],
    [44, 'D', 2.0, false],
    [40, 'D', 2.0, false],
    [39.9, 'F', 0.0, true],
    [39, 'F', 0.0, true],
    [0, 'F', 0.0, true],
  ];

  for (const [marks, letter, point, isFail] of expectedCases) {
    const entry = marksToBtebGrade(marks);
    assert.equal(entry.letter, letter, `marks=${marks}`);
    assert.equal(entry.point, point, `marks=${marks}`);
    assert.equal(entry.isFail, isFail, `marks=${marks}`);
  }

  assert.equal(letterToBtebGrade('A+').point, 4.0);
  assert.equal(letterToBtebGrade('F').isFail, true);
  assert.equal(gpaToBtebLetter(3.82), 'A');
  assert.equal(gpaToBtebLetter(4.0), 'A+');
  assert.equal(gpaToBtebLetter(1.99), 'F');
  assert.equal(clampSubjectCredits(0), 1);
  assert.equal(clampSubjectCredits(9), 4);
  assert.equal(clampSubjectCredits(3), 3);
});

test('Credit-weighted Semester GPA computes exact Σ(GP×Credit)/ΣCredit and flags <40% Referred subjects', () => {
  // Passed case: (4.00*4 + 3.50*3 + 3.00*2 + 3.75*1) / (4+3+2+1) = (16 + 10.5 + 6 + 3.75)/10 = 3.625 -> 3.63
  const passedRows: SubjectGpaRowInput[] = [
    {
      id: 's1',
      code: '28541',
      name: 'Java Programming',
      credits: 4,
      inputMode: 'marks',
      marksInput: '84',
      letterGrade: 'A+',
    },
    {
      id: 's2',
      code: '28542',
      name: 'Data Structure & Algorithm',
      credits: 3,
      inputMode: 'marks',
      marksInput: '72',
      letterGrade: 'A-',
    },
    {
      id: 's3',
      code: '28543',
      name: 'Computer Peripherals',
      credits: 2,
      inputMode: 'grade',
      marksInput: '',
      letterGrade: 'B',
    },
    {
      id: 's4',
      code: '25841',
      name: 'Business Communication',
      credits: 1,
      inputMode: 'marks',
      marksInput: '৭৭', // Bengali digits supported too
      letterGrade: 'A',
    },
  ];

  const passSummary = calculateSubjectWiseSemesterGpa(passedRows);
  assert.equal(passSummary.status, 'PASSED');
  assert.equal(passSummary.totalCredits, 10);
  assert.equal(passSummary.scoredCredits, 10);
  assert.equal(passSummary.weightedPoints, 36.25);
  assert.equal(passSummary.gpa, 3.63);
  assert.equal(passSummary.displayLetter, 'A-');
  assert.equal(passSummary.referredCount, 0);
  assert.equal(passSummary.passedCount, 4);

  // Referred (<40%) case: marks=35 flags REFERRED status and lists subject
  const referredRows: SubjectGpaRowInput[] = [
    ...passedRows.slice(0, 2),
    {
      id: 's-ref',
      code: '25911',
      name: 'Mathematics-1',
      credits: 4,
      inputMode: 'marks',
      marksInput: '35',
      letterGrade: 'F',
    },
  ];

  const refSummary = calculateSubjectWiseSemesterGpa(referredRows);
  assert.equal(refSummary.status, 'REFERRED');
  assert.equal(refSummary.referredCount, 1);
  assert.equal(refSummary.referredSubjects.length, 1);
  assert.equal(refSummary.referredSubjects[0].code, '25911');
  assert.equal(refSummary.displayLetter, 'F');

  // Booklist 1-tap Auto-Fill returns real Probidhan 2022 subjects with valid credits
  const autoFilled = buildSubjectRowsFromBooklist('cst', 4, 'marks');
  assert.ok(autoFilled.length >= 3);
  for (const row of autoFilled) {
    assert.ok(row.credits >= 1 && row.credits <= 4);
    assert.ok(row.name.length > 0);
  }
});

test('Latest Published BTEB Results Feed sorts newest-first, computes exact passRatePct, and strips any non-allowlisted PII fields', () => {
  const dirtyDatasets = [
    {
      id: 'older-sheet',
      exam: 'Diploma in Engineering',
      semester: 4,
      regulation: '2022',
      sheetVariant: 'regular',
      examYear: '2025',
      publishedDate: '2025-11-10',
      title: '4th Semester Regular 2025',
      uploadedAt: 1700000000000,
      totalRolls: 200,
      passedCount: 150,
      referredCount: 50,
      instituteCount: 45,
      // Simulated leaked/extra PII fields that MUST be stripped:
      studentName: 'Should Never Leak',
      roll: '654321',
      phone: '01700000000',
      entries: { '654321': { status: 'PASSED' } },
    },
    {
      id: 'newest-irregular',
      exam: 'Diploma in Engineering',
      semester: 8,
      regulation: '2022',
      sheetVariant: 'irregular',
      examYear: '2026',
      publishedDate: '2026-03-22',
      title: '8th Semester Irregular 2026',
      uploadedAt: 1750000000000,
      totalRolls: 1000,
      passedCount: 842,
      referredCount: 158,
      instituteCount: 120,
    },
    {
      id: 'same-date-newer-upload',
      exam: 'Diploma in Textile Engineering',
      semester: 6,
      regulation: '2016',
      sheetVariant: 're-result',
      examYear: '2026',
      publishedDate: '2026-03-22',
      title: '6th Semester Re-Result 2026',
      uploadedAt: 1760000000000,
      totalRolls: 0,
      passedCount: 0,
      referredCount: 0,
      instituteCount: 10,
    },
  ] as unknown as BtebDatasetSummary[];

  const feed = buildLatestResultsFeed(dirtyDatasets);
  assert.equal(feed.length, 3);
  assert.equal(feed[0].id, 'same-date-newer-upload');
  assert.equal(feed[0].passRatePct, 0);
  assert.equal(feed[0].variantLabel, 'Re-Result');

  assert.equal(feed[1].id, 'newest-irregular');
  assert.equal(feed[1].passRatePct, 84.2);
  assert.equal(feed[1].variantLabel, 'Irregular');

  assert.equal(feed[2].id, 'older-sheet');
  assert.equal(feed[2].passRatePct, 75);
  assert.equal(feed[2].variantLabel, 'Regular');

  // Strict zero-PII check: none of the injected PII keys survive in feed items
  const serialized = JSON.stringify(feed);
  assert.ok(!serialized.includes('Should Never Leak'));
  assert.ok(!serialized.includes('01700000000'));
  assert.ok(!serialized.includes('654321'));
  assert.equal('entries' in (feed[2] as unknown as Record<string, unknown>), false);

  assert.ok(LATEST_RESULTS_PUBLISH_GUIDE_STEPS.length >= 3);
  assert.ok(LATEST_RESULTS_FAQS.length >= 3);
});

test('Optional community links enforce strict public https:// URLs and reject unsafe/local URLs', () => {
  assert.equal(resolveCommunityLinks({}), null);
  assert.equal(
    resolveCommunityLinks({
      facebookUrl: 'http://facebook.com/polytechnicstrangers',
      telegramUrl: 'javascript:alert(1)',
    }),
    null,
  );
  assert.equal(
    resolveCommunityLinks({
      facebookUrl: 'https://localhost:3000/fb',
      telegramUrl: 'https://192.168.1.5/tg',
    }),
    null,
  );
  assert.equal(
    resolveCommunityLinks({
      facebookUrl: 'https://user:pass@facebook.com/group',
      telegramUrl: 'https://127.0.0.1/tg',
    }),
    null,
  );

  const valid = resolveCommunityLinks({
    facebookUrl: 'https://www.facebook.com/polytechnicstrangers',
    telegramUrl: 'https://t.me/polytechnicstrangers',
  });
  assert.ok(valid);
  assert.equal(
    valid.facebookUrl,
    'https://www.facebook.com/polytechnicstrangers',
  );
  assert.equal(valid.telegramUrl, 'https://t.me/polytechnicstrangers');
});

test('/gpa-calculator and /latest-results are wired into SSR SEO meta, WebApplication+FAQPage JSON-LD, toolkit routing, and /sitemap.xml', () => {
  assert.equal(resolveToolkitTabFromPath('/gpa-calculator'), 'gpa');
  assert.equal(resolveToolkitTabFromPath('/latest-results'), 'latest-results');
  assert.equal(getSeoPathForToolkitTab('gpa'), '/gpa-calculator');
  assert.equal(getSeoPathForToolkitTab('latest-results'), '/latest-results');
  assert.equal(isToolkitLocation('/gpa-calculator', '', ''), true);
  assert.equal(isToolkitLocation('/latest-results', '', ''), true);
  assert.equal(isKnownAppRoute('/gpa-calculator'), true);
  assert.equal(isKnownAppRoute('/latest-results'), true);

  for (const path of ['/gpa-calculator', '/latest-results'] as const) {
    const meta = resolveSeoRouteMeta(path, 'https://polytechnicstrangers.bd');
    assert.equal(meta.httpStatus, 200, path);
    assert.equal(meta.robotsContent, 'index, follow', path);
    assert.equal(
      meta.canonicalUrl,
      `https://polytechnicstrangers.bd${path}`,
      path,
    );
    const graph = meta.jsonLdObject['@graph'] as Array<Record<string, unknown>>;
    assert.ok(
      graph.some((node) => node['@type'] === 'WebApplication'),
      `${path} WebApplication JSON-LD`,
    );
    assert.ok(
      graph.some((node) => node['@type'] === 'FAQPage'),
      `${path} FAQPage JSON-LD`,
    );
    assert.ok(
      graph.some((node) => node['@type'] === 'BreadcrumbList'),
      `${path} BreadcrumbList JSON-LD`,
    );
  }

  const sitemap = buildSitemapXml('https://polytechnicstrangers.bd');
  assert.ok(
    sitemap.includes('<loc>https://polytechnicstrangers.bd/gpa-calculator</loc>'),
  );
  assert.ok(
    sitemap.includes('<loc>https://polytechnicstrangers.bd/latest-results</loc>'),
  );
});
