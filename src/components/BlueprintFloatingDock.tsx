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
 * Mobile-only sticky bottom tab bar (`md:hidden`).
 * - Desktop (`>= 768px`) uses the clean integrated header navigation bar, eliminating
 *   floating-pill overlap on laptop & desktop viewports permanently.
 * - Mobile (`< 768px`) gets a crisp, full-width, safe-area-aware bottom tab bar with >=44px touch targets.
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
        data-testid="mobile-bottom-nav"
        aria-label={lang === 'bn' ? 'মোবাইল নেভিগেশন' : 'Mobile Navigation'}
        className={`md:hidden fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-md ${
          isNightOwl
            ? 'bg-white/95 dark:bg-[#12161f]/95 border-amber-200/80 dark:border-amber-500/20'
            : 'bg-white/95 dark:bg-[#12161f]/95 border-zinc-200/90 dark:border-white/[0.08]'
        }`}
      >
        <div className="max-w-lg mx-auto px-2 py-1.5 grid grid-cols-5 gap-1">
          <button
            type="button"
            onClick={trigger(onStartAdda)}
            className="micro-spring min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl bg-emerald-600/12 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-semibold text-[11px] transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{lang === 'bn' ? 'আড্ডা' : 'Adda'}</span>
          </button>

          <button
            type="button"
            onClick={trigger(onOpenTong)}
            className="micro-spring min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.05] font-medium text-[11px] transition-colors cursor-pointer"
          >
            <Coffee className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{lang === 'bn' ? 'টং' : 'Tong'}</span>
          </button>

          <button
            type="button"
            onClick={trigger(onOpenToolkit)}
            className="micro-spring min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.05] font-medium text-[11px] transition-colors cursor-pointer"
          >
            <Calculator className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{lang === 'bn' ? 'টুলকিট' : 'Toolkit'}</span>
          </button>

          <button
            type="button"
            onClick={trigger(onOpenConfessions)}
            className="micro-spring min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.05] font-medium text-[11px] transition-colors cursor-pointer"
          >
            <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{lang === 'bn' ? 'ওয়াল' : 'Wall'}</span>
          </button>

          <button
            type="button"
            onClick={trigger(onOpenCommandPalette)}
            className="micro-spring min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-zinc-600 dark:text-zinc-400 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-zinc-100 dark:hover:bg-white/[0.05] font-medium text-[11px] transition-colors cursor-pointer"
            aria-label={lang === 'bn' ? 'কমান্ড প্যালেট' : 'Command Palette'}
          >
            <Command className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span className="truncate">{lang === 'bn' ? 'মেনু' : 'Menu'}</span>
          </button>
        </div>
      </nav>
    );
  },
);

BlueprintFloatingDock.displayName = 'BlueprintFloatingDock';
