import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RollingFloodWindow,
  RollingLatencyBuffer,
  computePercentiles,
} from './telemetry.ts';
import {
  HighShieldController,
  MAX_AUTO_SHIELD_EVENTS,
  parseAutoShieldDurationMs,
  parseAutoShieldThreshold,
} from './ddosGuard.ts';
import { buildServerHealthTelemetry } from './scaling.ts';

test('computePercentiles returns zeros for empty sample list', () => {
  assert.deepEqual(computePercentiles([]), {
    p50: 0,
    p95: 0,
    p99: 0,
    samples: 0,
  });
});

test('computePercentiles computes exact nearest-rank p50, p95, p99 on unsorted inputs', () => {
  const values: number[] = [];
  for (let i = 100; i >= 1; i -= 1) {
    values.push(i);
  }
  const result = computePercentiles(values);
  assert.equal(result.samples, 100);
  assert.equal(result.p50, 50);
  assert.equal(result.p95, 95);
  assert.equal(result.p99, 99);
});

test('RollingLatencyBuffer maintains bounded capacity with wrap-around and ignores invalid values', () => {
  const buf = new RollingLatencyBuffer(16);
  buf.record(-5);
  buf.record(Number.NaN);
  buf.record(Number.POSITIVE_INFINITY);
  assert.equal(buf.size(), 0);

  // Fill with 100ms samples first
  for (let i = 0; i < 16; i += 1) {
    buf.record(100);
  }
  assert.equal(buf.size(), 16);
  assert.equal(buf.getPercentiles().p50, 100);

  // Overwrite entire ring buffer with 1..16ms samples
  for (let i = 1; i <= 16; i += 1) {
    buf.record(i);
  }
  assert.equal(buf.size(), 16);
  const pct = buf.getPercentiles();
  assert.equal(pct.samples, 16);
  assert.equal(pct.p50, 8);
  assert.equal(pct.p95, 16);
  assert.equal(pct.p99, 16);
});

test('RollingFloodWindow tracks 60-second rolling flood signals and expires stale buckets', () => {
  const win = new RollingFloodWindow(60);
  const t0 = 1_700_000_000_000;

  win.record('http_rate_limit', 10, t0);
  win.record('ws_upgrade_burst', 5, t0 + 10_000);
  win.record('malformed_payload', 3, t0 + 30_000);

  const mid = win.getSnapshot(t0 + 45_000);
  assert.equal(mid.httpRateLimits, 10);
  assert.equal(mid.wsUpgradeBursts, 5);
  assert.equal(mid.malformedPayloads, 3);
  assert.equal(mid.total, 18);

  // At t0 + 65s, the t0 bucket (10 http_rate_limit) has aged out of the 60s window
  const aged = win.getSnapshot(t0 + 65_000);
  assert.equal(aged.httpRateLimits, 0);
  assert.equal(aged.wsUpgradeBursts, 5);
  assert.equal(aged.malformedPayloads, 3);
  assert.equal(aged.total, 8);

  // After > 60s of full quiet, all buckets expire to 0
  const quiet = win.getSnapshot(t0 + 200_000);
  assert.equal(quiet.total, 0);
});

test('HighShieldController auto-engages on flood pressure, extends under sustained attack, and auto-recovers once calm', () => {
  const t0 = 1_700_000_000_000;
  const durationMs = 10 * 60 * 1000;
  const ctrl = new HighShieldController({
    baseMaxConnectionsPerIp: 24,
    autoThreshold: 20,
    autoDurationMs: durationMs,
  });

  assert.equal(ctrl.getMode(), 'normal');
  assert.equal(ctrl.isEnabled(), false);
  assert.equal(ctrl.getEffectiveMaxConnectionsPerIp(), 24);
  assert.equal(ctrl.scaleLimit(40), 40);

  // 19 signals stays normal (below threshold of 20)
  const below = ctrl.recordSignal('http_rate_limit', 19, t0);
  assert.equal(below.triggered, false);
  assert.equal(ctrl.getMode(), 'normal');
  assert.equal(ctrl.isEnabled(), false);

  // 20th signal crosses threshold -> auto-engages for 10 minutes
  const hit = ctrl.recordSignal('ws_upgrade_burst', 1, t0 + 1_000);
  assert.equal(hit.triggered, true);
  assert.equal(hit.mode, 'auto');
  assert.equal(ctrl.isEnabled(), true);
  assert.equal(ctrl.getEffectiveMaxConnectionsPerIp(), 12);
  assert.equal(ctrl.scaleLimit(40), 20);
  assert.equal(ctrl.getAutoExpiresAt(), t0 + 1_000 + durationMs);

  // Mid-window (after 5 min of calm): still engaged until 10m window expires
  const mid = ctrl.evaluate(t0 + 5 * 60 * 1000);
  assert.equal(mid.mode, 'auto');
  assert.equal(ctrl.isEnabled(), true);

  // At 10m expiry, if attack pressure is still above recovery threshold (25% of 20 = 5), extend without flapping
  const expiryAt = t0 + 1_000 + durationMs;
  ctrl.recordSignal('malformed_payload', 8, expiryAt - 5_000);
  const extended = ctrl.evaluate(expiryAt);
  assert.equal(extended.mode, 'auto');
  assert.equal(ctrl.isEnabled(), true);
  assert.ok((ctrl.getAutoExpiresAt() ?? 0) > expiryAt);

  // Once extended window expires AND pressure has calmed (0 <= 5), auto-recover to normal
  const extendedExpiry = ctrl.getAutoExpiresAt()!;
  const recovered = ctrl.evaluate(extendedExpiry + 65_000);
  assert.equal(recovered.recovered, true);
  assert.equal(recovered.mode, 'normal');
  assert.equal(ctrl.isEnabled(), false);
  assert.equal(ctrl.getEffectiveMaxConnectionsPerIp(), 24);

  const snap = ctrl.getSnapshot(extendedExpiry + 65_000);
  assert.equal(snap.recentEvents[0]?.action, 'auto_recovered');
  assert.equal(snap.recentEvents[1]?.action, 'auto_extended');
  assert.equal(snap.recentEvents[2]?.action, 'auto_engaged');
});

test('HighShieldController enforces strict manual override precedence and resumeAuto restores self-healing', () => {
  const t0 = 1_700_000_000_000;
  const ctrl = new HighShieldController({
    baseMaxConnectionsPerIp: 20,
    autoThreshold: 10,
    autoDurationMs: 10 * 60 * 1000,
  });

  // Manual ON stays locked even after 30 minutes of calm traffic
  ctrl.setEnabled(true, t0);
  assert.equal(ctrl.getMode(), 'manual_on');
  assert.equal(ctrl.isEnabled(), true);
  ctrl.evaluate(t0 + 30 * 60 * 1000);
  assert.equal(ctrl.getMode(), 'manual_on');
  assert.equal(ctrl.isEnabled(), true);

  // Manual OFF suppresses autonomous auto-engage even under flood pressure
  ctrl.setEnabled(false, t0 + 31 * 60 * 1000);
  assert.equal(ctrl.getMode(), 'manual_off');
  assert.equal(ctrl.isEnabled(), false);
  const suppressed = ctrl.recordSignal(
    'http_rate_limit',
    50,
    t0 + 31 * 60 * 1000 + 1_000,
  );
  assert.equal(suppressed.triggered, false);
  assert.equal(ctrl.getMode(), 'manual_off');
  assert.equal(ctrl.isEnabled(), false);

  // resumeAuto restores autonomous monitoring; next flood spike triggers auto-shield
  ctrl.resumeAuto(t0 + 35 * 60 * 1000);
  assert.equal(ctrl.getMode(), 'normal');
  const autoAgain = ctrl.recordSignal(
    'ws_upgrade_burst',
    12,
    t0 + 35 * 60 * 1000 + 2_000,
  );
  assert.equal(autoAgain.triggered, true);
  assert.equal(ctrl.getMode(), 'auto');
  assert.equal(ctrl.isEnabled(), true);
});

test('HighShieldController caps event ring buffer at 10 events with zero PII', () => {
  const t0 = 1_700_000_000_000;
  const ctrl = new HighShieldController({
    baseMaxConnectionsPerIp: 25,
    autoThreshold: 10,
  });

  for (let i = 0; i < 16; i += 1) {
    ctrl.setEnabled(i % 2 === 0, t0 + i * 1_000);
  }

  const snap = ctrl.getSnapshot(t0 + 20_000);
  assert.equal(snap.recentEvents.length, MAX_AUTO_SHIELD_EVENTS);
  // Newest event is first
  assert.ok(snap.recentEvents[0].timestamp >= snap.recentEvents[1].timestamp);

  // Ensure zero PII (no IP addresses or secret fields)
  const serialized = JSON.stringify(snap);
  assert.equal(/\b\d{1,3}(?:\.\d{1,3}){3}\b/.test(serialized), false);
});

test('Auto-Shield env parsers clamp safely and buildServerHealthTelemetry exposes latency and E2E/P2P counts', () => {
  assert.equal(parseAutoShieldThreshold(undefined), 45);
  assert.equal(parseAutoShieldThreshold('2'), 5);
  assert.equal(parseAutoShieldThreshold('99999'), 10_000);
  assert.equal(parseAutoShieldThreshold('60'), 60);

  assert.equal(parseAutoShieldDurationMs(undefined), 10 * 60 * 1000);
  assert.equal(parseAutoShieldDurationMs('0'), 10 * 60 * 1000);
  assert.equal(parseAutoShieldDurationMs('15'), 15 * 60 * 1000);
  assert.equal(parseAutoShieldDurationMs('999'), 120 * 60 * 1000);

  const ctrl = new HighShieldController({ baseMaxConnectionsPerIp: 25 });
  const health = buildServerHealthTelemetry({
    activeConnections: 120,
    activeRooms: 40,
    activeE2eeRooms: 38,
    activeP2pRooms: 22,
    waitingQueueDepth: 3,
    eventLoopLagMs: 4.2,
    httpLatencyMs: { p50: 3.1, p95: 12.4, p99: 21.8, samples: 128 },
    wsLatencyMs: { p50: 0.4, p95: 1.2, p99: 2.9, samples: 256 },
    stateAdapter: 'in-memory',
    backpressureSkipped: 0,
    maxConnectionsPerIp: ctrl.getEffectiveMaxConnectionsPerIp(),
    highShieldMode: ctrl.isEnabled(),
    autoShield: ctrl.getSnapshot(),
  });

  assert.equal(health.activeE2eeRooms, 38);
  assert.equal(health.activeP2pRooms, 22);
  assert.equal(health.latencyMs.http.p95, 12.4);
  assert.equal(health.latencyMs.ws.p99, 2.9);
  assert.equal(health.autoShield?.mode, 'normal');
});
