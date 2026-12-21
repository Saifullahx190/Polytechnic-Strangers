import React from 'react';
import {
  REACTION_BURST_EMOJIS,
  type ReactionBurstEmoji,
  type ReactionBurstParticle,
} from '../shared/reactionBursts.ts';

interface ReactionBurstOverlayProps {
  particles: readonly ReactionBurstParticle[];
}

/**
 * Pure GPU-composited (transform + opacity only) floating reaction burst layer.
 * Automatically disabled under prefers-reduced-motion via CSS and capped at <=24 particles.
 */
export function ReactionBurstOverlay({ particles }: ReactionBurstOverlayProps) {
  if (particles.length === 0) return null;

  return (
    <div
      data-testid="reaction-burst-overlay"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden select-none"
    >
      {particles.map((p) => (
        <span
          key={p.id}
          data-testid="reaction-burst-particle"
          className="reaction-burst-particle absolute bottom-20 text-2xl sm:text-3xl"
          style={
            {
              left: `${p.xPct}%`,
              animationDuration: `${p.durationMs}ms`,
              animationDelay: `${p.delayMs}ms`,
              '--rb-drift-x': `${p.driftX}px`,
              '--rb-rise-y': `${p.riseY}px`,
              '--rb-scale': String(p.scale),
              '--rb-rot': `${p.rotateDeg}deg`,
            } as React.CSSProperties
          }
        >
          {p.emoji}
        </span>
      ))}
    </div>
  );
}

interface ReactionBurstBarProps {
  disabled?: boolean;
  onBurst: (emoji: ReactionBurstEmoji) => void;
  ariaLabel?: string;
  compact?: boolean;
}

export function ReactionBurstBar({
  disabled = false,
  onBurst,
  ariaLabel = 'Quick vibe burst reactions',
  compact = false,
}: ReactionBurstBarProps) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-testid="reaction-burst-bar"
      className="flex items-center gap-1"
    >
      {REACTION_BURST_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          disabled={disabled}
          data-testid={`reaction-burst-btn-${emoji}`}
          onClick={() => onBurst(emoji)}
          aria-label={`Send ${emoji} burst`}
          className={`inline-flex items-center justify-center rounded-xl border border-slate-200/80 bg-white/90 text-base transition-transform hover:scale-105 hover:border-teal-500/40 active:scale-95 disabled:opacity-45 dark:border-slate-700/80 dark:bg-slate-800/80 dark:hover:border-teal-400/50 ${
            compact
              ? 'min-h-[44px] min-w-[40px] sm:min-h-[32px] sm:min-w-[34px] sm:text-sm'
              : 'min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[36px]'
          }`}
        >
          <span aria-hidden="true">{emoji}</span>
        </button>
      ))}
    </div>
  );
}
