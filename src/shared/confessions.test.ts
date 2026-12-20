import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONFESSION_IP_COOLDOWN_MS,
  CONFESSION_TTL_MS,
  CampusConfessionStore,
  filterAndSortConfessions,
  formatConfessionExpiresIn,
  validateConfessionInput,
} from './confessions.ts';
import { ANY_INSTITUTE } from './institutes.ts';
import { filterMessageWithServerRules } from '../../server/safetyFilter.ts';
import {
  CONFESSION_CARD_HEIGHT,
  CONFESSION_CARD_WIDTH,
  buildConfessionCardModel,
  wrapCanvasText,
} from '../utils/confessionCardExport.ts';

test('validateConfessionInput enforces 15-280 chars, valid category, institute & department', () => {
  const tooShort = validateConfessionInput({
    text: 'Short text',
    category: 'funny',
  });
  assert.equal(tooShort.ok, false);

  const tooLong = validateConfessionInput({
    text: 'a'.repeat(281),
    category: 'funny',
  });
  assert.equal(tooLong.ok, false);

  const badCategory = validateConfessionInput({
    text: 'Today our CST lab PC finally booted without a blue screen!',
    category: 'invalid_cat',
  });
  assert.equal(badCategory.ok, false);

  const valid = validateConfessionInput({
    text: '  আজকে ল্যাব এক্সামে সার্কিট কাজ করেছে প্রথম বারেই!  ',
    institute: 'Dhaka Polytechnic Institute',
    department: 'CST / Computer',
    category: 'lab_pain',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.institute, 'Dhaka Polytechnic Institute');
    assert.equal(valid.department, 'CST / Computer');
    assert.equal(valid.category, 'lab_pain');
  }

  // Unknown institute falls back safely to Any Polytechnic
  const fallbackInst = validateConfessionInput({
    text: 'Late night mess khichuri tastes better before board exams.',
    institute: '<script>alert(1)</script>',
    department: 'FakeDept',
    category: 'hostel',
  });
  assert.equal(fallbackInst.ok, true);
  if (fallbackInst.ok) {
    assert.equal(fallbackInst.institute, ANY_INSTITUTE);
    assert.equal(fallbackInst.department, null);
  }
});

test('CampusConfessionStore enforces 10m IP cooldown, 24h TTL purge, and bounded ring cap', () => {
  const store = new CampusConfessionStore({
    maxItems: 3,
    ttlMs: CONFESSION_TTL_MS,
    cooldownMs: CONFESSION_IP_COOLDOWN_MS,
  });

  const t0 = 1_700_000_000_000;
  const first = store.addConfession({
    posterIp: '203.0.113.10',
    text: 'First confession from Dhaka Polytechnic CST shift 1.',
    institute: 'Dhaka Polytechnic Institute',
    department: 'CST / Computer',
    category: 'funny',
    now: t0,
  });
  assert.equal(first.ok, true);

  // Same IP blocked within 10 minutes
  const blocked = store.addConfession({
    posterIp: '203.0.113.10',
    text: 'Second attempt from same IP too soon should fail cleanly.',
    institute: ANY_INSTITUTE,
    department: null,
    category: 'crush',
    now: t0 + 60_000,
  });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) {
    assert.ok(blocked.cooldownRemainingMs >= 8 * 60_000);
  }

  // Allowed again after 10 minutes
  const allowedAfterCooldown = store.addConfession({
    posterIp: '203.0.113.10',
    text: 'Second confession after 10 minutes passes cleanly!',
    institute: 'Bogura Polytechnic Institute',
    department: 'Electrical',
    category: 'duet_career',
    now: t0 + CONFESSION_IP_COOLDOWN_MS + 1_000,
  });
  assert.equal(allowedAfterCooldown.ok, true);

  // Ring cap keeps at most maxItems (3)
  store.addConfession({
    posterIp: '203.0.113.11',
    text: 'Third confession from another campus network.',
    institute: ANY_INSTITUTE,
    department: null,
    category: 'hostel',
    now: t0 + 2_000,
  });
  store.addConfession({
    posterIp: '203.0.113.12',
    text: 'Fourth confession trims oldest item at ring cap.',
    institute: ANY_INSTITUTE,
    department: null,
    category: 'lab_pain',
    now: t0 + 3_000,
  });
  assert.equal(store.size(t0 + 4_000), 3);

  // 24h TTL expires all posts completely
  const purged = store.prune(t0 + CONFESSION_TTL_MS + CONFESSION_IP_COOLDOWN_MS + 5_000);
  assert.equal(purged, 3);
  assert.equal(store.size(t0 + CONFESSION_TTL_MS + CONFESSION_IP_COOLDOWN_MS + 6_000), 0);
});

test('CampusConfessionStore enforces 1 reaction per voter per card, 2-report auto-hide, and admin delete', () => {
  const store = new CampusConfessionStore();
  const t0 = 1_700_000_000_000;

  const added = store.addConfession({
    posterIp: '198.51.100.7',
    text: 'DUET prep late at night with tong-er chaa hits different.',
    institute: 'Dhaka Polytechnic Institute',
    department: 'Civil',
    category: 'duet_career',
    now: t0,
  });
  assert.equal(added.ok, true);
  if (!added.ok) return;
  const id = added.confession.id;

  // 1 reaction per browser/voter
  const r1 = store.react({ confessionId: id, reaction: 'fire', voterKey: 'tok_a', now: t0 + 100 });
  assert.equal(r1.ok, true);
  if (r1.ok) {
    assert.equal(r1.alreadyReacted, false);
    assert.equal(r1.confession.reactions.fire, 1);
    assert.equal(r1.confession.totalReactions, 1);
  }

  // Same voter cannot double-react
  const rDup = store.react({ confessionId: id, reaction: 'heart', voterKey: 'tok_a', now: t0 + 200 });
  assert.equal(rDup.ok, true);
  if (rDup.ok) {
    assert.equal(rDup.alreadyReacted, true);
    assert.equal(rDup.confession.totalReactions, 1);
  }

  // Second voter increments cleanly
  const r2 = store.react({ confessionId: id, reaction: 'hug', voterKey: 'tok_b', now: t0 + 300 });
  assert.equal(r2.ok, true);
  if (r2.ok) {
    assert.equal(r2.confession.reactions.hug, 1);
    assert.equal(r2.confession.totalReactions, 2);
  }

  // Single reporter cannot double-report to auto-hide
  const rep1 = store.report({ confessionId: id, reporterKey: 'ip:1.1.1.1', now: t0 + 400 });
  assert.equal(rep1.ok, true);
  if (rep1.ok) assert.equal(rep1.autoHidden, false);

  const repDup = store.report({ confessionId: id, reporterKey: 'ip:1.1.1.1', now: t0 + 500 });
  assert.equal(repDup.ok, true);
  if (repDup.ok) {
    assert.equal(repDup.alreadyReported, true);
    assert.equal(repDup.autoHidden, false);
  }
  assert.equal(store.getPublicList(t0 + 600).length, 1);

  // 2nd distinct reporter immediately auto-hides from public feed
  const rep2 = store.report({ confessionId: id, reporterKey: 'ip:2.2.2.2', now: t0 + 700 });
  assert.equal(rep2.ok, true);
  if (rep2.ok) {
    assert.equal(rep2.autoHidden, true);
    assert.equal(rep2.reportCount, 2);
  }
  assert.equal(store.getPublicList(t0 + 800).length, 0);

  // Admin can still inspect hidden post & delete permanently
  const adminList = store.getAdminList(t0 + 800);
  assert.equal(adminList.length, 1);
  assert.equal(adminList[0].hidden, true);
  assert.equal(adminList[0].reportCount, 2);
  assert.equal(store.deleteById(id), true);
  assert.equal(store.getAdminList(t0 + 900).length, 0);
});

test('filterAndSortConfessions filters by institute/category and sorts by newest or relatable', () => {
  const store = new CampusConfessionStore();
  const t0 = 1_700_000_000_000;

  const a = store.addConfession({
    posterIp: '10.0.0.1',
    text: 'Older post with more reactions for relatable sort test.',
    institute: 'Dhaka Polytechnic Institute',
    department: 'CST / Computer',
    category: 'lab_pain',
    now: t0,
  });
  const b = store.addConfession({
    posterIp: '10.0.0.2',
    text: 'Newer post with zero reactions from Bogura campus.',
    institute: 'Bogura Polytechnic Institute',
    department: null,
    category: 'crush',
    now: t0 + 5_000,
  });
  assert.equal(a.ok && b.ok, true);
  if (!a.ok || !b.ok) return;

  store.react({ confessionId: a.confession.id, reaction: 'heart', voterKey: 'v1', now: t0 + 6_000 });
  store.react({ confessionId: a.confession.id, reaction: 'fire', voterKey: 'v2', now: t0 + 6_100 });

  const all = store.getPublicList(t0 + 7_000);
  const byNewest = filterAndSortConfessions(all, { sort: 'newest' });
  assert.equal(byNewest[0].id, b.confession.id);

  const byRelatable = filterAndSortConfessions(all, { sort: 'relatable' });
  assert.equal(byRelatable[0].id, a.confession.id);

  const byInst = filterAndSortConfessions(all, {
    institute: 'Dhaka Polytechnic Institute',
  });
  assert.equal(byInst.length, 1);
  assert.equal(byInst[0].id, a.confession.id);

  const byCat = filterAndSortConfessions(all, { category: 'crush' });
  assert.equal(byCat.length, 1);
  assert.equal(byCat[0].id, b.confession.id);
});

test('Server safety filter rejects phone numbers, URLs, handles, and sexual/abusive confessions', () => {
  const badSamples = [
    'Call me on 01712345678 after class near the gate',
    'Message me at @my_insta_handle for notes please',
    'Join my group at https://t.me/spamgroup right now',
    'Looking for s*xchat tonight anyone free?',
  ];
  for (const sample of badSamples) {
    const res = filterMessageWithServerRules(sample);
    assert.equal(
      res.triggered || res.flaggedBlur,
      true,
      `Expected safety filter to block: ${sample}`,
    );
  }

  const cleanBangla = filterMessageWithServerRules(
    'আজকে ৩য় শিফটের ল্যাব ক্লাসে মাল্টিমিটার পুড়ে গেছে ভাই!',
  );
  assert.equal(cleanBangla.triggered, false);
  assert.equal(cleanBangla.flaggedBlur, false);
});

test('4:5 Confession Card PNG model, expiry formatting, and word wrapper work cleanly', () => {
  assert.equal(CONFESSION_CARD_WIDTH, 1080);
  assert.equal(CONFESSION_CARD_HEIGHT, 1350);

  const t0 = 1_700_000_000_000;
  assert.equal(
    formatConfessionExpiresIn(t0 + 5 * 60 * 60 * 1000, t0, 'en'),
    'Expires in 5h',
  );
  assert.equal(
    formatConfessionExpiresIn(t0 + 45 * 60 * 1000, t0, 'bn'),
    '45মি বাকি',
  );
  assert.equal(
    formatConfessionExpiresIn(t0 + 24 * 60 * 60 * 1000 + 5_000, t0, 'bn'),
    '24ঘণ্টা বাকি',
  );
  assert.equal(
    formatConfessionExpiresIn(t0 + 24 * 60 * 60 * 1000 + 5_000, t0, 'en'),
    'Expires in 24h',
  );

  const model = buildConfessionCardModel(
    {
      id: 'cf_1',
      text: 'ল্যাব রিপোর্ট জমা দেয়ার আগের রাতে কারেন্ট চলে যাওয়াটাই আসল প্যারা!',
      institute: 'Dhaka Polytechnic Institute',
      department: 'Electrical',
      category: 'lab_pain',
      createdAt: t0,
      expiresAt: t0 + 23 * 60 * 60 * 1000,
      reactions: { heart: 4, laugh: 2, fire: 1, hug: 3 },
      totalReactions: 10,
    },
    'bn',
    t0,
  );
  assert.equal(model.categoryLabel, 'ল্যাব প্যারা');
  assert.equal(model.departmentBadge, 'Electrical');
  assert.equal(model.expiresLabel, '23ঘণ্টা বাকি');

  const lines = wrapCanvasText(
    'One two three four five six seven',
    10,
    (s) => s.length,
  );
  assert.ok(lines.length >= 3);
  for (const line of lines) {
    assert.ok(line.length <= 10);
  }
});
