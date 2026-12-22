import { useEffect, useRef, useState } from 'react';
import { Award, Check, ChevronDown, Flame, Lock, ShieldCheck } from 'lucide-react';
import {
  PASSPORT_STREAK_RANKS,
  STORY_CARD_BORDER_ACCENTS,
  getPassportStreakRank,
  isStoryCardAccentUnlocked,
  type AddaPassportData,
  type StoryCardBorderAccentId,
} from '../shared/addaPassport';
import type { UiLanguage } from '../shared/i18n';

interface AddaPassportPillProps {
  passport: AddaPassportData;
  lang: UiLanguage;
  onSelectAccent: (accentId: StoryCardBorderAccentId) => void;
}

export function AddaPassportPill({
  passport,
  lang,
  onSelectAccent,
}: AddaPassportPillProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rank = getPassportStreakRank(passport.currentStreak);
  const progressPct = Math.min(100, Math.round((passport.currentStreak / 7) * 100));

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        e.target instanceof Node &&
        !containerRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        data-testid="adda-passport-trigger"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        className="min-h-[44px] sm:min-h-[38px] px-3 rounded-xl border border-zinc-200/90 dark:border-white/[0.1] bg-white/90 dark:bg-[#191e2a] hover:border-emerald-500/50 text-xs font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-2 transition-colors active:scale-[0.98] whitespace-nowrap cursor-pointer tabular-nums"
      >
        <Flame
          className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
          aria-hidden="true"
        />
        <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
          {lang === 'bn' ? `দিন ${passport.currentStreak}` : `Day ${passport.currentStreak}`}
        </span>
        <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
          ·
        </span>
        <span className="truncate max-w-[112px] sm:max-w-none text-zinc-600 dark:text-zinc-300">
          {lang === 'bn' ? rank.shortBn : rank.shortEn}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={lang === 'bn' ? 'আড্ডা পাসপোর্ট' : 'Adda Passport'}
          data-testid="adda-passport-popover"
          className="animate-modal-in absolute left-0 sm:left-auto sm:right-0 mt-2 z-40 w-[min(21rem,calc(100vw-2rem))] rounded-2xl border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#12161f] p-4 shadow-xl dark:shadow-black/50 space-y-4 text-left"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <Award
                  className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                  aria-hidden="true"
                />
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  {lang === 'bn' ? 'আড্ডা পাসপোর্ট' : 'Adda Passport'}
                </h2>
              </div>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-500 shrink-0" aria-hidden="true" />
                <span>
                  {lang === 'bn'
                    ? 'শুধু তোমার ডিভাইসে · কোনো লগইন নেই'
                    : 'On-device IndexedDB · Zero login'}
                </span>
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
              {lang === 'bn' ? `${passport.currentStreak} দিন` : `${passport.currentStreak}d`}
            </span>
          </div>

          {/* Streak Progression Bar */}
          <div className="space-y-2">
            <div className="h-1.5 w-full rounded-full bg-zinc-200/80 dark:bg-white/[0.07] overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${Math.max(14, progressPct)}%` }}
              />
            </div>
            <div className="grid grid-cols-3 gap-1 text-[10px] sm:text-[11px]">
              {PASSPORT_STREAK_RANKS.map((tier) => {
                const reached = passport.currentStreak >= tier.minDays;
                return (
                  <div
                    key={tier.id}
                    className={
                      reached
                        ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                        : 'text-zinc-400 dark:text-zinc-500'
                    }
                  >
                    {lang === 'bn' ? tier.labelBn : tier.labelEn}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Local Milestones Grid */}
          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-zinc-200/75 dark:border-white/[0.07]">
            <div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {lang === 'bn' ? 'সর্বোচ্চ' : 'Best Streak'}
              </p>
              <p className="font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                {passport.longestStreak}d
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {lang === 'bn' ? 'শান্তিপূর্ণ চ্যাট' : 'Peaceful Chats'}
              </p>
              <p className="font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                {passport.peacefulChats}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {lang === 'bn' ? 'আর্কেড জয়' : 'Arcade Wins'}
              </p>
              <p className="font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                {passport.arcadeWins}
              </p>
            </div>
          </div>

          {/* Unlockable 9:16 Story Card Border Accents */}
          <div className="space-y-2 pt-1 border-t border-zinc-200/75 dark:border-white/[0.07]">
            <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {lang === 'bn'
                ? '৯:১৬ স্টোরি কার্ড বর্ডার অ্যাক্সেন্ট'
                : '9:16 Story Card Border Accents'}
            </p>
            <div className="space-y-1.5">
              {STORY_CARD_BORDER_ACCENTS.map((accent) => {
                const unlocked = isStoryCardAccentUnlocked(passport, accent.id);
                const selected = passport.selectedAccent === accent.id;
                return (
                  <button
                    key={accent.id}
                    type="button"
                    data-testid={`passport-accent-${accent.id}`}
                    disabled={!unlocked}
                    aria-pressed={selected}
                    onClick={() => onSelectAccent(accent.id)}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                      selected
                        ? 'border-emerald-500/60 bg-emerald-500/10 text-zinc-900 dark:text-zinc-50 cursor-pointer'
                        : unlocked
                          ? 'border-zinc-200 dark:border-white/[0.08] bg-stone-50/80 dark:bg-[#0b0e14] hover:border-zinc-300 dark:hover:border-white/[0.16] text-zinc-800 dark:text-zinc-200 cursor-pointer'
                          : 'border-zinc-200/60 dark:border-white/[0.05] bg-zinc-100/60 dark:bg-[#0b0e14]/60 text-zinc-400 dark:text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15 dark:border-white/20"
                        style={{ backgroundColor: accent.swatchHex }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">
                          {lang === 'bn' ? accent.nameBn : accent.nameEn}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {lang === 'bn' ? accent.unlockHintBn : accent.unlockHintEn}
                        </p>
                      </div>
                    </div>

                    {selected ? (
                      <Check
                        className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                    ) : !unlocked ? (
                      <Lock
                        className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 shrink-0"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
