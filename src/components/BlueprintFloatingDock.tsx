import React from 'react';
import { MessageSquare, Coffee, Calculator, Flame, Command } from 'lucide-react';
import type { UiLanguage } from '../shared/i18n';

interface BlueprintFloatingDockProps {
  lang: UiLanguage;
  isNightOwl?: boolean;
  onStartAdda: () => void;
  onOpenTong: () => void;
  onOpenToolkit: () => void;
  onOpenConfessions: () => void;
  onOpenCommandPalette: () => void;
  onHapticTap?: () => void;
}

/**
 * OS-grade compact Floating Navigation Dock for entry screens.
 * - Single slim floating bar (~56px height + safe-area inset) staying strictly under 15% viewport height.
 * - >=44px touch targets with tactile micro-spring press physics (`scale(0.97)`).
 * - Calm dark graphite + Blueprint Emerald signature accent, zero neon clutter.
 */
export const BlueprintFloatingDock: React.FC<BlueprintFloatingDockProps> = React.memo(
  ({
    lang,
    isNightOwl = false,
    onStartAdda,
    onOpenTong,
    onOpenToolkit,
    onOpenConfessions,
    onOpenCommandPalette,
    onHapticTap,
  }) => {
    const trigger = (fn: () => void) => () => {
      onHapticTap?.();
      fn();
    };

    return (
      <nav
        aria-label={lang === 'bn' ? 'দ্রুত নেভিগেশন ডক' : 'Quick Navigation Dock'}
        className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] max-w-md pb-[env(safe-area-inset-bottom)] pointer-events-none"
      >
        <div
          className={`pointer-events-auto flex items-center justify-between gap-1 rounded-2xl border p-1.5 shadow-lg shadow-slate-950/15 dark:shadow-black/50 backdrop-blur-md ${
            isNightOwl
              ? 'bg-white/92 dark:bg-[#12161f]/92 border-amber-200/80 dark:border-amber-500/25'
              : 'bg-white/92 dark:bg-[#12161f]/92 border-slate-200/90 dark:border-white/[0.1]'
          }`}
        >
          <button
            type="button"
            onClick={trigger(onStartAdda)}
            className="micro-spring flex-1 min-h-[44px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] sm:text-xs transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{lang === 'bn' ? 'আড্ডা' : 'Adda'}</span>
          </button>

          <button
            type="button"
            onClick={trigger(onOpenTong)}
            className="micro-spring flex-1 min-h-[44px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] font-medium text-[11px] sm:text-xs transition-colors cursor-pointer"
          >
            <Coffee className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span className="truncate">{lang === 'bn' ? 'টং' : 'Tong'}</span>
          </button>

          <button
            type="button"
            onClick={trigger(onOpenToolkit)}
            className="micro-spring flex-1 min-h-[44px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] font-medium text-[11px] sm:text-xs transition-colors cursor-pointer"
          >
            <Calculator className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span className="truncate">{lang === 'bn' ? 'টুলকিট' : 'Toolkit'}</span>
          </button>

          <button
            type="button"
            onClick={trigger(onOpenConfessions)}
            className="micro-spring flex-1 min-h-[44px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] font-medium text-[11px] sm:text-xs transition-colors cursor-pointer"
          >
            <Flame className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span className="truncate">{lang === 'bn' ? 'ওয়াল' : 'Wall'}</span>
          </button>

          <button
            type="button"
            onClick={trigger(onOpenCommandPalette)}
            className="micro-spring shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center px-2.5 rounded-xl border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#191e2a] text-emerald-600 dark:text-emerald-400 hover:border-emerald-500/50 transition-colors cursor-pointer"
            aria-label={lang === 'bn' ? 'কমান্ড প্যালেট' : 'Command Palette'}
            title={lang === 'bn' ? 'কমান্ড প্যালেট (Ctrl+K)' : 'Command Palette (Ctrl+K)'}
          >
            <Command className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </nav>
    );
  },
);

BlueprintFloatingDock.displayName = 'BlueprintFloatingDock';
