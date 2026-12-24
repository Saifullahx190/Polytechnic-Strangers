import React, { useEffect, useRef, useState } from 'react';
import { Headphones, RotateCcw, Sun, Timer, X } from 'lucide-react';
import {
  computePomodoroProgress,
  formatPomodoroClock,
  type PomodoroClientState,
} from '../shared/pomodoro.ts';
import type { UiLanguage } from '../shared/i18n.ts';
import { triggerHaptic } from '../utils/haptics.ts';

interface PomodoroSprintPanelProps {
  lang: UiLanguage;
  state: PomodoroClientState;
  wakeLockActive: boolean;
  loFiRainOn: boolean;
  hapticsEnabled: boolean;
  disabled?: boolean;
  onToggleLoFiRain: () => void;
  onOpenNightOwlFm?: () => void;
  onRepeatSprint: () => void;
  onEndSprint: () => void;
}

const RING_RADIUS = 38;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export default function PomodoroSprintPanel({
  lang,
  state,
  wakeLockActive,
  loFiRainOn,
  hapticsEnabled,
  disabled = false,
  onToggleLoFiRain,
  onOpenNightOwlFm,
  onRepeatSprint,
  onEndSprint,
}: PomodoroSprintPanelProps) {
  const isBn = lang === 'bn';
  const [clockOffsetMs] = useState(() => state.serverNow - Date.now());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const prevPhaseRef = useRef(state.phase);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  // Celebrate Focus -> Break completion with a gentle haptic pulse
  useEffect(() => {
    if (prevPhaseRef.current === 'focus' && state.phase === 'break') {
      triggerHaptic('win', hapticsEnabled);
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, hapticsEnabled]);

  const syncedNow = nowMs + clockOffsetMs;
  const remainingMs = Math.max(0, state.endsAt - syncedNow);
  const progress = computePomodoroProgress(remainingMs, state.durationMs);
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress);
  const clockLabel = formatPomodoroClock(remainingMs);
  const isFocus = state.phase === 'focus';

  return (
    <div
      data-testid="pomodoro-sprint-panel"
      className={`mx-auto mb-2.5 w-full max-w-3xl rounded-2xl border p-3 shadow-sm backdrop-blur-sm transition-colors ${
        isFocus
          ? 'border-teal-500/35 bg-white/95 dark:border-teal-400/30 dark:bg-[#0b1324]/95'
          : 'border-amber-500/40 bg-amber-50/90 dark:border-amber-400/35 dark:bg-amber-950/30'
      }`}
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-3">
          {/* Glowing Engineering Blueprint SVG Countdown Ring */}
          <div className="relative flex h-[76px] w-[76px] sm:h-[84px] sm:w-[84px] shrink-0 items-center justify-center">
            <svg
              viewBox="0 0 96 96"
              className="h-full w-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="48"
                cy="48"
                r={RING_RADIUS}
                fill="none"
                strokeWidth="5.5"
                className="stroke-slate-200 dark:stroke-slate-800"
              />
              <circle
                cx="48"
                cy="48"
                r={RING_RADIUS}
                fill="none"
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                className={
                  isFocus
                    ? 'stroke-teal-500 transition-[stroke-dashoffset] duration-500 ease-linear dark:stroke-teal-400'
                    : 'stroke-amber-500 transition-[stroke-dashoffset] duration-500 ease-linear dark:stroke-amber-400'
                }
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span
                data-testid="pomodoro-clock"
                className="font-mono text-sm sm:text-base font-bold tracking-tight text-slate-900 tabular-nums dark:text-white"
              >
                {clockLabel}
              </span>
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isFocus ? (isBn ? 'ফোকাস' : 'Focus') : isBn ? 'ব্রেক' : 'Break'}
              </span>
            </div>
          </div>

          {/* Phase Details */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <Timer
                  className={`h-4 w-4 shrink-0 ${
                    isFocus
                      ? 'text-teal-600 dark:text-teal-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isFocus
                    ? isBn
                      ? `স্টাডি স্প্রিন্ট #${state.cycle} · ২৫ মিঃ`
                      : `Study Sprint #${state.cycle} · 25m Focus`
                    : isBn
                      ? `ফোকাস সম্পন্ন! ৫ মিঃ ব্রেক`
                      : `Focus Complete! 5m Break`}
                </span>
              </div>

              {wakeLockActive && isFocus && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-300">
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  {isBn ? 'স্ক্রিন সচল' : 'Screen Awake'}
                </span>
              )}
            </div>

            <p className="mt-1 text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-snug">
              {isFocus
                ? isBn
                  ? 'দুজন মিলে মনোযোগ দাও — সময় শেষ হলে ৫ মিনিট ব্রেক আনলক হবে।'
                  : 'Synced for both peers — 5m break unlocks at 00:00.'
                : isBn
                  ? 'দারুণ করেছ! ৫ মিনিট রিল্যাক্স আড্ডা দাও বা নতুন স্প্রিন্ট শুরু করো।'
                  : 'Great focus session! Relax for 5m or repeat sprint.'}
            </p>
          </div>
        </div>

        {/* Full-Width Compact Action Row (>=44px mobile touch targets) */}
        <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
          <button
            type="button"
            data-testid="pomodoro-rain-btn"
            onClick={onOpenNightOwlFm ?? onToggleLoFiRain}
            aria-label={isBn ? 'নাইট আউল এফএম সাউন্ড মিক্সার খুলুন' : 'Open Night Owl FM Sound Mixer'}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer sm:min-h-[36px] whitespace-nowrap ${
              loFiRainOn
                ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/50 dark:text-emerald-300'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-400/50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200'
            }`}
          >
            <Headphones className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {loFiRainOn
                ? isBn
                  ? 'FM চালু'
                  : 'FM On'
                : isBn
                  ? 'নাইট আউল FM'
                  : 'Night Owl FM'}
            </span>
          </button>

          <button
            type="button"
            data-testid="pomodoro-repeat-btn"
            disabled={disabled}
            onClick={onRepeatSprint}
            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-teal-600 px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold text-white transition-colors hover:bg-teal-500 disabled:opacity-50 cursor-pointer dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 sm:min-h-[36px]"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{isBn ? 'আবার' : 'Repeat'}</span>
          </button>

          <button
            type="button"
            data-testid="pomodoro-end-btn"
            disabled={disabled}
            onClick={onEndSprint}
            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-slate-600 transition-colors hover:border-rose-400/50 hover:text-rose-600 disabled:opacity-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-rose-500/40 dark:hover:text-rose-300 sm:min-h-[36px]"
          >
            <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{isBn ? 'শেষ' : 'End'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
