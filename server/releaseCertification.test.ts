import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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
import {
  DailySponsorMetricsTracker,
  buildSponsorProofSnapshot,
  formatSponsorPitchText,
} from '../src/shared/sponsorProof.ts';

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

describe('V6.0 Final Release Certification — Node ESM Audit & Zero-PII Sponsor Proof Snapshot', () => {
  it('enforces explicit .ts/.js/.json extensions on all relative imports across server.ts, server/, and src/shared/', () => {
    const rootDir = process.cwd();
    const targetFiles = [path.join(rootDir, 'server.ts')];
    for (const dir of ['server', path.join('src', 'shared')]) {
      const fullDir = path.join(rootDir, dir);
      for (const name of fs.readdirSync(fullDir)) {
        if (name.endsWith('.ts') && !name.endsWith('.test.ts')) {
          targetFiles.push(path.join(fullDir, name));
        }
      }
    }

    const importRe = /from\s+['"](\.\.?\/[^'"]+)['"]/g;
    const violations: string[] = [];
    for (const filePath of targetFiles) {
      const source = fs.readFileSync(filePath, 'utf8');
      let match: RegExpExecArray | null;
      while ((match = importRe.exec(source)) !== null) {
        const spec = match[1];
        if (
          !spec.endsWith('.ts') &&
          !spec.endsWith('.js') &&
          !spec.endsWith('.json')
        ) {
          violations.push(`${path.relative(rootDir, filePath)} -> ${spec}`);
        }
      }
    }

    assert.deepEqual(
      violations,
      [],
      `Extensionless Node ESM relative imports detected:\n${violations.join('\n')}`,
    );
    assert.ok(targetFiles.length >= 65);
  });

  it('DailySponsorMetricsTracker deduplicates rooms/duels and resets cleanly at UTC+6 midnight', () => {
    const dayOneMs = Date.UTC(2026, 11, 24, 17, 30, 0); // 2026-12-24 23:30 BST
    const dayTwoMs = Date.UTC(2026, 11, 24, 18, 10, 0); // 2026-12-25 00:10 BST
    const tracker = new DailySponsorMetricsTracker(dayOneMs);

    assert.equal(tracker.recordPeacefulChat('room-1', dayOneMs), true);
    assert.equal(tracker.recordPeacefulChat('room-1', dayOneMs), false);
    assert.equal(tracker.recordPeacefulChat('room-2', dayOneMs), true);

    assert.equal(tracker.recordArcadeDuel('duel-1', dayOneMs), true);
    assert.equal(tracker.recordArcadeDuel('duel-1', dayOneMs), false);

    const beforeMidnight = tracker.getCounts(dayOneMs);
    assert.equal(beforeMidnight.dayKey, '2026-12-24');
    assert.equal(beforeMidnight.completedPeacefulChatsToday, 2);
    assert.equal(beforeMidnight.arcadeDuelsPlayedToday, 1);

    const afterMidnight = tracker.getCounts(dayTwoMs);
    assert.equal(afterMidnight.dayKey, '2026-12-25');
    assert.equal(afterMidnight.completedPeacefulChatsToday, 0);
    assert.equal(afterMidnight.arcadeDuelsPlayedToday, 0);
  });

  it('Sponsor Proof Snapshot & plain-text pitch copy strictly exclude IPs, secrets, tokens, and PII', () => {
    const snapshot = buildSponsorProofSnapshot({
      dayKey: '2026-12-24',
      generatedAt: Date.UTC(2026, 11, 24, 12, 0, 0),
      activeOnlinePulse: 420,
      completedPeacefulChatsToday: 185,
      arcadeDuelsPlayedToday: 74,
      totalIndexedBtebRolls: 148_500,
      totalIndexedBtebSheets: 6,
      activeRooms: 132,
      httpLatencyMs: { p50: 4.2, p95: 18.7, samples: 512 },
      wsLatencyMs: { p50: 1.9, p95: 9.4, samples: 512 },
      uptimeSec: 94_200,
      autoShield: { mode: 'normal', enabled: false, pressure60s: 2 },
    });

    const pitch = formatSponsorPitchText(snapshot, {
      lcpMs: 1120,
      cls: 0.012,
      inpMs: 42,
    });

    const combined = `${JSON.stringify(snapshot)}\n${pitch}`;
    assert.match(pitch, /420 students/);
    assert.match(pitch, /185/);
    assert.match(pitch, /74/);
    assert.match(pitch, /148,500 rolls across 6 official sheets/);
    assert.match(pitch, /LCP 1120ms · CLS 0\.012 · INP 42ms/);
    assert.match(pitch, /Auto-Shield Ready/);

    // Zero-PII & zero-secret guarantee
    assert.doesNotMatch(combined, /\b\d{1,3}(?:\.\d{1,3}){3}\b/);
    assert.doesNotMatch(combined, /bearer|secret|password|cookie|token/i);
  });
});
