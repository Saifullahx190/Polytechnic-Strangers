import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bytesToBase64,
  base64ToBytes,
  computeSessionFingerprint,
  decryptMessageEnvelope,
  deriveSharedAesKey,
  encryptMessageEnvelope,
  generateEphemeralKeyPair,
  isValidEcdhPublicJwk,
  isValidEncryptedEnvelope,
  isWebCryptoE2eeSupported,
  sanitizeReportSnippets,
} from './e2ee';
import { reconcileIncomingMessage } from './receipts';
import type { ChatMessage } from './constants';

test('isWebCryptoE2eeSupported detects real Web Crypto and falls back gracefully when crypto.subtle is missing', () => {
  assert.equal(isWebCryptoE2eeSupported(), true);
  assert.equal(isWebCryptoE2eeSupported(null), false);
  // Simulate legacy browser without subtle crypto
  assert.equal(isWebCryptoE2eeSupported({} as Crypto), false);
  assert.equal(
    isWebCryptoE2eeSupported({
      getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto),
    } as Crypto),
    false,
  );
});

test('ECDH P-256 keypair generation produces valid public JWKs and rejects private keys or malformed JWKs', async () => {
  const alice = await generateEphemeralKeyPair();
  assert.equal(alice.keyPair.privateKey.extractable, false);
  assert.equal(isValidEcdhPublicJwk(alice.publicJwk), true);
  assert.equal(alice.publicJwk.kty, 'EC');
  assert.equal(alice.publicJwk.crv, 'P-256');
  assert.equal('d' in alice.publicJwk, false);

  // Reject any JWK attempting to include private key `d`
  assert.equal(
    isValidEcdhPublicJwk({ ...alice.publicJwk, d: 'secretprivatekeymaterial12345678901234567890' }),
    false,
  );
  // Reject wrong curve / malformed inputs
  assert.equal(isValidEcdhPublicJwk({ ...alice.publicJwk, crv: 'P-384' }), false);
  assert.equal(isValidEcdhPublicJwk({ kty: 'RSA', crv: 'P-256', x: 'a', y: 'b' }), false);
  assert.equal(isValidEcdhPublicJwk(null), false);
});

test('Alice and Bob derive matching AES-256-GCM keys, identical session fingerprints, and round-trip Bangla/English messages with fresh 96-bit IVs', async () => {
  const roomId = 'room_1734768000000_42';
  const alice = await generateEphemeralKeyPair();
  const bob = await generateEphemeralKeyPair();

  const aliceKey = await deriveSharedAesKey(
    alice.keyPair.privateKey,
    bob.publicJwk,
    roomId,
  );
  const bobKey = await deriveSharedAesKey(
    bob.keyPair.privateKey,
    alice.publicJwk,
    roomId,
  );

  assert.equal(aliceKey.extractable, false);
  assert.equal(bobKey.extractable, false);

  // Session fingerprints MUST be symmetric (identical on both screens)
  const fpAlice = await computeSessionFingerprint(
    alice.publicJwk,
    bob.publicJwk,
    roomId,
  );
  const fpBob = await computeSessionFingerprint(
    bob.publicJwk,
    alice.publicJwk,
    roomId,
  );
  assert.equal(fpAlice, fpBob);
  assert.match(fpAlice, /^[0-9A-F]{4} · [0-9A-F]{4} · [0-9A-F]{4} · [0-9A-F]{4}$/);

  // Encrypt & decrypt English + বাংলা + reply snippet + Auto-Blur metadata
  const env1 = await encryptMessageEnvelope(
    aliceKey,
    {
      text: 'আসসালামু আলাইকুম ভাই! DUET প্রিপারেশন কেমন চলছে? 🚀',
      replyText: 'কোন ডিপার্টমেন্ট?',
      flaggedBlur: false,
    },
    roomId,
  );
  assert.equal(isValidEncryptedEnvelope(env1), true);
  assert.equal(base64ToBytes(env1.iv)?.byteLength, 12);

  // Second encryption of the EXACT same plaintext must produce a different IV & ciphertext
  const env2 = await encryptMessageEnvelope(
    aliceKey,
    {
      text: 'আসসালামু আলাইকুম ভাই! DUET প্রিপারেশন কেমন চলছে? 🚀',
      replyText: 'কোন ডিপার্টমেন্ট?',
    },
    roomId,
  );
  assert.notEqual(env1.iv, env2.iv);
  assert.notEqual(env1.ciphertext, env2.ciphertext);

  const decrypted = await decryptMessageEnvelope(bobKey, env1, roomId);
  assert.equal(decrypted.ok, true);
  if (decrypted.ok) {
    assert.equal(
      decrypted.payload.text,
      'আসসালামু আলাইকুম ভাই! DUET প্রিপারেশন কেমন চলছে? 🚀',
    );
    assert.equal(decrypted.payload.replyText, 'কোন ডিপার্টমেন্ট?');
  }

  // Round-trip Auto-Blur Shield flag inside encrypted payload
  const blurEnv = await encryptMessageEnvelope(
    bobKey,
    {
      text: 'masked text ***',
      flaggedBlur: true,
      blurReason: 'Auto-hidden for your safety',
    },
    roomId,
  );
  const decryptedBlur = await decryptMessageEnvelope(aliceKey, blurEnv, roomId);
  assert.equal(decryptedBlur.ok, true);
  if (decryptedBlur.ok) {
    assert.equal(decryptedBlur.payload.flaggedBlur, true);
    assert.equal(decryptedBlur.payload.blurReason, 'Auto-hidden for your safety');
  }
});

test('AES-256-GCM rejects tampered ciphertext, tampered IV, wrong roomId AAD, and unauthorized third-party keys', async () => {
  const roomId = 'room_secure_99';
  const alice = await generateEphemeralKeyPair();
  const bob = await generateEphemeralKeyPair();
  const eve = await generateEphemeralKeyPair();

  const aliceKey = await deriveSharedAesKey(
    alice.keyPair.privateKey,
    bob.publicJwk,
    roomId,
  );
  const bobKey = await deriveSharedAesKey(
    bob.keyPair.privateKey,
    alice.publicJwk,
    roomId,
  );
  const eveKey = await deriveSharedAesKey(
    eve.keyPair.privateKey,
    alice.publicJwk,
    roomId,
  );

  const env = await encryptMessageEnvelope(
    aliceKey,
    { text: 'Top secret Polytechnic lab notes' },
    roomId,
  );

  // 1. Flip 1 bit in ciphertext
  const ctBytes = base64ToBytes(env.ciphertext)!;
  const tamperedCtBytes = ctBytes.slice();
  tamperedCtBytes[0] ^= 0x01;
  const tamperedCtRes = await decryptMessageEnvelope(
    bobKey,
    { ciphertext: bytesToBase64(tamperedCtBytes), iv: env.iv },
    roomId,
  );
  assert.equal(tamperedCtRes.ok, false);

  // 2. Flip 1 bit in IV
  const ivBytes = base64ToBytes(env.iv)!;
  const tamperedIvBytes = ivBytes.slice();
  tamperedIvBytes[0] ^= 0x80;
  const tamperedIvRes = await decryptMessageEnvelope(
    bobKey,
    { ciphertext: env.ciphertext, iv: bytesToBase64(tamperedIvBytes) },
    roomId,
  );
  assert.equal(tamperedIvRes.ok, false);

  // 3. Cross-room replay attempt (wrong roomId AAD)
  const wrongRoomRes = await decryptMessageEnvelope(
    bobKey,
    env,
    'room_different_100',
  );
  assert.equal(wrongRoomRes.ok, false);

  // 4. Third-party eavesdropper (Eve) key cannot decrypt
  const eveRes = await decryptMessageEnvelope(eveKey, env, roomId);
  assert.equal(eveRes.ok, false);

  // 5. Malformed envelopes fail validation cleanly
  assert.equal(isValidEncryptedEnvelope({ ciphertext: 'short', iv: 'bad' }), false);
});

test('sanitizeReportSnippets bounds E2EE report payloads and reconcileIncomingMessage preserves local plaintext for confirmed encrypted messages', () => {
  const snippets = sanitizeReportSnippets([
    { senderRole: 'reported', text: '  bad\u202Emessage  ', timestamp: 1000 },
    { senderRole: 'admin', text: 'invalid role', timestamp: 1001 },
    { senderRole: 'reporter', text: '   ', timestamp: 1002 },
  ]);
  assert.equal(snippets.length, 1);
  assert.equal(snippets[0].senderRole, 'reported');
  assert.equal(snippets[0].text, 'badmessage');

  // Outgoing E2EE message confirmation from server has empty text + delivered status
  const optimistic: ChatMessage = {
    id: 'm_e2ee_1',
    sender: 'you',
    text: 'My secret local plaintext',
    encrypted: true,
    timestamp: 1000,
    replyTo: { id: 'm_prev', sender: 'stranger', text: 'Hey!' },
    reactions: {},
    deliveryStatus: 'sent',
  };
  const serverAck: ChatMessage = {
    id: 'm_e2ee_1',
    sender: 'you',
    text: '',
    encrypted: true,
    timestamp: 1050,
    reactions: {},
    deliveryStatus: 'delivered',
  };
  const reconciled = reconcileIncomingMessage([optimistic], serverAck);
  assert.equal(reconciled.length, 1);
  assert.equal(reconciled[0].text, 'My secret local plaintext');
  assert.equal(reconciled[0].replyTo?.text, 'Hey!');
  assert.equal(reconciled[0].deliveryStatus, 'delivered');
});
