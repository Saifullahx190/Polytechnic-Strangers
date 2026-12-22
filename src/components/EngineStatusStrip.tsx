import React from 'react';
import { Command, Shield, ShieldAlert, Lock, Zap, Radio } from 'lucide-react';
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

/**
 * Compact, calm Blueprint OS Engine Status Strip.
 * Displays real-time cryptographic, transport, latency (ms), and Auto-Shield telemetry
 * alongside a 1-tap Command Palette trigger (`⌘K`) without clutter or overlap.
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
        {/* Left: Live Engineering Telemetry (scrollable safely at 320px, zero wrapping collisions) */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 overflow-x-auto no-scrollbar text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
          {/* E2EE status */}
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
            {e2eeActive && (
              <span className="hidden sm:inline text-emerald-600 dark:text-emerald-400">E2E</span>
            )}
          </span>

          <span className="text-slate-300 dark:text-white/15 shrink-0" aria-hidden="true">
            ·
          </span>

          {/* Transport */}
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

          {/* Live Connection Latency */}
          <span
            className={`inline-flex items-center gap-1.5 shrink-0 font-semibold ${latencyColor}`}
            title={lang === 'bn' ? 'লাইভ সার্ভার পিং' : 'Live WebSocket Latency'}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} aria-hidden="true" />
            <span>{latencyLabel}</span>
          </span>

          <span className="hidden xs:inline text-slate-300 dark:text-white/15 shrink-0" aria-hidden="true">
            ·
          </span>

          {/* Auto-Shield Status */}
          <span
            className={`hidden xs:inline-flex items-center gap-1 shrink-0 ${
              highShieldMode
                ? 'text-amber-600 dark:text-amber-400 font-semibold'
                : 'text-slate-600 dark:text-slate-400'
            }`}
            title={
              highShieldMode
                ? lang === 'bn'
                  ? 'অটো-শিল্ড হাই মোড চালু'
                  : 'Anti-DDoS High-Shield Active'
                : lang === 'bn'
                  ? 'অটো-শিল্ড নরমাল'
                  : 'Anti-DDoS Auto-Shield Normal'
            }
          >
            {highShieldMode ? (
              <ShieldAlert className="w-3 h-3 text-amber-500" aria-hidden="true" />
            ) : (
              <Shield className="w-3 h-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {highShieldMode ? 'High-Shield' : 'Shield'}
            </span>
          </span>
        </div>

        {/* Right: 1-tap Blueprint Command Palette Trigger (>=44px mobile touch target via negative vertical pad inside compact bar) */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          data-testid="command-palette-trigger"
          className="micro-spring shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[36px] sm:min-h-[30px] min-w-[44px] px-2.5 rounded-lg border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#191e2a] hover:border-emerald-500/50 dark:hover:border-emerald-400/50 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors cursor-pointer"
          aria-label={lang === 'bn' ? 'কমান্ড প্যালেট খুলুন (Ctrl+K)' : 'Open Command Palette (Ctrl+K)'}
          title={lang === 'bn' ? 'দ্রুত জাম্প (Ctrl+K)' : 'Quick Jump (Ctrl+K)'}
        >
          <Command className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span className="hidden sm:inline font-sans text-[11px] font-medium">
            {lang === 'bn' ? 'কমান্ড' : 'Jump'}
          </span>
          <kbd className="font-mono text-[10px] px-1 py-0.5 rounded bg-white dark:bg-[#0b0e14] border border-slate-200 dark:border-white/[0.08] text-slate-500 dark:text-slate-400">
            ⌘K
          </kbd>
        </button>
      </div>
    );
  },
);

EngineStatusStrip.displayName = 'EngineStatusStrip';
