import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ExpiringMap,
  SlidingWindowLimiter,
  TURNSTILE_VERIFY_URL,
  extractClientIp,
  isPlainObject,
  verifyTurnstileToken,
} from './security.ts';

test('extractClientIp prioritizes CF-Connecting-IP over X-Forwarded-For and socket IP', () => {
  assert.equal(
    extractClientIp(
      {
        'cf-connecting-ip': '203.0.113.10',
        'x-forwarded-for': '198.51.100.2, 10.0.0.1',
      },
      '::ffff:127.0.0.1',
    ),
    '203.0.113.10',
  );
});

test('extractClientIp uses leftmost valid X-Forwarded-For IP and strips IPv4-mapped prefix', () => {
  assert.equal(
    extractClientIp(
      { 'x-forwarded-for': '198.51.100.42, 172.16.0.5' },
      '::ffff:127.0.0.1',
    ),
    '198.51.100.42',
  );
  assert.equal(extractClientIp({}, '::ffff:192.0.2.5'), '192.0.2.5');
  assert.equal(
    extractClientIp({ 'cf-connecting-ip': 'not-an-ip' }, '::1'),
    '::1',
  );
});

test('verifyTurnstileToken skips cleanly when secret key is unset', async () => {
  const res = await verifyTurnstileToken(undefined, '');
  assert.deepEqual(res, { ok: true, skipped: true });
});

test('verifyTurnstileToken rejects missing tokens and calls Cloudflare endpoint when configured', async () => {
  const missing = await verifyTurnstileToken('', 'secret_test_key', '203.0.113.1');
  assert.equal(missing.ok, false);

  let calledUrl = '';
  let calledBody = '';
  const mockFetch = async (input: URL | RequestInfo, init?: RequestInit) => {
    calledUrl = String(input);
    calledBody = String(init?.body ?? '');
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const ok = await verifyTurnstileToken(
    'cf_valid_token_abc',
    'secret_test_key',
    '203.0.113.9',
    mockFetch as typeof fetch,
  );
  assert.equal(ok.ok, true);
  assert.equal(calledUrl, TURNSTILE_VERIFY_URL);
  assert.ok(calledBody.includes('response=cf_valid_token_abc'));
  assert.ok(calledBody.includes('remoteip=203.0.113.9'));

  const failFetch = async () =>
    new Response(JSON.stringify({ success: false }), { status: 200 });
  const failed = await verifyTurnstileToken(
    'cf_expired_token',
    'secret_test_key',
    '203.0.113.9',
    failFetch as typeof fetch,
  );
  assert.equal(failed.ok, false);
});

test('SlidingWindowLimiter blocks events over threshold and recovers after window', () => {
  const limiter = new SlidingWindowLimiter(1000, 2);
  assert.equal(limiter.allow('203.0.113.5', 100), true);
  assert.equal(limiter.allow('203.0.113.5', 200), true);
  assert.equal(limiter.allow('203.0.113.5', 300), false);
  assert.equal(limiter.allow('203.0.113.5', 1200), true);
  limiter.prune(3000);
  assert.equal(limiter.allow('203.0.113.5', 3000), true);
});

test('SlidingWindowLimiter caps tracked keys to prevent unbounded memory growth', () => {
  const limiter = new SlidingWindowLimiter(5000, 3, 3);
  assert.equal(limiter.allow('k1', 100), true);
  assert.equal(limiter.allow('k2', 110), true);
  assert.equal(limiter.allow('k3', 120), true);
  assert.equal(limiter.size(), 3);
  assert.equal(limiter.allow('k4', 130), true);
  assert.equal(limiter.size(), 3);
});

test('isPlainObject rejects arrays, nulls, and primitives', () => {
  assert.equal(isPlainObject({ a: 1 }), true);
  assert.equal(isPlainObject(Object.create(null)), true);
  assert.equal(isPlainObject(null), false);
  assert.equal(isPlainObject(undefined), false);
  assert.equal(isPlainObject(['a']), false);
  assert.equal(isPlainObject('str'), false);
  assert.equal(isPlainObject(42), false);
});

test('ExpiringMap expires entries by TTL and enforces maxEntries cap', () => {
  const map = new ExpiringMap(2);
  map.set('a', 1100, 1000);
  map.set('b', 1500, 1000);
  assert.equal(map.hasActive('a', 1050), true);
  assert.equal(map.hasActive('a', 1100), false);
  assert.equal(map.getActive('b', 1200), 1500);

  map.set('c', 1750, 1250);
  map.set('d', 1800, 1300);
  assert.equal(map.size(), 2);
  assert.equal(map.prune(2000), 2);
  assert.equal(map.size(), 0);
});
