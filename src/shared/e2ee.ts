/**
 * Browser-Native End-to-End Encryption (Web Crypto API)
 * Protocol: Ephemeral ECDH (P-256) -> HKDF-SHA-256 (room-bound) -> AES-256-GCM
 *
 * Zero-knowledge design:
 * - Private ECDH keys and derived AES-256-GCM keys are marked `extractable: false`
 *   and live exclusively in client memory (never persisted to storage or sent to server).
 * - Each message is encrypted with a fresh cryptographically random 96-bit (12-byte) IV
 *   and bound to the active `roomId` via AES-GCM Additional Authenticated Data (AAD).
 * - Works natively with `window.crypto.subtle` in modern browsers and `globalThis.crypto.subtle`
 *   in Node 20+ test runners, with graceful plaintext fallback if `crypto.subtle` is absent.
 */

import {
  decodeVibeTagsWirePayload,
  encodeVibeTagsWirePayload,
  VIBE_MAX_CIPHERTEXT_B64_LEN,
  type VibeTagId,
} from './vibeMatch.ts';
import {
  decodeSchematicDeltaWirePayload,
  encodeSchematicDeltaWirePayload,
  SCHEMATIC_MAX_CIPHERTEXT_B64_LEN,
  type SchematicDeltaPacket,
} from './blueprintSchematic.ts';

export const E2EE_PROTOCOL_VERSION = 'ecdh-p256-aes256gcm-v1';
export const E2EE_IV_BYTES = 12; // 96-bit GCM IV
export const E2EE_MAX_CIPHERTEXT_B64_LEN = 16_384; // ~12 KB ceiling for encrypted chat payload
export const E2EE_MAX_REPORT_SNIPPETS = 20;
export const E2EE_MAX_REPORT_SNIPPET_LEN = 500;

export type E2eeStatus = 'idle' | 'negotiating' | 'active' | 'fallback';

export interface E2eePublicJwk {
  kty: 'EC';
  crv: 'P-256';
  x: string;
  y: string;
}

export interface EncryptedEnvelope {
  ciphertext: string; // Base64-encoded AES-256-GCM ciphertext + 128-bit auth tag
  iv: string; // Base64-encoded 96-bit (12-byte) random IV
}

export interface E2eeMessageContent {
  text: string;
  replyText?: string;
  flaggedBlur?: boolean;
  blurReason?: string | null;
}

export interface E2eeSessionView {
  status: E2eeStatus;
  fingerprint: string | null;
  fallbackReason?: string | null;
}

export interface ReportSnippetInput {
  senderRole: 'reporter' | 'reported';
  text: string;
  timestamp: number;
}

export type DecryptOutcome =
  | { ok: true; payload: E2eeMessageContent }
  | { ok: false; error: 'invalid_envelope' | 'decryption_failed' | 'invalid_payload' };

const BASE64URL_COORD_RE = /^[A-Za-z0-9_-]{40,46}$/;
const BASE64_STD_RE = /^[A-Za-z0-9+/]+=*$/;
const HKDF_INFO_BYTES = new TextEncoder().encode('polytechnic-strangers-e2ee-v1');

function getRuntimeCrypto(override?: Crypto | null): Crypto | null {
  if (override !== undefined) return override;
  if (typeof globalThis !== 'undefined' && globalThis.crypto) {
    return globalThis.crypto;
  }
  return null;
}

/**
 * Checks whether the current runtime provides the full Web Crypto API primitives
 * needed for ECDH P-256 + HKDF-SHA-256 + AES-256-GCM.
 */
export function isWebCryptoE2eeSupported(cryptoOverride?: Crypto | null): boolean {
  const c = getRuntimeCrypto(cryptoOverride);
  if (!c || typeof c.getRandomValues !== 'function' || !c.subtle) {
    return false;
  }
  const s = c.subtle;
  return (
    typeof s.generateKey === 'function' &&
    typeof s.exportKey === 'function' &&
    typeof s.importKey === 'function' &&
    typeof s.deriveBits === 'function' &&
    typeof s.deriveKey === 'function' &&
    typeof s.encrypt === 'function' &&
    typeof s.decrypt === 'function' &&
    typeof s.digest === 'function'
  );
}

/**
 * Strictly validates an untrusted ECDH P-256 public JWK received over WebSocket.
 * Rejects private key fields (`d`), unexpected curves, or malformed coordinates.
 */
export function isValidEcdhPublicJwk(raw: unknown): raw is E2eePublicJwk {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  if ('d' in obj && obj.d !== undefined) return false; // Never accept private key material
  if (obj.kty !== 'EC' || obj.crv !== 'P-256') return false;
  if (typeof obj.x !== 'string' || typeof obj.y !== 'string') return false;
  if (!BASE64URL_COORD_RE.test(obj.x) || !BASE64URL_COORD_RE.test(obj.y)) {
    return false;
  }
  return true;
}

/**
 * Extracts only the minimal public ECDH JWK fields (`kty`, `crv`, `x`, `y`).
 */
export function sanitizeEcdhPublicJwk(raw: unknown): E2eePublicJwk | null {
  if (!isValidEcdhPublicJwk(raw)) return null;
  return {
    kty: 'EC',
    crv: 'P-256',
    x: raw.x,
    y: raw.y,
  };
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array | null {
  if (typeof b64 !== 'string' || b64.length === 0 || b64.length % 4 !== 0) {
    return null;
  }
  if (!BASE64_STD_RE.test(b64)) return null;
  try {
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(b64, 'base64'));
    }
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * Validates an untrusted `{ ciphertext, iv }` relay payload on client or server.
 * Ensures exact 96-bit IV (12 bytes = 16 Base64 chars) and bounded ciphertext (>= 16-byte GCM tag).
 */
export function isValidEncryptedEnvelope(raw: unknown): raw is EncryptedEnvelope {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.ciphertext !== 'string' || typeof obj.iv !== 'string') {
    return false;
  }
  if (
    obj.ciphertext.length < 24 ||
    obj.ciphertext.length > E2EE_MAX_CIPHERTEXT_B64_LEN
  ) {
    return false;
  }
  // 12 bytes in standard base64 is always 16 chars ending with "=="
  if (obj.iv.length !== 16) return false;
  const ivBytes = base64ToBytes(obj.iv);
  if (!ivBytes || ivBytes.byteLength !== E2EE_IV_BYTES) return false;
  const ctBytes = base64ToBytes(obj.ciphertext);
  if (!ctBytes || ctBytes.byteLength < 17) return false; // At least 1 byte + 16-byte GCM auth tag
  return true;
}

/**
 * Generates an ephemeral ECDH (P-256) keypair whose private key is non-extractable
 * and exports only the minimal public JWK (`{ kty, crv, x, y }`).
 */
export async function generateEphemeralKeyPair(
  cryptoOverride?: Crypto | null,
): Promise<{ keyPair: CryptoKeyPair; publicJwk: E2eePublicJwk }> {
  const c = getRuntimeCrypto(cryptoOverride);
  if (!c || !isWebCryptoE2eeSupported(c)) {
    throw new Error('Web Crypto API is unavailable in this browser.');
  }

  const keyPair = await c.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    false, // Private key is strictly non-extractable
    ['deriveBits'],
  );

  const exported = await c.subtle.exportKey('jwk', keyPair.publicKey);
  const publicJwk = sanitizeEcdhPublicJwk(exported);
  if (!publicJwk) {
    throw new Error('Failed to export valid ECDH P-256 public JWK.');
  }

  return { keyPair, publicJwk };
}

/**
 * Computes a deterministic, symmetric short verification fingerprint from both
 * peers' ephemeral public keys + roomId. Identical on both peers' screens.
 * Example: "A4F9 · 8C2E · 19D0 · 7B3A"
 */
export async function computeSessionFingerprint(
  ownPublicJwk: E2eePublicJwk,
  peerPublicJwk: E2eePublicJwk,
  roomId: string,
  cryptoOverride?: Crypto | null,
): Promise<string> {
  const c = getRuntimeCrypto(cryptoOverride);
  if (!c || !isWebCryptoE2eeSupported(c)) {
    throw new Error('Web Crypto API is unavailable.');
  }

  const keyA = `${ownPublicJwk.x}.${ownPublicJwk.y}`;
  const keyB = `${peerPublicJwk.x}.${peerPublicJwk.y}`;
  const ordered = keyA <= keyB ? `${keyA}|${keyB}` : `${keyB}|${keyA}`;
  const input = new TextEncoder().encode(`${E2EE_PROTOCOL_VERSION}|${roomId}|${ordered}`);
  const digest = new Uint8Array(await c.subtle.digest('SHA-256', input));

  const hex = Array.from(digest.slice(0, 8))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');

  return `${hex.slice(0, 4)} · ${hex.slice(4, 8)} · ${hex.slice(8, 12)} · ${hex.slice(12, 16)}`;
}

/**
 * Derives a room-bound, non-extractable AES-256-GCM session key using:
 * ECDH (P-256) shared secret -> HKDF-SHA-256 (salt = roomId) -> AES-256-GCM (256-bit).
 */
export async function deriveSharedAesKey(
  ownPrivateKey: CryptoKey,
  peerPublicJwk: E2eePublicJwk,
  roomId: string,
  cryptoOverride?: Crypto | null,
): Promise<CryptoKey> {
  const c = getRuntimeCrypto(cryptoOverride);
  if (!c || !isWebCryptoE2eeSupported(c)) {
    throw new Error('Web Crypto API is unavailable.');
  }

  const cleanPeer = sanitizeEcdhPublicJwk(peerPublicJwk);
  if (!cleanPeer) {
    throw new Error('Invalid peer ECDH public key.');
  }

  const peerPublicKey = await c.subtle.importKey(
    'jwk',
    cleanPeer,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );

  const sharedBits = await c.subtle.deriveBits(
    { name: 'ECDH', public: peerPublicKey },
    ownPrivateKey,
    256,
  );

  const hkdfKey = await c.subtle.importKey(
    'raw',
    sharedBits,
    'HKDF',
    false,
    ['deriveKey'],
  );

  const salt = new TextEncoder().encode(`room:${roomId}`);
  return c.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt,
      info: HKDF_INFO_BYTES,
    },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false, // Derived AES-256-GCM key is strictly non-extractable
    ['encrypt', 'decrypt'],
  );
}

/**
 * Encrypts a chat message payload with AES-256-GCM using a fresh random 96-bit IV
 * and `roomId` as Additional Authenticated Data (AAD).
 */
export async function encryptMessageEnvelope(
  aesKey: CryptoKey,
  content: E2eeMessageContent,
  roomId: string,
  cryptoOverride?: Crypto | null,
): Promise<EncryptedEnvelope> {
  const c = getRuntimeCrypto(cryptoOverride);
  if (!c || !isWebCryptoE2eeSupported(c)) {
    throw new Error('Web Crypto API is unavailable.');
  }

  const iv = new Uint8Array(E2EE_IV_BYTES);
  c.getRandomValues(iv);

  const wireObj: Record<string, unknown> = { t: content.text };
  if (typeof content.replyText === 'string' && content.replyText.length > 0) {
    wireObj.r = content.replyText.slice(0, 120);
  }
  if (content.flaggedBlur) {
    wireObj.b = true;
    if (typeof content.blurReason === 'string' && content.blurReason.length > 0) {
      wireObj.br = content.blurReason.slice(0, 140);
    }
  }

  const plaintext = new TextEncoder().encode(JSON.stringify(wireObj));
  const additionalData = new TextEncoder().encode(roomId);

  const cipherBuf = await c.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData,
      tagLength: 128,
    },
    aesKey,
    plaintext,
  );

  return {
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
    iv: bytesToBase64(iv),
  };
}

/**
 * Decrypts and authenticates an `{ ciphertext, iv }` envelope using AES-256-GCM.
 * Returns `{ ok: false }` cleanly on any tampering, corruption, or key/room mismatch.
 */
export async function decryptMessageEnvelope(
  aesKey: CryptoKey,
  envelope: EncryptedEnvelope,
  roomId: string,
  cryptoOverride?: Crypto | null,
): Promise<DecryptOutcome> {
  const c = getRuntimeCrypto(cryptoOverride);
  if (!c || !isWebCryptoE2eeSupported(c)) {
    return { ok: false, error: 'decryption_failed' };
  }

  if (!isValidEncryptedEnvelope(envelope)) {
    return { ok: false, error: 'invalid_envelope' };
  }

  const ivBytes = base64ToBytes(envelope.iv);
  const ctBytes = base64ToBytes(envelope.ciphertext);
  if (!ivBytes || !ctBytes) {
    return { ok: false, error: 'invalid_envelope' };
  }

  try {
    const additionalData = new TextEncoder().encode(roomId);
    const plainBuf = await c.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: ivBytes as BufferSource,
        additionalData,
        tagLength: 128,
      },
      aesKey,
      ctBytes as BufferSource,
    );

    const decoded = new TextDecoder().decode(plainBuf);
    const parsed = JSON.parse(decoded) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.t !== 'string') {
      return { ok: false, error: 'invalid_payload' };
    }

    return {
      ok: true,
      payload: {
        text: parsed.t.slice(0, 1200),
        replyText:
          typeof parsed.r === 'string' ? parsed.r.slice(0, 120) : undefined,
        flaggedBlur: parsed.b === true ? true : undefined,
        blurReason:
          typeof parsed.br === 'string' ? parsed.br.slice(0, 140) : null,
      },
    };
  } catch {
    return { ok: false, error: 'decryption_failed' };
  }
}

/**
 * Encrypts a bounded binary payload (e.g. <= 140 KB compressed Opus voice clip)
 * using the room's ephemeral AES-256-GCM key, a fresh random 96-bit IV, and `roomId` AAD.
 */
export async function encryptBinaryEnvelope(
  aesKey: CryptoKey,
  bytes: Uint8Array,
  roomId: string,
  cryptoOverride?: Crypto | null,
): Promise<EncryptedEnvelope> {
  const c = getRuntimeCrypto(cryptoOverride);
  if (!c || !isWebCryptoE2eeSupported(c)) {
    throw new Error('Web Crypto API is unavailable.');
  }

  const iv = new Uint8Array(E2EE_IV_BYTES);
  c.getRandomValues(iv);
  const additionalData = new TextEncoder().encode(`voice:${roomId}`);

  const cipherBuf = await c.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData,
      tagLength: 128,
    },
    aesKey,
    bytes as BufferSource,
  );

  return {
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
    iv: bytesToBase64(iv),
  };
}

/**
 * Decrypts an AES-256-GCM binary voice clip envelope back into raw compressed audio bytes.
 * Enforces strict maximum byte size and authenticates `voice:${roomId}` AAD.
 */
export async function decryptBinaryEnvelope(
  aesKey: CryptoKey,
  envelope: EncryptedEnvelope,
  roomId: string,
  maxBytes = 140 * 1024,
  cryptoOverride?: Crypto | null,
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; error: 'invalid_envelope' | 'decryption_failed' }> {
  const c = getRuntimeCrypto(cryptoOverride);
  if (!c || !isWebCryptoE2eeSupported(c)) {
    return { ok: false, error: 'decryption_failed' };
  }

  if (
    !envelope ||
    typeof envelope.ciphertext !== 'string' ||
    typeof envelope.iv !== 'string' ||
    envelope.iv.length !== 16
  ) {
    return { ok: false, error: 'invalid_envelope' };
  }

  const ivBytes = base64ToBytes(envelope.iv);
  const ctBytes = base64ToBytes(envelope.ciphertext);
  if (
    !ivBytes ||
    ivBytes.byteLength !== E2EE_IV_BYTES ||
    !ctBytes ||
    ctBytes.byteLength < 17 ||
    ctBytes.byteLength > maxBytes + 64
  ) {
    return { ok: false, error: 'invalid_envelope' };
  }

  try {
    const additionalData = new TextEncoder().encode(`voice:${roomId}`);
    const plainBuf = await c.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: ivBytes as BufferSource,
        additionalData,
        tagLength: 128,
      },
      aesKey,
      ctBytes as BufferSource,
    );
    const bytes = new Uint8Array(plainBuf);
    if (bytes.byteLength === 0 || bytes.byteLength > maxBytes) {
      return { ok: false, error: 'invalid_envelope' };
    }
    return { ok: true, bytes };
  } catch {
    return { ok: false, error: 'decryption_failed' };
  }
}

/**
 * Sanitizes optional user-submitted decrypted report snippets when a student
 * explicitly submits an abuse report from an E2EE room.
 */
export function sanitizeReportSnippets(raw: unknown): ReportSnippetInput[] {
  if (!Array.isArray(raw)) return [];
  const out: ReportSnippetInput[] = [];
  for (const item of raw) {
    if (out.length >= E2EE_MAX_REPORT_SNIPPETS) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const senderRole =
      obj.senderRole === 'reporter' || obj.senderRole === 'reported'
        ? obj.senderRole
        : null;
    if (!senderRole || typeof obj.text !== 'string') continue;
    const cleanText = obj.text
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u202A-\u202E\u2066-\u2069]/g, '')
      .trim()
      .slice(0, E2EE_MAX_REPORT_SNIPPET_LEN);
    if (!cleanText) continue;
    const timestamp =
      typeof obj.timestamp === 'number' && Number.isFinite(obj.timestamp)
        ? Math.floor(obj.timestamp)
        : Date.now();
    out.push({ senderRole, text: cleanText, timestamp });
  }
  return out;
}

/**
 * Encrypts strictly allowlisted Vibe Match tag IDs with AES-256-GCM using a fresh
 * 96-bit IV and room-bound AAD (`vibe:${roomId}`) so the relay server never sees user tags.
 */
export async function encryptVibeTagsEnvelope(
  aesKey: CryptoKey,
  tags: readonly VibeTagId[],
  roomId: string,
  cryptoOverride?: Crypto | null,
): Promise<EncryptedEnvelope> {
  const c = getRuntimeCrypto(cryptoOverride);
  if (!c || !isWebCryptoE2eeSupported(c)) {
    throw new Error('Web Crypto API is unavailable.');
  }

  const iv = new Uint8Array(E2EE_IV_BYTES);
  c.getRandomValues(iv);
  const plaintext = encodeVibeTagsWirePayload(tags);
  const additionalData = new TextEncoder().encode(`vibe:${roomId}`);

  const cipherBuf = await c.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData,
      tagLength: 128,
    },
    aesKey,
    plaintext as BufferSource,
  );

  return {
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
    iv: bytesToBase64(iv),
  };
}

/**
 * Decrypts and strictly allowlist-validates an encrypted Vibe Match tag envelope.
 * Enforces strict ciphertext size bounds and authenticates `vibe:${roomId}` AAD.
 */
export async function decryptVibeTagsEnvelope(
  aesKey: CryptoKey,
  envelope: EncryptedEnvelope,
  roomId: string,
  cryptoOverride?: Crypto | null,
): Promise<
  | { ok: true; tags: VibeTagId[] }
  | { ok: false; error: 'invalid_envelope' | 'decryption_failed' | 'invalid_payload' }
> {
  const c = getRuntimeCrypto(cryptoOverride);
  if (!c || !isWebCryptoE2eeSupported(c)) {
    return { ok: false, error: 'decryption_failed' };
  }

  if (
    !isValidEncryptedEnvelope(envelope) ||
    envelope.ciphertext.length > VIBE_MAX_CIPHERTEXT_B64_LEN
  ) {
    return { ok: false, error: 'invalid_envelope' };
  }

  const ivBytes = base64ToBytes(envelope.iv);
  const ctBytes = base64ToBytes(envelope.ciphertext);
  if (!ivBytes || !ctBytes) {
    return { ok: false, error: 'invalid_envelope' };
  }

  try {
    const additionalData = new TextEncoder().encode(`vibe:${roomId}`);
    const plainBuf = await c.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: ivBytes as BufferSource,
        additionalData,
        tagLength: 128,
      },
      aesKey,
      ctBytes as BufferSource,
    );

    const tags = decodeVibeTagsWirePayload(new Uint8Array(plainBuf));
    if (!tags) {
      return { ok: false, error: 'invalid_payload' };
    }
    return { ok: true, tags };
  } catch {
    return { ok: false, error: 'decryption_failed' };
  }
}

/**
 * Encrypts a batched Blueprint Schematic vector delta packet with AES-256-GCM
 * using a fresh 96-bit IV and room-bound AAD (`schematic:${roomId}`).
 */
export async function encryptSchematicDeltaEnvelope(
  aesKey: CryptoKey,
  packet: SchematicDeltaPacket,
  roomId: string,
  cryptoOverride?: Crypto | null,
): Promise<EncryptedEnvelope> {
  const c = getRuntimeCrypto(cryptoOverride);
  if (!c || !isWebCryptoE2eeSupported(c)) {
    throw new Error('Web Crypto API is unavailable.');
  }

  const iv = new Uint8Array(E2EE_IV_BYTES);
  c.getRandomValues(iv);
  const plaintext = encodeSchematicDeltaWirePayload(packet);
  const additionalData = new TextEncoder().encode(`schematic:${roomId}`);

  const cipherBuf = await c.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData,
      tagLength: 128,
    },
    aesKey,
    plaintext as BufferSource,
  );

  return {
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
    iv: bytesToBase64(iv),
  };
}

/**
 * Decrypts and strictly validates an AES-256-GCM Blueprint Schematic delta envelope.
 * Rejects tampered payloads, cross-room replay, oversized blobs, or invalid vectors.
 */
export async function decryptSchematicDeltaEnvelope(
  aesKey: CryptoKey,
  envelope: EncryptedEnvelope,
  roomId: string,
  cryptoOverride?: Crypto | null,
): Promise<
  | { ok: true; packet: SchematicDeltaPacket }
  | { ok: false; error: 'invalid_envelope' | 'decryption_failed' | 'invalid_payload' }
> {
  const c = getRuntimeCrypto(cryptoOverride);
  if (!c || !isWebCryptoE2eeSupported(c)) {
    return { ok: false, error: 'decryption_failed' };
  }

  if (
    !isValidEncryptedEnvelope(envelope) ||
    envelope.ciphertext.length > SCHEMATIC_MAX_CIPHERTEXT_B64_LEN
  ) {
    return { ok: false, error: 'invalid_envelope' };
  }

  const ivBytes = base64ToBytes(envelope.iv);
  const ctBytes = base64ToBytes(envelope.ciphertext);
  if (!ivBytes || !ctBytes) {
    return { ok: false, error: 'invalid_envelope' };
  }

  try {
    const additionalData = new TextEncoder().encode(`schematic:${roomId}`);
    const plainBuf = await c.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: ivBytes as BufferSource,
        additionalData,
        tagLength: 128,
      },
      aesKey,
      ctBytes as BufferSource,
    );

    const packet = decodeSchematicDeltaWirePayload(new Uint8Array(plainBuf));
    if (!packet) {
      return { ok: false, error: 'invalid_payload' };
    }
    return { ok: true, packet };
  } catch {
    return { ok: false, error: 'decryption_failed' };
  }
}
