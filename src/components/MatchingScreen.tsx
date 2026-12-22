import { useEffect, useState } from 'react';
import { Bell, BellRing, ExternalLink, Moon, Sun, MessageSquare } from 'lucide-react';
import type { MatchPreferences } from '../shared/constants';
import { getDepartmentAccent } from '../shared/departmentTheme';
import { ANY_INSTITUTE } from '../shared/institutes';
import type { SponsorConfig } from '../shared/sponsor';
import { getUiStrings, type UiLanguage } from '../shared/i18n';
import type { ThemeMode } from '../hooks/useTheme';
import type { MatchNotificationPermission } from '../utils/matchNotifications';
import { AdSlot } from './AdSlot';

interface MatchingScreenProps {
  onlineCount: number;
  isSocketConnected: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  lang: UiLanguage;
  onToggleLang: () => void;
  preferences: MatchPreferences;
  onCancel: () => void;
  matchNotifyEnabled?: boolean;
  matchNotifyPermission?: MatchNotificationPermission;
  onToggleMatchNotify?: () => void;
  sponsor?: SponsorConfig | null;
}

export function MatchingScreen({
  onlineCount,
  isSocketConnected,
  theme,
  onToggleTheme,
  lang,
  onToggleLang,
  preferences,
  onCancel,
  matchNotifyEnabled = false,
  matchNotifyPermission = 'unsupported',
  onToggleMatchNotify,
  sponsor = null,
}: MatchingScreenProps) {
  const s = getUiStrings(lang);
  const [elapsedSec, setElapsedSec] = useState(0);
  const accent = getDepartmentAccent(preferences.department);

  useEffect(() => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const mins = Math.floor(elapsedSec / 60);
  const secs = String(elapsedSec % 60).padStart(2, '0');

  const isStudyMode = preferences.chatMode === 'study';
  const modeLabel =
    preferences.matchMode === 'same_institute'
      ? 'Same Institute'
      : preferences.matchMode === 'same_department'
        ? 'Same Department'
        : 'Any Polytechnic';

  const filterSummaryParts: string[] = [
    isStudyMode ? s.studyModeTitle : s.addaModeTitle,
    modeLabel,
  ];
  if (preferences.institute !== ANY_INSTITUTE) {
    filterSummaryParts.push(preferences.institute);
  }
  if (preferences.department !== 'Any Department') {
    filterSummaryParts.push(preferences.department);
  }
  if (preferences.shift !== 'Any') {
    filterSummaryParts.push(preferences.shift);
  }

  const hasStrictFilter =
    isStudyMode ||
    (preferences.matchMode === 'same_institute' &&
      preferences.institute !== ANY_INSTITUTE) ||
    (preferences.matchMode === 'same_department' &&
      preferences.department !== 'Any Department');
  const fallbackThresholdSec = isStudyMode ? 8 : 5;

  return (
    <div className="blueprint-surface min-h-[100dvh] flex flex-col bg-stone-50/90 dark:bg-zinc-950/95 text-zinc-900 dark:text-zinc-100 transition-colors">
      {/* Animated Engineering Blueprint Dot-Grid Layer */}
      <div className="blueprint-grid-layer" aria-hidden="true" />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] border-b border-zinc-200/80 dark:border-zinc-800/80 bg-stone-50/85 dark:bg-zinc-950/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto h-14 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-sm rotate-45 shrink-0 ${accent.swatchClass}`}
              aria-hidden="true"
            />
            <span className="font-display text-sm sm:text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50 truncate">
              Polytechnic Strangers
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            <div
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/90 dark:border-zinc-800 bg-white/90 dark:bg-zinc-900/90 px-2 sm:px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap shrink-0 tabular-nums"
              aria-live="polite"
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isSocketConnected ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
                aria-hidden="true"
              />
              <span>
                {isSocketConnected ? (
                  <>
                    {onlineCount} {s.onlineShort}
                    <span className="hidden min-[430px]:inline">
                      {lang === 'en' ? ' Now' : ''}
                    </span>
                  </>
                ) : (
                  s.connecting
                )}
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleLang}
              aria-label={
                lang === 'en' ? 'Switch UI to Bangla' : 'Switch UI to English'
              }
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[40px] px-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-white/90 dark:bg-zinc-900/90 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-teal-500/60 hover:text-teal-700 dark:hover:text-teal-300 transition-transform active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'en' ? 'বাং' : 'EN'}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-xl text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-transform active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-5 h-5" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Searching State */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 pt-12 pb-[max(3rem,env(safe-area-inset-bottom))]">
        <div className="w-full max-w-md text-center space-y-8 animate-bubble-in">
          {/* Dynamic Department-Tinted Concentric Radar Pulse */}
          <div
            className="relative mx-auto w-24 h-24 flex items-center justify-center"
            aria-hidden="true"
          >
            <span
              className="absolute inset-0 rounded-full border-2 animate-pulse-ring"
              style={{ borderColor: `${accent.swatchHex}66` }}
            />
            <span
              className="absolute inset-0 rounded-full border-2 animate-pulse-ring-delayed"
              style={{ borderColor: `${accent.swatchHex}44` }}
            />
            <div
              className={`relative w-16 h-16 rounded-2xl ${accent.solidBg} text-white flex items-center justify-center shadow-md ring-4 ${accent.ring}`}
            >
              <MessageSquare className="w-7 h-7" />
            </div>
          </div>

          <div className="space-y-2.5">
            <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {s.lookingForStranger}
            </h1>
            <p className="font-mono text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
              {s.searchingLabel} · {mins}:{secs}
            </p>
          </div>

          {/* Selected Filters Summary */}
          <div className="rounded-2xl bg-white/85 dark:bg-zinc-900/80 backdrop-blur-md border border-zinc-200/90 dark:border-zinc-800 px-5 py-4 space-y-2 text-left shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {s.activeFilters}
              </p>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${accent.accentText}`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${accent.swatchClass}`}
                  aria-hidden="true"
                />
                <span>{accent.shortLabel}</span>
              </span>
            </div>
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed">
              {filterSummaryParts.join(' · ')}
            </p>
            {preferences.interests.length > 0 && (
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {s.interests}: {preferences.interests.join(', ')}
              </p>
            )}
          </div>

          {hasStrictFilter && elapsedSec < fallbackThresholdSec && (
            <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              {isStudyMode
                ? 'Looking for Study / DUET / Career peers first — will widen to any student after 8s.'
                : 'Checking for an exact match first — will widen to any student after 5s.'}
            </p>
          )}

          {elapsedSec >= fallbackThresholdSec && (
            <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Waiting for another student. Tip: open a second browser tab to test
              a live 1-on-1 chat immediately.
            </p>
          )}

          <div className="space-y-4">
            {/* Opt-In Background Match Notification Toggle (hidden if unsupported or denied) */}
            {onToggleMatchNotify &&
              matchNotifyPermission !== 'unsupported' &&
              matchNotifyPermission !== 'denied' && (
                <div className="flex flex-col items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="match-notify-toggle"
                    aria-pressed={matchNotifyEnabled && matchNotifyPermission === 'granted'}
                    onClick={onToggleMatchNotify}
                    className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.98] whitespace-nowrap cursor-pointer ${
                      matchNotifyEnabled && matchNotifyPermission === 'granted'
                        ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'border-zinc-200 dark:border-white/[0.1] bg-white/90 dark:bg-[#12161f] hover:border-emerald-500/40 text-zinc-700 dark:text-zinc-200'
                    }`}
                  >
                    {matchNotifyEnabled && matchNotifyPermission === 'granted' ? (
                      <BellRing className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
                    ) : (
                      <Bell className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {matchNotifyEnabled && matchNotifyPermission === 'granted'
                        ? lang === 'bn'
                          ? 'ম্যাচ হলে নোটিফিকেশন: চালু'
                          : 'Notify when matched: On'
                        : lang === 'bn'
                          ? '🔔 ম্যাচ হলে নোটিফিকেশন দাও'
                          : '🔔 Notify when matched'}
                    </span>
                  </button>
                  {matchNotifyEnabled && matchNotifyPermission === 'granted' && (
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {lang === 'bn'
                        ? 'অন্য ট্যাবে থাকলেও ম্যাচ হওয়ার সাথে সাথে জানাবে।'
                        : 'Only alerts if you switch to another tab while waiting.'}
                    </p>
                  )}
                </div>
              )}

            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] min-w-[140px] px-6 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white/90 dark:bg-zinc-900/90 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-sm font-medium text-zinc-800 dark:text-zinc-200 transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer"
            >
              {s.cancel}
            </button>

            {sponsor && (
              <div
                data-testid="sponsor-badge-waiting"
                className="flex flex-col items-center justify-center gap-0.5 text-[11px] text-zinc-500 dark:text-zinc-400"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>{s.poweredBy}</span>
                  {sponsor.url ? (
                    <a
                      href={sponsor.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-2"
                    >
                      <span>{sponsor.name}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                      {sponsor.name}
                    </span>
                  )}
                </div>
                {sponsor.tagline && (
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {sponsor.tagline}
                  </p>
                )}
              </div>
            )}

            <AdSlot placement="waiting" lang={lang} className="mt-2" />
          </div>
        </div>
      </main>
    </div>
  );
}
