import React, { useEffect, useRef, useState } from 'react';
import {
  Command,
  Shield,
  ShieldAlert,
  Lock,
  Zap,
  Radio,
  Vibrate,
} from 'lucide-react';
import type { UiLanguage } from '../shared/i18n';
import { formatLatencyMs, getEngineLatencyTier } from '../shared/blueprintOs';

interface EngineStatusStripProps {
  lang: UiLanguage;
  connected: boolean;
  wsLatencyMs: number | null;
  highShieldMode: boolean;
  e2eeActive?: boolean;
  p2pActive?: boolean;
  isNightOwl?: boolean;
  onOpenCommandPalette: () => void;
  compact?: boolean;
}

export interface EngineStatusPopoverProps {
  lang: UiLanguage;
  connected: boolean;
  wsLatencyMs: number | null;
  highShieldMode: boolean;
  e2eeActive?: boolean;
  p2pActive?: boolean;
  hapticsEnabled?: boolean;
  onToggleHaptics?: () => void;
  onOpenCommandPalette?: () => void;
}

/**
 * Discreet Studio top-bar Engine Status trigger & expandable Popover.
 * Keeps detailed live telemetry (AES-256-GCM, P2P/WS, live latency ms, Auto-Shield)
 * 1 tap away without cluttering the above-the-fold layout.
 */
export const EngineStatusPopover: React.FC<EngineStatusPopoverProps> = React.memo(
  ({
    lang,
    connected,
    wsLatencyMs,
    highShieldMode,
    e2eeActive = false,
    p2pActive = false,
    hapticsEnabled,
    onToggleHaptics,
    onOpenCommandPalette,
  }) => {
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      if (!open) return;
      const onPointerDown = (e: MouseEvent) => {
        if (
          containerRef.current &&
          !containerRef.current.contains(e.target as Node)
        ) {
          setOpen(false);
        }
      };
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setOpen(false);
        }
      };
      document.addEventListener('mousedown', onPointerDown);
      window.addEventListener('keydown', onKeyDown);
      return () => {
        document.removeEventListener('mousedown', onPointerDown);
        window.removeEventListener('keydown', onKeyDown);
      };
    }, [open]);

    const tier = getEngineLatencyTier(wsLatencyMs, connected);
    const latencyLabel = formatLatencyMs(wsLatencyMs, connected);
    const latencyColor =
      tier === 'optimal'
        ? 'text-emerald-600 dark:text-emerald-400'
        : tier === 'steady'
          ? 'text-amber-600 dark:text-amber-400'
          : tier === 'high'
            ? 'text-rose-600 dark:text-rose-400'
            : 'text-slate-400 dark:text-slate-500';

    return (
      <div ref={containerRef} className="relative shrink-0">
        <button
          type="button"
          data-testid="engine-status-trigger"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={
            lang === 'bn'
              ? 'সিকিউরিটি ও ইঞ্জিন স্ট্যাটাস দেখুন'
              : 'View security & engine status'
          }
          title={
            highShieldMode
              ? lang === 'bn'
                ? 'অটো-শিল্ড হাই মোড চালু'
                : 'Auto-Shield High Mode Active'
              : lang === 'bn'
                ? 'E2E এনক্রিপশন ও লাইভ পিং'
                : 'E2E Encryption & Live Engine Status'
          }
          className={`micro-spring relative min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
            open
              ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
              : highShieldMode
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-emerald-600 dark:text-emerald-400 hover:bg-zinc-200/60 dark:hover:bg-white/[0.06]'
          }`}
        >
          {highShieldMode ? (
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Shield className="w-4 h-4" aria-hidden="true" />
          )}
          <span
            className={`absolute top-2 right-2 w-1.5 h-1.5 rounded-full ${
              highShieldMode
                ? 'bg-amber-400'
                : connected
                  ? 'bg-emerald-500'
                  : 'bg-zinc-400'
            }`}
            aria-hidden="true"
          />
        </button>

        {open && (
          <div
            role="dialog"
            data-testid="engine-status-popover"
            aria-label={
              lang === 'bn' ? 'ইঞ্জিন স্ট্যাটাস' : 'Engine Status Details'
            }
            className="animate-modal-in absolute right-0 top-[calc(100%+0.5rem)] z-50 w-64 rounded-2xl border border-zinc-200/90 dark:border-white/[0.1] bg-white dark:bg-[#12161f] p-3.5 shadow-xl shadow-slate-950/15 dark:shadow-black/50 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-200/80 dark:border-white/[0.08]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {lang === 'bn' ? 'ব্লুপ্রিন্ট ইঞ্জিন' : 'Blueprint Engine'}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    connected ? 'bg-emerald-500' : 'bg-amber-400'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {connected
                    ? lang === 'bn'
                      ? 'সংযুক্ত'
                      : 'Online'
                    : lang === 'bn'
                      ? 'সংযোগ হচ্ছে'
                      : 'Syncing'}
                </span>
              </span>
            </div>

            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="inline-flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                  <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'এনক্রিপশন' : 'Encryption'}</span>
                </dt>
                <dd className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                  AES-256-GCM{e2eeActive ? ' · E2E' : ''}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="inline-flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                  {p2pActive ? (
                    <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Radio className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                  )}
                  <span>{lang === 'bn' ? 'ট্রান্সপোর্ট' : 'Transport'}</span>
                </dt>
                <dd className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                  {p2pActive ? 'WebRTC P2P' : 'WebSocket TLS'}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="text-zinc-500 dark:text-zinc-400">
                  {lang === 'bn' ? 'লাইভ ল্যাটেন্সি' : 'Live Latency'}
                </dt>
                <dd className={`font-mono font-semibold tabular-nums ${latencyColor}`}>
                  {latencyLabel}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="text-zinc-500 dark:text-zinc-400">
                  {lang === 'bn' ? 'অটো-শিল্ড' : 'Auto-Shield'}
                </dt>
                <dd
                  className={`font-mono font-semibold ${
                    highShieldMode
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {highShieldMode ? 'High-Shield' : 'Normal'}
                </dd>
              </div>
            </dl>

            {(onToggleHaptics || onOpenCommandPalette) && (
              <div className="pt-2 border-t border-zinc-200/80 dark:border-white/[0.08] space-y-1.5">
                {onToggleHaptics && typeof hapticsEnabled === 'boolean' && (
                  <button
                    type="button"
                    data-testid="landing-haptics-toggle"
                    aria-pressed={hapticsEnabled}
                    onClick={onToggleHaptics}
                    className="w-full min-h-[38px] px-2.5 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a] hover:border-emerald-500/40 flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Vibrate className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'হ্যাপটিক ভাইব্রেশন' : 'Haptic Feedback'}</span>
                    </span>
                    <span
                      className={`font-mono text-[10px] font-semibold ${
                        hapticsEnabled
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-zinc-400'
                      }`}
                    >
                      {hapticsEnabled ? 'ON' : 'OFF'}
                    </span>
                  </button>
                )}

                {onOpenCommandPalette && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onOpenCommandPalette();
                    }}
                    className="w-full min-h-[38px] px-2.5 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a] hover:border-emerald-500/40 flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Command className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'কমান্ড প্যালেট খুলুন' : 'Command Palette'}</span>
                    </span>
                    <kbd className="font-mono text-[10px] text-zinc-400">⌘K</kbd>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  },
);

EngineStatusPopover.displayName = 'EngineStatusPopover';

/**
 * Legacy inline status strip retained for optional compact diagnostics.
 */
export const EngineStatusStrip: React.FC<EngineStatusStripProps> = React.memo(
  ({
    lang,
    connected,
    wsLatencyMs,
    highShieldMode,
    e2eeActive = false,
    p2pActive = false,
    isNightOwl = false,
    onOpenCommandPalette,
    compact = false,
  }) => {
    const tier = getEngineLatencyTier(wsLatencyMs, connected);
    const latencyLabel = formatLatencyMs(wsLatencyMs, connected);

    const latencyColor =
      tier === 'optimal'
        ? 'text-emerald-600 dark:text-emerald-400'
        : tier === 'steady'
          ? 'text-amber-600 dark:text-amber-400'
          : tier === 'high'
            ? 'text-rose-600 dark:text-rose-400'
            : 'text-slate-400 dark:text-slate-500';

    const dotColor =
      tier === 'optimal'
        ? 'bg-emerald-500'
        : tier === 'steady'
          ? 'bg-amber-500'
          : tier === 'high'
            ? 'bg-rose-500'
            : 'bg-slate-400';

    return (
      <div
        className={`w-full flex items-center justify-between gap-2 rounded-xl border bg-white/85 dark:bg-[#12161f]/90 px-2.5 sm:px-3 ${
          compact ? 'py-1' : 'py-1.5'
        } ${
          isNightOwl
            ? 'border-amber-200/80 dark:border-amber-500/20'
            : 'border-slate-200/90 dark:border-white/[0.08]'
        }`}
        aria-label={lang === 'bn' ? 'ইঞ্জিন স্ট্যাটাস বার' : 'Engine Status Bar'}
      >
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 overflow-x-auto no-scrollbar text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1 shrink-0 text-slate-700 dark:text-slate-300">
            <Lock
              className={`w-3 h-3 ${
                e2eeActive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
              aria-hidden="true"
            />
            <span className="font-semibold tracking-tight">AES-256</span>
          </span>
          <span className="text-slate-300 dark:text-white/15 shrink-0" aria-hidden="true">
            ·
          </span>
          <span className="inline-flex items-center gap-1 shrink-0">
            {p2pActive ? (
              <>
                <Zap className="w-3 h-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">P2P</span>
              </>
            ) : (
              <>
                <Radio className="w-3 h-3 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <span className="font-medium text-slate-700 dark:text-slate-300">WS</span>
              </>
            )}
          </span>
          <span className="text-slate-300 dark:text-white/15 shrink-0" aria-hidden="true">
            ·
          </span>
          <span className={`inline-flex items-center gap-1.5 shrink-0 font-semibold ${latencyColor}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} aria-hidden="true" />
            <span>{latencyLabel}</span>
          </span>
          {highShieldMode && (
            <>
              <span className="text-slate-300 dark:text-white/15 shrink-0" aria-hidden="true">
                ·
              </span>
              <span className="inline-flex items-center gap-1 shrink-0 text-amber-600 dark:text-amber-400 font-semibold">
                <ShieldAlert className="w-3 h-3 text-amber-500" aria-hidden="true" />
                <span>High-Shield</span>
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          data-testid="command-palette-trigger"
          className="micro-spring shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[36px] sm:min-h-[30px] min-w-[44px] px-2.5 rounded-lg border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#191e2a] hover:border-emerald-500/50 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors cursor-pointer"
          aria-label={lang === 'bn' ? 'কমান্ড প্যালেট খুলুন (Ctrl+K)' : 'Open Command Palette (Ctrl+K)'}
        >
          <Command className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <kbd className="font-mono text-[10px] text-slate-500 dark:text-slate-400">⌘K</kbd>
        </button>
      </div>
    );
  },
);

EngineStatusStrip.displayName = 'EngineStatusStrip';
