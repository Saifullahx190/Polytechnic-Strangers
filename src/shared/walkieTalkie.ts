/**
 * Opt-In WebRTC P2P Ephemeral Walkie-Talkie Protocol & Validators
 *
 * Privacy & Anti-Abuse Guarantees:
 * - Strictly OFF by default in every 1-on-1 room; both peers must mutually opt in.
 * - Max duration 8 seconds, compressed Opus/WebM capped strictly at <= 140 KB.
 * - Chunked into <= 10 KB Base64 frames so both WebRTC RTCDataChannel (16 KB SCTP safe)
 *   and WebSocket fallback (16 KB Anti-DDoS maxHttpBufferSize) transport clips cleanly
 *   with ZERO server audio buffering or disk storage.
 * - Per-minute clip rate limit enforced on both client and server.
 */

export const MAX_VOICE_CLIP_DURATION_MS = 8_000;
export const MIN_VOICE_CLIP_DURATION_MS = 350;
export const MAX_VOICE_CLIP_BYTES = 140 * 1024; // 140 KB hard ceiling
export const VOICE_CHUNK_MAX_CHARS = 10_000; // Fits cleanly in 16 KB WS & SCTP frames
export const VOICE_MAX_CHUNKS = 20; // 200k Base64 chars >= 140 KB + AES-GCM tag
export const VOICE_CLIPS_PER_MINUTE = 6;
export const VOICE_WAVEFORM_BARS = 20;
export const VOICE_REASSEMBLY_TTL_MS = 15_000;

export const ALLOWED_VOICE_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/ogg',
  'audio/mp4',
  'audio/mp4;codecs=mp4a.40.2',
] as const;

export type AllowedVoiceMimeType = (typeof ALLOWED_VOICE_MIME_TYPES)[number];

export type VoiceMaskMode = 'none' | 'anonymous';

export interface WalkieTalkieRoomState {
  youEnabled: boolean;
  peerEnabled: boolean;
  active: boolean;
}

export const INITIAL_WALKIE_STATE: WalkieTalkieRoomState = {
  youEnabled: false,
  peerEnabled: false,
  active: false,
};

export interface VoiceClipChunkPacket {
  clipId: string;
  chunkIndex: number;
  totalChunks: number;
  data: string;
  /** Metadata required on chunkIndex === 0 */
  mimeType?: AllowedVoiceMimeType;
  durationMs?: number;
  voiceMask?: VoiceMaskMode;
  waveform?: number[];
  encrypted?: boolean;
  iv?: string;
  byteLength?: number;
}

export interface VoiceClipClientData {
  clipId: string;
  objectUrl: string;
  mimeType: AllowedVoiceMimeType;
  durationMs: number;
  voiceMask: VoiceMaskMode;
  waveform: number[];
  transport: 'p2p' | 'ws';
  encrypted: boolean;
}

export interface AssembledVoiceClip {
  clipId: string;
  base64Payload: string;
  mimeType: AllowedVoiceMimeType;
  durationMs: number;
  voiceMask: VoiceMaskMode;
  waveform: number[];
  encrypted: boolean;
  iv?: string;
  byteLength: number;
}

const CLIP_ID_RE = /^[a-zA-Z0-9_-]{6,64}$/;
const BASE64_CHUNK_RE = /^[A-Za-z0-9+/=]+$/;
const IV_BASE64_RE = /^[A-Za-z0-9+/]{16}$/;

export function normalizeVoiceMimeType(raw: unknown): AllowedVoiceMimeType | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toLowerCase().replace(/\s+/g, '');
  for (const allowed of ALLOWED_VOICE_MIME_TYPES) {
    if (normalized === allowed) return allowed;
  }
  if (normalized.startsWith('audio/webm')) return 'audio/webm;codecs=opus';
  if (normalized.startsWith('audio/ogg')) return 'audio/ogg;codecs=opus';
  if (normalized.startsWith('audio/mp4')) return 'audio/mp4';
  return null;
}

export function isValidVoiceMimeType(raw: unknown): raw is AllowedVoiceMimeType {
  return normalizeVoiceMimeType(raw) !== null;
}

export function sanitizeWaveformPeaks(raw: unknown): number[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return Array.from({ length: VOICE_WAVEFORM_BARS }, () => 0.22);
  }
  const out: number[] = [];
  for (let i = 0; i < VOICE_WAVEFORM_BARS; i += 1) {
    const srcIdx = Math.min(
      raw.length - 1,
      Math.floor((i / VOICE_WAVEFORM_BARS) * raw.length),
    );
    const val = raw[srcIdx];
    const clamped =
      typeof val === 'number' && Number.isFinite(val)
        ? Math.min(1, Math.max(0.08, val))
        : 0.2;
    out.push(Math.round(clamped * 100) / 100);
  }
  return out;
}

export function validateVoiceClipMetadata(params: {
  byteLength: number;
  durationMs: number;
  mimeType: unknown;
}): { ok: true; mimeType: AllowedVoiceMimeType; durationMs: number } | { ok: false; error: string } {
  const mimeType = normalizeVoiceMimeType(params.mimeType);
  if (!mimeType) {
    return { ok: false, error: 'Unsupported audio clip format.' };
  }
  if (
    typeof params.byteLength !== 'number' ||
    !Number.isFinite(params.byteLength) ||
    params.byteLength < 64
  ) {
    return { ok: false, error: 'Voice clip is empty or too short.' };
  }
  if (params.byteLength > MAX_VOICE_CLIP_BYTES) {
    return {
      ok: false,
      error: `Voice clip exceeds ${Math.round(MAX_VOICE_CLIP_BYTES / 1024)} KB size limit.`,
    };
  }
  if (
    typeof params.durationMs !== 'number' ||
    !Number.isFinite(params.durationMs) ||
    params.durationMs < MIN_VOICE_CLIP_DURATION_MS
  ) {
    return { ok: false, error: 'Hold a little longer to send a voice clip.' };
  }
  const clampedDuration = Math.min(
    MAX_VOICE_CLIP_DURATION_MS,
    Math.round(params.durationMs),
  );
  return { ok: true, mimeType, durationMs: clampedDuration };
}

/**
 * Splits a Base64 voice clip payload (encrypted ciphertext or raw compressed Opus)
 * into <= 10 KB chunks suitable for both WebRTC DataChannel and WebSocket fallback.
 */
export function splitVoiceBase64IntoChunks(params: {
  clipId: string;
  base64Payload: string;
  mimeType: AllowedVoiceMimeType;
  durationMs: number;
  voiceMask: VoiceMaskMode;
  waveform: number[];
  encrypted: boolean;
  iv?: string;
  byteLength: number;
}): VoiceClipChunkPacket[] {
  const totalChunks = Math.ceil(params.base64Payload.length / VOICE_CHUNK_MAX_CHARS);
  if (totalChunks <= 0 || totalChunks > VOICE_MAX_CHUNKS) {
    throw new Error('Voice clip exceeds maximum chunk count.');
  }

  const waveform = sanitizeWaveformPeaks(params.waveform);
  const packets: VoiceClipChunkPacket[] = [];
  for (let i = 0; i < totalChunks; i += 1) {
    const start = i * VOICE_CHUNK_MAX_CHARS;
    const data = params.base64Payload.slice(start, start + VOICE_CHUNK_MAX_CHARS);
    if (i === 0) {
      packets.push({
        clipId: params.clipId,
        chunkIndex: 0,
        totalChunks,
        data,
        mimeType: params.mimeType,
        durationMs: Math.min(MAX_VOICE_CLIP_DURATION_MS, Math.max(MIN_VOICE_CLIP_DURATION_MS, Math.round(params.durationMs))),
        voiceMask: params.voiceMask === 'anonymous' ? 'anonymous' : 'none',
        waveform,
        encrypted: Boolean(params.encrypted),
        ...(params.encrypted && params.iv ? { iv: params.iv } : {}),
        byteLength: Math.min(MAX_VOICE_CLIP_BYTES, Math.max(64, Math.floor(params.byteLength))),
      });
    } else {
      packets.push({
        clipId: params.clipId,
        chunkIndex: i,
        totalChunks,
        data,
      });
    }
  }
  return packets;
}

/**
 * Strictly validates an untrusted incoming voice clip chunk (from WebRTC or WebSocket).
 * Rejects oversized, malformed, or out-of-range chunks immediately.
 */
export function validateVoiceClipChunk(raw: unknown): VoiceClipChunkPacket | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  if (typeof obj.clipId !== 'string' || !CLIP_ID_RE.test(obj.clipId)) {
    return null;
  }
  if (
    typeof obj.chunkIndex !== 'number' ||
    !Number.isInteger(obj.chunkIndex) ||
    obj.chunkIndex < 0
  ) {
    return null;
  }
  if (
    typeof obj.totalChunks !== 'number' ||
    !Number.isInteger(obj.totalChunks) ||
    obj.totalChunks < 1 ||
    obj.totalChunks > VOICE_MAX_CHUNKS
  ) {
    return null;
  }
  if (obj.chunkIndex >= obj.totalChunks) {
    return null;
  }
  if (
    typeof obj.data !== 'string' ||
    obj.data.length === 0 ||
    obj.data.length > VOICE_CHUNK_MAX_CHARS ||
    !BASE64_CHUNK_RE.test(obj.data)
  ) {
    return null;
  }

  if (obj.chunkIndex === 0) {
    const mimeType = normalizeVoiceMimeType(obj.mimeType);
    if (!mimeType) return null;

    if (
      typeof obj.durationMs !== 'number' ||
      !Number.isFinite(obj.durationMs) ||
      obj.durationMs < MIN_VOICE_CLIP_DURATION_MS ||
      obj.durationMs > MAX_VOICE_CLIP_DURATION_MS + 250
    ) {
      return null;
    }

    if (
      typeof obj.byteLength !== 'number' ||
      !Number.isInteger(obj.byteLength) ||
      obj.byteLength < 64 ||
      obj.byteLength > MAX_VOICE_CLIP_BYTES
    ) {
      return null;
    }

    const encrypted = obj.encrypted === true;
    let iv: string | undefined;
    if (encrypted) {
      if (typeof obj.iv !== 'string' || !IV_BASE64_RE.test(obj.iv)) {
        return null;
      }
      iv = obj.iv;
    }

    const voiceMask: VoiceMaskMode =
      obj.voiceMask === 'anonymous' ? 'anonymous' : 'none';

    return {
      clipId: obj.clipId,
      chunkIndex: 0,
      totalChunks: obj.totalChunks,
      data: obj.data,
      mimeType,
      durationMs: Math.min(MAX_VOICE_CLIP_DURATION_MS, Math.round(obj.durationMs)),
      voiceMask,
      waveform: sanitizeWaveformPeaks(obj.waveform),
      encrypted,
      ...(iv ? { iv } : {}),
      byteLength: obj.byteLength,
    };
  }

  return {
    clipId: obj.clipId,
    chunkIndex: obj.chunkIndex,
    totalChunks: obj.totalChunks,
    data: obj.data,
  };
}

interface PendingClipEntry {
  clipId: string;
  totalChunks: number;
  chunks: (string | null)[];
  receivedCount: number;
  totalChars: number;
  mimeType: AllowedVoiceMimeType;
  durationMs: number;
  voiceMask: VoiceMaskMode;
  waveform: number[];
  encrypted: boolean;
  iv?: string;
  byteLength: number;
  createdAt: number;
}

/**
 * Bounded client-side reassembler for chunked voice clips.
 * Guarantees O(1) memory cap (max 3 concurrent transfers, 15s TTL, strict total size limit).
 */
export class VoiceChunkAssembler {
  private readonly pending = new Map<string, PendingClipEntry>();
  private readonly maxConcurrent = 3;
  private readonly maxTotalBase64Chars = Math.ceil(((MAX_VOICE_CLIP_BYTES + 64) * 4) / 3) + 16;

  push(chunk: VoiceClipChunkPacket, now = Date.now()): AssembledVoiceClip | null {
    this.prune(now);

    let entry = this.pending.get(chunk.clipId);
    if (!entry) {
      if (chunk.chunkIndex !== 0 || !chunk.mimeType || !chunk.durationMs || !chunk.byteLength) {
        return null;
      }
      if (this.pending.size >= this.maxConcurrent) {
        const oldestKey = this.pending.keys().next().value;
        if (oldestKey) this.pending.delete(oldestKey);
      }
      entry = {
        clipId: chunk.clipId,
        totalChunks: chunk.totalChunks,
        chunks: Array.from({ length: chunk.totalChunks }, () => null),
        receivedCount: 0,
        totalChars: 0,
        mimeType: chunk.mimeType,
        durationMs: chunk.durationMs,
        voiceMask: chunk.voiceMask ?? 'none',
        waveform: sanitizeWaveformPeaks(chunk.waveform),
        encrypted: Boolean(chunk.encrypted),
        iv: chunk.iv,
        byteLength: chunk.byteLength,
        createdAt: now,
      };
      this.pending.set(chunk.clipId, entry);
    }

    if (chunk.totalChunks !== entry.totalChunks) return null;
    if (entry.chunks[chunk.chunkIndex] !== null) return null; // Ignore duplicate chunk

    const nextChars = entry.totalChars + chunk.data.length;
    if (nextChars > this.maxTotalBase64Chars) {
      this.pending.delete(chunk.clipId);
      return null;
    }

    entry.chunks[chunk.chunkIndex] = chunk.data;
    entry.receivedCount += 1;
    entry.totalChars = nextChars;

    if (entry.receivedCount === entry.totalChunks) {
      this.pending.delete(chunk.clipId);
      return {
        clipId: entry.clipId,
        base64Payload: entry.chunks.join(''),
        mimeType: entry.mimeType,
        durationMs: entry.durationMs,
        voiceMask: entry.voiceMask,
        waveform: entry.waveform,
        encrypted: entry.encrypted,
        iv: entry.iv,
        byteLength: entry.byteLength,
      };
    }

    return null;
  }

  prune(now = Date.now()): void {
    for (const [id, entry] of this.pending.entries()) {
      if (now - entry.createdAt >= VOICE_REASSEMBLY_TTL_MS) {
        this.pending.delete(id);
      }
    }
  }

  clear(): void {
    this.pending.clear();
  }
}

/**
 * Pure server-authoritative mutual opt-in state helper for a 1-on-1 room.
 * Voice starts strictly OFF; BOTH participants must opt in for `active` to become true.
 */
export function computeWalkieStateForSocket(
  participants: readonly [string, string],
  optInSet: ReadonlySet<string>,
  socketId: string,
): WalkieTalkieRoomState {
  const peerId = participants[0] === socketId ? participants[1] : participants[0];
  const youEnabled = optInSet.has(socketId);
  const peerEnabled = optInSet.has(peerId);
  return {
    youEnabled,
    peerEnabled,
    active: youEnabled && peerEnabled,
  };
}

export function isWalkieMutuallyActive(
  participants: readonly [string, string],
  optInSet: ReadonlySet<string>,
): boolean {
  return optInSet.has(participants[0]) && optInSet.has(participants[1]);
}

export function applyWalkieOptIn(
  participants: readonly [string, string],
  optInSet: Set<string>,
  socketId: string,
  enabled: boolean,
): Record<string, WalkieTalkieRoomState> | null {
  if (socketId !== participants[0] && socketId !== participants[1]) {
    return null;
  }
  if (enabled) {
    optInSet.add(socketId);
  } else {
    optInSet.delete(socketId);
  }
  return {
    [participants[0]]: computeWalkieStateForSocket(
      participants,
      optInSet,
      participants[0],
    ),
    [participants[1]]: computeWalkieStateForSocket(
      participants,
      optInSet,
      participants[1],
    ),
  };
}

/**
 * Pure sliding-window clip rate limiter (default 6 clips / 60s) usable on client & tests.
 */
export class VoiceClipRateTracker {
  private readonly timestamps: number[] = [];
  private readonly maxPerWindow: number;
  private readonly windowMs: number;

  constructor(maxPerWindow = VOICE_CLIPS_PER_MINUTE, windowMs = 60_000) {
    this.maxPerWindow = Math.max(1, maxPerWindow);
    this.windowMs = Math.max(1_000, windowMs);
  }

  canSend(now = Date.now()): boolean {
    this.prune(now);
    return this.timestamps.length < this.maxPerWindow;
  }

  record(now = Date.now()): boolean {
    this.prune(now);
    if (this.timestamps.length >= this.maxPerWindow) {
      return false;
    }
    this.timestamps.push(now);
    return true;
  }

  remainingInWindow(now = Date.now()): number {
    this.prune(now);
    return Math.max(0, this.maxPerWindow - this.timestamps.length);
  }

  nextAvailableInMs(now = Date.now()): number {
    this.prune(now);
    if (this.timestamps.length < this.maxPerWindow) return 0;
    const oldest = this.timestamps[0] ?? now;
    return Math.max(0, oldest + this.windowMs - now);
  }

  reset(): void {
    this.timestamps.length = 0;
  }

  private prune(now: number): void {
    while (this.timestamps.length > 0 && now - this.timestamps[0] >= this.windowMs) {
      this.timestamps.shift();
    }
  }
}
