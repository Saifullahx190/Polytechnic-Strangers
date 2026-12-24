import React, { useEffect, useRef } from 'react';
import {
  CloudRain,
  Coffee,
  Fan,
  Headphones,
  Moon,
  Music2,
  Pause,
  Play,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { UiLanguage } from '../shared/i18n';
import {
  NIGHT_OWL_FM_CHANNELS,
  NIGHT_OWL_FM_PRESETS,
  SLEEP_TIMER_OPTIONS,
  formatSleepCountdown,
  type NightOwlFmChannelId,
  type NightOwlFmPresetId,
  type NightOwlFmVolumes,
  type SleepTimerMinutes,
} from '../shared/nightOwlFm';

export interface NightOwlFmDrawerProps {
  open: boolean;
  lang: UiLanguage;
  isNightOwl: boolean;
  bstClock: string;
  isPlaying: boolean;
  isMuted: boolean;
  isSupported: boolean;
  volumes: NightOwlFmVolumes;
  activePreset: NightOwlFmPresetId;
  sleepTimerMinutes: SleepTimerMinutes;
  sleepRemainingMs: number;
  sleepFading: boolean;
  onClose: () => void;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onChangeChannelVolume: (
    channelId: NightOwlFmChannelId,
    volumePct: number,
  ) => void;
  onSelectPreset: (presetId: Exclude<NightOwlFmPresetId, 'custom'>) => void;
  onSelectSleepTimer: (minutes: SleepTimerMinutes) => void;
}

function renderChannelIcon(id: NightOwlFmChannelId, active: boolean) {
  const cls = `w-4 h-4 shrink-0 ${
    active
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-zinc-400 dark:text-zinc-500'
  }`;
  switch (id) {
    case 'rain':
      return <CloudRain className={cls} aria-hidden="true" />;
    case 'tong':
      return <Coffee className={cls} aria-hidden="true" />;
    case 'lofi':
      return <Music2 className={cls} aria-hidden="true" />;
    case 'fan':
      return <Fan className={cls} aria-hidden="true" />;
  }
}

export const NightOwlFmDrawer: React.FC<NightOwlFmDrawerProps> = ({
  open,
  lang,
  isNightOwl,
  bstClock,
  isPlaying,
  isMuted,
  isSupported,
  volumes,
  activePreset,
  sleepTimerMinutes,
  sleepRemainingMs,
  sleepFading,
  onClose,
  onTogglePlay,
  onToggleMute,
  onChangeChannelVolume,
  onSelectPreset,
  onSelectSleepTimer,
}) => {
  const isBn = lang === 'bn';
  const playBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const rafId = window.requestAnimationFrame(() => {
      playBtnRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      const prevEl = previousFocusRef.current;
      if (prevEl && typeof prevEl.focus === 'function' && document.contains(prevEl)) {
        prevEl.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  const activePresetObj = NIGHT_OWL_FM_PRESETS.find(
    (p) => p.id === activePreset,
  );
  const isLiveAudible = isPlaying && !isMuted;

  return (
    <div
      data-testid="night-owl-fm-backdrop"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="night-owl-fm-title"
      onClick={onClose}
    >
      <div
        data-testid="night-owl-fm-drawer"
        className="animate-modal-in w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#12161f] text-zinc-900 dark:text-zinc-100 shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-zinc-200/80 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                isLiveAudible
                  ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                  : isNightOwl
                    ? 'border-amber-400/35 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                    : 'border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-[#191e2a] text-zinc-700 dark:text-zinc-300'
              }`}
              aria-hidden="true"
            >
              <Headphones className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2
                  id="night-owl-fm-title"
                  className="font-display text-sm sm:text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-50 truncate"
                >
                  {isBn ? 'নাইট আউল এফএম' : 'Night Owl FM'}
                </h2>
                {isNightOwl && (
                  <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-amber-700 dark:text-amber-400 tabular-nums whitespace-nowrap shrink-0">
                    <Moon className="w-3 h-3 shrink-0" aria-hidden="true" />
                    {bstClock}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {isBn
                  ? '০ কেবি ওয়েব অডিও · লোকাল সেভ · ব্যাটারি সেফ'
                  : '0 KB Web Audio · Saved on-device · Battery-safe'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            data-testid="night-owl-fm-close-btn"
            aria-label={isBn ? 'বন্ধ করুন' : 'Close Night Owl FM'}
            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-4 py-4 space-y-4 max-h-[78dvh] overflow-y-auto">
          {!isSupported && (
            <div
              role="status"
              data-testid="night-owl-fm-unsupported"
              className="rounded-xl border border-amber-300/70 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2.5 text-xs text-amber-900 dark:text-amber-200"
            >
              {isBn
                ? 'এই ব্রাউজারে Web Audio API সাপোর্টেড নয় বা ব্লক করা আছে।'
                : 'Web Audio API is unavailable or restricted in this browser.'}
            </div>
          )}

          {/* Primary Master Transport Bar */}
          <div className="flex items-center gap-2">
            <button
              ref={playBtnRef}
              type="button"
              data-testid="night-owl-fm-play-btn"
              disabled={!isSupported}
              aria-pressed={isPlaying}
              onClick={onTogglePlay}
              className={`flex-1 min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                isPlaying
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-slate-950'
                  : 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950'
              }`}
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isBn ? 'থামান' : 'Pause Mixer'}</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isBn ? 'সাউন্ড চালু করুন' : 'Start Soundscape'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="night-owl-fm-mute-btn"
              disabled={!isPlaying || !isSupported}
              aria-pressed={isMuted}
              aria-label={
                isMuted
                  ? isBn
                    ? 'আনমিউট করুন'
                    : 'Unmute master audio'
                  : isBn
                    ? 'মিউট করুন'
                    : 'Mute master audio'
              }
              onClick={onToggleMute}
              className={`min-h-[44px] min-w-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                isMuted
                  ? 'border-rose-400/60 bg-rose-500/12 text-rose-700 dark:text-rose-300'
                  : 'border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-[#191e2a] text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/50'
              }`}
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{isMuted ? (isBn ? 'মিউট' : 'Muted') : isBn ? 'মিউট' : 'Mute'}</span>
            </button>
          </div>

          {/* 3 Quick Presets */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              <span>{isBn ? 'কুইক প্রিসেট' : 'Quick Presets'}</span>
              {activePreset === 'custom' && (
                <span className="font-mono text-[10.5px] normal-case tracking-normal text-emerald-600 dark:text-emerald-400">
                  {isBn ? 'কাস্টম মিক্স' : 'Custom Mix'}
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {NIGHT_OWL_FM_PRESETS.map((preset) => {
                const selected = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`night-owl-fm-preset-${preset.id}`}
                    aria-pressed={selected}
                    onClick={() => onSelectPreset(preset.id)}
                    className={`min-h-[44px] sm:min-h-[38px] px-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap truncate cursor-pointer ${
                      selected
                        ? 'border-emerald-500/60 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                        : 'border-zinc-200/90 dark:border-white/[0.08] bg-zinc-50/80 dark:bg-[#191e2a]/70 text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40'
                    }`}
                  >
                    {isBn ? preset.labelBn : preset.labelEn}
                  </button>
                );
              })}
            </div>
            {activePresetObj && (
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                {isBn ? activePresetObj.descBn : activePresetObj.descEn}
              </p>
            )}
          </div>

          {/* 4 Procedural Channel Sliders */}
          <div className="divide-y divide-zinc-200/75 dark:divide-white/[0.07] border-y border-zinc-200/75 dark:border-white/[0.07]">
            {NIGHT_OWL_FM_CHANNELS.map((channel) => {
              const value = volumes[channel.id];
              const isChannelActive = value > 0 && isLiveAudible;
              const inputId = `night-owl-fm-slider-${channel.id}`;

              return (
                <div key={channel.id} className="py-3 first:pt-2.5 last:pb-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={inputId}
                      className="flex items-center gap-2 min-w-0 cursor-pointer"
                    >
                      {renderChannelIcon(channel.id, isChannelActive)}
                      <div className="min-w-0">
                        <div className="text-xs sm:text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 leading-tight truncate">
                          {isBn ? channel.labelBn : channel.labelEn}
                        </div>
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {isBn ? channel.descBn : channel.descEn}
                        </div>
                      </div>
                    </label>
                    <span
                      data-testid={`night-owl-fm-value-${channel.id}`}
                      className="font-mono text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-300 shrink-0 w-10 text-right"
                    >
                      {value}%
                    </span>
                  </div>

                  <input
                    id={inputId}
                    data-testid={`night-owl-fm-slider-${channel.id}`}
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={value}
                    aria-label={isBn ? channel.labelBn : channel.labelEn}
                    onChange={(e) =>
                      onChangeChannelVolume(channel.id, Number(e.target.value))
                    }
                    className="w-full h-2 rounded-lg appearance-none bg-zinc-200 dark:bg-white/[0.1] accent-emerald-600 dark:accent-emerald-400 cursor-pointer"
                  />
                </div>
              );
            })}
          </div>

          {/* Sleep Timer with Smooth Exponential Fade-Out */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <Timer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isBn ? 'স্লিপ টাইমার' : 'Sleep Timer'}</span>
              </div>

              {sleepTimerMinutes > 0 && isPlaying && sleepRemainingMs > 0 && (
                <span
                  data-testid="night-owl-fm-sleep-countdown"
                  className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                    sleepFading
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {sleepFading
                    ? isBn
                      ? `ধীরে ধীরে বন্ধ হচ্ছে · ${formatSleepCountdown(sleepRemainingMs)}`
                      : `Fading out · ${formatSleepCountdown(sleepRemainingMs)}`
                    : formatSleepCountdown(sleepRemainingMs)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {SLEEP_TIMER_OPTIONS.map((minutes) => {
                const selected = sleepTimerMinutes === minutes;
                const label =
                  minutes === 0
                    ? isBn
                      ? 'বন্ধ'
                      : 'Off'
                    : isBn
                      ? `${minutes} মিঃ`
                      : `${minutes}m`;
                return (
                  <button
                    key={minutes}
                    type="button"
                    data-testid={`night-owl-fm-sleep-${minutes}`}
                    aria-pressed={selected}
                    onClick={() => onSelectSleepTimer(minutes)}
                    className={`min-h-[44px] sm:min-h-[36px] px-2 rounded-xl border font-mono text-xs font-semibold tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                      selected
                        ? 'border-emerald-500/60 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                        : 'border-zinc-200/90 dark:border-white/[0.08] bg-zinc-50/80 dark:bg-[#191e2a]/70 text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NightOwlFmDrawer;
