import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import {
  sanitizeWaveformPeaks,
  type VoiceClipClientData,
} from '../shared/walkieTalkie';
import type { UiLanguage } from '../shared/i18n';

interface VoiceClipBubbleProps {
  clip: VoiceClipClientData;
  isYou: boolean;
  lang: UiLanguage;
}

function formatClipSeconds(ms: number): string {
  const totalSec = Math.max(1, Math.round(ms / 1000));
  return `0:${String(totalSec).padStart(2, '0')}`;
}

export function VoiceClipBubble({ clip, isYou, lang }: VoiceClipBubbleProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1
  const [playError, setPlayError] = useState(false);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const bars = sanitizeWaveformPeaks(clip.waveform);

  const stopPlayback = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const src = sourceNodeRef.current;
    sourceNodeRef.current = null;
    if (src) {
      src.onended = null;
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped source
      }
    }
    const ctx = audioCtxRef.current;
    audioCtxRef.current = null;
    if (ctx) {
      void ctx.close().catch(() => {});
    }
    const el = audioElRef.current;
    audioElRef.current = null;
    if (el) {
      el.onended = null;
      el.onerror = null;
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    setIsPlaying(false);
    setProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, [stopPlayback, clip.objectUrl]);

  const playViaHtmlAudio = useCallback(
    async (applyMask: boolean) => {
      const audio = new Audio(clip.objectUrl);
      audioElRef.current = audio;

      if (applyMask) {
        // Disable pitch preservation so playbackRate shifts formant & pitch cleanly
        const pitchAudio = audio as HTMLAudioElement & {
          preservesPitch?: boolean;
          mozPreservesPitch?: boolean;
          webkitPreservesPitch?: boolean;
        };
        pitchAudio.preservesPitch = false;
        pitchAudio.mozPreservesPitch = false;
        pitchAudio.webkitPreservesPitch = false;
        audio.playbackRate = 0.84;
      }

      audio.onended = () => {
        stopPlayback();
      };
      audio.onerror = () => {
        setPlayError(true);
        stopPlayback();
      };

      await audio.play();
      setIsPlaying(true);

      const expectedDurationSec = Math.max(0.4, clip.durationMs / 1000);
      const tick = () => {
        if (audioElRef.current !== audio) return;
        const dur =
          Number.isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : expectedDurationSec;
        setProgress(Math.min(1, audio.currentTime / dur));
        if (!audio.paused && !audio.ended) {
          rafRef.current = window.requestAnimationFrame(tick);
        }
      };
      rafRef.current = window.requestAnimationFrame(tick);
    },
    [clip.durationMs, clip.objectUrl, stopPlayback],
  );

  const handleTogglePlay = useCallback(async () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }
    setPlayError(false);

    const applyMask = clip.voiceMask === 'anonymous';

    // Prefer Web Audio API graph for Privacy Voice Mask (pitch/rate + warm walkie-talkie filter)
    if (applyMask) {
      const AudioCtxCtor =
        typeof window !== 'undefined'
          ? window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext })
              .webkitAudioContext
          : undefined;
      if (AudioCtxCtor) {
        try {
          const resp = await fetch(clip.objectUrl);
          if (!mountedRef.current) return;
          const arrayBuf = await resp.arrayBuffer();
          if (!mountedRef.current) return;
          const ctx = new AudioCtxCtor();
          audioCtxRef.current = ctx;
          const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
          if (!mountedRef.current || audioCtxRef.current !== ctx) {
            void ctx.close().catch(() => {});
            return;
          }

          const src = ctx.createBufferSource();
          src.buffer = decoded;
          const maskRate = 0.82; // Anonymous lower formant shift while preserving Bangla clarity
          src.playbackRate.value = maskRate;

          const lowshelf = ctx.createBiquadFilter();
          lowshelf.type = 'lowshelf';
          lowshelf.frequency.value = 320;
          lowshelf.gain.value = 3.5;

          const highpass = ctx.createBiquadFilter();
          highpass.type = 'highpass';
          highpass.frequency.value = 120;

          src.connect(highpass);
          highpass.connect(lowshelf);
          lowshelf.connect(ctx.destination);

          sourceNodeRef.current = src;
          const effectiveDuration = Math.max(0.3, decoded.duration / maskRate);
          const startedAt = ctx.currentTime;

          src.onended = () => {
            if (sourceNodeRef.current === src) {
              stopPlayback();
            }
          };

          src.start(0);
          setIsPlaying(true);

          const tick = () => {
            if (sourceNodeRef.current !== src || !audioCtxRef.current) return;
            const elapsed = audioCtxRef.current.currentTime - startedAt;
            setProgress(Math.min(1, Math.max(0, elapsed / effectiveDuration)));
            if (elapsed < effectiveDuration) {
              rafRef.current = window.requestAnimationFrame(tick);
            }
          };
          rafRef.current = window.requestAnimationFrame(tick);
          return;
        } catch {
          stopPlayback();
          // Fallback smoothly to HTMLAudioElement with preservesPitch=false
        }
      }
    }

    try {
      await playViaHtmlAudio(applyMask);
    } catch {
      setPlayError(true);
      stopPlayback();
    }
  }, [clip.objectUrl, clip.voiceMask, isPlaying, playViaHtmlAudio, stopPlayback]);

  const elapsedMs = isPlaying ? progress * clip.durationMs : clip.durationMs;

  return (
    <div
      data-testid="voice-clip-bubble"
      data-voice-mask={clip.voiceMask}
      data-voice-transport={clip.transport}
      className="w-[215px] sm:w-[245px] max-w-full space-y-1.5"
    >
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          data-testid="voice-clip-play-btn"
          onClick={() => void handleTogglePlay()}
          aria-label={isPlaying ? 'Pause voice clip' : 'Play voice clip'}
          className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer ${
            isYou
              ? 'bg-white/20 hover:bg-white/30 text-white'
              : 'bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25'
          }`}
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
          )}
        </button>

        {/* Studio Blueprint Waveform Progress Visualizer */}
        <div className="flex-1 min-w-0 space-y-1">
          <div
            aria-hidden="true"
            className="flex items-center gap-[2px] h-7"
          >
            {bars.map((peak, idx) => {
              const barRatio = (idx + 1) / bars.length;
              const filled = isPlaying && barRatio <= progress;
              return (
                <span
                  key={idx}
                  className={`flex-1 h-full rounded-full origin-center transition-colors duration-100 ${
                    isYou
                      ? filled
                        ? 'bg-white'
                        : 'bg-white/45'
                      : filled
                        ? 'bg-emerald-500'
                        : 'bg-zinc-300 dark:bg-zinc-600'
                  }`}
                  style={{ transform: `scaleY(${peak})` }}
                />
              );
            })}
          </div>

          <div
            className={`flex items-center justify-between gap-2 text-[10.5px] font-mono tabular-nums ${
              isYou ? 'text-white/85' : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <span>{formatClipSeconds(elapsedMs)}</span>
            <span className="truncate">
              {clip.transport === 'p2p' ? 'P2P' : 'Relay'}
              {clip.encrypted ? ' · E2E' : ''}
              {clip.voiceMask === 'anonymous'
                ? lang === 'bn'
                  ? ' · মাস্ক'
                  : ' · Mask'
                : ''}
            </span>
          </div>
        </div>
      </div>

      {playError && (
        <p
          className={`text-[11px] ${
            isYou ? 'text-white/80' : 'text-amber-700 dark:text-amber-300'
          }`}
        >
          {lang === 'bn'
            ? 'ক্লিপটি প্লে করা যায়নি।'
            : 'Clip could not be played.'}
        </p>
      )}
    </div>
  );
}
