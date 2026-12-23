// ---------------------------------------------------------------------------
// WebRTC Peer-to-Peer DataChannel Signaling & Packet Validators
//
// The WebSocket room relays ONLY lightweight, strictly-validated SDP & ICE
// signaling packets so matched 1-on-1 peers can establish an optional direct
// RTCDataChannel (zero VPS bandwidth for Blueprint Sketchpad & Pictionary
// strokes and live cursor coordinates). If P2P cannot connect (strict campus
// NAT/firewall), the app falls back to WebSocket seamlessly.
// ---------------------------------------------------------------------------

import { validateSketchStroke, type SketchStroke } from './sketchpad.ts';
import {
  validateVoiceClipChunk,
  type VoiceClipChunkPacket,
} from './walkieTalkie.ts';
import {
  validateCodepadPayload,
  validateLogicLabPayload,
  type CodepadState,
  type LogicLabState,
} from './engineeringLab.ts';
import {
  validateSchematicDeltaPacket,
  type SchematicDeltaPacket,
} from './blueprintSchematic.ts';

export const RTC_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
];

export const MAX_RTC_SDP_BYTES = 16_384;
export const MAX_RTC_ICE_BYTES = 2_048;
export const MAX_P2P_PACKET_BYTES = 14_336;
export const RTC_DATA_CHANNEL_LABEL = 'ps-live-sketch';

export type RtcSignalPayload =
  | {
      kind: 'offer';
      sdp: string;
    }
  | {
      kind: 'answer';
      sdp: string;
    }
  | {
      kind: 'ice';
      candidate: string;
      sdpMid: string | null;
      sdpMLineIndex: number | null;
    };

export type P2pDataPacket =
  | {
      kind: 'stroke';
      stroke: SketchStroke;
    }
  | {
      kind: 'clear';
    }
  | {
      kind: 'cursor';
      x: number;
      y: number;
      active: boolean;
    }
  | {
      kind: 'ping';
      t: number;
    }
  | {
      kind: 'voice_chunk';
      chunk: VoiceClipChunkPacket;
    }
  | {
      kind: 'codepad_sync';
      state: CodepadState;
    }
  | {
      kind: 'logic_sync';
      state: LogicLabState;
    }
  | {
      kind: 'schematic_delta';
      packet: SchematicDeltaPacket;
    };

/**
 * Strictly validates an incoming WebRTC signaling payload before relaying
 * to the matched peer in the same room. Rejects oversized or malformed blobs.
 */
export function validateRtcSignalPayload(raw: unknown): RtcSignalPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const kind = obj.kind;

  if (kind === 'offer' || kind === 'answer') {
    if (typeof obj.sdp !== 'string') return null;
    const sdp = obj.sdp;
    if (sdp.length < 16 || sdp.length > MAX_RTC_SDP_BYTES) return null;
    // Basic SDP sanity check: valid Session Description Protocol begins with "v="
    if (!sdp.startsWith('v=')) return null;
    return { kind, sdp };
  }

  if (kind === 'ice') {
    if (typeof obj.candidate !== 'string') return null;
    if (obj.candidate.length > MAX_RTC_ICE_BYTES) return null;

    let sdpMid: string | null = null;
    if (typeof obj.sdpMid === 'string') {
      if (obj.sdpMid.length > 64) return null;
      sdpMid = obj.sdpMid;
    } else if (obj.sdpMid !== null && obj.sdpMid !== undefined) {
      return null;
    }

    let sdpMLineIndex: number | null = null;
    if (typeof obj.sdpMLineIndex === 'number') {
      if (
        !Number.isInteger(obj.sdpMLineIndex) ||
        obj.sdpMLineIndex < 0 ||
        obj.sdpMLineIndex > 32
      ) {
        return null;
      }
      sdpMLineIndex = obj.sdpMLineIndex;
    } else if (obj.sdpMLineIndex !== null && obj.sdpMLineIndex !== undefined) {
      return null;
    }

    return {
      kind: 'ice',
      candidate: obj.candidate,
      sdpMid,
      sdpMLineIndex,
    };
  }

  return null;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return Math.round(value * 10000) / 10000;
}

/**
 * Strictly parses and validates an untrusted message received over RTCDataChannel.
 * Drops malformed, unknown, or oversized packets safely.
 */
export function parseP2pDataPacket(raw: unknown): P2pDataPacket | null {
  if (typeof raw !== 'string') return null;
  if (raw.length === 0 || raw.length > MAX_P2P_PACKET_BYTES) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const obj = parsed as Record<string, unknown>;

  if (obj.kind === 'clear') {
    return { kind: 'clear' };
  }

  if (obj.kind === 'stroke') {
    const stroke = validateSketchStroke(obj.stroke);
    if (!stroke) return null;
    return { kind: 'stroke', stroke };
  }

  if (obj.kind === 'cursor') {
    if (typeof obj.active !== 'boolean') return null;
    if (typeof obj.x !== 'number' || typeof obj.y !== 'number') return null;
    if (!Number.isFinite(obj.x) || !Number.isFinite(obj.y)) return null;
    return {
      kind: 'cursor',
      x: clamp01(obj.x),
      y: clamp01(obj.y),
      active: obj.active,
    };
  }

  if (obj.kind === 'ping') {
    if (typeof obj.t !== 'number' || !Number.isFinite(obj.t)) return null;
    return { kind: 'ping', t: obj.t };
  }

  if (obj.kind === 'voice_chunk') {
    const chunk = validateVoiceClipChunk(obj.chunk);
    if (!chunk) return null;
    return { kind: 'voice_chunk', chunk };
  }

  if (obj.kind === 'codepad_sync') {
    const state = validateCodepadPayload(obj.state);
    if (!state) return null;
    return { kind: 'codepad_sync', state };
  }

  if (obj.kind === 'logic_sync') {
    const state = validateLogicLabPayload(obj.state);
    if (!state) return null;
    return { kind: 'logic_sync', state };
  }

  if (obj.kind === 'schematic_delta') {
    const packet = validateSchematicDeltaPacket(obj.packet);
    if (!packet) return null;
    return { kind: 'schematic_delta', packet };
  }

  return null;
}
