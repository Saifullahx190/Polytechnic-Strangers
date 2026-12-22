import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_VOICE_CLIP_BYTES,
  MAX_VOICE_CLIP_DURATION_MS,
  MIN_VOICE_CLIP_DURATION_MS,
  VOICE_CHUNK_MAX_CHARS,
  VOICE_CLIPS_PER_MINUTE,
  VOICE_REASSEMBLY_TTL_MS,
  VOICE_WAVEFORM_BARS,
  VoiceChunkAssembler,
  VoiceClipRateTracker,
  applyWalkieOptIn,
  computeWalkieStateForSocket,
  isWalkieMutuallyActive,
  normalizeVoiceMimeType,
  sanitizeWaveformPeaks,
  splitVoiceBase64IntoChunks,
  validateVoiceClipChunk,
  validateVoiceClipMetadata,
} from './walkieTalkie.ts';
import {
  bytesToBase64,
  decryptBinaryEnvelope,
  deriveSharedAesKey,
  encryptBinaryEnvelope,
  generateEphemeralKeyPair,
} from './e2ee.ts';
import { MAX_P2P_PACKET_BYTES, parseP2pDataPacket } from './webrtcSignaling.ts';
import { buildSecurityHeaders } from '../../server/ddosGuard.ts';

test('validateVoiceClipMetadata enforces format, 8s duration cap, and 140 KB size ceiling', () => {
  const valid = validateVoiceClipMetadata({
    byteLength: 18_432,
    durationMs: 3_400,
    mimeType: 'audio/webm;codecs=opus',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.mimeType, 'audio/webm;codecs=opus');
    assert.equal(valid.durationMs, 3_400);
  }

  // Clamps duration above 8 seconds safely
  const clamped = validateVoiceClipMetadata({
    byteLength: 24_000,
    durationMs: 9_250,
    mimeType: 'audio/ogg; codecs=opus',
  });
  assert.equal(clamped.ok, true);
  if (clamped.ok) {
    assert.equal(clamped.durationMs, MAX_VOICE_CLIP_DURATION_MS);
    assert.equal(clamped.mimeType, 'audio/ogg;codecs=opus');
  }

  // Rejects oversized clip (> 140 KB)
  const oversized = validateVoiceClipMetadata({
    byteLength: MAX_VOICE_CLIP_BYTES + 1,
    durationMs: 4_000,
    mimeType: 'audio/webm;codecs=opus',
  });
  assert.equal(oversized.ok, false);

  // Rejects empty/tiny clip (< 64 bytes)
  const tiny = validateVoiceClipMetadata({
    byteLength: 32,
    durationMs: 2_000,
    mimeType: 'audio/webm',
  });
  assert.equal(tiny.ok, false);

  // Rejects too-short recording (< 350ms)
  const tooShort = validateVoiceClipMetadata({
    byteLength: 4_000,
    durationMs: MIN_VOICE_CLIP_DURATION_MS - 50,
    mimeType: 'audio/webm',
  });
  assert.equal(tooShort.ok, false);

  // Rejects non-audio / unsupported MIME types
  assert.equal(normalizeVoiceMimeType('video/mp4'), null);
  assert.equal(normalizeVoiceMimeType('text/html'), null);
  assert.equal(
    validateVoiceClipMetadata({
      byteLength: 4_096,
      durationMs: 2_000,
      mimeType: 'application/octet-stream',
    }).ok,
    false,
  );
});

test('sanitizeWaveformPeaks always returns VOICE_WAVEFORM_BARS clamped values', () => {
  const fallback = sanitizeWaveformPeaks(null);
  assert.equal(fallback.length, VOICE_WAVEFORM_BARS);

  const peaks = sanitizeWaveformPeaks([-1, 0.01, 0.5, 4.2, Number.NaN]);
  assert.equal(peaks.length, VOICE_WAVEFORM_BARS);
  for (const p of peaks) {
    assert.ok(p >= 0.08 && p <= 1, `peak ${p} out of bounds`);
  }
});

test('splitVoiceBase64IntoChunks, validateVoiceClipChunk, and VoiceChunkAssembler round-trip multi-chunk clips', () => {
  const sampleBytes = new Uint8Array(25_000);
  for (let i = 0; i < sampleBytes.length; i += 1) {
    sampleBytes[i] = (i * 37) & 0xff;
  }
  const base64Payload = bytesToBase64(sampleBytes);
  const validIv = bytesToBase64(new Uint8Array(12).fill(7));

  const chunks = splitVoiceBase64IntoChunks({
    clipId: 'clip_abc12345',
    base64Payload,
    mimeType: 'audio/webm;codecs=opus',
    durationMs: 4_200,
    voiceMask: 'anonymous',
    waveform: [0.2, 0.6, 0.9, 0.4],
    encrypted: true,
    iv: validIv,
    byteLength: sampleBytes.byteLength,
  });

  assert.ok(chunks.length >= 3, '25 KB payload should split across multiple <=10 KB chunks');

  const assembler = new VoiceChunkAssembler();
  let assembled = null;
  for (let i = 0; i < chunks.length; i += 1) {
    const validated = validateVoiceClipChunk(chunks[i]);
    assert.ok(validated, `chunk ${i} should pass strict validation`);
    assembled = assembler.push(validated, 10_000 + i * 20);
    if (i < chunks.length - 1) {
      assert.equal(assembled, null);
    }
  }

  assert.ok(assembled, 'final chunk should complete reassembly');
  assert.equal(assembled.clipId, 'clip_abc12345');
  assert.equal(assembled.base64Payload, base64Payload);
  assert.equal(assembled.mimeType, 'audio/webm;codecs=opus');
  assert.equal(assembled.durationMs, 4_200);
  assert.equal(assembled.voiceMask, 'anonymous');
  assert.equal(assembled.encrypted, true);
  assert.equal(assembled.iv, validIv);
  assert.equal(assembled.byteLength, sampleBytes.byteLength);
});

test('validateVoiceClipChunk rejects malformed, oversized, out-of-range, and missing-IV chunks', () => {
  assert.equal(validateVoiceClipChunk(null), null);
  assert.equal(
    validateVoiceClipChunk({
      clipId: 'bad id with spaces!',
      chunkIndex: 0,
      totalChunks: 1,
      data: 'AAAA',
      mimeType: 'audio/webm',
      durationMs: 1_000,
      byteLength: 100,
    }),
    null,
  );
  assert.equal(
    validateVoiceClipChunk({
      clipId: 'clip_valid01',
      chunkIndex: 1,
      totalChunks: 1, // out of range
      data: 'AAAA',
    }),
    null,
  );
  assert.equal(
    validateVoiceClipChunk({
      clipId: 'clip_valid01',
      chunkIndex: 0,
      totalChunks: 1,
      data: 'A'.repeat(VOICE_CHUNK_MAX_CHARS + 1), // oversized chunk
      mimeType: 'audio/webm',
      durationMs: 1_000,
      byteLength: 100,
    }),
    null,
  );
  assert.equal(
    validateVoiceClipChunk({
      clipId: 'clip_valid01',
      chunkIndex: 0,
      totalChunks: 1,
      data: 'AAAA',
      mimeType: 'audio/webm',
      durationMs: 1_000,
      byteLength: 100,
      encrypted: true, // missing required 96-bit iv
    }),
    null,
  );
});

test('VoiceChunkAssembler expires stale incomplete transfers after TTL', () => {
  const assembler = new VoiceChunkAssembler();
  const c0 = validateVoiceClipChunk({
    clipId: 'clip_stale_01',
    chunkIndex: 0,
    totalChunks: 2,
    data: 'QUFBQUFB',
    mimeType: 'audio/webm;codecs=opus',
    durationMs: 1_500,
    byteLength: 512,
    encrypted: false,
  });
  const c1 = validateVoiceClipChunk({
    clipId: 'clip_stale_01',
    chunkIndex: 1,
    totalChunks: 2,
    data: 'QkJCQkJC',
  });
  assert.ok(c0 && c1);
  assert.equal(assembler.push(c0, 1_000), null);
  // Push chunk 1 after TTL expiry: chunk 0 was pruned so transfer does not complete
  assert.equal(assembler.push(c1, 1_000 + VOICE_REASSEMBLY_TTL_MS + 100), null);
});

test('encryptBinaryEnvelope & decryptBinaryEnvelope protect audio bytes with room-bound AES-256-GCM', async () => {
  const alice = await generateEphemeralKeyPair();
  const bob = await generateEphemeralKeyPair();
  const roomId = 'room_walkie_test_01';

  const aliceKey = await deriveSharedAesKey(alice.keyPair.privateKey, bob.publicJwk, roomId);
  const bobKey = await deriveSharedAesKey(bob.keyPair.privateKey, alice.publicJwk, roomId);

  const rawAudio = new Uint8Array(4_096);
  for (let i = 0; i < rawAudio.length; i += 1) {
    rawAudio[i] = (i * 13 + 7) & 0xff;
  }

  const env = await encryptBinaryEnvelope(aliceKey, rawAudio, roomId);
  const decrypted = await decryptBinaryEnvelope(bobKey, env, roomId, MAX_VOICE_CLIP_BYTES);
  assert.equal(decrypted.ok, true);
  if (decrypted.ok) {
    assert.deepEqual(decrypted.bytes, rawAudio);
  }

  // Wrong roomId AAD must fail authentication
  const wrongRoom = await decryptBinaryEnvelope(bobKey, env, 'room_other_99', MAX_VOICE_CLIP_BYTES);
  assert.equal(wrongRoom.ok, false);

  // Tampered ciphertext must fail authentication
  const tampered = {
    iv: env.iv,
    ciphertext: (env.ciphertext[0] === 'A' ? 'B' : 'A') + env.ciphertext.slice(1),
  };
  const tamperedRes = await decryptBinaryEnvelope(bobKey, tampered, roomId, MAX_VOICE_CLIP_BYTES);
  assert.equal(tamperedRes.ok, false);
});

test('VoiceClipRateTracker enforces per-minute clip limit and recovers after sliding window', () => {
  const tracker = new VoiceClipRateTracker(VOICE_CLIPS_PER_MINUTE, 60_000);
  const t0 = 100_000;

  for (let i = 0; i < VOICE_CLIPS_PER_MINUTE; i += 1) {
    assert.equal(tracker.canSend(t0 + i * 1_000), true);
    assert.equal(tracker.record(t0 + i * 1_000), true);
  }

  assert.equal(tracker.canSend(t0 + 10_000), false);
  assert.equal(tracker.record(t0 + 10_000), false);
  assert.equal(tracker.remainingInWindow(t0 + 10_000), 0);
  assert.equal(tracker.nextAvailableInMs(t0 + 10_000), 50_000);

  // Once 60s passes from the first clip, a slot opens up
  assert.equal(tracker.canSend(t0 + 60_001), true);
  assert.equal(tracker.record(t0 + 60_001), true);
});

test('Mutual opt-in Walkie-Talkie room state stays OFF by default until BOTH peers consent', () => {
  const participants: readonly [string, string] = ['sock_a', 'sock_b'];
  const optIn = new Set<string>();

  // Strictly OFF initially
  assert.equal(isWalkieMutuallyActive(participants, optIn), false);
  assert.deepEqual(computeWalkieStateForSocket(participants, optIn, 'sock_a'), {
    youEnabled: false,
    peerEnabled: false,
    active: false,
  });

  // Outsider socket cannot mutate room opt-in state
  assert.equal(applyWalkieOptIn(participants, optIn, 'sock_intruder', true), null);
  assert.equal(optIn.size, 0);

  // Only Peer A enables -> still NOT active
  const afterA = applyWalkieOptIn(participants, optIn, 'sock_a', true);
  assert.ok(afterA);
  assert.deepEqual(afterA['sock_a'], { youEnabled: true, peerEnabled: false, active: false });
  assert.deepEqual(afterA['sock_b'], { youEnabled: false, peerEnabled: true, active: false });
  assert.equal(isWalkieMutuallyActive(participants, optIn), false);

  // Peer B also enables -> NOW mutually active
  const afterBoth = applyWalkieOptIn(participants, optIn, 'sock_b', true);
  assert.ok(afterBoth);
  assert.deepEqual(afterBoth['sock_a'], { youEnabled: true, peerEnabled: true, active: true });
  assert.deepEqual(afterBoth['sock_b'], { youEnabled: true, peerEnabled: true, active: true });
  assert.equal(isWalkieMutuallyActive(participants, optIn), true);

  // Either peer disables -> immediately inactive for both
  const afterADisables = applyWalkieOptIn(participants, optIn, 'sock_a', false);
  assert.ok(afterADisables);
  assert.deepEqual(afterADisables['sock_a'], { youEnabled: false, peerEnabled: true, active: false });
  assert.deepEqual(afterADisables['sock_b'], { youEnabled: true, peerEnabled: false, active: false });
  assert.equal(isWalkieMutuallyActive(participants, optIn), false);
});

test('parseP2pDataPacket accepts valid voice_chunk packets and rejects oversized/invalid payloads', () => {
  const validRaw = JSON.stringify({
    kind: 'voice_chunk',
    chunk: {
      clipId: 'clip_p2p_01',
      chunkIndex: 0,
      totalChunks: 1,
      data: 'QUFBQUFBQUE=',
      mimeType: 'audio/webm;codecs=opus',
      durationMs: 2_500,
      voiceMask: 'none',
      waveform: [0.3, 0.7, 0.5],
      encrypted: false,
      byteLength: 512,
    },
  });
  const parsed = parseP2pDataPacket(validRaw);
  assert.ok(parsed && parsed.kind === 'voice_chunk');
  if (parsed && parsed.kind === 'voice_chunk') {
    assert.equal(parsed.chunk.clipId, 'clip_p2p_01');
  }

  // Reject malformed voice chunk
  assert.equal(
    parseP2pDataPacket(JSON.stringify({ kind: 'voice_chunk', chunk: { clipId: 'x' } })),
    null,
  );

  // Reject packet exceeding MAX_P2P_PACKET_BYTES
  assert.equal(parseP2pDataPacket('x'.repeat(MAX_P2P_PACKET_BYTES + 10)), null);
});

test('buildSecurityHeaders allows self microphone and blob media on HTML pages while locking API routes', () => {
  const htmlHeaders = buildSecurityHeaders({ isApiRoute: false });
  assert.match(htmlHeaders['Content-Security-Policy'], /media-src 'self' blob:/);
  assert.match(htmlHeaders['Permissions-Policy'], /microphone=\(self\)/);
  assert.match(htmlHeaders['Permissions-Policy'], /camera=\(\)/);

  const apiHeaders = buildSecurityHeaders({ isApiRoute: true });
  assert.match(apiHeaders['Permissions-Policy'], /microphone=\(\)/);
});
