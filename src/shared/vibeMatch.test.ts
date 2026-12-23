import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_VIBE_TAGS,
  VIBE_TAG_DEFINITIONS,
  computeVibeMatchPreview,
  decodeVibeTagsWirePayload,
  encodeVibeTagsWirePayload,
  sanitizeVibeTags,
  type VibeTagId,
} from './vibeMatch';
import {
  decryptVibeTagsEnvelope,
  deriveSharedAesKey,
  encryptVibeTagsEnvelope,
  generateEphemeralKeyPair,
} from './e2ee';
import { LocalVaultClient, type AsyncKvBackend } from '../utils/localVault';
import { parseTabSyncMessage } from '../utils/tabSync';
import { ChatEngineClient } from '../utils/chatEngineClient';

test('sanitizeVibeTags strictly allowlists catalog IDs, deduplicates, and caps at 5 tags', () => {
  assert.deepEqual(sanitizeVibeTags(null), []);
  assert.deepEqual(sanitizeVibeTags('dept_cst'), []);

  const dirty = [
    'dept_cst',
    '<script>alert(1)</script>',
    'dept_cst', // duplicate
    'int_coding',
    'unknown_custom_tag',
    'mood_chai_adda',
    42,
    'int_hardware',
    'mood_duet_prep',
    'int_music', // 6th valid tag -> must be dropped by MAX_VIBE_TAGS (5)
  ];
  const clean = sanitizeVibeTags(dirty);
  assert.equal(clean.length, MAX_VIBE_TAGS);
  assert.deepEqual(clean, [
    'dept_cst',
    'int_coding',
    'mood_chai_adda',
    'int_hardware',
    'mood_duet_prep',
  ]);
  assert.equal(VIBE_TAG_DEFINITIONS.length, 20);
});

test('wire codec encodes/decodes allowlisted tags and rejects arbitrary strings or oversized payloads', () => {
  const tags: VibeTagId[] = ['dept_cst', 'mood_late_study', 'int_coding'];
  const encoded = encodeVibeTagsWirePayload(tags);
  assert.deepEqual(decodeVibeTagsWirePayload(encoded), tags);

  // Reject arbitrary injected tag
  const injected = new TextEncoder().encode(
    JSON.stringify({ v: 1, t: ['dept_cst', 'evil_injected_string'] }),
  );
  assert.equal(decodeVibeTagsWirePayload(injected), null);

  // Reject >5 tags
  const tooMany = new TextEncoder().encode(
    JSON.stringify({
      v: 1,
      t: ['dept_cst', 'dept_eee', 'int_coding', 'int_gaming', 'int_music', 'mood_duet_prep'],
    }),
  );
  assert.equal(decodeVibeTagsWirePayload(tooMany), null);

  // Reject oversized buffer
  const huge = new Uint8Array(1024).fill(65);
  assert.equal(decodeVibeTagsWirePayload(huge), null);

  // Reject wrong schema version
  const badVer = new TextEncoder().encode(JSON.stringify({ v: 2, t: ['dept_cst'] }));
  assert.equal(decodeVibeTagsWirePayload(badVer), null);
});

test('computeVibeMatchPreview calculates exact Cosine Similarity, Jaccard overlap, and tailored bilingual icebreakers', () => {
  // Identical non-empty sets -> 100%
  const exact = computeVibeMatchPreview({
    ownTags: ['dept_cst', 'int_coding'],
    peerTags: ['int_coding', 'dept_cst'],
    lang: 'en',
  });
  assert.equal(exact.status, 'matched');
  assert.equal(exact.cosineSimilarity, 1);
  assert.equal(exact.jaccardOverlap, 1);
  assert.equal(exact.matchPercent, 100);
  assert.deepEqual(exact.sharedTags, ['dept_cst', 'int_coding']);
  assert.equal(exact.icebreakers.length, 2);
  assert.match(exact.icebreakers[0], /CST/i);
  assert.match(exact.icebreakers[1], /Coding/i);

  // Partial overlap: |A|=4, |B|=4, |A∩B|=2, |A∪B|=6 -> cosine=0.5, jaccard=0.3333 -> blend=46%
  const partial = computeVibeMatchPreview({
    ownTags: ['dept_cst', 'mood_duet_prep', 'int_coding', 'int_music'],
    peerTags: ['dept_cst', 'int_coding', 'mood_chai_adda', 'int_gaming'],
    lang: 'bn',
  });
  assert.equal(partial.status, 'matched');
  assert.equal(partial.cosineSimilarity, 0.5);
  assert.equal(partial.jaccardOverlap, 0.3333);
  assert.equal(partial.matchPercent, 46);
  assert.deepEqual(partial.sharedTags, ['dept_cst', 'int_coding']);
  assert.match(partial.icebreakers[0], /সিএসটি/);
  assert.match(partial.icebreakers[1], /কোডিং/);

  // Disjoint non-empty sets -> 'fresh', 0 similarity, 2 friendly cross-vibe icebreakers
  const disjoint = computeVibeMatchPreview({
    ownTags: ['dept_civil', 'int_photography'],
    peerTags: ['dept_eee', 'int_hardware'],
    lang: 'en',
  });
  assert.equal(disjoint.status, 'fresh');
  assert.equal(disjoint.cosineSimilarity, 0);
  assert.equal(disjoint.jaccardOverlap, 0);
  assert.equal(disjoint.matchPercent, 0);
  assert.deepEqual(disjoint.sharedTags, []);
  assert.equal(disjoint.icebreakers.length, 2);
});

test('computeVibeMatchPreview falls back gracefully with neutral Adda icebreakers when either peer skips tags', () => {
  const peerSkipped = computeVibeMatchPreview({
    ownTags: ['dept_cst', 'int_coding'],
    peerTags: [],
    lang: 'en',
  });
  assert.equal(peerSkipped.status, 'neutral_fallback');
  assert.equal(peerSkipped.matchPercent, null);
  assert.deepEqual(peerSkipped.sharedTags, []);
  assert.equal(peerSkipped.icebreakers.length, 2);

  const ownSkippedBn = computeVibeMatchPreview({
    ownTags: [],
    peerTags: ['mood_chai_adda'],
    lang: 'bn',
  });
  assert.equal(ownSkippedBn.status, 'neutral_fallback');
  assert.equal(ownSkippedBn.matchPercent, null);
  assert.match(ownSkippedBn.icebreakers[0], /পলিটেকনিক/);

  const bothEmpty = computeVibeMatchPreview({
    ownTags: [],
    peerTags: [],
    lang: 'en',
  });
  assert.equal(bothEmpty.status, 'neutral_fallback');
  assert.equal(bothEmpty.matchPercent, null);
});

test('encryptVibeTagsEnvelope & decryptVibeTagsEnvelope protect tags end-to-end with room-bound AES-256-GCM AAD', async () => {
  const roomId = 'room_vibe_test_99';
  const alice = await generateEphemeralKeyPair();
  const bob = await generateEphemeralKeyPair();

  const aliceKey = await deriveSharedAesKey(alice.keyPair.privateKey, bob.publicJwk, roomId);
  const bobKey = await deriveSharedAesKey(bob.keyPair.privateKey, alice.publicJwk, roomId);

  const envelope = await encryptVibeTagsEnvelope(
    aliceKey,
    ['dept_eee', 'mood_project_partner', 'int_hardware'],
    roomId,
  );
  assert.ok(envelope.ciphertext.length > 24 && envelope.ciphertext.length <= 512);

  // Legitimate peer in same room decrypts cleanly
  const okRes = await decryptVibeTagsEnvelope(bobKey, envelope, roomId);
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.deepEqual(okRes.tags, ['dept_eee', 'mood_project_partner', 'int_hardware']);
  }

  // Cross-room replay fails AAD authentication
  const wrongRoomRes = await decryptVibeTagsEnvelope(bobKey, envelope, 'room_other_room');
  assert.equal(wrongRoomRes.ok, false);

  // Tampered ciphertext fails GCM authentication
  const tampered = {
    ...envelope,
    ciphertext:
      (envelope.ciphertext[0] === 'A' ? 'B' : 'A') + envelope.ciphertext.slice(1),
  };
  const tamperedRes = await decryptVibeTagsEnvelope(bobKey, tampered, roomId);
  assert.equal(tamperedRes.ok, false);
});

test('LocalVaultClient, TabSync parser, and ChatEngineClient persist, sync, and compute Vibe Match cleanly', async () => {
  const store = new Map<string, unknown>();
  const mockBackend: AsyncKvBackend = {
    async get<T>(key: string) {
      return store.get(key) as T | undefined;
    },
    async set<T>(key: string, value: T) {
      store.set(key, value);
    },
    async delete(key: string) {
      store.delete(key);
    },
  };

  const vault = new LocalVaultClient({ backendOverride: mockBackend, localStorage: null });
  const saved = await vault.saveVibeTags(['dept_cst', 'int_coding', 'mood_chai_adda']);
  assert.deepEqual(saved, ['dept_cst', 'int_coding', 'mood_chai_adda']);
  const loaded = await vault.loadVibeTags();
  assert.deepEqual(loaded, ['dept_cst', 'int_coding', 'mood_chai_adda']);

  // BroadcastChannel message validation
  const validMsg = parseTabSyncMessage({
    type: 'vibe_tags_updated',
    tags: ['dept_cst', 'bad_tag', 'int_coding'],
    senderId: 'tab_abc12345',
    sentAt: Date.now(),
  });
  assert.ok(validMsg && validMsg.type === 'vibe_tags_updated');
  if (validMsg && validMsg.type === 'vibe_tags_updated') {
    assert.deepEqual(validMsg.tags, ['dept_cst', 'int_coding']);
  }

  // Rejects >5 tags in BroadcastChannel message
  const invalidMsg = parseTabSyncMessage({
    type: 'vibe_tags_updated',
    tags: ['dept_cst', 'dept_eee', 'dept_me', 'dept_et', 'dept_rac', 'dept_arch'],
    senderId: 'tab_abc12345',
    sentAt: Date.now(),
  });
  assert.equal(invalidMsg, null);

  // ChatEngineClient fallback execution
  const client = new ChatEngineClient(() => null);
  const workerRes = await client.computeVibeMatch({
    ownTags: ['dept_cst', 'int_coding'],
    peerTags: ['dept_cst', 'int_coding', 'mood_duet_prep'],
    lang: 'en',
  });
  assert.equal(workerRes.status, 'matched');
  assert.equal(workerRes.matchPercent, 78);
  client.dispose();
});
