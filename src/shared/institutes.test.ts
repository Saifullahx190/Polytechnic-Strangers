import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_DIRECTORY_ITEMS,
  ALL_INSTITUTES,
  ANY_INSTITUTE,
  GOVT_INSTITUTE_COUNT,
  PRIVATE_INSTITUTE_COUNT,
  TYPED_INSTITUTE_DIVISIONS,
  filterInstitutesByQueryAndType,
  findInstituteDivision,
  getInstituteType,
  isListedInstitute,
  isValidInstitute,
  sanitizeInstituteName,
  validateCustomInstituteName,
} from './institutes';
import { sanitizePreferences } from './validation';
import { sanitizeConfessionInstitute } from './confessions';
import {
  buildCampusInviteUrl,
  parseCampusInviteParams,
} from './campusInvite';
import { Matchmaker } from './matchmaker';

test('Institute directory includes 49+ Govt and 60+ BTEB Private Polytechnics across all 8 divisions with zero duplicate names', () => {
  assert.equal(TYPED_INSTITUTE_DIVISIONS.length, 8);
  assert.ok(
    GOVT_INSTITUTE_COUNT >= 49,
    `Expected >=49 Govt institutes, got ${GOVT_INSTITUTE_COUNT}`,
  );
  assert.ok(
    PRIVATE_INSTITUTE_COUNT >= 60,
    `Expected >=60 Private institutes, got ${PRIVATE_INSTITUTE_COUNT}`,
  );

  // Every division must have both Govt and Private representation
  for (const group of TYPED_INSTITUTE_DIVISIONS) {
    const govtCount = group.entries.filter((e) => e.type === 'govt').length;
    const privCount = group.entries.filter((e) => e.type === 'private').length;
    assert.ok(govtCount > 0, `${group.division} missing Govt polytechnics`);
    assert.ok(privCount > 0, `${group.division} missing Private polytechnics`);
  }

  // Zero duplicate institute names (case-insensitive)
  const seenLower = new Set<string>();
  for (const item of ALL_DIRECTORY_ITEMS) {
    const key = item.name.toLowerCase();
    assert.equal(seenLower.has(key), false, `Duplicate institute: ${item.name}`);
    seenLower.add(key);
  }

  // Flagship Private Polytechnics explicitly verified
  const flagshipPrivates = [
    'Daffodil Polytechnic Institute',
    'Shyamoli Ideal Polytechnic Institute',
    'Saic Institute of Management & Technology',
    'National Polytechnic Institute',
    'Infra Polytechnic Institute',
    'Mangrove Institute of Science & Technology',
    'Bangladesh Polytechnic Institute',
    'Ideal Institute of Science & Technology',
    'Dhaka Institute of Technology',
    'Model Polytechnic Institute',
  ];
  for (const name of flagshipPrivates) {
    assert.equal(isListedInstitute(name), true, `Missing flagship private: ${name}`);
    assert.equal(getInstituteType(name), 'private');
    assert.ok(findInstituteDivision(name), `Missing division for ${name}`);
  }
  assert.equal(ALL_INSTITUTES.length, ALL_DIRECTORY_ITEMS.length + 2);
});

test('filterInstitutesByQueryAndType filters cleanly across All, Govt, Private tabs and division/name search', () => {
  const allGroups = filterInstitutesByQueryAndType({ query: '', typeFilter: 'all' });
  const govtGroups = filterInstitutesByQueryAndType({ query: '', typeFilter: 'govt' });
  const privateGroups = filterInstitutesByQueryAndType({ query: '', typeFilter: 'private' });

  const countEntries = (groups: readonly { entries: readonly unknown[] }[]) =>
    groups.reduce((sum, g) => sum + g.entries.length, 0);

  assert.equal(countEntries(allGroups), GOVT_INSTITUTE_COUNT + PRIVATE_INSTITUTE_COUNT);
  assert.equal(countEntries(govtGroups), GOVT_INSTITUTE_COUNT);
  assert.equal(countEntries(privateGroups), PRIVATE_INSTITUTE_COUNT);

  // Searching Daffodil under Private returns matches; under Govt returns 0
  const daffodilPrivate = filterInstitutesByQueryAndType({
    query: 'daffodil',
    typeFilter: 'private',
  });
  assert.ok(countEntries(daffodilPrivate) >= 2);

  const daffodilGovt = filterInstitutesByQueryAndType({
    query: 'daffodil',
    typeFilter: 'govt',
  });
  assert.equal(countEntries(daffodilGovt), 0);

  // Searching Barishal under Private returns Infra Polytechnic Institute
  const barishalPrivate = filterInstitutesByQueryAndType({
    query: 'Barishal',
    typeFilter: 'private',
  });
  const barishalNames = barishalPrivate.flatMap((g) => g.entries.map((e) => e.name));
  assert.ok(barishalNames.includes('Infra Polytechnic Institute'));
});

test('validateCustomInstituteName accepts clean English/Bangla campus names (5-70 chars) and blocks phones, URLs, handles, HTML, and slurs', () => {
  const cleanEn = validateCustomInstituteName('  Savar Modern Polytechnic Institute  ');
  assert.equal(cleanEn.ok, true);
  if (cleanEn.ok) {
    assert.equal(cleanEn.cleaned, 'Savar Modern Polytechnic Institute');
    assert.equal(cleanEn.matchedListed, false);
  }

  const cleanBn = validateCustomInstituteName('উত্তরা মডেল পলিটেকনিক ইনস্টিটিউট');
  assert.equal(cleanBn.ok, true);

  // Matches an existing listed institute case-insensitively and canonicalizes it
  const canonical = validateCustomInstituteName('daffodil polytechnic institute');
  assert.equal(canonical.ok, true);
  if (canonical.ok) {
    assert.equal(canonical.cleaned, 'Daffodil Polytechnic Institute');
    assert.equal(canonical.matchedListed, true);
  }

  // Length bounds (<5 and >70)
  assert.equal(validateCustomInstituteName('DPI').ok, false);
  assert.equal(validateCustomInstituteName('A'.repeat(71)).ok, false);

  // Phone numbers (English & Bengali digits, spaced digits, spam numbers)
  assert.equal(validateCustomInstituteName('Call 01712345678 Polytechnic').ok, false);
  assert.equal(validateCustomInstituteName('Campus ০১৭১২৩৪৫৬৭৮').ok, false);
  assert.equal(validateCustomInstituteName('0 1 7 1 2 3 4 5 Polytechnic').ok, false);
  assert.equal(validateCustomInstituteName('Fake Institute 999').ok, false);

  // URLs, @handles, social keywords
  assert.equal(validateCustomInstituteName('https://evil.com Polytechnic').ok, false);
  assert.equal(validateCustomInstituteName('Polytechnic @myhandle').ok, false);
  assert.equal(validateCustomInstituteName('Add me on WhatsApp Campus').ok, false);
  assert.equal(validateCustomInstituteName('polytech.xyz institute').ok, false);

  // XSS / HTML injection characters
  assert.equal(validateCustomInstituteName('<script>alert(1)</script>').ok, false);

  // English, obfuscated, Banglish & Bengali slurs
  assert.equal(validateCustomInstituteName('Sexy Hot Polytechnic').ok, false);
  assert.equal(validateCustomInstituteName('S.e.x Campus Institute').ok, false);
  assert.equal(validateCustomInstituteName('Paid Chat Polytechnic').ok, false);
  assert.equal(validateCustomInstituteName('Khanki Polytechnic').ok, false);
  assert.equal(validateCustomInstituteName('সেক্স পলিটেকনিক ইনস্টিটিউট').ok, false);
});

test('Custom Private Polytechnic names flow seamlessly through sanitizePreferences, sanitizeConfessionInstitute, and getInstituteType', () => {
  const customName = 'Gazipur Modern Engineering Institute';
  assert.equal(isValidInstitute(customName), true);
  assert.equal(getInstituteType(customName), 'custom');
  assert.equal(sanitizeInstituteName(`  ${customName}  `), customName);

  const prefs = sanitizePreferences({
    matchMode: 'same_institute',
    institute: customName,
    department: 'CST / Computer',
    shift: '2nd Shift',
  });
  assert.equal(prefs.institute, customName);
  assert.equal(sanitizeConfessionInstitute(customName), customName);

  // Unsafe payloads still safely fall back to ANY_INSTITUTE
  assert.equal(sanitizeConfessionInstitute('Call 01812345678 now'), ANY_INSTITUTE);
  assert.equal(sanitizeInstituteName('https://spam.com/poly'), ANY_INSTITUTE);
});

test('Listed Private and custom Private Polytechnics work cleanly in Campus Invite Links & same-institute Matchmaker', () => {
  const privateUrl = buildCampusInviteUrl(
    'https://polytechnicstrangers.bd',
    'Daffodil Polytechnic Institute',
    'study',
  );
  assert.equal(
    privateUrl,
    'https://polytechnicstrangers.bd/?inst=daffodil-polytechnic-institute&mode=study',
  );
  assert.deepEqual(
    parseCampusInviteParams('?inst=daffodil-polytechnic-institute&mode=study'),
    { institute: 'Daffodil Polytechnic Institute', chatMode: 'study' },
  );

  const customUrl = buildCampusInviteUrl(
    'https://polytechnicstrangers.bd',
    'Mirpur Ideal Polytechnic Institute',
    'adda',
  );
  assert.ok(customUrl?.includes('customInst='));
  const parsedCustom = parseCampusInviteParams(
    new URL(customUrl!).search,
  );
  assert.deepEqual(parsedCustom, {
    institute: 'Mirpur Ideal Polytechnic Institute',
    chatMode: 'adda',
  });

  // Malicious customInst is safely rejected
  assert.deepEqual(
    parseCampusInviteParams('?customInst=Call+01712345678+now'),
    { institute: null, chatMode: null },
  );

  // Case-insensitive same_institute matching for custom Private Polytechnics
  const mm = new Matchmaker();
  const q1 = mm.enqueue(
    's1',
    sanitizePreferences({
      matchMode: 'same_institute',
      institute: 'Mirpur Ideal Polytechnic Institute',
      chatMode: 'adda',
    }),
    1000,
    'tok1',
  );
  assert.equal(q1.matched, false);

  const q2 = mm.enqueue(
    's2',
    sanitizePreferences({
      matchMode: 'same_institute',
      institute: 'mirpur ideal polytechnic institute',
      chatMode: 'adda',
    }),
    2000,
    'tok2',
  );
  assert.equal(q2.matched, true);
  if (q2.matched) {
    assert.equal(q2.infoForA.isFallbackMatch, false);
    assert.equal(
      q2.infoForA.matchedInstitute,
      'Mirpur Ideal Polytechnic Institute',
    );
  }
});
