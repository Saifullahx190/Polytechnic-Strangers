import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEDICATED_TOOLKIT_ROUTE_PATHS,
  SEO_ROUTES,
  buildSitemapXml,
  getSeoPathForToolkitTab,
  injectRouteSeoIntoHtml,
  resolveSeoRouteMeta,
  resolveToolkitTabFromPath,
  serializeSafeJsonLd,
} from './seoRoutes.ts';
import { isToolkitLocation } from './btebToolkit.ts';
import {
  BTEB_MAX_INSTITUTE_PAGE_SIZE,
  BtebResultStore,
  parseBtebResultSheet,
} from './btebResults.ts';
import {
  MAX_CUSTOM_ROUTINE_ENTRIES,
  buildPresetRoutineFromBooklist,
  calculateBtebFormFillupFee,
  sanitizeCustomRoutineEntries,
  sortRoutineEntriesChronologically,
} from './btebAcademicTools.ts';
import {
  resolveFooterSponsorStrip,
  validateStrictHttpsSponsorUrl,
} from './sponsor.ts';

test('Dedicated BTEB SEO routes map 1-to-1 to toolkit tabs and isToolkitLocation recognizes all 6 paths', () => {
  const expected: Record<string, string> = {
    '/bteb-result': 'results',
    '/institute-results': 'institutes',
    '/cgpa-calculator': 'cgpa',
    '/bteb-booklist': 'booklist',
    '/exam-routine': 'notices',
    '/form-fillup-fee': 'fee',
  };

  for (const [routePath, tab] of Object.entries(expected)) {
    assert.equal(resolveToolkitTabFromPath(routePath), tab);
    assert.equal(resolveToolkitTabFromPath(`${routePath}/`), tab);
    assert.equal(isToolkitLocation(routePath, '', ''), true);
    assert.equal(
      getSeoPathForToolkitTab(tab as keyof typeof DEDICATED_TOOLKIT_ROUTE_PATHS as never),
      routePath,
    );
  }

  assert.equal(resolveToolkitTabFromPath('/about'), null);
  assert.equal(isToolkitLocation('/about', '', ''), false);
});

test('injectRouteSeoIntoHtml injects dynamic route title, meta, canonical, OG/Twitter, and WebApplication + FAQPage JSON-LD', () => {
  const baseHtml = fs.readFileSync(path.resolve('index.html'), 'utf8');

  for (const route of SEO_ROUTES) {
    const html = injectRouteSeoIntoHtml(
      baseHtml,
      route.path,
      'https://polytechnicstrangers.bd',
    );
    const resolved = resolveSeoRouteMeta(route.path, 'https://polytechnicstrangers.bd');

    assert.ok(
      html.includes(`<link rel="canonical" href="${resolved.canonicalUrl}" />`),
      `Missing canonical URL for ${route.path}`,
    );
    assert.ok(
      html.includes(`<meta property="og:url" content="${resolved.canonicalUrl}" />`),
      `Missing og:url for ${route.path}`,
    );

    const ldMatch = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/i.exec(html);
    assert.ok(ldMatch, `Missing JSON-LD script for ${route.path}`);
    const parsedLd = JSON.parse(ldMatch[1]) as {
      '@context': string;
      '@graph': Array<{ '@type': string }>;
    };
    assert.equal(parsedLd['@context'], 'https://schema.org');
    assert.ok(parsedLd['@graph'].some((n) => n['@type'] === 'WebApplication'));
    if (route.faqs.length > 0) {
      assert.ok(
        parsedLd['@graph'].some((n) => n['@type'] === 'FAQPage'),
        `Expected FAQPage JSON-LD for ${route.path}`,
      );
    }
  }
});

test('serializeSafeJsonLd neutralizes script breakout sequences (</script> & HTML chars)', () => {
  const malicious = {
    name: '</script><img src=x onerror=alert(1)>&test',
  };
  const serialized = serializeSafeJsonLd(malicious);
  assert.equal(serialized.includes('</script>'), false);
  assert.equal(serialized.includes('<'), false);
  assert.equal(serialized.includes('>'), false);
  assert.equal(serialized.includes('&'), false);
  const roundTripped = JSON.parse(serialized) as { name: string };
  assert.equal(roundTripped.name, malicious.name);
});

test('buildSitemapXml covers /, /toolkit, all 6 dedicated BTEB SEO routes, and all 4 legal pages', () => {
  const xml = buildSitemapXml('https://polytechnicstrangers.bd', '2026-12-23');
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('<lastmod>2026-12-23</lastmod>'));

  const requiredLocs = [
    'https://polytechnicstrangers.bd/',
    'https://polytechnicstrangers.bd/toolkit',
    'https://polytechnicstrangers.bd/bteb-result',
    'https://polytechnicstrangers.bd/institute-results',
    'https://polytechnicstrangers.bd/cgpa-calculator',
    'https://polytechnicstrangers.bd/bteb-booklist',
    'https://polytechnicstrangers.bd/exam-routine',
    'https://polytechnicstrangers.bd/form-fillup-fee',
    'https://polytechnicstrangers.bd/about',
    'https://polytechnicstrangers.bd/privacy',
    'https://polytechnicstrangers.bd/terms',
    'https://polytechnicstrangers.bd/contact',
  ];

  for (const loc of requiredLocs) {
    assert.ok(xml.includes(`<loc>${loc}</loc>`), `Sitemap missing ${loc}`);
  }
});

test('BtebResultStore institute analytics computes accurate pass rates and enforces bounded <=100 pagination', () => {
  const store = new BtebResultStore();
  // Generate 135 rolls under Dhaka Polytechnic (50116) + 5 rolls under Chattogram (70048)
  const lines: string[] = ['50116 - Dhaka Polytechnic Institute'];
  for (let i = 0; i < 135; i += 1) {
    const roll = String(610000 + i);
    if (i % 5 === 0) {
      lines.push(`${roll} { 25911(T), 28541(P) }`);
    } else {
      lines.push(`${roll} (3.75)`);
    }
  }
  lines.push('70048 - Chattogram Polytechnic Institute');
  lines.push('710001 (3.90) 710002 (3.55) 710003 { 26711(T) } 710004 (3.20) 710005 (3.45)');

  const parsed = parseBtebResultSheet(lines.join('\n'));
  const summary = store.upsertDataset({
    exam: 'Diploma in Engineering',
    semester: 5,
    regulation: '2022',
    parsed,
  });

  const analytics = store.getDatasetInstitutes(summary.id);
  assert.ok(analytics);
  assert.equal(analytics.instituteCount, 2);
  assert.equal(analytics.dataset.totalRolls, 140);
  assert.equal(analytics.institutes[0].instituteCode, '50116');
  assert.equal(analytics.institutes[0].totalRolls, 135);
  assert.equal(analytics.institutes[0].referredCount, 27);
  assert.equal(analytics.institutes[0].passedCount, 108);
  assert.equal(analytics.institutes[0].passRatePct, 80);

  // Search filter by institute code
  const filtered = store.getDatasetInstitutes(summary.id, '70048');
  assert.ok(filtered);
  assert.equal(filtered.institutes.length, 1);
  assert.equal(filtered.institutes[0].instituteCode, '70048');

  // Bounded pagination strictly clamps oversized pageSize (e.g., 9999 -> 100)
  const oversizedPage = store.getInstituteRollsPage(summary.id, 0, {
    page: 1,
    pageSize: 9999,
  });
  assert.ok(oversizedPage);
  assert.equal(oversizedPage.pageSize, BTEB_MAX_INSTITUTE_PAGE_SIZE);
  assert.equal(oversizedPage.entries.length, 100);
  assert.equal(oversizedPage.totalPages, 2);

  // Page 2 returns remaining 35 rolls sorted ascending
  const page2 = store.getInstituteRollsPage(summary.id, 0, {
    page: 2,
    pageSize: 100,
  });
  assert.ok(page2);
  assert.equal(page2.entries.length, 35);
  assert.equal(page2.entries[0].roll, '610100');

  // Status filter (REFERRED only)
  const referredOnly = store.getInstituteRollsPage(summary.id, 0, {
    status: 'REFERRED',
    pageSize: 50,
  });
  assert.ok(referredOnly);
  assert.equal(referredOnly.totalMatchingRolls, 27);
  assert.ok(referredOnly.entries.every((e) => e.status === 'REFERRED'));
});

test('Custom Exam Routine builder loads Probidhan 2022 presets, sanitizes entries, and sorts chronologically', () => {
  const cstSem5 = buildPresetRoutineFromBooklist('cst', 5, 'morning');
  assert.ok(cstSem5.length >= 3);
  assert.ok(cstSem5.every((r) => r.shift === 'morning'));

  const rawEntries = [
    { id: 'row_3', code: '28551', subject: 'Java App Dev', examDate: '2026-06-20', shift: 'afternoon' },
    { id: 'row_1', code: '25911', subject: 'Mathematics-I', examDate: '2026-06-15', shift: 'afternoon', isReferred: true },
    { id: 'row_2', code: '28555', subject: 'Operating System', examDate: '2026-06-15', shift: 'morning' },
    { id: 'row_4', code: '28554', subject: 'Data Comm', examDate: 'bad-date', shift: 'morning' },
  ];
  const sanitized = sanitizeCustomRoutineEntries(rawEntries);
  assert.equal(sanitized.length, 4);
  assert.equal(sanitized[3].examDate, '');

  const sorted = sortRoutineEntriesChronologically(sanitized);
  // 2026-06-15 morning comes before 2026-06-15 afternoon, then 2026-06-20, then undated
  assert.deepEqual(
    sorted.map((e) => e.id),
    ['row_2', 'row_1', 'row_3', 'row_4'],
  );

  // Cap enforced at MAX_CUSTOM_ROUTINE_ENTRIES
  const tooMany = Array.from({ length: 30 }, (_, i) => ({
    id: `item_${i}`,
    code: `285${i}`,
    subject: `Subject ${i}`,
    examDate: '2026-07-01',
    shift: 'morning',
  }));
  assert.equal(sanitizeCustomRoutineEntries(tooMany).length, MAX_CUSTOM_ROUTINE_ENTRIES);
});

test('BTEB Form Fill-up Fee Estimator computes Regular & Referred breakdowns accurately with bounds', () => {
  const regular = calculateBtebFormFillupFee({
    mode: 'regular',
    semesterTier: 'sem_4_7',
    referredSubjectCount: 1,
    includeCenterFee: true,
    includeLateFee: false,
  });
  assert.equal(regular.boardSubtotalBdt, 1250); // 950 + 300
  assert.equal(regular.centerAndMiscBdt, 300);
  assert.equal(regular.lateFeeBdt, 0);
  assert.equal(regular.totalEstimatedBdt, 1550);

  const referredWithLate = calculateBtebFormFillupFee({
    mode: 'referred',
    semesterTier: 'sem_4_7',
    referredSubjectCount: 3,
    includeCenterFee: true,
    customCenterFeeBdt: 250,
    includeLateFee: true,
  });
  assert.equal(referredWithLate.boardSubtotalBdt, 3 * 225 + 200); // 875
  assert.equal(referredWithLate.centerAndMiscBdt, 250);
  assert.equal(referredWithLate.lateFeeBdt, 300);
  assert.equal(referredWithLate.totalEstimatedBdt, 1425);

  // Clamps referred subject count to 1..8
  const clamped = calculateBtebFormFillupFee({
    mode: 'referred',
    semesterTier: 'sem_1_3',
    referredSubjectCount: 99,
    includeCenterFee: false,
    includeLateFee: false,
  });
  assert.equal(clamped.referredSubjectCount, 8);
});

test('resolveFooterSponsorStrip enforces strict https://-only URLs and hides when unconfigured', () => {
  assert.equal(resolveFooterSponsorStrip({}), null);

  // Rejects http:, javascript:, data:, localhost, private IPs, and embedded credentials
  assert.equal(validateStrictHttpsSponsorUrl('http://example.com'), null);
  assert.equal(validateStrictHttpsSponsorUrl('javascript:alert(1)'), null);
  assert.equal(validateStrictHttpsSponsorUrl('data:text/html,hi'), null);
  assert.equal(validateStrictHttpsSponsorUrl('https://localhost:3000/'), null);
  assert.equal(validateStrictHttpsSponsorUrl('https://127.0.0.1/'), null);
  assert.equal(validateStrictHttpsSponsorUrl('https://192.168.1.5/'), null);
  assert.equal(validateStrictHttpsSponsorUrl('https://user:pass@cloud.example.com'), null);

  const valid = resolveFooterSponsorStrip({
    hostName: 'DhakaCloud VPS',
    hostUrl: 'https://dhakacloud.example.com',
    partnerName: 'DUET Prep Hub',
    partnerUrl: 'http://insecure.example.com',
  });
  assert.deepEqual(valid, {
    host: { name: 'DhakaCloud VPS', url: 'https://dhakacloud.example.com/' },
    partner: { name: 'DUET Prep Hub', url: null },
  });
});
