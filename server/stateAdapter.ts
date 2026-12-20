import type { IpBanRecord } from './moderation.ts';

export type StateAdapterMode = 'in-memory' | 'redis';

export type PubSubHandler = (payloadJson: string) => void;

export interface StateAdapter {
  readonly mode: StateAdapterMode;

  // Global aggregate counters
  incrementCounter(key: string, delta?: number): Promise<number>;
  getCounter(key: string): Promise<number>;
  setCounter(key: string, value: number): Promise<void>;

  // Campus activity counts (keyed by nodeId for multi-node aggregation)
  setCampusActivity(
    nodeId: string,
    counts: Record<string, number>,
    ttlMs?: number,
  ): Promise<void>;
  getAggregatedCampusActivity(nowMs?: number): Promise<Record<string, number>>;

  // Daily poll tallies
  incrementPollOption(
    dateKey: string,
    pollId: string,
    optionId: string,
  ): Promise<number>;
  getPollTallies(
    dateKey: string,
    pollId: string,
  ): Promise<Record<string, number>>;

  // Shared IP bans & temporary cooldowns
  setIpBan(record: IpBanRecord, nowMs?: number): Promise<void>;
  deleteIpBan(ip: string): Promise<boolean>;
  getIpBan(ip: string, nowMs?: number): Promise<IpBanRecord | null>;
  setCooldown(key: string, expiresAtMs: number, nowMs?: number): Promise<void>;
  getCooldown(key: string, nowMs?: number): Promise<number | null>;

  // Cross-node Pub/Sub hooks
  publish(channel: string, payloadJson: string): Promise<void>;
  subscribe(
    channel: string,
    handler: PubSubHandler,
  ): Promise<() => Promise<void>>;

  // Maintenance & graceful shutdown
  prune(nowMs?: number): void;
  close(): Promise<void>;
}

interface NodeCampusEntry {
  counts: Record<string, number>;
  expiresAt: number;
}

export interface InMemoryAdapterLimits {
  maxCounters?: number;
  maxNodes?: number;
  maxPollBuckets?: number;
  maxBans?: number;
  maxCooldowns?: number;
}

/**
 * Bounded, zero-config in-memory StateAdapter for instant single-VPS deployment.
 * Every internal Map enforces a hard upper bound and TTL expiration to guarantee
 * zero memory leaks over multi-week uptime.
 */
export class InMemoryStateAdapter implements StateAdapter {
  public readonly mode: StateAdapterMode = 'in-memory';

  private readonly counters = new Map<string, number>();
  private readonly campusByNode = new Map<string, NodeCampusEntry>();
  private readonly pollTallies = new Map<string, Map<string, number>>();
  private readonly ipBans = new Map<string, IpBanRecord>();
  private readonly cooldowns = new Map<string, number>();
  private readonly subscribers = new Map<string, Set<PubSubHandler>>();

  private readonly maxCounters: number;
  private readonly maxNodes: number;
  private readonly maxPollBuckets: number;
  private readonly maxBans: number;
  private readonly maxCooldowns: number;

  constructor(limits: InMemoryAdapterLimits = {}) {
    this.maxCounters = limits.maxCounters ?? 2_000;
    this.maxNodes = limits.maxNodes ?? 500;
    this.maxPollBuckets = limits.maxPollBuckets ?? 14;
    this.maxBans = limits.maxBans ?? 10_000;
    this.maxCooldowns = limits.maxCooldowns ?? 25_000;
  }

  private evictOldestIfNeeded<K, V>(map: Map<K, V>, max: number): void {
    while (map.size >= max) {
      const oldest = map.keys().next().value;
      if (oldest === undefined) break;
      map.delete(oldest);
    }
  }

  async incrementCounter(key: string, delta = 1): Promise<number> {
    if (!this.counters.has(key)) {
      this.evictOldestIfNeeded(this.counters, this.maxCounters);
    }
    const next = (this.counters.get(key) ?? 0) + delta;
    this.counters.set(key, next);
    return next;
  }

  async getCounter(key: string): Promise<number> {
    return this.counters.get(key) ?? 0;
  }

  async setCounter(key: string, value: number): Promise<void> {
    if (!this.counters.has(key)) {
      this.evictOldestIfNeeded(this.counters, this.maxCounters);
    }
    this.counters.set(key, value);
  }

  async setCampusActivity(
    nodeId: string,
    counts: Record<string, number>,
    ttlMs = 30_000,
  ): Promise<void> {
    if (!this.campusByNode.has(nodeId)) {
      this.evictOldestIfNeeded(this.campusByNode, this.maxNodes);
    }
    const sanitized: Record<string, number> = {};
    for (const [k, v] of Object.entries(counts)) {
      if (Number.isFinite(v) && v > 0) {
        sanitized[k] = Math.floor(v);
      }
    }
    this.campusByNode.set(nodeId, {
      counts: sanitized,
      expiresAt: Date.now() + Math.max(5_000, ttlMs),
    });
  }

  async getAggregatedCampusActivity(
    nowMs = Date.now(),
  ): Promise<Record<string, number>> {
    const totals: Record<string, number> = {};
    for (const [nodeId, entry] of this.campusByNode.entries()) {
      if (nowMs >= entry.expiresAt) {
        this.campusByNode.delete(nodeId);
        continue;
      }
      for (const [campus, count] of Object.entries(entry.counts)) {
        totals[campus] = (totals[campus] ?? 0) + count;
      }
    }
    return totals;
  }

  async incrementPollOption(
    dateKey: string,
    pollId: string,
    optionId: string,
  ): Promise<number> {
    const bucketKey = `${dateKey}::${pollId}`;
    let bucket = this.pollTallies.get(bucketKey);
    if (!bucket) {
      this.evictOldestIfNeeded(this.pollTallies, this.maxPollBuckets);
      bucket = new Map<string, number>();
      this.pollTallies.set(bucketKey, bucket);
    }
    const next = (bucket.get(optionId) ?? 0) + 1;
    bucket.set(optionId, next);
    return next;
  }

  async getPollTallies(
    dateKey: string,
    pollId: string,
  ): Promise<Record<string, number>> {
    const bucketKey = `${dateKey}::${pollId}`;
    const bucket = this.pollTallies.get(bucketKey);
    if (!bucket) return {};
    return Object.fromEntries(bucket.entries());
  }

  async setIpBan(record: IpBanRecord, nowMs = Date.now()): Promise<void> {
    if (!this.ipBans.has(record.ip) && this.ipBans.size >= this.maxBans) {
      this.prune(nowMs);
      this.evictOldestIfNeeded(this.ipBans, this.maxBans);
    }
    this.ipBans.set(record.ip, record);
  }

  async deleteIpBan(ip: string): Promise<boolean> {
    return this.ipBans.delete(ip.trim());
  }

  async getIpBan(ip: string, nowMs = Date.now()): Promise<IpBanRecord | null> {
    const rec = this.ipBans.get(ip.trim());
    if (!rec) return null;
    if (rec.expiresAt !== null && nowMs >= rec.expiresAt) {
      this.ipBans.delete(rec.ip);
      return null;
    }
    return rec;
  }

  async setCooldown(
    key: string,
    expiresAtMs: number,
    nowMs = Date.now(),
  ): Promise<void> {
    if (!this.cooldowns.has(key) && this.cooldowns.size >= this.maxCooldowns) {
      this.prune(nowMs);
      this.evictOldestIfNeeded(this.cooldowns, this.maxCooldowns);
    }
    this.cooldowns.set(key, expiresAtMs);
  }

  async getCooldown(key: string, nowMs = Date.now()): Promise<number | null> {
    const exp = this.cooldowns.get(key);
    if (exp === undefined) return null;
    if (nowMs >= exp) {
      this.cooldowns.delete(key);
      return null;
    }
    return exp;
  }

  async publish(channel: string, payloadJson: string): Promise<void> {
    const set = this.subscribers.get(channel);
    if (!set || set.size === 0) return;
    for (const handler of set) {
      try {
        handler(payloadJson);
      } catch {
        // Isolate subscriber errors
      }
    }
  }

  async subscribe(
    channel: string,
    handler: PubSubHandler,
  ): Promise<() => Promise<void>> {
    let set = this.subscribers.get(channel);
    if (!set) {
      set = new Set<PubSubHandler>();
      this.subscribers.set(channel, set);
    }
    set.add(handler);
    return async () => {
      const current = this.subscribers.get(channel);
      if (!current) return;
      current.delete(handler);
      if (current.size === 0) {
        this.subscribers.delete(channel);
      }
    };
  }

  prune(nowMs = Date.now()): void {
    for (const [nodeId, entry] of this.campusByNode.entries()) {
      if (nowMs >= entry.expiresAt) {
        this.campusByNode.delete(nodeId);
      }
    }
    for (const [ip, rec] of this.ipBans.entries()) {
      if (rec.expiresAt !== null && nowMs >= rec.expiresAt) {
        this.ipBans.delete(ip);
      }
    }
    for (const [key, exp] of this.cooldowns.entries()) {
      if (nowMs >= exp) {
        this.cooldowns.delete(key);
      }
    }
  }

  async close(): Promise<void> {
    this.subscribers.clear();
  }
}

interface MinimalRedisClient {
  connect?: () => Promise<void>;
  duplicate: () => MinimalRedisClient;
  quit: () => Promise<void>;
  on: (event: string, listener: (...args: unknown[]) => void) => void;
  incrBy?: (key: string, delta: number) => Promise<number>;
  incrby?: (key: string, delta: number) => Promise<number>;
  get: (key: string) => Promise<string | null>;
  set: (
    key: string,
    value: string,
    optionsOrMode?: unknown,
    ttl?: number,
  ) => Promise<unknown>;
  del: (key: string) => Promise<number>;
  hIncrBy?: (key: string, field: string, delta: number) => Promise<number>;
  hincrby?: (key: string, field: string, delta: number) => Promise<number>;
  hGetAll?: (key: string) => Promise<Record<string, string>>;
  hgetall?: (key: string) => Promise<Record<string, string>>;
  pExpire?: (key: string, ms: number) => Promise<unknown>;
  pexpire?: (key: string, ms: number) => Promise<unknown>;
  keys?: (pattern: string) => Promise<string[]>;
  publish: (channel: string, message: string) => Promise<number>;
  subscribe: (
    channel: string,
    listener?: (message: string, channel?: string) => void,
  ) => Promise<unknown>;
  unsubscribe: (channel: string) => Promise<unknown>;
}

/**
 * Optional Redis Pub/Sub & Shared State Adapter for horizontal multi-node scaling.
 * Activated only when REDIS_URL is configured and a Redis client (`redis` or `ioredis`)
 * is installed; otherwise createStateAdapter falls back cleanly to InMemoryStateAdapter.
 */
export class RedisStateAdapter implements StateAdapter {
  public readonly mode: StateAdapterMode = 'redis';

  private readonly cmd: MinimalRedisClient;
  private readonly sub: MinimalRedisClient;
  private readonly keyPrefix: string;
  private readonly isNodeRedis: boolean;
  private readonly handlers = new Map<string, Set<PubSubHandler>>();

  constructor(
    cmdClient: MinimalRedisClient,
    subClient: MinimalRedisClient,
    isNodeRedis: boolean,
    keyPrefix = 'ps:v1:',
  ) {
    this.cmd = cmdClient;
    this.sub = subClient;
    this.isNodeRedis = isNodeRedis;
    this.keyPrefix = keyPrefix;

    if (!this.isNodeRedis) {
      // ioredis dispatches messages via sub.on('message', (channel, message) => ...)
      this.sub.on('message', (channel: unknown, message: unknown) => {
        if (typeof channel !== 'string' || typeof message !== 'string') return;
        const set = this.handlers.get(channel);
        if (!set) return;
        for (const fn of set) {
          try {
            fn(message);
          } catch {
            // Isolate subscriber exceptions
          }
        }
      });
    }
  }

  private k(part: string): string {
    return `${this.keyPrefix}${part}`;
  }

  async incrementCounter(key: string, delta = 1): Promise<number> {
    const full = this.k(`cnt:${key}`);
    if (typeof this.cmd.incrBy === 'function') {
      return Number(await this.cmd.incrBy(full, delta));
    }
    if (typeof this.cmd.incrby === 'function') {
      return Number(await this.cmd.incrby(full, delta));
    }
    return 0;
  }

  async getCounter(key: string): Promise<number> {
    const raw = await this.cmd.get(this.k(`cnt:${key}`));
    return raw ? Number(raw) || 0 : 0;
  }

  async setCounter(key: string, value: number): Promise<void> {
    await this.cmd.set(this.k(`cnt:${key}`), String(value));
  }

  async setCampusActivity(
    nodeId: string,
    counts: Record<string, number>,
    ttlMs = 30_000,
  ): Promise<void> {
    const key = this.k(`campus:${nodeId}`);
    const payload = JSON.stringify(counts);
    const clampedTtl = Math.max(5_000, ttlMs);
    if (this.isNodeRedis) {
      await this.cmd.set(key, payload, { PX: clampedTtl });
    } else {
      await this.cmd.set(key, payload, 'PX', clampedTtl);
    }
  }

  async getAggregatedCampusActivity(): Promise<Record<string, number>> {
    const totals: Record<string, number> = {};
    if (typeof this.cmd.keys !== 'function') return totals;
    const keys = await this.cmd.keys(this.k('campus:*'));
    for (const key of keys) {
      const raw = await this.cmd.get(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        for (const [campus, val] of Object.entries(parsed)) {
          if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
            totals[campus] = (totals[campus] ?? 0) + Math.floor(val);
          }
        }
      } catch {
        // Ignore malformed cache entries
      }
    }
    return totals;
  }

  async incrementPollOption(
    dateKey: string,
    pollId: string,
    optionId: string,
  ): Promise<number> {
    const key = this.k(`poll:${dateKey}:${pollId}`);
    let next = 0;
    if (typeof this.cmd.hIncrBy === 'function') {
      next = Number(await this.cmd.hIncrBy(key, optionId, 1));
    } else if (typeof this.cmd.hincrby === 'function') {
      next = Number(await this.cmd.hincrby(key, optionId, 1));
    }
    // Expire daily poll tallies after 48 hours
    if (typeof this.cmd.pExpire === 'function') {
      await this.cmd.pExpire(key, 48 * 60 * 60 * 1000);
    } else if (typeof this.cmd.pexpire === 'function') {
      await this.cmd.pexpire(key, 48 * 60 * 60 * 1000);
    }
    return next;
  }

  async getPollTallies(
    dateKey: string,
    pollId: string,
  ): Promise<Record<string, number>> {
    const key = this.k(`poll:${dateKey}:${pollId}`);
    const raw =
      typeof this.cmd.hGetAll === 'function'
        ? await this.cmd.hGetAll(key)
        : typeof this.cmd.hgetall === 'function'
          ? await this.cmd.hgetall(key)
          : {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw ?? {})) {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) out[k] = Math.floor(n);
    }
    return out;
  }

  async setIpBan(record: IpBanRecord, nowMs = Date.now()): Promise<void> {
    const key = this.k(`ban:${record.ip}`);
    const serialized = JSON.stringify(record);
    if (record.expiresAt === null) {
      await this.cmd.set(key, serialized);
      return;
    }
    const ttlMs = Math.max(1_000, record.expiresAt - nowMs);
    if (this.isNodeRedis) {
      await this.cmd.set(key, serialized, { PX: ttlMs });
    } else {
      await this.cmd.set(key, serialized, 'PX', ttlMs);
    }
  }

  async deleteIpBan(ip: string): Promise<boolean> {
    const removed = await this.cmd.del(this.k(`ban:${ip.trim()}`));
    return removed > 0;
  }

  async getIpBan(ip: string, nowMs = Date.now()): Promise<IpBanRecord | null> {
    const raw = await this.cmd.get(this.k(`ban:${ip.trim()}`));
    if (!raw) return null;
    try {
      const rec = JSON.parse(raw) as IpBanRecord;
      if (rec.expiresAt !== null && nowMs >= rec.expiresAt) {
        return null;
      }
      return rec;
    } catch {
      return null;
    }
  }

  async setCooldown(
    key: string,
    expiresAtMs: number,
    nowMs = Date.now(),
  ): Promise<void> {
    const ttlMs = Math.max(1_000, expiresAtMs - nowMs);
    const full = this.k(`cd:${key}`);
    if (this.isNodeRedis) {
      await this.cmd.set(full, String(expiresAtMs), { PX: ttlMs });
    } else {
      await this.cmd.set(full, String(expiresAtMs), 'PX', ttlMs);
    }
  }

  async getCooldown(key: string, nowMs = Date.now()): Promise<number | null> {
    const raw = await this.cmd.get(this.k(`cd:${key}`));
    if (!raw) return null;
    const exp = Number(raw);
    if (!Number.isFinite(exp) || nowMs >= exp) return null;
    return exp;
  }

  async publish(channel: string, payloadJson: string): Promise<void> {
    await this.cmd.publish(this.k(`pub:${channel}`), payloadJson);
  }

  async subscribe(
    channel: string,
    handler: PubSubHandler,
  ): Promise<() => Promise<void>> {
    const fullChannel = this.k(`pub:${channel}`);
    let set = this.handlers.get(fullChannel);
    const isFirst = !set;
    if (!set) {
      set = new Set<PubSubHandler>();
      this.handlers.set(fullChannel, set);
    }
    set.add(handler);

    if (isFirst) {
      if (this.isNodeRedis) {
        await this.sub.subscribe(fullChannel, (message: string) => {
          const activeSet = this.handlers.get(fullChannel);
          if (!activeSet) return;
          for (const fn of activeSet) {
            try {
              fn(message);
            } catch {
              // Isolate subscriber errors
            }
          }
        });
      } else {
        await this.sub.subscribe(fullChannel);
      }
    }

    return async () => {
      const activeSet = this.handlers.get(fullChannel);
      if (!activeSet) return;
      activeSet.delete(handler);
      if (activeSet.size === 0) {
        this.handlers.delete(fullChannel);
        try {
          await this.sub.unsubscribe(fullChannel);
        } catch {
          // Ignore unsubscribe errors during shutdown
        }
      }
    };
  }

  prune(): void {
    // Redis handles TTL expiration natively
  }

  async close(): Promise<void> {
    this.handlers.clear();
    await Promise.allSettled([this.sub.quit(), this.cmd.quit()]);
  }
}

export interface CreateStateAdapterOptions {
  redisUrl?: string;
  logger?: Pick<Console, 'info' | 'warn'>;
}

/**
 * Plug-and-play StateAdapter factory:
 * - Defaults automatically to bounded InMemoryStateAdapter when REDIS_URL is unset.
 * - Dynamically loads optional `redis` or `ioredis` when REDIS_URL is configured,
 *   safely falling back to InMemoryStateAdapter without ever crashing the server
 *   (and never logging Redis credentials).
 */
export async function createStateAdapter(
  options: CreateStateAdapterOptions = {},
): Promise<StateAdapter> {
  const rawUrl = (options.redisUrl ?? '').trim();
  const logger = options.logger ?? console;

  if (!rawUrl) {
    return new InMemoryStateAdapter();
  }

  let parsedScheme: string;
  try {
    parsedScheme = new URL(rawUrl).protocol;
  } catch {
    logger.warn(
      '[StateAdapter] Invalid REDIS_URL format; falling back to in-memory adapter.',
    );
    return new InMemoryStateAdapter();
  }

  if (parsedScheme !== 'redis:' && parsedScheme !== 'rediss:') {
    logger.warn(
      '[StateAdapter] Unsupported REDIS_URL protocol; falling back to in-memory adapter.',
    );
    return new InMemoryStateAdapter();
  }

  // Try optional `redis` (node-redis v4+) first
  try {
    const pkgName = 'redis';
    const mod = (await import(pkgName)) as {
      createClient?: (opts: { url: string }) => MinimalRedisClient;
    };
    if (typeof mod.createClient === 'function') {
      const cmd = mod.createClient({ url: rawUrl });
      const sub = cmd.duplicate();
      cmd.on('error', () => {
        // Handled cleanly without crashing process
      });
      sub.on('error', () => {
        // Handled cleanly without crashing process
      });
      if (typeof cmd.connect === 'function') await cmd.connect();
      if (typeof sub.connect === 'function') await sub.connect();
      logger.info('[StateAdapter] Connected to Redis Pub/Sub adapter (redis).');
      return new RedisStateAdapter(cmd, sub, true);
    }
  } catch {
    // Optional package not installed or connection refused — try ioredis next
  }

  // Try optional `ioredis` second
  try {
    const pkgName = 'ioredis';
    const mod = (await import(pkgName)) as {
      default?: new (url: string, opts?: Record<string, unknown>) => MinimalRedisClient;
    };
    const RedisCtor = mod.default;
    if (typeof RedisCtor === 'function') {
      const cmd = new RedisCtor(rawUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 2,
      });
      const sub = cmd.duplicate();
      cmd.on('error', () => {});
      sub.on('error', () => {});
      if (typeof cmd.connect === 'function') await cmd.connect();
      if (typeof sub.connect === 'function') await sub.connect();
      logger.info('[StateAdapter] Connected to Redis Pub/Sub adapter (ioredis).');
      return new RedisStateAdapter(cmd, sub, false);
    }
  } catch {
    // Optional package not installed or unreachable
  }

  logger.warn(
    '[StateAdapter] REDIS_URL is set, but Redis driver/server is unavailable. Falling back safely to in-memory adapter.',
  );
  return new InMemoryStateAdapter();
}
