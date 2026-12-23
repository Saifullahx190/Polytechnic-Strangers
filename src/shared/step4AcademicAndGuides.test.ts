import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BtebResultStore,
  parseBtebResultSheet,
  type BtebAutoLookupMatch,
} from './btebResults.ts';
import { buildRollAcademicTimeline } from './btebRollTimeline.ts';
import {
  BTEB_MAX_POINT_PAGE_SIZE,
  GPA_POINT_TIERS,
  classifyGpaPointTier,
  computePointDistributionAndPage,
  parseGpaPointTierFilter,
} from './btebPointResults.ts';
import {
  BTEB_GUIDES,
  TOOL_SEO_GUIDES,
  getBtebGuideBySlug,
  parseGuidesRoute,
} from './btebGuides.ts';
import {
  buildSitemapXml,
  isKnownAppRoute,
  renderRouteHtmlWithStatus,
  resolveSeoRouteMeta,
  resolveToolkitTabFromPath,
} from './seoRoutes.ts';
import { isToolkitLocation } from './btebToolkit.ts';
import {
  LocalVaultClient,
  MAX_BTEB_FAVORITES,
  type StorageLike,
} from '../utils/localVault.ts';
import {
  TabSyncClient,
  parseTabSyncMessage,
  type BroadcastChannelLike,
} from '../utils/tabSync.ts';

const SAMPLE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Default Title</title>
    <meta name="description" content="Default desc" />
    <meta name="keywords" content="default" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="https://polytechnicstrangers.bd/" />
    <meta property="og:title" content="Default OG" />
    <meta property="og:description" content="Default OG desc" />
    <meta property="og:url" content="https://polytechnicstrangers.bd/" />
    <meta name="twitter:title" content="Default Tw" />
    <meta name="twitter:description" content="Default Tw desc" />
    <script id="route-jsonld" type="application/ld+json">{}</script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

test('buildRollAcademicTimeline aggregates multi-semester sheets chronologically, calculates weighted Running CGPA, and tracks Pending vs. Cleared referred subjects', () => {
  // Probidhan 2022 weights: Sem1=5%, Sem2=5%, Sem3=10%, Sem4=10%, Sem5=20%
  const matches: BtebAutoLookupMatch[] = [
    // Older 2nd semester sheet where student got referred in Mathematics-II (25921)
    {
      dataset: {
        id: 'ds_sem2_old',
        exam: 'Diploma in Engineering',
        semester: 2,
        regulation: '2022',
        title: '2nd Sem 2022 (Initial)',
        totalRolls: 100,
        passedCount: 80,
        referredCount: 20,
        uploadedAt: 1000,
      },
      entry: {
        roll: '654321',
        status: 'REFERRED',
        gpa: null,
        referredSubjects: ['25921(T)'],
        instituteName: 'Dhaka Polytechnic Institute',
        instituteCode: '50116',
      },
    },
    // Newer 2nd semester publication clearing that referral with 3.50 GPA
    {
      dataset: {
        id: 'ds_sem2_cleared',
        exam: 'Diploma in Engineering',
        semester: 2,
        regulation: '2022',
        title: '2nd Sem 2022 (Retake)',
        totalRolls: 100,
        passedCount: 90,
        referredCount: 10,
        uploadedAt: 2000,
      },
      entry: {
        roll: '654321',
        status: 'PASSED',
        gpa: 3.5,
        referredSubjects: [],
        instituteName: 'Dhaka Polytechnic Institute',
        instituteCode: '50116',
      },
    },
    // 1st semester passed 3.20 + 3rd semester passed 3.80 (via embedded semesterGpas on 3rd sem sheet)
    {
      dataset: {
        id: 'ds_sem3',
        exam: 'Diploma in Engineering',
        semester: 3,
        regulation: '2022',
        title: '3rd Sem 2022',
        totalRolls: 100,
        passedCount: 85,
        referredCount: 15,
        uploadedAt: 3000,
      },
      entry: {
        roll: '654321',
        status: 'PASSED',
        gpa: 3.8,
        semesterGpas: { gpa1: 3.2, gpa3: 3.8 },
        referredSubjects: [],
        instituteName: 'Dhaka Polytechnic Institute',
        instituteCode: '50116',
      },
    },
    // 4th semester currently referred in Java Programming (28541)
    {
      dataset: {
        id: 'ds_sem4_ref',
        exam: 'Diploma in Engineering',
        semester: 4,
        regulation: '2022',
        title: '4th Sem 2022',
        totalRolls: 100,
        passedCount: 75,
        referredCount: 25,
        uploadedAt: 4000,
      },
      entry: {
        roll: '654321',
        status: 'REFERRED',
        gpa: null,
        referredSubjects: ['28541(T,P)'],
        instituteName: 'Dhaka Polytechnic Institute',
        instituteCode: '50116',
      },
    },
  ];

  const timeline = buildRollAcademicTimeline('654321', matches);

  // Chronological order 1 -> 2 -> 3 -> 4
  assert.deepEqual(
    timeline.semesters.map((s) => s.semester),
    [1, 2, 3, 4],
  );
  assert.equal(timeline.probidhan, '2022');
  assert.equal(timeline.passedSemestersCount, 3);
  assert.equal(timeline.referredSemestersCount, 1);

  // Exact Probidhan 2022 Running CGPA:
  // (3.20*5 + 3.50*5 + 3.80*10) / (5 + 5 + 10) = (16 + 17.5 + 38) / 20 = 71.5 / 20 = 3.575 -> 3.58
  assert.equal(timeline.coveredWeightPct, 20);
  assert.equal(timeline.runningCgpaFormatted, '3.58');
  assert.equal(timeline.bestSemester?.semester, 3);
  assert.equal(timeline.bestSemester?.gpa, 3.8);
  assert.equal(timeline.trendDelta, 0.3);

  // 2nd sem record marked clearedPreviousReferral = true
  const sem2 = timeline.semesters.find((s) => s.semester === 2);
  assert.equal(sem2?.status, 'PASSED');
  assert.equal(sem2?.clearedPreviousReferral, true);

  // Pending vs. Cleared Referred Tracker
  assert.equal(timeline.pendingReferred.length, 1);
  assert.equal(timeline.pendingReferred[0].code, '28541');
  assert.equal(timeline.pendingReferred[0].subjectName, 'Java Programming');
  assert.deepEqual(timeline.pendingReferred[0].tags, ['T', 'P']);
  assert.equal(timeline.pendingReferred[0].status, 'pending');

  assert.equal(timeline.clearedReferred.length, 1);
  assert.equal(timeline.clearedReferred[0].code, '25921');
  assert.equal(timeline.clearedReferred[0].subjectName, 'Mathematics-II');
  assert.equal(timeline.clearedReferred[0].status, 'cleared');
  assert.equal(timeline.clearedReferred[0].clearedGpa, 3.5);
});

test('computePointDistributionAndPage buckets all 5 GPA tiers, filters nationally/by institute, sorts merit-first, and enforces <= 100 pagination', () => {
  assert.equal(classifyGpaPointTier(4.0), 'perfect_400');
  assert.equal(classifyGpaPointTier(3.85), 'tier_375_399');
  assert.equal(classifyGpaPointTier(3.6), 'tier_350_374');
  assert.equal(classifyGpaPointTier(3.2), 'tier_300_349');
  assert.equal(classifyGpaPointTier(2.65), 'below_300');
  assert.equal(classifyGpaPointTier(4.5), null);
  assert.equal(parseGpaPointTierFilter('perfect_400'), 'perfect_400');
  assert.equal(parseGpaPointTierFilter('invalid_tier'), 'all');
  assert.equal(GPA_POINT_TIERS.length, 5);

  const store = new BtebResultStore();
  const lines: string[] = ['50116 - Dhaka Polytechnic Institute'];
  // 115 perfect 4.00 students + 5 across lower tiers + 2 referred
  for (let i = 0; i < 115; i += 1) {
    lines.push(`${String(620000 + i)} (4.00)`);
  }
  lines.push('621001 (3.90) 621002 (3.65) 621003 (3.25) 621004 (2.75) 621005 { 25911(T) }');
  lines.push('70048 - Chattogram Polytechnic Institute');
  lines.push('720001 (3.80) 720002 (3.55) 720003 { 28541(T) }');

  const parsed = parseBtebResultSheet(lines.join('\n'));
  const summary = store.upsertDataset({
    exam: 'Diploma in Engineering',
    semester: 6,
    regulation: '2022',
    parsed,
  });
  const compact = store.getCompactDataset(summary.id);
  assert.ok(compact);

  // National scope with oversized pageSize -> clamped to 100
  const national = computePointDistributionAndPage(compact, {
    tier: 'perfect_400',
    page: 1,
    pageSize: 500,
  });
  assert.equal(national.scope, 'national');
  assert.equal(national.totalPassedInScope, 121);
  assert.equal(national.totalReferredInScope, 2);
  assert.equal(national.pageSize, BTEB_MAX_POINT_PAGE_SIZE);
  assert.equal(national.entries.length, 100);
  assert.equal(national.totalMatchingRolls, 115);
  assert.equal(national.totalPages, 2);
  assert.equal(national.topGpa, 4.0);

  // Page 2 returns remaining 15 rolls in ascending roll order
  const page2 = computePointDistributionAndPage(compact, {
    tier: 'perfect_400',
    page: 2,
    pageSize: 100,
  });
  assert.equal(page2.entries.length, 15);
  assert.equal(page2.entries[0].roll, '620100');

  // Institute scope (Chattogram, instIdx = 1)
  const ctg = computePointDistributionAndPage(compact, {
    instituteIndex: 1,
    tier: 'all',
    pageSize: 50,
  });
  assert.equal(ctg.scope, 'institute');
  assert.equal(ctg.institute?.instituteCode, '70048');
  assert.equal(ctg.totalPassedInScope, 2);
  assert.equal(ctg.totalReferredInScope, 1);
  // Merit sort: 3.80 comes before 3.55
  assert.deepEqual(
    ctg.entries.map((e) => e.roll),
    ['720001', '720002'],
  );
  assert.equal(
    ctg.distribution.find((b) => b.id === 'tier_375_399')?.count,
    1,
  );
  assert.equal(
    ctg.distribution.find((b) => b.id === 'tier_350_374')?.count,
    1,
  );
});

test('LocalVaultClient Favorites falls back gracefully without IndexedDB, enforces max-20 cap, and TabSyncClient broadcasts updates', async () => {
  const memMap = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => memMap.get(k) ?? null,
    setItem: (k, v) => {
      memMap.set(k, v);
    },
    removeItem: (k) => {
      memMap.delete(k);
    },
  };

  // Failing IDB backend triggers clean localStorage fallback
  const vault = new LocalVaultClient({
    localStorage: mockStorage,
    backendOverride: {
      get: async () => {
        throw new Error('IDB unavailable');
      },
      set: async () => {
        throw new Error('IDB unavailable');
      },
      delete: async () => {
        throw new Error('IDB unavailable');
      },
    },
  });

  const pin1 = await vault.toggleBtebFavorite({
    id: 'roll:654321',
    kind: 'roll',
    label: 'Roll 654321',
    value: '654321',
  });
  assert.equal(pin1.pinned, true);
  assert.equal(pin1.favorites.length, 1);

  const loaded = await vault.loadBtebFavorites();
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].value, '654321');

  // Toggle again removes it
  const unpin1 = await vault.toggleBtebFavorite({
    id: 'roll:654321',
    kind: 'roll',
    label: 'Roll 654321',
    value: '654321',
  });
  assert.equal(unpin1.pinned, false);
  assert.equal(unpin1.favorites.length, 0);

  // Enforce MAX_BTEB_FAVORITES (20)
  for (let i = 0; i < MAX_BTEB_FAVORITES + 5; i += 1) {
    await vault.toggleBtebFavorite({
      id: `roll:${600000 + i}`,
      kind: 'roll',
      label: `Roll ${600000 + i}`,
      value: String(600000 + i),
    });
  }
  const capped = await vault.loadBtebFavorites();
  assert.equal(capped.length, MAX_BTEB_FAVORITES);

  // BroadcastChannel tab sync for bteb_favorites_updated
  const parsedMsg = parseTabSyncMessage({
    type: 'bteb_favorites_updated',
    senderId: 'tab_remote_1234',
    sentAt: Date.now(),
  });
  assert.equal(parsedMsg?.type, 'bteb_favorites_updated');

  const channels: Array<{
    onmessage: ((event: { data: unknown }) => void) | null;
    closed: boolean;
  }> = [];
  const createMockChannel = (): BroadcastChannelLike => {
    const ch = {
      onmessage: null as ((event: { data: unknown }) => void) | null,
      closed: false,
      postMessage(message: unknown) {
        for (const other of channels) {
          if (other !== ch && !other.closed) {
            other.onmessage?.({ data: message });
          }
        }
      },
      close() {
        ch.closed = true;
      },
    };
    channels.push(ch);
    return ch;
  };

  const tabA = new TabSyncClient({
    tabId: 'tab_alpha_001',
    createChannel: createMockChannel,
  });
  const tabB = new TabSyncClient({
    tabId: 'tab_beta_002',
    createChannel: createMockChannel,
  });

  let received = false;
  tabB.subscribe((msg) => {
    if (msg.type === 'bteb_favorites_updated') received = true;
  });
  assert.equal(tabA.broadcastBtebFavoritesUpdated(), true);
  assert.equal(received, true);

  tabA.dispose();
  tabB.dispose();
});

test('Guides hub, all 5 bilingual /guides/:slug routes, /point-results, 404 unknown guide slugs, and sitemap.xml sync cleanly', () => {
  assert.equal(BTEB_GUIDES.length, 5);
  assert.equal(Object.keys(TOOL_SEO_GUIDES).length, 6);
  assert.equal(resolveToolkitTabFromPath('/point-results'), 'point-results');
  assert.equal(isToolkitLocation('/point-results', '', ''), true);
  assert.equal(isKnownAppRoute('/point-results'), true);
  assert.equal(isKnownAppRoute('/guides'), true);

  assert.equal(parseGuidesRoute('/guides')?.kind, 'hub');
  assert.equal(parseGuidesRoute('/guides/unknown-slug-xyz')?.kind, 'not_found');

  // Verify every guide resolves HTTP 200 with Article + BreadcrumbList + FAQPage JSON-LD
  for (const guide of BTEB_GUIDES) {
    assert.ok(getBtebGuideBySlug(guide.slug));
    assert.equal(isKnownAppRoute(guide.path), true);

    const rendered = renderRouteHtmlWithStatus(
      SAMPLE_HTML,
      guide.path,
      'https://polytechnicstrangers.bd',
    );
    assert.equal(rendered.status, 200);
    assert.match(rendered.html, /"Article"/);
    assert.match(rendered.html, /"BreadcrumbList"/);
    assert.match(rendered.html, /"FAQPage"/);
    assert.match(rendered.html, /<meta name="robots" content="index, follow" \/>/);
  }

  // Unknown guide slug returns genuine HTTP 404 + noindex, nofollow
  const unknownMeta = resolveSeoRouteMeta(
    '/guides/not-a-real-guide',
    'https://polytechnicstrangers.bd',
  );
  assert.equal(unknownMeta.httpStatus, 404);
  assert.equal(unknownMeta.robotsContent, 'noindex, nofollow');
  assert.equal(isKnownAppRoute('/guides/not-a-real-guide'), false);

  const rendered404 = renderRouteHtmlWithStatus(
    SAMPLE_HTML,
    '/guides/not-a-real-guide',
    'https://polytechnicstrangers.bd',
  );
  assert.equal(rendered404.status, 404);
  assert.match(
    rendered404.html,
    /<meta name="robots" content="noindex, nofollow" \/>/,
  );

  // Sitemap contains /point-results, /guides, and every /guides/:slug
  const xml = buildSitemapXml('https://polytechnicstrangers.bd', '2026-04-12');
  assert.ok(
    xml.includes('<loc>https://polytechnicstrangers.bd/point-results</loc>'),
  );
  assert.ok(xml.includes('<loc>https://polytechnicstrangers.bd/guides</loc>'));
  for (const guide of BTEB_GUIDES) {
    assert.ok(
      xml.includes(`<loc>https://polytechnicstrangers.bd${guide.path}</loc>`),
      `Sitemap missing ${guide.path}`,
    );
  }
});
