import test from 'node:test';
import assert from 'node:assert/strict';
import { filterMessageWithServerRules } from './safetyFilter.ts';
import {
  ADMIN_24H_BAN_MS,
  AbuseReportTracker,
  AdminAuthManager,
  IpBanStore,
  STRIKE_COOLDOWN_MS,
  STRIKE_IP_BAN_MS,
  TWO_REPORT_BAN_MS,
  TWO_REPORT_WINDOW_MS,
  evaluateStrikeEscalation,
  isAbuseAutoBanReason,
} from './moderation.ts';

test('catches obfuscated creep & sexual solicitation patterns (English, Banglish, Bengali) and flags Auto-Blur', () => {
  const creepInputs = [
    'want s*x tonight?',
    'lets do s.e.x',
    's3x chat pls',
    'feeling horny rn',
    'any sexchat?',
    'send nude pls',
    'p0rn link',
    'h0rny girl?',
    'n*des?',
    'paid vc available?',
    'সেক্স চ্যাট করবা?',
    'বুক দেখাও',
    'chudbo tomake',
  ];

  for (const input of creepInputs) {
    const res = filterMessageWithServerRules(input);
    assert.equal(res.triggered, true, `Expected "${input}" to trigger filter`);
    assert.equal(res.flaggedBlur, true, `Expected "${input}" to trigger Auto-Blur`);
    assert.ok(
      res.sanitizedText.includes('***'),
      `Expected "${input}" to be masked with ***`,
    );
  }
});

test('flags medium-risk suggestive messages for Auto-Blur without false-positiving clean student chat', () => {
  const medium1 = filterMessageWithServerRules('paid?');
  assert.equal(medium1.flaggedBlur, true);
  assert.equal(medium1.riskLevel, 'medium');

  const medium2 = filterMessageWithServerRules('pic dao ekhon');
  assert.equal(medium2.flaggedBlur, true);
  assert.equal(medium2.riskLevel, 'medium');

  const medium3 = filterMessageWithServerRules('ভিডিও কল দিবা?');
  assert.equal(medium3.flaggedBlur, true);

  // Clean student messages must NOT trigger Auto-Blur or safety strikes
  const cleanMessages = [
    'I paid my semester fee at Dhaka Polytechnic today',
    'Which chapter is coming in the CST digital electronics board exam?',
    'Assalamu Alaikum! কেমন আছো? কোন ডিপার্টমেন্ট?',
    'AutoCAD assignment জমা দিয়েছো?',
  ];
  for (const msg of cleanMessages) {
    const res = filterMessageWithServerRules(msg);
    assert.equal(res.triggered, false, `Clean msg should not trigger: "${msg}"`);
    assert.equal(res.flaggedBlur, false, `Clean msg should not blur: "${msg}"`);
  }
});

test('escalates filter strikes: 1st warning -> 2nd 5-min cooldown -> 3rd 30-min IP ban', () => {
  const now = 1_700_000_000_000;

  const s1 = evaluateStrikeEscalation(0, now);
  assert.equal(s1.action, 'warning');
  assert.equal(s1.strikes, 1);
  assert.equal(s1.cooldownUntil, null);
  assert.equal(s1.banDurationMs, null);

  const s2 = evaluateStrikeEscalation(1, now);
  assert.equal(s2.action, 'cooldown');
  assert.equal(s2.strikes, 2);
  assert.equal(s2.cooldownUntil, now + STRIKE_COOLDOWN_MS);
  assert.equal(s2.banDurationMs, null);

  const s3 = evaluateStrikeEscalation(2, now);
  assert.equal(s3.action, 'ip_ban');
  assert.equal(s3.strikes, 3);
  assert.equal(s3.cooldownUntil, null);
  assert.equal(s3.banDurationMs, STRIKE_IP_BAN_MS);
});

test('2-Report Auto-IP-Ban requires 2 distinct strangers within 15 minutes and respects expiry', () => {
  const tracker = new AbuseReportTracker();
  const base = 1_700_000_000_000;

  // Same reporter submitting twice does NOT trigger auto-ban
  const r1 = tracker.recordReport('203.0.113.10', 'student_A', base);
  assert.equal(r1.shouldAutoBan, false);
  assert.equal(r1.distinctReporters, 1);

  const r1Dup = tracker.recordReport('203.0.113.10', 'student_A', base + 60_000);
  assert.equal(r1Dup.shouldAutoBan, false);
  assert.equal(r1Dup.distinctReporters, 1);

  // A 2nd distinct stranger within 15 minutes DOES trigger auto-ban
  const r2 = tracker.recordReport(
    '203.0.113.10',
    'student_B',
    base + 5 * 60_000,
  );
  assert.equal(r2.shouldAutoBan, true);
  assert.equal(r2.distinctReporters, 2);

  // If 1st report expired (> 15m), 2nd stranger only counts as 1
  const r3 = tracker.recordReport('203.0.113.99', 'student_C', base);
  assert.equal(r3.shouldAutoBan, false);
  const r4 = tracker.recordReport(
    '203.0.113.99',
    'student_D',
    base + TWO_REPORT_WINDOW_MS + 1000,
  );
  assert.equal(r4.shouldAutoBan, false);
  assert.equal(r4.distinctReporters, 1);

  assert.equal(isAbuseAutoBanReason('Abuse or harassment'), true);
  assert.equal(isAbuseAutoBanReason('Underage or unsafe'), true);
  assert.equal(isAbuseAutoBanReason('Spam, ads or selling'), false);
});

test('IpBanStore supports temporary (2h / 24h) and permanent bans, expiry, and unbanning', () => {
  const store = new IpBanStore();
  const now = 1_700_000_000_000;

  store.banIp('198.51.100.5', TWO_REPORT_BAN_MS, 'Auto-ban', 'auto_report', now);
  assert.equal(store.isBanned('198.51.100.5', now + 1000), true);
  assert.equal(store.isBanned('198.51.100.5', now + TWO_REPORT_BAN_MS + 1), false);

  store.banIp('198.51.100.6', null, 'Permanent harassment', 'admin', now);
  assert.equal(store.isBanned('198.51.100.6', now + ADMIN_24H_BAN_MS * 365), true);
  assert.equal(store.unbanIp('198.51.100.6'), true);
  assert.equal(store.isBanned('198.51.100.6', now), false);
});

test('AdminAuthManager fails closed with 404 when unset, 401 when wrong, and 200 with valid session', () => {
  const unsetAuth = new AdminAuthManager('');
  assert.equal(unsetAuth.isConfigured(), false);
  const res404 = unsetAuth.authenticateHeaders({});
  assert.equal(res404.ok, false);
  if (!res404.ok) assert.equal(res404.status, 404);

  const auth = new AdminAuthManager('super-secret-poly-admin-key');
  assert.equal(auth.isConfigured(), true);
  assert.equal(auth.verifySecret('wrong-key'), false);
  assert.equal(auth.verifySecret('super-secret-poly-admin-key'), true);

  const res401 = auth.authenticateHeaders({ authorization: 'Bearer wrong' });
  assert.equal(res401.ok, false);
  if (!res401.ok) assert.equal(res401.status, 401);

  const session = auth.createSession();
  const resOk = auth.authenticateHeaders({
    authorization: `Bearer ${session.token}`,
  });
  assert.equal(resOk.ok, true);

  auth.revokeSession(session.token);
  const resRevoked = auth.authenticateHeaders({
    authorization: `Bearer ${session.token}`,
  });
  assert.equal(resRevoked.ok, false);
  if (!resRevoked.ok) assert.equal(resRevoked.status, 401);
});
