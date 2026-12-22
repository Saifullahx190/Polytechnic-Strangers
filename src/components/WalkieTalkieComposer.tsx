import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Shield, Square, Theater, X } from 'lucide-react';
import {
  MAX_VOICE_CLIP_BYTES,
  MAX_VOICE_CLIP_DURATION_MS,
  MIN_VOICE_CLIP_DURATION_MS,
  VOICE_WAVEFORM_BARS,
  sanitizeWaveformPeaks,
  type VoiceMaskMode,
} from '../shared/walkieTalkie';
import type { UiLanguage } from '../shared/i18n';
import { triggerHaptic } from '../utils/haptics';

interface WalkieTalkieComposerProps {
  disabled: boolean;
  isP2pActive: boolean;
  lang: UiLanguage;
  hapticsEnabled: boolean;
  onDisableWalkie: () => void;
  onSendVoiceClip: (params: {
    blob: Blob;
    durationMs: number;
    voiceMask: VoiceMaskMode;
    waveform: number[];
  }) => Promise<{ ok: true } | { ok: false; error: string }>;
}

const PREFERRED_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/mp4',
];

function pickSupportedRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  for (const mime of PREFERRED_MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return undefined;
}

function isVoiceRecordingSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') &&
    typeof MediaRecorder !== 'undefined'
  );
}

export function WalkieTalkieComposer({
  disabled,
  isP2pActive,
  lang,
  hapticsEnabled,
  onDisableWalkie,
  onSendVoiceClip,
}: WalkieTalkieComposerProps) {
  const [supported] = useState<boolean>(() => isVoiceRecordingSupported());
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [voiceMask, setVoiceMask] = useState<VoiceMaskMode>('none');
  const [isRecording, setIsRecording] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [liveBars, setLiveBars] = useState<number[]>(() =>
    Array.from({ length: 12 }, () => 0.16),
  );
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const autoStopTimerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const sampledPeaksRef = useRef<number[]>([]);
  const isHoldingRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);
  const voiceMaskRef = useRef<VoiceMaskMode>(voiceMask);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    voiceMaskRef.current = voiceMask;
  }, [voiceMask]);

  const stopHardwareImmediately = useCallback(() => {
    if (autoStopTimerRef.current !== null) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore already-stopped track
        }
      }
    }
    analyserRef.current = null;
    const ctx = audioCtxRef.current;
    audioCtxRef.current = null;
    if (ctx) {
      void ctx.close().catch(() => {});
    }
  }, []);

  const stopRecording = useCallback(() => {
    isHoldingRef.current = false;
    const rec = recorderRef.current;
    if (rec && rec.state === 'recording') {
      try {
        rec.stop();
      } catch {
        stopHardwareImmediately();
        setIsRecording(false);
      }
    } else {
      stopHardwareImmediately();
      setIsRecording(false);
    }
  }, [stopHardwareImmediately]);

  // Strict hardware cleanup on disable, tab blur, or unmount
  useEffect(() => {
    if (disabled && isRecording) {
      stopRecording();
    }
  }, [disabled, isRecording, stopRecording]);

  useEffect(() => {
    const handleBlur = () => {
      if (isHoldingRef.current || recorderRef.current?.state === 'recording') {
        stopRecording();
      }
    };
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('blur', handleBlur);
      isHoldingRef.current = false;
      const rec = recorderRef.current;
      recorderRef.current = null;
      if (rec && rec.state === 'recording') {
        rec.onstop = null;
        try {
          rec.stop();
        } catch {
          // ignore
        }
      }
      stopHardwareImmediately();
    };
  }, [stopHardwareImmediately, stopRecording]);

  useEffect(() => {
    if (!statusNotice) return;
    const t = window.setTimeout(() => setStatusNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [statusNotice]);

  const startRecording = useCallback(async () => {
    if (disabled || !supported || permissionDenied || isRecording || isSending) {
      return;
    }
    setStatusNotice(null);
    isHoldingRef.current = true;

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      isHoldingRef.current = false;
      const errName =
        err && typeof err === 'object' && 'name' in err
          ? String((err as { name?: unknown }).name)
          : '';
      if (
        errName === 'NotAllowedError' ||
        errName === 'PermissionDeniedError' ||
        errName === 'SecurityError'
      ) {
        setPermissionDenied(true);
      } else {
        setStatusNotice(
          lang === 'bn'
            ? 'মাইক্রোফোন পাওয়া যায়নি।'
            : 'Microphone unavailable right now.',
        );
      }
      return;
    }

    // If user released button or unmounted while permission prompt was open, stop tracks immediately
    if (!isHoldingRef.current || !mountedRef.current) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      return;
    }

    streamRef.current = stream;
    chunksRef.current = [];
    sampledPeaksRef.current = [];
    startedAtRef.current = performance.now();
    setElapsedMs(0);

    // Attach lightweight Web Audio analyser for live 60fps waveform bars
    try {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtxCtor) {
        const ctx = new AudioCtxCtor();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);
        analyserRef.current = analyser;
      }
    } catch {
      // Proceed cleanly without live analyser if AudioContext is restricted
    }

    const mimeType = pickSupportedRecorderMime();
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: 24_000,
      });
    } catch {
      try {
        recorder = new MediaRecorder(stream);
      } catch {
        stopHardwareImmediately();
        setStatusNotice(
          lang === 'bn'
            ? 'এই ব্রাউজারে ভয়েস রেকর্ড সমর্থিত নয়।'
            : 'Voice recording is not supported in this browser.',
        );
        return;
      }
    }

    recorderRef.current = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunksRef.current.push(ev.data);
      }
    };

    recorder.onstop = () => {
      const durationMs = Math.round(performance.now() - startedAtRef.current);
      const collectedChunks = chunksRef.current;
      const recordedMime = recorder.mimeType || mimeType || 'audio/webm;codecs=opus';
      const peaks = sampledPeaksRef.current.slice();
      chunksRef.current = [];
      recorderRef.current = null;

      // Guarantee mic hardware indicator shuts off immediately
      stopHardwareImmediately();
      setIsRecording(false);
      setElapsedMs(0);
      setLiveBars(Array.from({ length: 12 }, () => 0.16));

      if (durationMs < MIN_VOICE_CLIP_DURATION_MS) {
        setStatusNotice(
          lang === 'bn'
            ? 'ক্লিপ পাঠাতে আরেকটু ধরে রাখো।'
            : 'Hold a little longer to send.',
        );
        return;
      }

      const blob = new Blob(collectedChunks, { type: recordedMime });
      if (blob.size < 64) {
        return;
      }
      if (blob.size > MAX_VOICE_CLIP_BYTES) {
        setStatusNotice(
          lang === 'bn'
            ? 'ভয়েস ক্লিপ ১৪০ KB সীমার বেশি।'
            : 'Voice clip exceeded 140 KB limit.',
        );
        return;
      }

      const waveform = sanitizeWaveformPeaks(
        peaks.length > 0
          ? peaks
          : Array.from({ length: VOICE_WAVEFORM_BARS }, () => 0.3),
      );

      setIsSending(true);
      void onSendVoiceClip({
        blob,
        durationMs: Math.min(MAX_VOICE_CLIP_DURATION_MS, durationMs),
        voiceMask: voiceMaskRef.current,
        waveform,
      })
        .then((res) => {
          if (mountedRef.current && !res.ok) {
            setStatusNotice(res.error);
          }
        })
        .catch(() => {
          if (mountedRef.current) {
            setStatusNotice(
              lang === 'bn'
                ? 'ভয়েস ক্লিপ পাঠানো যায়নি।'
                : 'Could not send voice clip.',
            );
          }
        })
        .finally(() => {
          if (mountedRef.current) {
            setIsSending(false);
          }
        });
    };

    try {
      recorder.start(150);
    } catch {
      stopHardwareImmediately();
      return;
    }

    setIsRecording(true);
    triggerHaptic('tap', hapticsEnabled);

    const timeData = analyserRef.current
      ? new Uint8Array(analyserRef.current.fftSize)
      : null;

    const tick = () => {
      if (recorderRef.current !== recorder || recorder.state !== 'recording') {
        return;
      }
      const elapsed = Math.min(
        MAX_VOICE_CLIP_DURATION_MS,
        performance.now() - startedAtRef.current,
      );
      setElapsedMs(elapsed);

      let rms = 0.25;
      if (analyserRef.current && timeData) {
        analyserRef.current.getByteTimeDomainData(timeData);
        let sumSq = 0;
        for (let i = 0; i < timeData.length; i += 1) {
          const centered = (timeData[i] - 128) / 128;
          sumSq += centered * centered;
        }
        rms = Math.min(1, Math.max(0.1, Math.sqrt(sumSq / timeData.length) * 3.4));
      }
      if (sampledPeaksRef.current.length < 160) {
        sampledPeaksRef.current.push(rms);
      }

      setLiveBars((prev) => {
        const next = prev.slice(1);
        next.push(rms);
        return next;
      });

      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);

    autoStopTimerRef.current = window.setTimeout(() => {
      stopRecording();
    }, MAX_VOICE_CLIP_DURATION_MS);
  }, [
    disabled,
    hapticsEnabled,
    isRecording,
    isSending,
    lang,
    onSendVoiceClip,
    permissionDenied,
    stopHardwareImmediately,
    stopRecording,
    supported,
  ]);

  if (!supported || permissionDenied) {
    return (
      <div
        data-testid="walkie-unavailable-bar"
        className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#12161f] px-3 py-2 text-xs text-zinc-600 dark:text-zinc-400"
      >
        <span className="inline-flex items-center gap-2 min-w-0 truncate">
          <MicOff className="w-3.5 h-3.5 text-zinc-400 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {permissionDenied
              ? lang === 'bn'
                ? 'মাইক্রোফোন অনুমতি বন্ধ আছে — টেক্সট চ্যাট চলবে।'
                : 'Mic permission denied — text chat continues.'
              : lang === 'bn'
                ? 'এই ব্রাউজারে ওয়াকি-টকি অডিও সাপোর্ট নেই।'
                : 'Walkie-Talkie recording is unavailable on this browser.'}
          </span>
        </span>
        <button
          type="button"
          onClick={onDisableWalkie}
          aria-label="Turn off Walkie-Talkie"
          className="min-h-[44px] min-w-[44px] -my-2 -mr-1 flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const secondsStr = (elapsedMs / 1000).toFixed(1);

  return (
    <div
      data-testid="walkie-composer"
      className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50/90 dark:bg-[#12161f] p-1.5 space-y-1.5"
    >
      <div className="flex items-center gap-1.5">
        {/* Hold-to-Talk Primary Trigger (>= 44px touch target) */}
        <button
          type="button"
          data-testid="walkie-hold-btn"
          disabled={disabled || isSending}
          onPointerDown={(e) => {
            e.preventDefault();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore pointer capture errors
            }
            void startRecording();
          }}
          onPointerUp={() => stopRecording()}
          onPointerCancel={() => stopRecording()}
          onKeyDown={(e) => {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
              e.preventDefault();
              void startRecording();
            }
          }}
          onKeyUp={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              stopRecording();
            }
          }}
          aria-label={
            isRecording
              ? 'Release to send voice clip'
              : 'Hold to talk (up to 8 seconds)'
          }
          className={`flex-1 min-w-0 min-h-[44px] px-3 rounded-lg flex items-center justify-between gap-2 text-xs font-semibold select-none touch-none transition-colors cursor-pointer disabled:opacity-50 ${
            isRecording
              ? 'bg-emerald-600 text-white'
              : 'bg-white dark:bg-[#191e2a] border border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-100 hover:border-emerald-500/45'
          }`}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            {isRecording ? (
              <Square className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
            ) : (
              <Mic className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">
              {isRecording
                ? lang === 'bn'
                  ? 'ছেড়ে দিলে যাবে...'
                  : 'Release to send'
                : isSending
                  ? lang === 'bn'
                    ? 'পাঠানো হচ্ছে...'
                    : 'Sending...'
                  : lang === 'bn'
                    ? 'চেপে ধরে কথা বলো (৮ সেঃ)'
                    : 'Hold to Talk (8s)'}
            </span>
          </span>

          {isRecording ? (
            <span className="inline-flex items-center gap-2 shrink-0">
              <span
                aria-hidden="true"
                className="flex items-center gap-[2px] h-4"
              >
                {liveBars.map((level, i) => (
                  <span
                    key={i}
                    className="w-[2px] h-full rounded-full bg-white/90 origin-center transition-transform duration-75"
                    style={{ transform: `scaleY(${Math.max(0.15, level)})` }}
                  />
                ))}
              </span>
              <span className="font-mono text-[11px] tabular-nums">
                {secondsStr}s
              </span>
            </span>
          ) : (
            <span className="hidden xs:inline-flex items-center gap-1 font-mono text-[10px] text-zinc-400 dark:text-zinc-500 shrink-0">
              <Shield className="w-3 h-3 text-emerald-500" aria-hidden="true" />
              <span>{isP2pActive ? 'P2P' : 'E2E'}</span>
            </span>
          )}
        </button>

        {/* 1-Tap Optional Privacy Voice Mask Toggle */}
        <button
          type="button"
          data-testid="walkie-mask-toggle-btn"
          disabled={isRecording}
          aria-pressed={voiceMask === 'anonymous'}
          onClick={() => {
            setVoiceMask((prev) => (prev === 'none' ? 'anonymous' : 'none'));
            triggerHaptic('tap', hapticsEnabled);
          }}
          title={
            voiceMask === 'anonymous'
              ? 'Privacy Voice Mask ON (pitch modulated)'
              : 'Normal voice (tap for Privacy Voice Mask)'
          }
          className={`min-h-[44px] px-2.5 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
            voiceMask === 'anonymous'
              ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
              : 'border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#191e2a] text-zinc-600 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/[0.16]'
          }`}
        >
          <Theater className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {voiceMask === 'anonymous'
              ? lang === 'bn'
                ? 'মাস্ক'
                : 'Mask'
              : lang === 'bn'
                ? 'স্বাভাবিক'
                : 'Normal'}
          </span>
        </button>

        {/* Disable Walkie-Talkie Button */}
        <button
          type="button"
          data-testid="walkie-disable-btn"
          onClick={() => {
            stopRecording();
            onDisableWalkie();
          }}
          aria-label={lang === 'bn' ? 'ওয়াকি-টকি বন্ধ করো' : 'Disable Walkie-Talkie'}
          title={lang === 'bn' ? 'ওয়াকি-টকি বন্ধ করো' : 'Disable Walkie-Talkie'}
          className="min-h-[44px] min-w-[44px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#191e2a] hover:bg-zinc-100 dark:hover:bg-white/[0.06] text-zinc-500 dark:text-zinc-400 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {statusNotice && (
        <p
          role="status"
          className="px-1.5 text-[11px] text-amber-700 dark:text-amber-300 leading-snug"
        >
          {statusNotice}
        </p>
      )}
    </div>
  );
}
