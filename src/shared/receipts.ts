import type { ChatMessage, DeliveryStatus } from './constants.ts';

const STATUS_RANK: Record<DeliveryStatus, number> = {
  sent: 1,
  delivered: 2,
  seen: 3,
};

export function mergeDeliveryStatus(
  current: DeliveryStatus | undefined,
  incoming: DeliveryStatus | undefined,
): DeliveryStatus | undefined {
  if (!current) return incoming;
  if (!incoming) return current;
  return STATUS_RANK[incoming] >= STATUS_RANK[current] ? incoming : current;
}

/**
 * Reconciles a server-confirmed chat message against existing optimistic messages.
 * Preserves any higher delivery receipt state (e.g. never downgrades 'seen' to 'delivered').
 */
export function reconcileIncomingMessage(
  messages: ChatMessage[],
  incoming: ChatMessage,
): ChatMessage[] {
  const existingIdx = messages.findIndex((m) => m.id === incoming.id);
  if (existingIdx === -1) {
    return [...messages, incoming];
  }
  const existing = messages[existingIdx];
  const mergedStatus = mergeDeliveryStatus(
    existing.deliveryStatus,
    incoming.deliveryStatus,
  );
  const preserveEncryptedLocalText =
    incoming.encrypted === true &&
    incoming.sender === 'you' &&
    incoming.text === '' &&
    existing.text.length > 0;

  const updated: ChatMessage = {
    ...existing,
    ...incoming,
    text: preserveEncryptedLocalText ? existing.text : incoming.text,
    replyTo:
      preserveEncryptedLocalText && !incoming.replyTo
        ? existing.replyTo
        : incoming.replyTo ?? existing.replyTo,
    deliveryStatus: mergedStatus,
  };
  const next = messages.slice();
  next[existingIdx] = updated;
  return next;
}

/**
 * Marks all outgoing ('you') messages up to and including `upToMessageId` as 'seen'.
 * Returns the original array reference if nothing changed (safe for React memoization).
 */
export function markMessagesSeenUpTo(
  messages: ChatMessage[],
  upToMessageId: string,
): ChatMessage[] {
  if (!upToMessageId) return messages;
  const targetIdx = messages.findIndex((m) => m.id === upToMessageId);
  if (targetIdx === -1) return messages;

  let changed = false;
  for (let i = 0; i <= targetIdx; i++) {
    const m = messages[i];
    if (m.sender === 'you' && m.deliveryStatus !== 'seen') {
      changed = true;
      break;
    }
  }
  if (!changed) return messages;

  return messages.map((m, idx) => {
    if (idx <= targetIdx && m.sender === 'you' && m.deliveryStatus !== 'seen') {
      return { ...m, deliveryStatus: 'seen' };
    }
    return m;
  });
}

/**
 * Returns the ID of the latest outgoing message marked as 'seen',
 * so the UI can highlight the newest read receipt with a glowing "✓✓ Seen" badge.
 */
export function getLatestSeenMessageId(messages: ChatMessage[]): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.sender === 'you' && m.deliveryStatus === 'seen') {
      return m.id;
    }
  }
  return null;
}

/**
 * Returns the ID of the latest message sent by the stranger in the active room,
 * used to emit `message_seen` when the chat tab is visible and focused.
 */
export function getLatestStrangerMessageId(
  messages: ChatMessage[],
): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.sender === 'stranger') {
      return m.id;
    }
  }
  return null;
}
