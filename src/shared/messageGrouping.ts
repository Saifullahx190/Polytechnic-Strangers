import type { ChatMessage } from './constants.ts';

export type MessageGroupPosition = 'single' | 'first' | 'middle' | 'last';

export const DEFAULT_GROUP_MAX_GAP_MS = 120_000; // 2 minutes

function isGroupableBubble(msg: ChatMessage | undefined): boolean {
  if (!msg) return false;
  if (msg.sender !== 'you' && msg.sender !== 'stranger') return false;
  if (msg.kind === 'icebreaker' || msg.kind === 'stamp') return false;
  if (msg.flaggedBlur) return false;
  return true;
}

function canChainMessages(
  prev: ChatMessage | undefined,
  next: ChatMessage | undefined,
  maxGapMs: number,
): boolean {
  if (!isGroupableBubble(prev) || !isGroupableBubble(next)) return false;
  if (!prev || !next) return false;
  if (prev.sender !== next.sender) return false;
  // Quoted replies start a fresh visual block so reply context stands out cleanly
  if (next.replyTo) return false;
  const gap = next.timestamp - prev.timestamp;
  return gap >= 0 && gap <= maxGapMs;
}

/**
 * Computes Telegram-grade consecutive message grouping position for a message
 * at `index`. Consecutive standard text messages from the same sender within
 * `maxGapMs` chain into `first -> middle -> last` with tight vertical spacing
 * and smart inner-edge corner radii.
 */
export function computeMessageGroupPosition(
  messages: readonly ChatMessage[],
  index: number,
  maxGapMs: number = DEFAULT_GROUP_MAX_GAP_MS,
): MessageGroupPosition {
  const current = messages[index];
  if (!isGroupableBubble(current)) return 'single';

  const prev = index > 0 ? messages[index - 1] : undefined;
  const next = index < messages.length - 1 ? messages[index + 1] : undefined;

  const chainedWithPrev = canChainMessages(prev, current, maxGapMs);
  const chainedWithNext = canChainMessages(current, next, maxGapMs);

  if (chainedWithPrev && chainedWithNext) return 'middle';
  if (chainedWithPrev) return 'last';
  if (chainedWithNext) return 'first';
  return 'single';
}
