/**
 * Blueprint Schematic & Chalkboard Vector Engine
 *
 * Pure, strictly validated vector stroke & shape delta engine designed for
 * 60fps collaborative drawing over WebRTC RTCDataChannel with AES-256-GCM
 * WebSocket fallback.
 */

export const SCHEMATIC_TOOLS = [
  'pen',
  'line',
  'rect',
  'circle',
  'arrow',
  'eraser',
] as const;

export type SchematicToolId = (typeof SCHEMATIC_TOOLS)[number];

export const SCHEMATIC_COLORS = [
  { id: 'emerald', labelEn: 'Blueprint Emerald', labelBn: 'এমেরাল্ড', hex: '#10b981' },
  { id: 'cyan', labelEn: 'Cyan', labelBn: 'সায়ান', hex: '#22d3ee' },
  { id: 'amber', labelEn: 'Amber', labelBn: 'অ্যাম্বার', hex: '#f59e0b' },
  { id: 'slate', labelEn: 'Crisp Slate', labelBn: 'সাদা চক', hex: '#f8fafc' },
  { id: 'coral', labelEn: 'Signal Coral', labelBn: 'কোরাল', hex: '#fb7185' },
] as const;

export type SchematicColorId = (typeof SCHEMATIC_COLORS)[number]['id'];

export const SCHEMATIC_BG_HEX = '#0b0f17';
export const SCHEMATIC_MAX_POINTS_PER_STROKE = 96;
export const SCHEMATIC_MAX_STROKES = 220;
export const SCHEMATIC_MAX_BATCH_OPS = 8;
export const SCHEMATIC_WIDTH_MIN = 1.5;
export const SCHEMATIC_WIDTH_MAX = 16;
export const SCHEMATIC_MAX_WIRE_BYTES = 10_240;
export const SCHEMATIC_MAX_CIPHERTEXT_B64_LEN = 14_336;

export const SCHEMATIC_NORMAL_MAX_PACKETS_PER_WINDOW = 40;
export const SCHEMATIC_RATE_WINDOW_MS = 10_000;

export interface SchematicElement {
  id: string;
  tool: SchematicToolId;
  color: SchematicColorId;
  width: number;
  /** Normalized coordinates [x, y] strictly bounded within [0, 1] */
  points: [number, number][];
}

export type SchematicDeltaOp =
  | { op: 'add'; element: SchematicElement }
  | { op: 'remove'; id: string }
  | { op: 'clear' };

export interface SchematicDeltaPacket {
  v: 1;
  ops: SchematicDeltaOp[];
}

const VALID_TOOL_SET = new Set<string>(SCHEMATIC_TOOLS);
const VALID_COLOR_SET = new Set<string>(SCHEMATIC_COLORS.map((c) => c.id));
const ELEMENT_ID_RE = /^[a-zA-Z0-9_-]{3,48}$/;

export function isValidSchematicTool(raw: unknown): raw is SchematicToolId {
  return typeof raw === 'string' && VALID_TOOL_SET.has(raw);
}

export function isValidSchematicColor(raw: unknown): raw is SchematicColorId {
  return typeof raw === 'string' && VALID_COLOR_SET.has(raw);
}

export function getSchematicColorHex(colorId: SchematicColorId): string {
  const match = SCHEMATIC_COLORS.find((c) => c.id === colorId);
  return match ? match.hex : SCHEMATIC_COLORS[0].hex;
}

function isNormalizedCoord(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1;
}

function roundCoord(n: number): number {
  return Math.round(n * 10000) / 10000;
}

/**
 * Downsamples a freehand point trail uniformly if it exceeds `maxPoints` while
 * always preserving exact start and end points.
 */
export function compactStrokePoints(
  points: readonly [number, number][],
  maxPoints = SCHEMATIC_MAX_POINTS_PER_STROKE,
): [number, number][] {
  if (points.length <= maxPoints) {
    return points.map(([x, y]) => [roundCoord(x), roundCoord(y)]);
  }
  const out: [number, number][] = [];
  const lastIdx = points.length - 1;
  for (let i = 0; i < maxPoints; i++) {
    const srcIdx = Math.round((i / (maxPoints - 1)) * lastIdx);
    const [x, y] = points[srcIdx];
    out.push([roundCoord(x), roundCoord(y)]);
  }
  return out;
}

/**
 * Strictly validates an untrusted vector schematic element.
 * Rejects unknown tools, unknown colors, out-of-range coordinates (<0 or >1 or NaN),
 * invalid IDs, and strokes exceeding SCHEMATIC_MAX_POINTS_PER_STROKE.
 */
export function validateSchematicElement(raw: unknown): SchematicElement | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  if (typeof obj.id !== 'string' || !ELEMENT_ID_RE.test(obj.id)) return null;
  if (!isValidSchematicTool(obj.tool)) return null;
  if (!isValidSchematicColor(obj.color)) return null;

  if (typeof obj.width !== 'number' || !Number.isFinite(obj.width)) return null;
  const width = Math.min(
    SCHEMATIC_WIDTH_MAX,
    Math.max(SCHEMATIC_WIDTH_MIN, Math.round(obj.width * 10) / 10),
  );

  if (!Array.isArray(obj.points)) return null;
  const isGeometricShape =
    obj.tool === 'line' ||
    obj.tool === 'rect' ||
    obj.tool === 'circle' ||
    obj.tool === 'arrow';

  if (isGeometricShape) {
    if (obj.points.length !== 2) return null;
  } else {
    if (
      obj.points.length < 2 ||
      obj.points.length > SCHEMATIC_MAX_POINTS_PER_STROKE
    ) {
      return null;
    }
  }

  const points: [number, number][] = [];
  for (const pt of obj.points) {
    if (
      !Array.isArray(pt) ||
      pt.length !== 2 ||
      !isNormalizedCoord(pt[0]) ||
      !isNormalizedCoord(pt[1])
    ) {
      return null;
    }
    points.push([roundCoord(pt[0]), roundCoord(pt[1])]);
  }

  return {
    id: obj.id,
    tool: obj.tool,
    color: obj.color,
    width,
    points,
  };
}

/**
 * Strictly validates a batched vector delta packet (max SCHEMATIC_MAX_BATCH_OPS).
 */
export function validateSchematicDeltaPacket(
  raw: unknown,
): SchematicDeltaPacket | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (obj.v !== 1 || !Array.isArray(obj.ops)) return null;
  if (obj.ops.length === 0 || obj.ops.length > SCHEMATIC_MAX_BATCH_OPS) {
    return null;
  }

  const ops: SchematicDeltaOp[] = [];
  for (const item of obj.ops) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const opObj = item as Record<string, unknown>;
    if (opObj.op === 'clear') {
      ops.push({ op: 'clear' });
    } else if (opObj.op === 'remove') {
      if (typeof opObj.id !== 'string' || !ELEMENT_ID_RE.test(opObj.id)) {
        return null;
      }
      ops.push({ op: 'remove', id: opObj.id });
    } else if (opObj.op === 'add') {
      const element = validateSchematicElement(opObj.element);
      if (!element) return null;
      ops.push({ op: 'add', element });
    } else {
      return null;
    }
  }

  return { v: 1, ops };
}

export function encodeSchematicDeltaWirePayload(
  packet: SchematicDeltaPacket,
): Uint8Array {
  const clean = validateSchematicDeltaPacket(packet);
  if (!clean) {
    throw new Error('Invalid schematic delta packet');
  }
  const bytes = new TextEncoder().encode(JSON.stringify(clean));
  if (bytes.byteLength > SCHEMATIC_MAX_WIRE_BYTES) {
    throw new Error('Schematic delta packet exceeds wire byte limit');
  }
  return bytes;
}

export function decodeSchematicDeltaWirePayload(
  bytes: Uint8Array,
): SchematicDeltaPacket | null {
  if (
    !(bytes instanceof Uint8Array) ||
    bytes.byteLength === 0 ||
    bytes.byteLength > SCHEMATIC_MAX_WIRE_BYTES
  ) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return validateSchematicDeltaPacket(parsed);
  } catch {
    return null;
  }
}

/**
 * Deterministically applies a validated delta batch onto an element list.
 * Deduplicates IDs and enforces the SCHEMATIC_MAX_STROKES ceiling.
 */
export function applySchematicDelta(
  current: readonly SchematicElement[],
  packet: SchematicDeltaPacket,
): SchematicElement[] {
  let next = [...current];
  for (const op of packet.ops) {
    if (op.op === 'clear') {
      next = [];
    } else if (op.op === 'remove') {
      next = next.filter((el) => el.id !== op.id);
    } else if (op.op === 'add') {
      const idx = next.findIndex((el) => el.id === op.element.id);
      if (idx >= 0) {
        next[idx] = op.element;
      } else {
        next.push(op.element);
      }
    }
  }
  if (next.length > SCHEMATIC_MAX_STROKES) {
    next = next.slice(next.length - SCHEMATIC_MAX_STROKES);
  }
  return next;
}

/**
 * Sliding-window schematic packet rate limiter that automatically halves its
 * allowance when server Auto-Shield / High-Shield mode is engaged.
 */
export class SchematicRateLimiter {
  private readonly windowMs: number;
  private readonly baseMaxPackets: number;
  private readonly buckets = new Map<string, number[]>();

  constructor(options?: { windowMs?: number; maxPackets?: number }) {
    this.windowMs = options?.windowMs ?? SCHEMATIC_RATE_WINDOW_MS;
    this.baseMaxPackets =
      options?.maxPackets ?? SCHEMATIC_NORMAL_MAX_PACKETS_PER_WINDOW;
  }

  getEffectiveLimit(highShieldActive = false): number {
    return highShieldActive
      ? Math.max(1, Math.floor(this.baseMaxPackets * 0.5))
      : this.baseMaxPackets;
  }

  allow(key: string, now = Date.now(), highShieldActive = false): boolean {
    const limit = this.getEffectiveLimit(highShieldActive);
    const cutoff = now - this.windowMs;
    const existing = this.buckets.get(key) ?? [];
    const active = existing.filter((ts) => ts > cutoff);
    if (active.length >= limit) {
      this.buckets.set(key, active);
      return false;
    }
    active.push(now);
    this.buckets.set(key, active);
    return true;
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }

  prune(now = Date.now()): void {
    const cutoff = now - this.windowMs;
    for (const [key, timestamps] of this.buckets.entries()) {
      const active = timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        this.buckets.delete(key);
      } else {
        this.buckets.set(key, active);
      }
    }
  }

  clearAll(): void {
    this.buckets.clear();
  }
}
