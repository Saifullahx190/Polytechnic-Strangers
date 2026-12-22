import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AdminAuthManager } from './moderation.ts';
import {
  HighShieldController,
  buildSecurityHeaders,
  isAllowedWebSocketOrigin,
} from './ddosGuard.ts';
import { buildServerHealthTelemetry } from './scaling.ts';
import { ActivityTickerBuffer } from '../src/shared/activityTicker.ts';
import {
  CODEPAD_MAX_BYTES,
  tokenizeCodeLine,
  validateCodepadPayload,
} from '../src/shared/engineeringLab.ts';

describe('V5.0 Release Certification — Security, Zero-PII & Fail-Closed Hardening', () => {
  it('AdminAuthManager fails closed with 404 when ADMIN_SECRET is unset and 401 on invalid credentials', () => {
    const unconfigured = new AdminAuthManager(undefined);
    assert.equal(unconfigured.isConfigured(), false);
    assert.deepEqual(unconfigured.authenticateHeaders({}), {
      ok: false,
      status: 404,
      error: 'Not found',
    });
    assert.deepEqual(
      unconfigured.authenticateHeaders({ authorization: 'Bearer anything' }),
      {
        ok: false,
        status: 404,
        error: 'Not found',
      },
    );

    const configured = new AdminAuthManager('super-strong-v5-secret');
    assert.equal(configured.isConfigured(), true);
    assert.deepEqual(configured.authenticateHeaders({}), {
      ok: false,
      status: 401,
      error: 'Unauthorized',
    });
    assert.deepEqual(
      configured.authenticateHeaders({ authorization: 'Bearer wrong-secret' }),
      {
        ok: false,
        status: 401,
        error: 'Unauthorized',
      },
    );

    const session = configured.createSession(1000);
    const authed = configured.authenticateHeaders(
      { authorization: `Bearer ${session.token}` },
      2000,
    );
    assert.equal(authed.ok, true);
  });

  it('CSP preserves worker-src self blob:, object-src none, and strict API Permissions-Policy', () => {
    const htmlHeaders = buildSecurityHeaders({
      isApiRoute: false,
      allowPreviewIframe: false,
      enableAdsense: false,
    });
    const csp = htmlHeaders['Content-Security-Policy'];
    assert.match(csp, /worker-src 'self' blob:/);
    assert.match(csp, /media-src 'self' blob:/);
    assert.match(csp, /object-src 'none'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.equal(htmlHeaders['X-Frame-Options'], 'DENY');
    assert.equal(htmlHeaders['X-Content-Type-Options'], 'nosniff');

    const apiHeaders = buildSecurityHeaders({
      isApiRoute: true,
      allowPreviewIframe: true,
      enableAdsense: true,
    });
    assert.equal(apiHeaders['X-Frame-Options'], 'DENY');
    assert.match(apiHeaders['Permissions-Policy'], /microphone=\(\)/);
    assert.doesNotMatch(
      apiHeaders['Content-Security-Policy'],
      /googlesyndication/,
    );
  });

  it('/health telemetry & Auto-Shield transition logs contain zero IPs, tokens, or PII', () => {
    const shield = new HighShieldController({
      baseMaxConnectionsPerIp: 25,
      autoThreshold: 5,
      autoDurationMs: 600_000,
    });
    const now = 1_750_000_000_000;
    for (let i = 0; i < 6; i += 1) {
      shield.recordSignal('http_rate_limit', 1, now + i * 100);
    }

    const telemetry = buildServerHealthTelemetry({
      activeConnections: 120,
      activeRooms: 48,
      activeE2eeRooms: 46,
      activeP2pRooms: 30,
      waitingQueueDepth: 4,
      eventLoopLagMs: 1.4,
      stateAdapter: 'in-memory',
      backpressureSkipped: 0,
      maxConnectionsPerIp: shield.getEffectiveMaxConnectionsPerIp(),
      maxTotalConnections: shield.getMaxTotalConnections(),
      highShieldMode: shield.isEnabled(),
      highShieldActivatedAt: shield.getActivatedAt(),
      autoShield: shield.getSnapshot(now + 1000),
    });

    const serialized = JSON.stringify(telemetry);
    assert.equal(telemetry.highShieldMode, true);
    assert.equal(telemetry.autoShield?.mode, 'auto');
    // Must never contain IPv4 addresses, Bearer tokens, or admin secrets
    assert.doesNotMatch(serialized, /\b\d{1,3}(?:\.\d{1,3}){3}\b/);
    assert.doesNotMatch(serialized, /bearer|secret|password|cookie/i);
  });

  it('Ambient ActivityTickerBuffer sanitizes control characters and never leaks raw PII', () => {
    const ticker = new ActivityTickerBuffer();
    const item = ticker.recordMatch({
      instituteA: 'Dhaka Polytechnic Institute\u202E<script>',
      instituteB: 'Chattogram Polytechnic Institute',
      departmentA: 'CST / Computer',
      departmentB: 'Electrical',
      now: 100_000,
    });
    assert.ok(item);
    assert.doesNotMatch(item.textEn, /[\u202E\u0000-\u001F]/);
    assert.doesNotMatch(item.textBn, /[\u202E\u0000-\u001F]/);
    assert.ok(item.textEn.length <= 84);
  });

  it('Codepad validation & tokenizer keep HTML/script payloads strictly bounded plain text', () => {
    const xssPayload = '<img src=x onerror=alert(1)><script>eval("pwn")</script>';
    const validated = validateCodepadPayload({
      language: 'html',
      code: xssPayload,
      revision: 1,
    });
    assert.ok(validated);
    assert.equal(validated.code, xssPayload);

    // Tokenizer returns plain text segments for safe React span rendering — never mutates into executable HTML
    const tokens = tokenizeCodeLine(validated.code, 'html');
    assert.equal(tokens.map((t) => t.text).join(''), xssPayload);

    // Strict 4 KB byte cap rejects oversized codepad payloads
    const oversized = validateCodepadPayload({
      language: 'javascript',
      code: 'a'.repeat(CODEPAD_MAX_BYTES + 128),
      revision: 2,
    });
    assert.equal(oversized, null);
  });

  it('WebSocket Origin guard blocks cross-origin hijacking while allowing same-origin & allowlisted hosts', () => {
    assert.equal(
      isAllowedWebSocketOrigin({
        originHeader: 'https://evil.example',
        hostHeader: 'polytechnicstrangers.bd',
      }).ok,
      false,
    );
    assert.equal(
      isAllowedWebSocketOrigin({
        originHeader: 'https://polytechnicstrangers.bd',
        hostHeader: 'polytechnicstrangers.bd',
      }).ok,
      true,
    );
  });
});
