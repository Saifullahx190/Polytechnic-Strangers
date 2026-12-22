/**
 * Lightweight, O(1)-memory telemetry primitives for NOC observability & DDoS detection:
 * - `RollingLatencyBuffer`: Fixed-capacity Float64Array ring buffer for p50/p95/p99 ms
 * - `RollingFloodWindow`: Fixed 60-bucket (1s resolution) sliding window for DDoS signals
 *
 * Strictly zero-PII, zero dynamic unbounded arrays, zero GC pressure under load.
 */

export interface LatencyPercentiles {
  p50: number;
  p95: number;
  p99: number;
  samples: number;
}

function roundTenth(value: number): number {
  return Math.round(Math.max(0, value) * 10) / 10;
}

/**
 * Computes nearest-rank p50, p95, and p99 percentiles from an array of non-negative
 * latency samples (in milliseconds). Returns zeros when empty.
 */
export function computePercentiles(values: readonly number[]): LatencyPercentiles {
  const clean: number[] = [];
  for (let i = 0; i < values.length; i += 1) {
    const v = values[i];
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      clean.push(v);
    }
  }
  const n = clean.length;
  if (n === 0) {
    return { p50: 0, p95: 0, p99: 0, samples: 0 };
  }

  clean.sort((a, b) => a - b);

  const pick = (percentile: number): number => {
    const rank = Math.ceil((percentile / 100) * n);
    const idx = Math.min(n - 1, Math.max(0, rank - 1));
    return roundTenth(clean[idx]);
  };

  return {
    p50: pick(50),
    p95: pick(95),
    p99: pick(99),
    samples: n,
  };
}

/**
 * Bounded fixed-capacity ring buffer for live latency tracking (HTTP/API & WebSocket).
 * Uses a pre-allocated Float64Array so recording is O(1) with zero allocations.
 */
export class RollingLatencyBuffer {
  private readonly capacity: number;
  private readonly buffer: Float64Array;
  private writeIndex = 0;
  private count = 0;

  constructor(capacity = 512) {
    this.capacity = Math.max(16, Math.min(4096, Math.floor(capacity)));
    this.buffer = new Float64Array(this.capacity);
  }

  record(durationMs: number): void {
    if (!Number.isFinite(durationMs) || durationMs < 0) return;
    this.buffer[this.writeIndex] = durationMs;
    this.writeIndex = (this.writeIndex + 1) % this.capacity;
    if (this.count < this.capacity) {
      this.count += 1;
    }
  }

  getPercentiles(): LatencyPercentiles {
    if (this.count === 0) {
      return { p50: 0, p95: 0, p99: 0, samples: 0 };
    }
    const snapshot = new Array<number>(this.count);
    for (let i = 0; i < this.count; i += 1) {
      snapshot[i] = this.buffer[i];
    }
    return computePercentiles(snapshot);
  }

  size(): number {
    return this.count;
  }

  reset(): void {
    this.writeIndex = 0;
    this.count = 0;
    this.buffer.fill(0);
  }
}

export type FloodSignalType =
  | 'http_rate_limit'
  | 'ws_upgrade_burst'
  | 'malformed_payload';

export interface FloodPressureSnapshot {
  windowSec: number;
  httpRateLimits: number;
  wsUpgradeBursts: number;
  malformedPayloads: number;
  total: number;
}

interface FloodBucket {
  secondEpoch: number;
  httpRateLimits: number;
  wsUpgradeBursts: number;
  malformedPayloads: number;
}

/**
 * Fixed 60-second circular bucket tracker (1 bucket per second) for rolling DDoS
 * flood indicators. Constant O(60) memory regardless of attack intensity.
 */
export class RollingFloodWindow {
  private readonly windowSec: number;
  private readonly buckets: FloodBucket[];

  constructor(windowSec = 60) {
    this.windowSec = Math.max(10, Math.min(300, Math.floor(windowSec)));
    this.buckets = Array.from({ length: this.windowSec }, () => ({
      secondEpoch: -1,
      httpRateLimits: 0,
      wsUpgradeBursts: 0,
      malformedPayloads: 0,
    }));
  }

  record(type: FloodSignalType, count = 1, nowMs = Date.now()): void {
    const safeCount = Math.max(1, Math.floor(count));
    const sec = Math.floor(nowMs / 1000);
    const slot = ((sec % this.windowSec) + this.windowSec) % this.windowSec;
    const bucket = this.buckets[slot];
    if (bucket.secondEpoch !== sec) {
      bucket.secondEpoch = sec;
      bucket.httpRateLimits = 0;
      bucket.wsUpgradeBursts = 0;
      bucket.malformedPayloads = 0;
    }
    if (type === 'http_rate_limit') {
      bucket.httpRateLimits += safeCount;
    } else if (type === 'ws_upgrade_burst') {
      bucket.wsUpgradeBursts += safeCount;
    } else {
      bucket.malformedPayloads += safeCount;
    }
  }

  getSnapshot(nowMs = Date.now()): FloodPressureSnapshot {
    const currentSec = Math.floor(nowMs / 1000);
    const cutoffSec = currentSec - this.windowSec + 1;
    let httpRateLimits = 0;
    let wsUpgradeBursts = 0;
    let malformedPayloads = 0;

    for (let i = 0; i < this.buckets.length; i += 1) {
      const b = this.buckets[i];
      if (b.secondEpoch >= cutoffSec && b.secondEpoch <= currentSec) {
        httpRateLimits += b.httpRateLimits;
        wsUpgradeBursts += b.wsUpgradeBursts;
        malformedPayloads += b.malformedPayloads;
      }
    }

    return {
      windowSec: this.windowSec,
      httpRateLimits,
      wsUpgradeBursts,
      malformedPayloads,
      total: httpRateLimits + wsUpgradeBursts + malformedPayloads,
    };
  }

  reset(): void {
    for (let i = 0; i < this.buckets.length; i += 1) {
      this.buckets[i].secondEpoch = -1;
      this.buckets[i].httpRateLimits = 0;
      this.buckets[i].wsUpgradeBursts = 0;
      this.buckets[i].malformedPayloads = 0;
    }
  }
}
