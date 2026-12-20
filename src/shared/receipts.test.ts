import test from 'node:test';
import assert from 'node:assert/strict';
import type { ChatMessage } from './constants.ts';
import {
  getLatestSeenMessageId,
  getLatestStrangerMessageId,
  markMessagesSeenUpTo,
  reconcileIncomingMessage,
} from './receipts.ts';

function makeMsg(
  id: string,
  sender: 'you' | 'stranger' | 'system',
  text: string,
  deliveryStatus?: 'sent' | 'delivered' | 'seen',
): ChatMessage {
  return {
    id,
    sender,
    text,
    timestamp: 1_700_000_000_000,
    reactions: {},
    deliveryStatus,
  };
}

test('reconciles optimistic sent message to delivered and never downgrades seen back to delivered', () => {
  let list: ChatMessage[] = [makeMsg('m1', 'you', 'Hello!', 'sent')];

  list = reconcileIncomingMessage(list, makeMsg('m1', 'you', 'Hello!', 'delivered'));
  assert.equal(list.length, 1);
  assert.equal(list[0].deliveryStatus, 'delivered');

  list = markMessagesSeenUpTo(list, 'm1');
  assert.equal(list[0].deliveryStatus, 'seen');

  // Late duplicate server echo with 'delivered' must NOT downgrade 'seen'
  list = reconcileIncomingMessage(list, makeMsg('m1', 'you', 'Hello!', 'delivered'));
  assert.equal(list[0].deliveryStatus, 'seen');
});

test('marks all outgoing messages up to target ID as seen and identifies the latest seen message', () => {
  const initial: ChatMessage[] = [
    makeMsg('m1', 'you', 'First', 'delivered'),
    makeMsg('m2', 'stranger', 'Hey'),
    makeMsg('m3', 'you', 'Second', 'delivered'),
    makeMsg('m4', 'you', 'Third', 'sent'),
  ];

  const afterSeen = markMessagesSeenUpTo(initial, 'm3');
  assert.equal(afterSeen[0].deliveryStatus, 'seen');
  assert.equal(afterSeen[2].deliveryStatus, 'seen');
  assert.equal(afterSeen[3].deliveryStatus, 'sent');
  assert.equal(getLatestSeenMessageId(afterSeen), 'm3');
  assert.equal(getLatestStrangerMessageId(afterSeen), 'm2');

  // Re-marking the same ID is referentially idempotent
  const idempotent = markMessagesSeenUpTo(afterSeen, 'm3');
  assert.strictEqual(idempotent, afterSeen);
});
