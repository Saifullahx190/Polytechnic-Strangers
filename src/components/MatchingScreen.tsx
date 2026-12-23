import { useEffect, useState } from 'react';
import { Bell, BellRing, Command, ExternalLink, Moon, ShieldCheck, Sun } from 'lucide-react';
import type { MatchPreferences } from '../shared/constants';
import { getDepartmentAccent, getShortDepartmentName } from '../shared/departmentTheme';
import { ANY_INSTITUTE } from '../shared/institutes';
import type { SponsorConfig } from '../shared/sponsor';
import { getUiStrings, type UiLanguage } from '../shared/i18n';
import { getRadarMatchStage } from '../shared/activityTicker';
import type { ThemeMode } from '../hooks/useTheme';
import type { MatchNotificationPermission } from '../utils/matchNotifications';
import { AdSlot } from './AdSlot';
import { BlueprintDraftingGrid } from './BlueprintDraftingGrid';
import { EngineStatusPopover } from './EngineStatusStrip';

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
  isNightOwl?: boolean;
  wsLatencyMs?: number | null;
  highShieldMode?: boolean;
  onOpenCommandPalette?: () => void;
}

const POLYTECHNIC_MICRO_TIPS: readonly { en: string; bn: string }[] = [
  {
    en: 'Tip: Campus Reveal দুজন অন করলেই শুধু দেখাবে!',
    bn: 'টিপ: Campus Reveal দুজন অন করলেই শুধু দেখাবে!',
  },
  {
    en: 'Tip: Study Mode-এ DUET prep আর BTEB notes শেয়ার করতে পারো।',
    bn: 'টিপ: স্টাডি মোডে DUET প্রিপারেশন আর BTEB নোটস শেয়ার করতে পারো।',
  },
  {
    en: 'Tip: Arcade মেনুতে Live Codepad ও Logic-Gate ল্যাব আছে।',
    bn: 'টিপ: আর্কেড মেনুতে লাইভ কোডপ্যাড ও লজিক-গেট সার্কিট ল্যাব আছে।',
  },
  {
    en: 'Tip: P2P অন থাকলে Sketchpad আর Walkie-Talkie সরাসরি পিয়ার-টু-পিয়ার চলে।',
    bn: 'টিপ: P2P অন থাকলে স্কেচপ্যাড ও ওয়াকি-টকি সরাসরি পিয়ার-টু-পিয়ার চলে।',
  },
  {
    en: 'Tip: চ্যাট শেষে "Save 24h" দিলে শুধু তোমার ডিভাইসে ২৪ ঘণ্টা থাকবে।',
    bn: 'টিপ: চ্যাট শেষে "Save 24h" দিলে শুধু তোমার ডিভাইসে ২৪ ঘণ্টা থাকবে।',
  },
  {
    en: 'Tip: বাম নিচের Next বাটনে এক ট্যাপেই নতুন স্ট্রেঞ্জারের সাথে কানেক্ট।',
    bn: 'টিপ: বাম নিচের Next বাটনে এক ট্যাপেই নতুন স্ট্রেঞ্জারের সাথে কানেক্ট।',
  },
  {
    en: 'Tip: রাত ১০টা–৩টা Night Owl Lab চালু হয় লো-ফাই বৃষ্টির শব্দসহ।',
    bn: 'টিপ: রাত ১০টা–৩টা নাইট আউল ল্যাব চালু হয় লো-ফাই বৃষ্টির শব্দসহ।',
  },
];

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
  isNightOwl = false,
  wsLatencyMs = null,
  highShieldMode = false,
  onOpenCommandPalette,
}: MatchingScreenProps) {
  const s = getUiStrings(lang);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [tipIndex, setTipIndex] = useState(0);
  const accent = getDepartmentAccent(preferences.department);

  useEffect(() => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const tipTimer = window.setInterval(() => {
      setTipIndex((prev) => (prev + 1) % POLYTECHNIC_MICRO_TIPS.length);
    }, 4800);
    return () => window.clearInterval(tipTimer);
  }, []);

  const mins = Math.floor(elapsedSec / 60);
  const secs = String(elapsedSec % 60).padStart(2, '0');
  const stageIdx = getRadarMatchStage(elapsedSec);

  const isStudyMode = preferences.chatMode === 'study';
  const deptShort =
    preferences.department !== 'Any Department'
      ? getShortDepartmentName(preferences.department)
      : null;

  const radarStages = [
    {
      shortEn: deptShort ? `Scanning ${deptShort}` : 'Scanning dept',
      shortBn: deptShort ? `${deptShort} স্ক্যান` : 'ডিপার্টমেন্ট স্ক্যান',
      fullEn: deptShort
        ? `Scanning ${deptShort} peers…`
        : 'Scanning your department…',
      fullBn: deptShort
        ? `${deptShort} ডিপার্টমেন্টে পিয়ার খোঁজা হচ্ছে…`
        : 'তোমার ডিপার্টমেন্ট স্ক্যান হচ্ছে…',
    },
    {
      shortEn: '8 Divisions',
      shortBn: '৮ বিভাগ',
      fullEn: 'Expanding across 8 divisions…',
      fullBn: '৮ বিভাগে পিয়ার খোঁজা হচ্ছে…',
    },
    {
      shortEn: 'E2E Lock',
      shortBn: 'E2E লক',
      fullEn: 'Locking E2E session…',
      fullBn: 'E2E সেশন লক করা হচ্ছে…',
    },
  ] as const;

  const currentStage = radarStages[stageIdx];
  const currentTip = POLYTECHNIC_MICRO_TIPS[tipIndex];

  const modeLabel =
    preferences.matchMode === 'same_institute'
      ? lang === 'bn'
        ? 'একই ইনস্টিটিউট'
        : 'Same Institute'
      : preferences.matchMode === 'same_department'
        ? lang === 'bn'
          ? 'একই ডিপার্টমেন্ট'
          : 'Same Department'
        : lang === 'bn'
          ? 'যেকোনো পলিটেকনিক'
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

  return (
    <div className="blueprint-surface min-h-[100dvh] flex flex-col bg-stone-50/90 dark:bg-[#0b0e14] text-zinc-900 dark:text-zinc-100 transition-colors">
      {/* Interactive GPU-Composited Blueprint Drafting Grid */}
      <BlueprintDraftingGrid isNightOwl={isNightOwl} />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] border-b border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/90 dark:bg-[#12161f]/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto h-14 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-sm rotate-45 shrink-0 bg-emerald-500"
              aria-hidden="true"
            />
            <span className="font-display text-sm sm:text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50 truncate">
              Polytechnic Strangers
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            <div
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#191e2a] px-2 sm:px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap shrink-0 tabular-nums"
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
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[40px] px-2.5 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#191e2a] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/60 hover:text-emerald-700 dark:hover:text-emerald-300 transition-transform active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'en' ? 'বাং' : 'EN'}
            </button>

            {onOpenCommandPalette && (
              <button
                type="button"
                onClick={onOpenCommandPalette}
                data-testid="command-palette-trigger"
                aria-label={
                  lang === 'bn'
                    ? 'কমান্ড প্যালেট খুলুন (Ctrl+K)'
                    : 'Open Command Palette (Ctrl+K)'
                }
                className="micro-spring min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 sm:px-2.5 flex items-center justify-center gap-1 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#191e2a] hover:border-emerald-500/50 text-zinc-700 dark:text-zinc-200 text-xs font-medium cursor-pointer shrink-0"
              >
                <Command
                  className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <kbd className="hidden sm:inline font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                  ⌘K
                </kbd>
              </button>
            )}

            <EngineStatusPopover
              lang={lang}
              connected={isSocketConnected}
              wsLatencyMs={wsLatencyMs}
              highShieldMode={highShieldMode}
              onOpenCommandPalette={onOpenCommandPalette}
            />

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              className="micro-spring min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-xl text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-emerald-500 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Blueprint Radar Searching State */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 pt-8 sm:pt-12 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
        <div className="w-full max-w-md text-center space-y-6 animate-bubble-in">
          {/* Concentric Emerald Blueprint Radar (Pure CSS GPU-Only transform/opacity) */}
          <div
            data-testid="blueprint-radar"
            className="relative mx-auto w-40 h-40 sm:w-44 sm:h-44 flex items-center justify-center select-none"
            aria-hidden="true"
          >
            {/* Outer hairline ring */}
            <div className="absolute inset-0 rounded-full border border-emerald-500/25 dark:border-emerald-400/20 bg-emerald-500/[0.03] dark:bg-emerald-500/[0.04]" />
            {/* Middle concentric ring */}
            <div className="absolute inset-5 rounded-full border border-emerald-500/20 dark:border-emerald-400/15" />
            {/* Inner concentric ring */}
            <div className="absolute inset-11 rounded-full border border-emerald-500/25 dark:border-emerald-400/20" />

            {/* Orthogonal blueprint crosshair axes */}
            <div className="absolute inset-y-2 left-1/2 -translate-x-1/2 w-px bg-emerald-500/15 dark:bg-emerald-400/12" />
            <div className="absolute inset-x-2 top-1/2 -translate-y-1/2 h-px bg-emerald-500/15 dark:bg-emerald-400/12" />

            {/* GPU-composited rotating radar sweep sector */}
            <div
              className="absolute inset-0 rounded-full animate-radar-sweep"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(16, 185, 129, 0.30) 0deg, rgba(16, 185, 129, 0.08) 48deg, transparent 80deg, transparent 360deg)',
              }}
            />

            {/* Subtle expanding echo pulse */}
            <span className="absolute inset-4 rounded-full border border-emerald-500/35 animate-pulse-ring" />

            {/* Coordinate signal blips */}
            <span
              className="absolute top-6 right-9 w-2 h-2 rounded-full bg-emerald-400 animate-radar-blip"
            />
            <span
              className="absolute bottom-9 left-7 w-1.5 h-1.5 rounded-full bg-emerald-400/90 animate-radar-blip-delayed"
            />

            {/* Center Blueprint Reticle Core */}
            <div className="relative w-11 h-11 rounded-full border border-emerald-500/40 bg-white dark:bg-[#12161f] flex items-center justify-center shadow-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            </div>
          </div>

          {/* Live Stage Headline & 3-Step Progression */}
          <div className="space-y-3">
            <div className="space-y-1">
              <h1
                data-testid="radar-stage-text"
                aria-live="polite"
                className="font-display text-lg sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 [text-wrap:balance]"
              >
                {lang === 'bn' ? currentStage.fullBn : currentStage.fullEn}
              </h1>
              <p className="font-mono text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                {s.searchingLabel} · {mins}:{secs}
              </p>
            </div>

            {/* Clean unboxed 3-step stage trail */}
            <div
              data-testid="radar-stage-trail"
              className="flex items-center justify-center flex-wrap gap-x-2 gap-y-1 text-[11px] sm:text-xs"
            >
              {radarStages.map((stage, idx) => {
                const isActive = idx === stageIdx;
                const isDone = idx < stageIdx;
                return (
                  <span
                    key={stage.shortEn}
                    className="inline-flex items-center gap-1.5"
                  >
                    {idx > 0 && (
                      <span
                        className="text-zinc-300 dark:text-zinc-700 select-none"
                        aria-hidden="true"
                      >
                        →
                      </span>
                    )}
                    <span
                      className={
                        isActive
                          ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                          : isDone
                            ? 'text-zinc-600 dark:text-zinc-300'
                            : 'text-zinc-400 dark:text-zinc-600'
                      }
                    >
                      {lang === 'bn' ? stage.shortBn : stage.shortEn}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>

          {/* 1-Line Rotating Relatable Bangla / Banglish Polytechnic Micro-Tip */}
          <div
            data-testid="radar-micro-tip"
            aria-live="polite"
            className="rounded-xl border border-zinc-200/85 dark:border-white/[0.08] bg-white/85 dark:bg-[#12161f] px-3.5 py-2.5 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300"
          >
            <p key={tipIndex} className="animate-ticker-in leading-snug">
              {lang === 'bn' ? currentTip.bn : currentTip.en}
            </p>
          </div>

          {/* Compact Active Filters Summary */}
          <div className="rounded-2xl bg-white/80 dark:bg-[#12161f] border border-zinc-200/85 dark:border-white/[0.08] px-4 py-3 space-y-1.5 text-left">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
                <ShieldCheck
                  className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                  aria-hidden="true"
                />
                <span>{s.activeFilters}</span>
              </span>
              <span className="font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                {accent.shortLabel}
              </span>
            </div>
            <p className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed">
              {filterSummaryParts.join(' · ')}
            </p>
            {preferences.interests.length > 0 && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                {s.interests}: {preferences.interests.join(', ')}
              </p>
            )}
          </div>

          {/* Actions: Opt-In Background Match Notification + Crisp Cancel */}
          <div className="space-y-3.5 pt-1">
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
              data-testid="cancel-matching-btn"
              onClick={onCancel}
              className="min-h-[44px] min-w-[144px] px-6 py-2.5 rounded-xl border border-zinc-300 dark:border-white/[0.12] bg-white/90 dark:bg-[#12161f] hover:bg-zinc-100 dark:hover:bg-[#191e2a] text-sm font-medium text-zinc-800 dark:text-zinc-200 transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-emerald-500 cursor-pointer"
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
