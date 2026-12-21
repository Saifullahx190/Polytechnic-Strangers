export const REACTION_BURST_EMOJIS = ['🔥', '⚡', '🎓', '😂', '☕'] as const;

export type ReactionBurstEmoji = (typeof REACTION_BURST_EMOJIS)[number];

export const MAX_ACTIVE_BURST_PARTICLES = 24;
export const BURST_PARTICLES_PER_TAP = 5;
export const BURST_PARTICLE_LIFETIME_MS = 1650;

export interface ReactionBurstParticle {
  id: string;
  emoji: ReactionBurstEmoji;
  /** Horizontal starting position in viewport % (12..88) */
  xPct: number;
  /** Horizontal GPU drift in px */
  driftX: number;
  /** Vertical GPU rise in px (negative upward) */
  riseY: number;
  /** Peak scale factor */
  scale: number;
  /** Duration in ms */
  durationMs: number;
  /** Stagger delay in ms */
  delayMs: number;
  /** Final rotation in degrees */
  rotateDeg: number;
  createdAt: number;
}

export interface ReactionBurstEventPayload {
  emoji: ReactionBurstEmoji;
  from: 'you' | 'stranger' | 'seat';
  seat?: number;
  ts: number;
}

export function isValidBurstEmoji(input: unknown): input is ReactionBurstEmoji {
  return (
    typeof input === 'string' &&
    (REACTION_BURST_EMOJIS as readonly string[]).includes(input)
  );
}

/**
 * Maps a Polytechnic Vibe Stamp ID (from chat stamps) to a matching floating
 * burst emoji so both 1-tap burst pills and Vibe Stamps trigger GPU particles.
 */
export function mapStampIdToBurstEmoji(stampId: string): ReactionBurstEmoji {
  const lower = stampId.toLowerCase();
  if (lower.includes('tea') || lower.includes('tong') || lower.includes('cha')) {
    return '☕';
  }
  if (lower.includes('lab') || lower.includes('volt') || lower.includes('power') || lower.includes('code')) {
    return '⚡';
  }
  if (lower.includes('duet') || lower.includes('bteb') || lower.includes('gpa') || lower.includes('exam') || lower.includes('grad')) {
    return '🎓';
  }
  if (lower.includes('lol') || lower.includes('meme') || lower.includes('haha') || lower.includes('viva')) {
    return '😂';
  }
  return '🔥';
}

/**
 * Generates lightweight GPU-only floating micro-particle descriptors.
 * Uses deterministic jitter when a seed is supplied (helpful for unit tests).
 */
export function createReactionBurstParticles(
  emoji: ReactionBurstEmoji,
  count = BURST_PARTICLES_PER_TAP,
  now = Date.now(),
  seed?: number,
): ReactionBurstParticle[] {
  const safeCount = Math.max(1, Math.min(8, Math.floor(count)));
  const particles: ReactionBurstParticle[] = [];

  for (let i = 0; i < safeCount; i++) {
    const r1 =
      typeof seed === 'number'
        ? (((seed + i * 37) % 100) / 100)
        : Math.random();
    const r2 =
      typeof seed === 'number'
        ? (((seed + i * 71 + 19) % 100) / 100)
        : Math.random();
    const r3 =
      typeof seed === 'number'
        ? (((seed + i * 53 + 11) % 100) / 100)
        : Math.random();

    const baseSpread = 16 + (i / Math.max(1, safeCount - 1)) * 68;
    const xPct = Math.min(88, Math.max(12, Math.round(baseSpread + (r1 - 0.5) * 14)));
    const driftX = Math.round((r2 - 0.5) * 72);
    const riseY = -Math.round(165 + r3 * 125);
    const scale = Number((0.92 + r1 * 0.42).toFixed(2));
    const durationMs = Math.round(1150 + r2 * 420);
    const delayMs = i * 55;
    const rotateDeg = Math.round((r3 - 0.5) * 38);

    particles.push({
      id: `rb_${now}_${i}_${Math.round(r1 * 9999)}`,
      emoji,
      xPct,
      driftX,
      riseY,
      scale,
      durationMs,
      delayMs,
      rotateDeg,
      createdAt: now,
    });
  }

  return particles;
}

/**
 * Strictly caps simultaneous active particles so budget Android GPUs stay at 60fps.
 */
export function appendCappedParticles(
  existing: readonly ReactionBurstParticle[],
  incoming: readonly ReactionBurstParticle[],
  maxParticles = MAX_ACTIVE_BURST_PARTICLES,
): ReactionBurstParticle[] {
  const limit = Math.max(1, Math.floor(maxParticles));
  const merged = [...existing, ...incoming];
  if (merged.length <= limit) return merged;
  return merged.slice(merged.length - limit);
}
