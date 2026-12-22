import { performance } from 'node:perf_hooks';
import type { StateAdapterMode } from './stateAdapter.ts';
import type { AutoShieldSnapshot } from './ddosGuard.ts';
import type { LatencyPercentiles } from './telemetry.ts';

export const DEFAULT_MAX_CONNECTIONS_PER_IP = 25;
export const MAX_WS_PAYLOAD_BYTES = 16 * 1024; // 16 KB strict text-only frame cap
export const WS_BACKPRESSURE_LIMIT_BYTES = 65_536; // 64 KB backpressure guard
export const BROADCAST_COALESCE_INTERVAL_MS = 3_000; // 3-second coalesced stats tick
export const WS_ZOMBIE_REAPER_INTERVAL_MS = 30_000; // 30-second ping/pong zombie check
export const WS_ZOMBIE_TIMEOUT_MS = 65_000; // disconnect stale sockets unresponsive past 2 heartbeats

/**
 * Parses MAX_CONNECTIONS_PER_IP safely, defaulting to 25 (campus Wi-Fi NAT friendly)
 * and clamping within [1, 200] to prevent misconfiguration.
 */
export function parseMaxConnectionsPerIp(
  rawValue: string | undefined,
  fallback = DEFAULT_MAX_CONNECTIONS_PER_IP,
): number {
  if (typeof rawValue !== 'string' || !rawValue.trim()) return fallback;
  const parsed = Number.parseInt(rawValue.trim(), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(200, Math.max(1, parsed));
}

interface TokenBucketEntry {
  tokens: number;
  lastRefillMs: number;
  lastSeenMs: number;
}

/**
 * Memory-bounded per-socket Token Bucket rate limiter.
 * Supports smooth bursts up to `capacity` with steady `refillPerSec` replenishment,
 * plus TTL idle eviction and hard key-count capping for multi-week stability.
 */
export class TokenBucketLimiter {
  private readonly capacity: number;
  private readonly refillPerMs: number;
  private readonly maxKeys: number;
  private readonly idleTtlMs: number;
  private readonly buckets = new Map<string, TokenBucketEntry>();

  constructor(options: {
    capacity: number;
    refillPerSec: number;
    maxKeys?: number;
    idleTtlMs?: number;
  }) {
    this.capacity = Math.max(1, options.capacity);
    this.refillPerMs = Math.max(0.01, options.refillPerSec) / 1_000;
    this.maxKeys = options.maxKeys ?? 50_000;
    this.idleTtlMs = options.idleTtlMs ?? 5 * 60 * 1000;
  }

  consume(
    key: string,
    cost = 1,
    nowMs = Date.now(),
    scale = 1,
  ): boolean {
    const safeScale = Math.min(1, Math.max(0.1, scale));
    const effectiveCapacity = Math.max(1, Math.floor(this.capacity * safeScale));
    const effectiveRefillPerMs = this.refillPerMs * safeScale;

    let entry = this.buckets.get(key);
    if (!entry) {
      if (this.buckets.size >= this.maxKeys) {
        this.prune(nowMs);
        if (this.buckets.size >= this.maxKeys) {
          const oldest = this.buckets.keys().next().value;
          if (oldest !== undefined) this.buckets.delete(oldest);
        }
      }
      entry = {
        tokens: effectiveCapacity,
        lastRefillMs: nowMs,
        lastSeenMs: nowMs,
      };
      this.buckets.set(key, entry);
    } else {
      const elapsed = Math.max(0, nowMs - entry.lastRefillMs);
      entry.tokens = Math.min(
        effectiveCapacity,
        entry.tokens + elapsed * effectiveRefillPerMs,
      );
      entry.lastRefillMs = nowMs;
      entry.lastSeenMs = nowMs;
    }

    if (entry.tokens < cost) {
      return false;
    }

    entry.tokens -= cost;
    return true;
  }

  delete(key: string): void {
    this.buckets.delete(key);
  }

  size(): number {
    return this.buckets.size;
  }

  prune(nowMs = Date.now()): number {
    let removed = 0;
    for (const [key, entry] of this.buckets.entries()) {
      if (nowMs - entry.lastSeenMs >= this.idleTtlMs) {
        this.buckets.delete(key);
        removed += 1;
      }
    }
    return removed;
  }
}

export interface BackpressureSocketLike {
  id: string;
  connected?: boolean;
  getBufferedAmount(): number;
  emit(event: string, payload: unknown, preSerializedJson?: string): void;
}

export interface CoalescedChannelConfig<TPayload> {
  event: string;
  buildPayload: () => TPayload;
  onBroadcastSerialized?: (payloadJson: string, payload: TPayload) => void;
}

/**
 * 3-second Coalesced Broadcast Scheduler with:
 * - Dirty-flag coalescing (never fires O(N^2) storms on rapid connect/disconnect)
 * - Single JSON pre-serialization per tick + change detection (skips unchanged ticks)
 * - WebSocket backpressure guard (skips non-critical stats for sockets with > 64 KB queued)
 */
export class BroadcastCoalescer {
  private readonly intervalMs: number;
  private readonly backpressureLimitBytes: number;
  private readonly getSockets: () => Iterable<BackpressureSocketLike>;
  private readonly channels = new Map<
    string,
    {
      config: CoalescedChannelConfig<unknown>;
      dirty: boolean;
      lastSerialized: string | null;
    }
  >();

  private timer: NodeJS.Timeout | null = null;
  private ticksEmitted = 0;
  private ticksSkippedUnchanged = 0;
  private socketsSkippedBackpressure = 0;

  constructor(options: {
    intervalMs?: number;
    backpressureLimitBytes?: number;
    getSockets: () => Iterable<BackpressureSocketLike>;
  }) {
    this.intervalMs = options.intervalMs ?? BROADCAST_COALESCE_INTERVAL_MS;
    this.backpressureLimitBytes =
      options.backpressureLimitBytes ?? WS_BACKPRESSURE_LIMIT_BYTES;
    this.getSockets = options.getSockets;
  }

  registerChannel<TPayload>(
    name: string,
    config: CoalescedChannelConfig<TPayload>,
  ): void {
    this.channels.set(name, {
      config: config as CoalescedChannelConfig<unknown>,
      dirty: false,
      lastSerialized: null,
    });
  }

  markDirty(channelName: string): void {
    const channel = this.channels.get(channelName);
    if (channel) {
      channel.dirty = true;
    }
  }

  flushNow(force = false): { emittedChannels: number; skippedSlowSockets: number } {
    let emittedChannels = 0;
    let skippedSlowSockets = 0;
    let socketsSnapshot: BackpressureSocketLike[] | null = null;

    for (const channel of this.channels.values()) {
      if (!force && !channel.dirty) continue;
      channel.dirty = false;

      const payload = channel.config.buildPayload();
      // Pre-serialize JSON ONCE per tick for hashing, pub/sub, and zero per-socket stringify churn
      const serialized = JSON.stringify(payload);
      if (!force && serialized === channel.lastSerialized) {
        this.ticksSkippedUnchanged += 1;
        continue;
      }
      channel.lastSerialized = serialized;
      this.ticksEmitted += 1;
      emittedChannels += 1;

      if (socketsSnapshot === null) {
        socketsSnapshot = Array.from(this.getSockets());
      }

      for (const sock of socketsSnapshot) {
        if (sock.connected === false) continue;
        if (sock.getBufferedAmount() > this.backpressureLimitBytes) {
          this.socketsSkippedBackpressure += 1;
          skippedSlowSockets += 1;
          continue;
        }
        sock.emit(channel.config.event, payload, serialized);
      }

      if (channel.config.onBroadcastSerialized) {
        channel.config.onBroadcastSerialized(serialized, payload);
      }
    }

    return { emittedChannels, skippedSlowSockets };
  }

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.flushNow(false);
    }, this.intervalMs);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  getMetrics() {
    return {
      intervalMs: this.intervalMs,
      backpressureLimitBytes: this.backpressureLimitBytes,
      ticksEmitted: this.ticksEmitted,
      ticksSkippedUnchanged: this.ticksSkippedUnchanged,
      socketsSkippedBackpressure: this.socketsSkippedBackpressure,
    };
  }
}

/**
 * Extracts bufferedAmount safely from an underlying Socket.IO / Engine.IO WebSocket.
 * Returns 0 when using HTTP long-polling or when the socket is idle.
 */
export function getSocketBufferedAmount(socket: {
  conn?: {
    transport?: {
      socket?: { bufferedAmount?: number };
    };
    writeBuffer?: unknown[];
  };
}): number {
  const wsBuffered = socket.conn?.transport?.socket?.bufferedAmount;
  if (typeof wsBuffered === 'number' && Number.isFinite(wsBuffered)) {
    return wsBuffered;
  }
  // Fallback estimate if transport is polling with queued packets
  const writeBufLen = socket.conn?.writeBuffer?.length ?? 0;
  return writeBufLen > 64 ? WS_BACKPRESSURE_LIMIT_BYTES + 1 : 0;
}

/**
 * Lightweight Node.js event-loop lag monitor (samples every 1s with zero overhead).
 */
export class EventLoopLagMonitor {
  private readonly intervalMs: number;
  private timer: NodeJS.Timeout | null = null;
  private lastTickAt = performance.now();
  private smoothedLagMs = 0;

  constructor(intervalMs = 1_000) {
    this.intervalMs = intervalMs;
  }

  start(): void {
    if (this.timer) return;
    this.lastTickAt = performance.now();
    this.timer = setInterval(() => {
      const now = performance.now();
      const lag = Math.max(0, now - this.lastTickAt - this.intervalMs);
      // Exponential moving average so brief spikes are visible without jitter
      this.smoothedLagMs =
        this.smoothedLagMs === 0 ? lag : this.smoothedLagMs * 0.65 + lag * 0.35;
      this.lastTickAt = now;
    }, this.intervalMs);
    this.timer.unref();
  }

  getLagMs(): number {
    return Math.round(this.smoothedLagMs * 10) / 10;
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

const EMPTY_PERCENTILES: LatencyPercentiles = {
  p50: 0,
  p95: 0,
  p99: 0,
  samples: 0,
};

export interface ServerHealthTelemetry {
  status: 'ok';
  uptime: number;
  onlineCount: number;
  activeConnections: number;
  activeRooms: number;
  activeE2eeRooms: number;
  activeP2pRooms: number;
  activeTongTables: number;
  tongUsers: number;
  waitingQueueDepth: number;
  memory: {
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
  };
  eventLoopLagMs: number;
  latencyMs: {
    http: LatencyPercentiles;
    ws: LatencyPercentiles;
  };
  stateAdapter: StateAdapterMode;
  backpressureSkipped: number;
  maxConnectionsPerIp: number;
  maxTotalConnections: number;
  highShieldMode: boolean;
  highShieldActivatedAt: number | null;
  autoShield?: AutoShieldSnapshot;
}

function bytesToMb(bytes: number): number {
  return Math.round((bytes / (1024 * 1024)) * 10) / 10;
}

export function buildServerHealthTelemetry(params: {
  activeConnections: number;
  activeRooms: number;
  activeE2eeRooms?: number;
  activeP2pRooms?: number;
  waitingQueueDepth: number;
  eventLoopLagMs: number;
  httpLatencyMs?: LatencyPercentiles;
  wsLatencyMs?: LatencyPercentiles;
  stateAdapter: StateAdapterMode;
  backpressureSkipped: number;
  maxConnectionsPerIp: number;
  maxTotalConnections?: number;
  highShieldMode?: boolean;
  highShieldActivatedAt?: number | null;
  autoShield?: AutoShieldSnapshot;
  activeTongTables?: number;
  tongUsers?: number;
  uptimeSec?: number;
  memoryUsage?: NodeJS.MemoryUsage;
}): ServerHealthTelemetry {
  const mem = params.memoryUsage ?? process.memoryUsage();
  const uptime = Math.max(0, Math.floor(params.uptimeSec ?? process.uptime()));
  const activeConnections = Math.max(0, Math.floor(params.activeConnections));

  return {
    status: 'ok',
    uptime,
    onlineCount: activeConnections,
    activeConnections,
    activeRooms: Math.max(0, Math.floor(params.activeRooms)),
    activeE2eeRooms: Math.max(0, Math.floor(params.activeE2eeRooms ?? 0)),
    activeP2pRooms: Math.max(0, Math.floor(params.activeP2pRooms ?? 0)),
    activeTongTables: Math.max(0, Math.floor(params.activeTongTables ?? 0)),
    tongUsers: Math.max(0, Math.floor(params.tongUsers ?? 0)),
    waitingQueueDepth: Math.max(0, Math.floor(params.waitingQueueDepth)),
    memory: {
      rssMb: bytesToMb(mem.rss),
      heapUsedMb: bytesToMb(mem.heapUsed),
      heapTotalMb: bytesToMb(mem.heapTotal),
    },
    eventLoopLagMs: Math.max(0, Math.round(params.eventLoopLagMs * 10) / 10),
    latencyMs: {
      http: params.httpLatencyMs ?? EMPTY_PERCENTILES,
      ws: params.wsLatencyMs ?? EMPTY_PERCENTILES,
    },
    stateAdapter: params.stateAdapter,
    backpressureSkipped: Math.max(0, Math.floor(params.backpressureSkipped)),
    maxConnectionsPerIp: params.maxConnectionsPerIp,
    maxTotalConnections: params.maxTotalConnections ?? 10_000,
    highShieldMode: Boolean(params.highShieldMode),
    highShieldActivatedAt: params.highShieldActivatedAt ?? null,
    ...(params.autoShield ? { autoShield: params.autoShield } : {}),
  };
}
