import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  BroadcastCoalescer,
  DEFAULT_MAX_CONNECTIONS_PER_IP,
  EventLoopLagMonitor,
  TokenBucketLimiter,
  WS_BACKPRESSURE_LIMIT_BYTES,
  buildServerHealthTelemetry,
  parseMaxConnectionsPerIp,
  type BackpressureSocketLike,
} from './scaling.ts';
import { InMemoryStateAdapter, createStateAdapter } from './stateAdapter.ts';

test('parseMaxConnectionsPerIp defaults to 25 and clamps within [1, 200]', () => {
  assert.equal(parseMaxConnectionsPerIp(undefined), DEFAULT_MAX_CONNECTIONS_PER_IP);
  assert.equal(parseMaxConnectionsPerIp(''), 25);
  assert.equal(parseMaxConnectionsPerIp('abc'), 25);
  assert.equal(parseMaxConnectionsPerIp('0'), 25);
  assert.equal(parseMaxConnectionsPerIp('-10'), 25);
  assert.equal(parseMaxConnectionsPerIp('1'), 1);
  assert.equal(parseMaxConnectionsPerIp('40'), 40);
  assert.equal(parseMaxConnectionsPerIp('999'), 200);
});

test('TokenBucketLimiter enforces burst, smooth refill, TTL prune, and maxKeys cap', () => {
  const limiter = new TokenBucketLimiter({
    capacity: 3,
    refillPerSec: 1,
    maxKeys: 3,
    idleTtlMs: 10_000,
  });

  const t0 = 100_000;
  assert.equal(limiter.consume('s1', 1, t0), true);
  assert.equal(limiter.consume('s1', 1, t0), true);
  assert.equal(limiter.consume('s1', 1, t0), true);
  assert.equal(limiter.consume('s1', 1, t0), false);

  // After 1 second, 1 token has refilled
  assert.equal(limiter.consume('s1', 1, t0 + 1_000), true);
  assert.equal(limiter.consume('s1', 1, t0 + 1_000), false);

  // Fill up to maxKeys cap and verify bounded size
  limiter.consume('s2', 1, t0 + 2_000);
  limiter.consume('s3', 1, t0 + 2_000);
  limiter.consume('s4', 1, t0 + 2_000);
  assert.ok(limiter.size() <= 3);

  // Prune idle entries past idleTtlMs
  const pruned = limiter.prune(t0 + 20_000);
  assert.equal(pruned, 3);
  assert.equal(limiter.size(), 0);
});

test('BroadcastCoalescer coalesces dirty ticks, pre-serializes once, dedupes unchanged payloads, and guards backpressure', () => {
  const emittedFast: Array<{ event: string; payload: unknown; json?: string }> = [];
  const emittedSlow: Array<{ event: string; payload: unknown; json?: string }> = [];

  const fastSocket: BackpressureSocketLike = {
    id: 'fast-1',
    connected: true,
    getBufferedAmount: () => 0,
    emit(event, payload, json) {
      emittedFast.push({ event, payload, json });
    },
  };
  const slowSocket: BackpressureSocketLike = {
    id: 'slow-1',
    connected: true,
    getBufferedAmount: () => WS_BACKPRESSURE_LIMIT_BYTES + 1024,
    emit(event, payload, json) {
      emittedSlow.push({ event, payload, json });
    },
  };
  const disconnectedSocket: BackpressureSocketLike = {
    id: 'closed-1',
    connected: false,
    getBufferedAmount: () => 0,
    emit() {
      throw new Error('Should not emit to disconnected socket');
    },
  };

  let onlineCount = 10;
  let buildCalls = 0;
  const coalescer = new BroadcastCoalescer({
    intervalMs: 3_000,
    backpressureLimitBytes: WS_BACKPRESSURE_LIMIT_BYTES,
    getSockets: () => [fastSocket, slowSocket, disconnectedSocket],
  });

  coalescer.registerChannel('online', {
    event: 'online_count',
    buildPayload: () => {
      buildCalls += 1;
      return { count: onlineCount };
    },
  });

  // Multiple rapid dirty marks coalesce into a single flush
  coalescer.markDirty('online');
  coalescer.markDirty('online');
  coalescer.markDirty('online');
  const first = coalescer.flushNow();

  assert.equal(first.emittedChannels, 1);
  assert.equal(first.skippedSlowSockets, 1);
  assert.equal(buildCalls, 1);
  assert.equal(emittedFast.length, 1);
  assert.equal(emittedFast[0].json, JSON.stringify({ count: 10 }));
  assert.equal(emittedSlow.length, 0);

  // Marking dirty with identical payload skips broadcast (zero churn)
  coalescer.markDirty('online');
  const second = coalescer.flushNow();
  assert.equal(second.emittedChannels, 0);
  assert.equal(emittedFast.length, 1);
  assert.equal(coalescer.getMetrics().ticksSkippedUnchanged, 1);

  // Updating payload broadcasts again
  onlineCount = 12;
  coalescer.markDirty('online');
  const third = coalescer.flushNow();
  assert.equal(third.emittedChannels, 1);
  assert.equal(emittedFast.length, 2);
  assert.equal(coalescer.getMetrics().socketsSkippedBackpressure, 2);
});

test('InMemoryStateAdapter manages counters, campus aggregation, polls, IP bans, cooldowns, bounds, and pub/sub', async () => {
  const adapter = new InMemoryStateAdapter({
    maxCounters: 2,
    maxBans: 2,
    maxCooldowns: 2,
  });

  assert.equal(adapter.mode, 'in-memory');

  // Counters + bounded eviction
  assert.equal(await adapter.incrementCounter('online', 5), 5);
  assert.equal(await adapter.getCounter('online'), 5);
  await adapter.setCounter('rooms', 2);
  await adapter.setCounter('extra', 9);
  assert.equal(await adapter.getCounter('extra'), 9);

  // Multi-node campus activity aggregation + TTL expiry
  const now = Date.now();
  await adapter.setCampusActivity('node-a', { 'Dhaka Polytechnic Institute': 4 }, 10_000);
  await adapter.setCampusActivity('node-b', { 'Dhaka Polytechnic Institute': 3, 'Bogura Polytechnic Institute': 2 }, 10_000);
  const aggregated = await adapter.getAggregatedCampusActivity(now + 1_000);
  assert.equal(aggregated['Dhaka Polytechnic Institute'], 7);
  assert.equal(aggregated['Bogura Polytechnic Institute'], 2);

  const afterExpiry = await adapter.getAggregatedCampusActivity(now + 60_000);
  assert.deepEqual(afterExpiry, {});

  // Poll tallies
  assert.equal(await adapter.incrementPollOption('2026-12-20', 'poll-1', 'opt-a'), 1);
  assert.equal(await adapter.incrementPollOption('2026-12-20', 'poll-1', 'opt-a'), 2);
  assert.equal(await adapter.incrementPollOption('2026-12-20', 'poll-1', 'opt-b'), 1);
  assert.deepEqual(await adapter.getPollTallies('2026-12-20', 'poll-1'), {
    'opt-a': 2,
    'opt-b': 1,
  });

  // IP Bans + expiry
  await adapter.setIpBan(
    {
      ip: '203.0.113.10',
      reason: 'Abuse',
      source: 'admin',
      bannedAt: now,
      expiresAt: now + 5_000,
    },
    now,
  );
  assert.ok(await adapter.getIpBan('203.0.113.10', now + 1_000));
  assert.equal(await adapter.getIpBan('203.0.113.10', now + 6_000), null);

  // Cooldowns + expiry
  await adapter.setCooldown('ip:203.0.113.11', now + 5_000, now);
  assert.equal(await adapter.getCooldown('ip:203.0.113.11', now + 1_000), now + 5_000);
  assert.equal(await adapter.getCooldown('ip:203.0.113.11', now + 6_000), null);

  // Pub/Sub publish + unsubscribe + subscriber error isolation
  const received: string[] = [];
  const unsub1 = await adapter.subscribe('ban_broadcast', (msg) => {
    received.push(msg);
  });
  const unsub2 = await adapter.subscribe('ban_broadcast', () => {
    throw new Error('Subscriber crash should be isolated');
  });
  await adapter.publish('ban_broadcast', '{"ip":"198.51.100.1"}');
  assert.deepEqual(received, ['{"ip":"198.51.100.1"}']);

  await unsub1();
  await unsub2();
  await adapter.publish('ban_broadcast', '{"ip":"198.51.100.2"}');
  assert.equal(received.length, 1);

  await adapter.close();
});

test('createStateAdapter defaults to in-memory and never crashes or logs credentials on fallback', async () => {
  const logs: string[] = [];
  const quietLogger = {
    info: (msg: string) => logs.push(msg),
    warn: (msg: string) => logs.push(msg),
  };

  const defaultAdapter = await createStateAdapter({ logger: quietLogger });
  assert.equal(defaultAdapter.mode, 'in-memory');
  await defaultAdapter.close();

  const secretPass = 'SuperSecretRedisPassword999';
  const fallbackAdapter = await createStateAdapter({
    redisUrl: `redis://user:${secretPass}@127.0.0.1:6399`,
    logger: quietLogger,
  });
  assert.equal(fallbackAdapter.mode, 'in-memory');
  await fallbackAdapter.close();

  for (const line of logs) {
    assert.equal(line.includes(secretPass), false, 'Logger must never leak Redis credentials');
  }
});

test('buildServerHealthTelemetry and EventLoopLagMonitor report accurate normalized metrics', () => {
  const monitor = new EventLoopLagMonitor(50);
  monitor.start();
  assert.equal(typeof monitor.getLagMs(), 'number');
  monitor.stop();

  const health = buildServerHealthTelemetry({
    activeConnections: 42,
    activeRooms: 17,
    waitingQueueDepth: 8,
    eventLoopLagMs: 4.26,
    stateAdapter: 'in-memory',
    backpressureSkipped: 3,
    maxConnectionsPerIp: 25,
    uptimeSec: 3661.8,
    memoryUsage: {
      rss: 128 * 1024 * 1024,
      heapUsed: 64.5 * 1024 * 1024,
      heapTotal: 96 * 1024 * 1024,
      external: 0,
      arrayBuffers: 0,
    },
  });

  assert.equal(health.status, 'ok');
  assert.equal(health.uptime, 3661);
  assert.equal(health.onlineCount, 42);
  assert.equal(health.activeConnections, 42);
  assert.equal(health.activeRooms, 17);
  assert.equal(health.waitingQueueDepth, 8);
  assert.equal(health.memory.rssMb, 128);
  assert.equal(health.memory.heapUsedMb, 64.5);
  assert.equal(health.memory.heapTotalMb, 96);
  assert.equal(health.eventLoopLagMs, 4.3);
  assert.equal(health.stateAdapter, 'in-memory');
  assert.equal(health.backpressureSkipped, 3);
  assert.equal(health.maxConnectionsPerIp, 25);
});

test('Global Hind Siliguri Bangla typography & PM2 ecosystem config are properly configured', () => {
  const root = process.cwd();
  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(
    indexHtml.includes('Hind+Siliguri:wght@400;500;600;700'),
    'index.html must load Hind Siliguri weights 400, 500, 600, 700',
  );
  assert.ok(indexHtml.includes('display=swap'), 'index.html must use display=swap');
  assert.ok(indexHtml.includes('rel="preconnect"'), 'index.html must preconnect to Google Fonts');

  const indexCss = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
  assert.ok(indexCss.includes('"Hind Siliguri"'), 'src/index.css must include Hind Siliguri in font stack');
  assert.ok(indexCss.includes('html[lang="bn"]'), 'src/index.css must tune Bangla line-height for zero matra clipping');

  const storyExport = fs.readFileSync(path.join(root, 'src/utils/storyCardExport.ts'), 'utf8');
  assert.ok(storyExport.includes('Hind Siliguri'), 'Story Card PNG exporter must include Hind Siliguri');

  const chatExport = fs.readFileSync(path.join(root, 'src/utils/chatImageExport.ts'), 'utf8');
  assert.ok(chatExport.includes('Hind Siliguri'), 'Chat Image PNG exporter must include Hind Siliguri');

  const pm2Config = fs.readFileSync(path.join(root, 'ecosystem.config.cjs'), 'utf8');
  assert.ok(pm2Config.includes('max_memory_restart'), 'ecosystem.config.cjs must set max_memory_restart');
  assert.ok(pm2Config.includes('kill_timeout'), 'ecosystem.config.cjs must configure graceful kill_timeout');
});
