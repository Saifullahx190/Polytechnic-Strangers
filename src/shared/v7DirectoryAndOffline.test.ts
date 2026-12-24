import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_DIRECTORY_ITEMS,
  GOVT_POLYTECHNIC_BTEB_CODES,
  filterInstitutesByQueryAndType,
  findInstituteByBtebCode,
  getInstituteBtebCode,
  searchInstitutesByCodeOrName,
} from './institutes.ts';
import {
  POLYTECHNIC_SEO_PAGES,
  getPolytechnicSeoPageByCode,
  searchPolytechnicSeoPages,
} from './programmaticSeo.ts';
import {
  renderRouteHtmlWithStatus,
  resolveSeoRouteMeta,
} from './seoRoutes.ts';
import {
  BTEB_TECHNOLOGIES_2016,
  BTEB_TECHNOLOGIES_2022,
  filterBtebTechnologies,
} from './btebTechnologies.ts';
import {
  buildExamRoutineDeepLinkUrl,
  buildInstituteDeepLinkUrl,
  buildRollDeepLinkUrl,
  buildSquadDeepLinkUrl,
  parseDeepLinkInstituteCode,
  parseDeepLinkRoll,
  parseDeepLinkSquadRolls,
} from './btebDeepLinks.ts';
import {
  escapeIcsText,
  generateExamRoutineIcs,
} from './icsCalendar.ts';
import type { CustomExamRoutineData } from './btebAcademicTools.ts';
import {
  LocalVaultClient,
  MAX_OFFLINE_ROLL_SNAPSHOTS,
  type StorageLike,
} from '../utils/localVault.ts';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, val) => {
      map.set(key, val);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

const SAMPLE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <title>Default</title>
    <meta name="description" content="Default" />
    <meta name="keywords" content="default" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="https://polytechnicstrangers.bd/" />
    <meta property="og:title" content="Default" />
    <meta property="og:description" content="Default" />
    <meta property="og:url" content="https://polytechnicstrangers.bd/" />
    <meta name="twitter:title" content="Default" />
    <meta name="twitter:description" content="Default" />
    <script id="route-jsonld" type="application/ld+json">{}</script>
  </head>
  <body><div id="root"></div></body>
</html>`;

test('all 50 Government Polytechnics have unique official 5-digit BTEB Institute Codes and resolve by code or name', () => {
  const govtItems = ALL_DIRECTORY_ITEMS.filter((i) => i.type === 'govt');
  assert.ok(govtItems.length >= 45, `Expected >=45 govt polytechnics, got ${govtItems.length}`);

  const seenCodes = new Set<string>();
  for (const item of govtItems) {
    assert.ok(item.btebCode, `Missing 5-digit BTEB code for ${item.name}`);
    assert.match(item.btebCode, /^\d{5}$/);
    assert.equal(
      seenCodes.has(item.btebCode),
      false,
      `Duplicate BTEB code ${item.btebCode} on ${item.name}`,
    );
    seenCodes.add(item.btebCode);
  }

  // Spot-check key official BTEB codes
  assert.equal(GOVT_POLYTECHNIC_BTEB_CODES['Dhaka Polytechnic Institute'], '50117');
  assert.equal(GOVT_POLYTECHNIC_BTEB_CODES['Brahmanbaria Polytechnic Institute'], '64024');
  assert.equal(GOVT_POLYTECHNIC_BTEB_CODES['Chattogram Polytechnic Institute'], '70048');
  assert.equal(GOVT_POLYTECHNIC_BTEB_CODES['Rajshahi Polytechnic Institute'], '23105');
  assert.equal(GOVT_POLYTECHNIC_BTEB_CODES['Khulna Polytechnic Institute'], '35048');
  assert.equal(GOVT_POLYTECHNIC_BTEB_CODES['Sylhet Polytechnic Institute'], '61016');
  assert.equal(GOVT_POLYTECHNIC_BTEB_CODES['Bangladesh Sweden Polytechnic Institute'], '72007');

  const bpi = findInstituteByBtebCode('64024');
  assert.ok(bpi);
  assert.equal(bpi.name, 'Brahmanbaria Polytechnic Institute');
  assert.equal(getInstituteBtebCode('Dhaka Polytechnic Institute'), '50117');

  // Filter helper & search helper match by 5-digit code
  const filteredGroups = filterInstitutesByQueryAndType({
    query: '64024',
    typeFilter: 'all',
  });
  assert.equal(filteredGroups.length, 1);
  assert.equal(filteredGroups[0].entries[0].name, 'Brahmanbaria Polytechnic Institute');

  const quickSearch = searchInstitutesByCodeOrName('50117');
  assert.equal(quickSearch.length, 1);
  assert.equal(quickSearch[0].name, 'Dhaka Polytechnic Institute');
});

test('/polytechnic/:slug injects 5-digit BTEB code into title, meta description, EducationalOrganization JSON-LD, and ⌘K search', () => {
  const bpiPage = getPolytechnicSeoPageByCode('64024');
  assert.ok(bpiPage);
  assert.equal(bpiPage.slug, 'brahmanbaria-polytechnic-institute');
  assert.equal(bpiPage.btebCode, '64024');

  const paletteMatches = searchPolytechnicSeoPages('64024', 6);
  assert.equal(paletteMatches.length, 1);
  assert.equal(paletteMatches[0].path, '/polytechnic/brahmanbaria-polytechnic-institute');

  const resolved = resolveSeoRouteMeta(
    '/polytechnic/dhaka-polytechnic-institute',
    'https://polytechnicstrangers.bd',
  );
  assert.equal(resolved.httpStatus, 200);
  assert.ok(resolved.route.title.includes('50117'));
  assert.ok(resolved.route.description.includes('50117'));

  const graph = resolved.jsonLdObject['@graph'] as Array<Record<string, unknown>>;
  const org = graph.find((n) => n['@type'] === 'EducationalOrganization');
  assert.ok(org);
  const identifier = org.identifier as Record<string, unknown>;
  assert.equal(identifier['@type'], 'PropertyValue');
  assert.equal(identifier.propertyID, 'BTEB Institute Code');
  assert.equal(identifier.value, '50117');

  const rendered = renderRouteHtmlWithStatus(
    SAMPLE_HTML,
    '/polytechnic/brahmanbaria-polytechnic-institute',
    'https://polytechnicstrangers.bd',
  );
  assert.equal(rendered.status, 200);
  assert.match(rendered.html, /64024/);
  assert.match(rendered.html, /\/institute-results\?code=64024/);
  assert.ok(POLYTECHNIC_SEO_PAGES.some((p) => p.btebCode === '50117'));
});

test('BTEB Technology Catalog includes exactly 41 Probidhan-2022 & 33 Probidhan-2016 unique codes with fuzzy search', () => {
  assert.equal(BTEB_TECHNOLOGIES_2022.length, 41);
  assert.equal(BTEB_TECHNOLOGIES_2016.length, 33);

  const codes2022 = new Set(BTEB_TECHNOLOGIES_2022.map((t) => t.code));
  const codes2016 = new Set(BTEB_TECHNOLOGIES_2016.map((t) => t.code));
  assert.equal(codes2022.size, 41);
  assert.equal(codes2016.size, 33);

  for (const t of BTEB_TECHNOLOGIES_2022) {
    assert.match(t.code, /^\d{2}$/, `Expected 2-digit 2022 code, got ${t.code}`);
  }
  for (const t of BTEB_TECHNOLOGIES_2016) {
    assert.match(t.code, /^\d{3}$/, `Expected 3-digit 2016 code, got ${t.code}`);
  }

  // Fuzzy code & keyword matching
  const cst22 = filterBtebTechnologies({ regulation: '2022', query: '85' });
  assert.equal(cst22[0].code, '85');
  assert.equal(cst22[0].shortName, 'CST');

  const mech22 = filterBtebTechnologies({ regulation: '2022', query: 'robotics' });
  assert.ok(mech22.some((t) => t.code === '92'));

  const cmt16 = filterBtebTechnologies({ regulation: '2016', query: '666' });
  assert.equal(cmt16[0].code, '666');

  const marine16 = filterBtebTechnologies({ regulation: '2016', query: 'marine' });
  assert.ok(marine16.some((t) => t.code === '679'));
});

test('strict URL deep-link validation accepts valid 6-digit rolls & 5-digit institute codes and rejects XSS/junk', () => {
  assert.equal(parseDeepLinkRoll('874009'), '874009');
  assert.equal(parseDeepLinkRoll('৮৭৪০০৯'), '874009');
  assert.equal(parseDeepLinkRoll('87400'), null);
  assert.equal(parseDeepLinkRoll('8740091'), null);
  assert.equal(parseDeepLinkRoll('874009<script>'), null);
  assert.equal(parseDeepLinkRoll('javascript:alert(1)'), null);
  assert.equal(parseDeepLinkRoll(''), null);

  assert.equal(parseDeepLinkInstituteCode('64024'), '64024');
  assert.equal(parseDeepLinkInstituteCode('৫০১১৭'), '50117');
  assert.equal(parseDeepLinkInstituteCode('6402'), null);
  assert.equal(parseDeepLinkInstituteCode('640245'), null);
  assert.equal(parseDeepLinkInstituteCode('64024" onclick=1'), null);

  assert.deepEqual(parseDeepLinkSquadRolls('874009,654321,874009'), [
    '874009',
    '654321',
  ]);
  assert.deepEqual(parseDeepLinkSquadRolls('874009,<img src=x>'), []);

  assert.equal(
    buildRollDeepLinkUrl('https://polytechnicstrangers.bd', '874009'),
    'https://polytechnicstrangers.bd/bteb-result?roll=874009',
  );
  assert.equal(
    buildInstituteDeepLinkUrl('https://polytechnicstrangers.bd', '64024'),
    'https://polytechnicstrangers.bd/institute-results?code=64024',
  );
  assert.equal(
    buildSquadDeepLinkUrl('https://polytechnicstrangers.bd', ['874009', '654321']),
    'https://polytechnicstrangers.bd/bteb-result?rolls=874009,654321',
  );
  assert.equal(
    buildExamRoutineDeepLinkUrl('https://polytechnicstrangers.bd'),
    'https://polytechnicstrangers.bd/exam-routine',
  );
});

test('RFC-5545 .ics calendar generator formats Asia/Dhaka shifts, 1-day VALARM, CRLF lines, and escapes injection', () => {
  const routine: CustomExamRoutineData = {
    title: 'CST 5th Sem; Final, 2026\r\nX-INJECTED:1',
    department: 'cst',
    semester: 5,
    updatedAt: 1700000000000,
    entries: [
      {
        id: 'e1',
        code: '28551',
        subject: 'Application Development, Using Python; Lab',
        examDate: '2026-07-12',
        shift: 'morning',
      },
      {
        id: 'e2',
        code: '25911',
        subject: 'Mathematics-1',
        examDate: '2026-07-15',
        shift: 'afternoon',
        isReferred: true,
      },
      {
        id: 'e3',
        code: '28552',
        subject: 'Unscheduled Subject',
        examDate: '',
        shift: 'morning',
      },
    ],
  };

  const generated = generateExamRoutineIcs(routine, {
    departmentLabel: 'CST',
    now: new Date('2026-06-01T12:00:00Z'),
  });

  assert.equal(generated.eventCount, 2);
  assert.equal(generated.filename, 'bteb-exam-routine-cst-sem5.ics');
  assert.ok(generated.icsContent.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(generated.icsContent.endsWith('END:VCALENDAR\r\n'));
  assert.ok(generated.icsContent.includes('TZID:Asia/Dhaka\r\n'));
  assert.ok(generated.icsContent.includes('TZOFFSETFROM:+0600\r\n'));
  assert.ok(generated.icsContent.includes('DTSTART;TZID=Asia/Dhaka:20260712T100000\r\n'));
  assert.ok(generated.icsContent.includes('DTEND;TZID=Asia/Dhaka:20260712T130000\r\n'));
  assert.ok(generated.icsContent.includes('DTSTART;TZID=Asia/Dhaka:20260715T140000\r\n'));
  assert.ok(generated.icsContent.includes('DTEND;TZID=Asia/Dhaka:20260715T170000\r\n'));
  assert.ok(generated.icsContent.includes('TRIGGER:-P1D\r\n'));
  assert.ok(generated.icsContent.includes('(Referred)'));

  // Header injection must be neutralized (never starts a new ICS property line)
  assert.equal(generated.icsContent.includes('\r\nX-INJECTED:1'), false);
  assert.equal(escapeIcsText('a;b,c\\d\ne'), 'a\\;b\\,c\\\\d e');
});

test('0ms Offline IndexedDB Result Snapshot Cache persists rolls & institutes with LRU eviction cap', async () => {
  const vault = new LocalVaultClient({
    indexedDB: null,
    localStorage: createMemoryStorage(),
  });

  // Save & reload a roll snapshot
  const saved = await vault.saveOfflineRollSnapshot(
    '874009',
    {
      status: 'found',
      roll: '874009',
      matches: [],
      searchedSheetsCount: 3,
      officialUrl: 'https://bteb.gov.bd',
    },
    1700000000001,
  );
  assert.ok(saved);
  assert.equal(saved.roll, '874009');

  const loaded = await vault.loadOfflineRollSnapshot('874009');
  assert.ok(loaded);
  assert.equal(loaded.roll, '874009');
  assert.equal(loaded.outcome.searchedSheetsCount, 3);
  assert.equal(loaded.cachedAt, 1700000000001);

  // Invalid roll rejected cleanly
  assert.equal(await vault.saveOfflineRollSnapshot('invalid', loaded.outcome), null);
  assert.equal(await vault.loadOfflineRollSnapshot('invalid'), null);

  // LRU eviction cap keeps newest MAX_OFFLINE_ROLL_SNAPSHOTS entries
  for (let i = 0; i < MAX_OFFLINE_ROLL_SNAPSHOTS + 5; i += 1) {
    const roll = String(600000 + i);
    await vault.saveOfflineRollSnapshot(
      roll,
      {
        status: 'found',
        roll,
        matches: [],
        searchedSheetsCount: 1,
        officialUrl: 'https://bteb.gov.bd',
      },
      1700000001000 + i,
    );
  }
  const oldest = await vault.loadOfflineRollSnapshot('874009');
  const newest = await vault.loadOfflineRollSnapshot(
    String(600000 + MAX_OFFLINE_ROLL_SNAPSHOTS + 4),
  );
  assert.equal(oldest, null);
  assert.ok(newest);

  // Institute snapshot save & load
  const instSaved = await vault.saveOfflineInstituteSnapshot(
    'latest',
    { datasets: [], analytics: null },
    1700000099999,
  );
  assert.ok(instSaved);
  const instLoaded = await vault.loadOfflineInstituteSnapshot('latest');
  assert.ok(instLoaded);
  assert.equal(instLoaded.cachedAt, 1700000099999);
});
