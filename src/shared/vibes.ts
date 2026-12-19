import { stripControlAndBidi } from './validation.ts';

export const MAX_VIBE_LENGTH = 80;
export const MAX_VIBES = 25;
export const VIBE_TTL_MS = 15 * 60 * 1000; // 15 minutes
export const VIBE_COOLDOWN_MS = 3 * 60 * 1000; // 3 minutes per socket

export interface CampusVibe {
  id: string;
  text: string;
  departmentShort: string | null;
  createdAt: number;
  expiresAt: number;
}

export type ValidateVibeResult =
  | { ok: true; text: string }
  | { ok: false; error: string };

export function validateVibeText(raw: unknown): ValidateVibeResult {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Please write a short campus vibe first.' };
  }
  const cleaned = stripControlAndBidi(raw, false).replace(/\s+/g, ' ').trim();
  if (cleaned.length < 2) {
    return { ok: false, error: 'Vibe must be at least 2 characters.' };
  }
  if (cleaned.length > MAX_VIBE_LENGTH) {
    return {
      ok: false,
      error: `Keep your campus vibe within ${MAX_VIBE_LENGTH} characters.`,
    };
  }
  return { ok: true, text: cleaned };
}

export class CampusVibeStore {
  private vibes: CampusVibe[] = [];
  private readonly lastPostBySocket = new Map<string, number>();
  private counter = 0;

  prune(now = Date.now()): number {
    const before = this.vibes.length;
    this.vibes = this.vibes.filter((v) => v.expiresAt > now);
    for (const [sockId, postedAt] of this.lastPostBySocket.entries()) {
      if (now - postedAt >= VIBE_COOLDOWN_MS) {
        this.lastPostBySocket.delete(sockId);
      }
    }
    return before - this.vibes.length;
  }

  getActive(now = Date.now()): CampusVibe[] {
    this.prune(now);
    return [...this.vibes];
  }

  getCooldownRemainingMs(socketId: string, now = Date.now()): number {
    const last = this.lastPostBySocket.get(socketId);
    if (last === undefined) return 0;
    const remaining = VIBE_COOLDOWN_MS - (now - last);
    if (remaining <= 0) {
      this.lastPostBySocket.delete(socketId);
      return 0;
    }
    return remaining;
  }

  addVibe(
    socketId: string,
    text: string,
    departmentShort: string | null,
    now = Date.now(),
  ): { ok: true; vibe: CampusVibe } | { ok: false; cooldownRemainingMs: number } {
    this.prune(now);
    const remaining = this.getCooldownRemainingMs(socketId, now);
    if (remaining > 0) {
      return { ok: false, cooldownRemainingMs: remaining };
    }

    this.counter += 1;
    const vibe: CampusVibe = {
      id: `vb_${now}_${this.counter}`,
      text,
      departmentShort,
      createdAt: now,
      expiresAt: now + VIBE_TTL_MS,
    };

    this.vibes.unshift(vibe);
    if (this.vibes.length > MAX_VIBES) {
      this.vibes.length = MAX_VIBES;
    }
    this.lastPostBySocket.set(socketId, now);
    return { ok: true, vibe };
  }

  removeSocket(socketId: string): void {
    this.lastPostBySocket.delete(socketId);
  }

  size(): number {
    return this.vibes.length;
  }
}
