import { useCallback, useEffect, useRef, useState } from 'react';
import type { SketchStroke } from '../shared/sketchpad';
import {
  MAX_P2P_PACKET_BYTES,
  parseP2pDataPacket,
  RTC_DATA_CHANNEL_LABEL,
  RTC_STUN_SERVERS,
  validateRtcSignalPayload,
  type P2pDataPacket,
  type RtcSignalPayload,
} from '../shared/webrtcSignaling';
import type { VoiceClipChunkPacket } from '../shared/walkieTalkie';
import type { CodepadState, LogicLabState } from '../shared/engineeringLab';
import type { SchematicDeltaPacket } from '../shared/blueprintSchematic';

interface UseRtcDataChannelOptions {
  /** Active 1-on-1 room ID (null when not in an active matched chat). */
  roomId: string | null;
  /** True for socketA (offerer), false for socketB (answerer) — prevents offer glare. */
  isInitiator: boolean;
  /** True only while matched & peer is still connected. */
  enabled: boolean;
  /** Sends a validated signaling packet over the existing Socket.IO room. */
  emitSignal: (payload: RtcSignalPayload) => void;
  /** Called when a validated stroke arrives directly over the P2P DataChannel. */
  onRemoteStroke: (stroke: SketchStroke) => void;
  /** Called when a clear-board command arrives directly over the P2P DataChannel. */
  onRemoteClear: () => void;
  /** Called when a remote live cursor coordinate arrives over the P2P DataChannel. */
  onRemoteCursor: (cursor: { x: number; y: number } | null) => void;
  /** Called when a validated ephemeral voice clip chunk arrives directly over P2P. */
  onRemoteVoiceChunk?: (chunk: VoiceClipChunkPacket) => void;
  /** Called when a validated Codepad sync state arrives directly over P2P. */
  onRemoteCodepadSync?: (state: CodepadState) => void;
  /** Called when a validated Digital Logic-Gate sandbox state arrives directly over P2P. */
  onRemoteLogicSync?: (state: LogicLabState) => void;
  /** Called when a validated Blueprint Schematic delta batch arrives directly over P2P. */
  onRemoteSchematicDelta?: (packet: SchematicDeltaPacket) => void;
}

export interface UseRtcDataChannelResult {
  /** True only while the direct RTCDataChannel is open and ready to send. */
  isP2pActive: boolean;
  /** Feed incoming `rtc:signal` events from Socket.IO into the peer connection. */
  handleIncomingSignal: (raw: unknown) => void;
  /** Attempts to send a stroke over P2P. Returns true if sent via P2P, false to use WebSocket fallback. */
  sendStrokeP2p: (stroke: SketchStroke) => boolean;
  /** Attempts to send a canvas clear over P2P. Returns true if sent via P2P, false to use WebSocket fallback. */
  sendClearP2p: () => boolean;
  /** Sends ephemeral live cursor coordinates over P2P (best-effort, zero VPS bandwidth). */
  sendCursorP2p: (cursor: { x: number; y: number } | null) => boolean;
  /** Attempts to send an encrypted voice clip chunk over P2P DataChannel. */
  sendVoiceChunkP2p: (chunk: VoiceClipChunkPacket) => boolean;
  /** Attempts to send a Codepad snapshot over P2P DataChannel. */
  sendCodepadSyncP2p: (state: CodepadState) => boolean;
  /** Attempts to send a Digital Logic Lab state over P2P DataChannel. */
  sendLogicSyncP2p: (state: LogicLabState) => boolean;
  /** Attempts to send a batched Blueprint Schematic delta over P2P DataChannel. */
  sendSchematicDeltaP2p: (packet: SchematicDeltaPacket) => boolean;
  /** Immediately closes RTCPeerConnection & RTCDataChannel with zero leaks. */
  teardownP2p: () => void;
}

/**
 * Optional Peer-to-Peer WebRTC DataChannel transport for high-frequency
 * Blueprint Sketchpad / Pictionary strokes and live cursor pointers.
 *
 * - Uses public STUN (`stun:stun.l.google.com:19302`) and lightweight WS signaling.
 * - Buffers any early SDP/ICE signals arriving during ViewTransition mount so zero offers drop.
 * - Silently falls back to WebSocket if P2P is unsupported or blocked by NAT/firewall.
 * - Guarantees strict teardown on roomId change, disconnect, Next, or unmount.
 */
export function useRtcDataChannel({
  roomId,
  isInitiator,
  enabled,
  emitSignal,
  onRemoteStroke,
  onRemoteClear,
  onRemoteCursor,
  onRemoteVoiceChunk,
  onRemoteCodepadSync,
  onRemoteLogicSync,
  onRemoteSchematicDelta,
}: UseRtcDataChannelOptions): UseRtcDataChannelResult {
  const [isP2pActive, setIsP2pActive] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const earlySignalsRef = useRef<RtcSignalPayload[]>([]);
  const remoteDescSetRef = useRef(false);
  const offerTimeoutRef = useRef<number | null>(null);
  const activeRoomRef = useRef<string | null>(null);

  const emitSignalRef = useRef(emitSignal);
  const onRemoteStrokeRef = useRef(onRemoteStroke);
  const onRemoteClearRef = useRef(onRemoteClear);
  const onRemoteCursorRef = useRef(onRemoteCursor);
  const onRemoteVoiceChunkRef = useRef(onRemoteVoiceChunk);
  const onRemoteCodepadSyncRef = useRef(onRemoteCodepadSync);
  const onRemoteLogicSyncRef = useRef(onRemoteLogicSync);
  const onRemoteSchematicDeltaRef = useRef(onRemoteSchematicDelta);

  useEffect(() => {
    emitSignalRef.current = emitSignal;
  }, [emitSignal]);
  useEffect(() => {
    onRemoteStrokeRef.current = onRemoteStroke;
  }, [onRemoteStroke]);
  useEffect(() => {
    onRemoteClearRef.current = onRemoteClear;
  }, [onRemoteClear]);
  useEffect(() => {
    onRemoteCursorRef.current = onRemoteCursor;
  }, [onRemoteCursor]);
  useEffect(() => {
    onRemoteVoiceChunkRef.current = onRemoteVoiceChunk;
  }, [onRemoteVoiceChunk]);
  useEffect(() => {
    onRemoteCodepadSyncRef.current = onRemoteCodepadSync;
  }, [onRemoteCodepadSync]);
  useEffect(() => {
    onRemoteLogicSyncRef.current = onRemoteLogicSync;
  }, [onRemoteLogicSync]);
  useEffect(() => {
    onRemoteSchematicDeltaRef.current = onRemoteSchematicDelta;
  }, [onRemoteSchematicDelta]);

  const closeConnectionOnly = useCallback(() => {
    if (offerTimeoutRef.current !== null) {
      window.clearTimeout(offerTimeoutRef.current);
      offerTimeoutRef.current = null;
    }

    const dc = dcRef.current;
    dcRef.current = null;
    if (dc) {
      dc.onopen = null;
      dc.onclose = null;
      dc.onerror = null;
      dc.onmessage = null;
      try {
        dc.close();
      } catch {
        // Ignore already-closed channel
      }
    }

    const pc = pcRef.current;
    pcRef.current = null;
    if (pc) {
      pc.onicecandidate = null;
      pc.onconnectionstatechange = null;
      pc.oniceconnectionstatechange = null;
      pc.ondatachannel = null;
      try {
        pc.close();
      } catch {
        // Ignore already-closed peer connection
      }
    }

    pendingIceRef.current = [];
    remoteDescSetRef.current = false;
    activeRoomRef.current = null;
    setIsP2pActive(false);
    onRemoteCursorRef.current(null);
  }, []);

  const teardownP2p = useCallback(() => {
    earlySignalsRef.current = [];
    closeConnectionOnly();
  }, [closeConnectionOnly]);

  const attachDataChannel = useCallback((dc: RTCDataChannel) => {
    if (dcRef.current && dcRef.current !== dc) {
      dcRef.current.onopen = null;
      dcRef.current.onclose = null;
      dcRef.current.onerror = null;
      dcRef.current.onmessage = null;
      try {
        dcRef.current.close();
      } catch {
        // ignore
      }
    }
    dcRef.current = dc;

    dc.onopen = () => {
      if (dcRef.current !== dc) return;
      setIsP2pActive(true);
    };

    dc.onclose = () => {
      if (dcRef.current !== dc) return;
      setIsP2pActive(false);
      onRemoteCursorRef.current(null);
    };

    dc.onerror = () => {
      if (dcRef.current !== dc) return;
      setIsP2pActive(false);
    };

    dc.onmessage = (event) => {
      if (dcRef.current !== dc) return;
      const packet = parseP2pDataPacket(event.data);
      if (!packet) return;

      if (packet.kind === 'stroke') {
        onRemoteStrokeRef.current(packet.stroke);
      } else if (packet.kind === 'clear') {
        onRemoteClearRef.current();
      } else if (packet.kind === 'cursor') {
        onRemoteCursorRef.current(packet.active ? { x: packet.x, y: packet.y } : null);
      } else if (packet.kind === 'voice_chunk') {
        onRemoteVoiceChunkRef.current?.(packet.chunk);
      } else if (packet.kind === 'codepad_sync') {
        onRemoteCodepadSyncRef.current?.(packet.state);
      } else if (packet.kind === 'logic_sync') {
        onRemoteLogicSyncRef.current?.(packet.state);
      } else if (packet.kind === 'schematic_delta') {
        onRemoteSchematicDeltaRef.current?.(packet.packet);
      }
    };

    if (dc.readyState === 'open') {
      setIsP2pActive(true);
    }
  }, []);

  const flushPendingIce = useCallback(async (pc: RTCPeerConnection) => {
    if (!remoteDescSetRef.current || pendingIceRef.current.length === 0) return;
    const queued = pendingIceRef.current.splice(0, pendingIceRef.current.length);
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(candidate);
      } catch {
        // Ignore stale or incompatible ICE candidate; fallback remains intact
      }
    }
  }, []);

  const processValidatedSignal = useCallback(
    async (pc: RTCPeerConnection, payload: RtcSignalPayload) => {
      try {
        if (payload.kind === 'offer') {
          if (pc.signalingState !== 'stable') return;
          await pc.setRemoteDescription({ type: 'offer', sdp: payload.sdp });
          if (pcRef.current !== pc) return;
          remoteDescSetRef.current = true;
          await flushPendingIce(pc);
          const answer = await pc.createAnswer();
          if (pcRef.current !== pc) return;
          await pc.setLocalDescription(answer);
          if (answer.sdp) {
            emitSignalRef.current({ kind: 'answer', sdp: answer.sdp });
          }
        } else if (payload.kind === 'answer') {
          if (pc.signalingState !== 'have-local-offer') return;
          await pc.setRemoteDescription({ type: 'answer', sdp: payload.sdp });
          if (pcRef.current !== pc) return;
          remoteDescSetRef.current = true;
          await flushPendingIce(pc);
        } else if (payload.kind === 'ice') {
          const candidateInit: RTCIceCandidateInit = {
            candidate: payload.candidate,
            sdpMid: payload.sdpMid,
            sdpMLineIndex: payload.sdpMLineIndex,
          };
          if (!remoteDescSetRef.current) {
            if (pendingIceRef.current.length < 32) {
              pendingIceRef.current.push(candidateInit);
            }
          } else {
            await pc.addIceCandidate(candidateInit);
          }
        }
      } catch {
        // Silent fallback to WebSocket — never disrupt chat UX
      }
    },
    [flushPendingIce],
  );

  // Lifecycle: spin up optional RTCPeerConnection whenever matched into a room
  useEffect(() => {
    if (!enabled || !roomId) {
      teardownP2p();
      return;
    }

    if (typeof window === 'undefined' || typeof window.RTCPeerConnection !== 'function') {
      return;
    }

    closeConnectionOnly();
    activeRoomRef.current = roomId;

    let pc: RTCPeerConnection;
    try {
      pc = new window.RTCPeerConnection({ iceServers: RTC_STUN_SERVERS });
    } catch {
      return;
    }
    pcRef.current = pc;

    pc.onicecandidate = (event) => {
      if (pcRef.current !== pc || activeRoomRef.current !== roomId) return;
      if (!event.candidate || !event.candidate.candidate) return;
      emitSignalRef.current({
        kind: 'ice',
        candidate: event.candidate.candidate,
        sdpMid: event.candidate.sdpMid ?? null,
        sdpMLineIndex:
          typeof event.candidate.sdpMLineIndex === 'number'
            ? event.candidate.sdpMLineIndex
            : null,
      });
    };

    const handleStateCheck = () => {
      if (pcRef.current !== pc) return;
      const state = pc.connectionState;
      const iceState = pc.iceConnectionState;
      if (
        state === 'failed' ||
        state === 'closed' ||
        state === 'disconnected' ||
        iceState === 'failed' ||
        iceState === 'closed'
      ) {
        setIsP2pActive(false);
        onRemoteCursorRef.current(null);
      }
    };

    pc.onconnectionstatechange = handleStateCheck;
    pc.oniceconnectionstatechange = handleStateCheck;

    pc.ondatachannel = (event) => {
      if (pcRef.current !== pc || activeRoomRef.current !== roomId) return;
      if (event.channel && event.channel.label === RTC_DATA_CHANNEL_LABEL) {
        attachDataChannel(event.channel);
      }
    };

    // Flush any early signals that arrived before this effect ran (e.g., during ViewTransition)
    if (earlySignalsRef.current.length > 0) {
      const buffered = earlySignalsRef.current.splice(0, earlySignalsRef.current.length);
      void (async () => {
        for (const sig of buffered) {
          if (pcRef.current !== pc || activeRoomRef.current !== roomId) break;
          await processValidatedSignal(pc, sig);
        }
      })();
    }

    if (isInitiator) {
      // Allow peer's chat screen & socket listener to settle before emitting SDP offer
      offerTimeoutRef.current = window.setTimeout(async () => {
        if (pcRef.current !== pc || activeRoomRef.current !== roomId) return;
        try {
          const dc = pc.createDataChannel(RTC_DATA_CHANNEL_LABEL, { ordered: true });
          attachDataChannel(dc);
          const offer = await pc.createOffer();
          if (pcRef.current !== pc || activeRoomRef.current !== roomId) return;
          await pc.setLocalDescription(offer);
          if (offer.sdp) {
            emitSignalRef.current({ kind: 'offer', sdp: offer.sdp });
          }
        } catch {
          setIsP2pActive(false);
        }
      }, 350);
    }

    return () => {
      teardownP2p();
    };
  }, [
    enabled,
    roomId,
    isInitiator,
    attachDataChannel,
    closeConnectionOnly,
    processValidatedSignal,
    teardownP2p,
  ]);

  const handleIncomingSignal = useCallback(
    (raw: unknown) => {
      const payload = validateRtcSignalPayload(raw);
      if (!payload) return;

      const pc = pcRef.current;
      if (!pc) {
        // Buffer early signal arriving before RTCPeerConnection initializes
        if (earlySignalsRef.current.length < 24) {
          earlySignalsRef.current.push(payload);
        }
        return;
      }

      void processValidatedSignal(pc, payload);
    },
    [processValidatedSignal],
  );

  const sendPacket = useCallback((packet: P2pDataPacket): boolean => {
    const dc = dcRef.current;
    if (!dc || dc.readyState !== 'open') return false;
    try {
      if (dc.bufferedAmount > 262_144) return false;
      const encoded = JSON.stringify(packet);
      if (encoded.length > MAX_P2P_PACKET_BYTES) return false;
      dc.send(encoded);
      return true;
    } catch {
      setIsP2pActive(false);
      return false;
    }
  }, []);

  const sendStrokeP2p = useCallback(
    (stroke: SketchStroke): boolean => sendPacket({ kind: 'stroke', stroke }),
    [sendPacket],
  );

  const sendClearP2p = useCallback(
    (): boolean => sendPacket({ kind: 'clear' }),
    [sendPacket],
  );

  const sendCursorP2p = useCallback(
    (cursor: { x: number; y: number } | null): boolean => {
      if (!cursor) {
        return sendPacket({ kind: 'cursor', x: 0, y: 0, active: false });
      }
      return sendPacket({ kind: 'cursor', x: cursor.x, y: cursor.y, active: true });
    },
    [sendPacket],
  );

  const sendVoiceChunkP2p = useCallback(
    (chunk: VoiceClipChunkPacket): boolean =>
      sendPacket({ kind: 'voice_chunk', chunk }),
    [sendPacket],
  );

  const sendCodepadSyncP2p = useCallback(
    (state: CodepadState): boolean =>
      sendPacket({ kind: 'codepad_sync', state }),
    [sendPacket],
  );

  const sendLogicSyncP2p = useCallback(
    (state: LogicLabState): boolean =>
      sendPacket({ kind: 'logic_sync', state }),
    [sendPacket],
  );

  const sendSchematicDeltaP2p = useCallback(
    (packet: SchematicDeltaPacket): boolean =>
      sendPacket({ kind: 'schematic_delta', packet }),
    [sendPacket],
  );

  return {
    isP2pActive,
    handleIncomingSignal,
    sendStrokeP2p,
    sendClearP2p,
    sendCursorP2p,
    sendVoiceChunkP2p,
    sendCodepadSyncP2p,
    sendLogicSyncP2p,
    sendSchematicDeltaP2p,
    teardownP2p,
  };
}
