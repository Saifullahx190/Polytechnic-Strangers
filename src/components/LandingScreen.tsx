import { Suspense, lazy } from 'react';
import {
  Activity,
  ArrowRight,
  Bookmark,
  ChevronDown,
  CloudRain,
  Coffee,
  Command,
  Compass,
  ExternalLink,
  FileText,
  GraduationCap,
  Headphones,
  Link2,
  Moon,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import {
  DEPARTMENTS,
  INTERESTS,
  MAX_INTERESTS,
  SHIFTS,
  type Department,
  type DirectChatInvite,
  type FriendRecord,
  type Interest,
  type MatchPreferences,
  type Shift,
} from '../shared/constants';
import type { CampusPulsePayload } from '../shared/campusPulse';
import {
  getDepartmentAccent,
  getShortDepartmentName,
} from '../shared/departmentTheme';
import { ANY_INSTITUTE } from '../shared/institutes';
import type { CampusVibe } from '../shared/vibes';
import type { DailyPollSnapshot } from '../shared/dailyPoll';
import type { SponsorConfig } from '../shared/sponsor';
import { getUiStrings, type UiLanguage } from '../shared/i18n';
import type { ThemeMode } from '../hooks/useTheme';
import { InstituteSelector } from './InstituteSelector';
import { TurnstileWidget } from './TurnstileWidget';
import { CampusVibeTicker } from './CampusVibeTicker';
import { AmbientActivityTicker } from './AmbientActivityTicker';
import { AddaPassportPill } from './AddaPassportPill';
import { CampusChampionshipCard } from './CampusChampionshipCard';
import { DailyPollCard } from './DailyPollCard';
import { BlueprintDraftingGrid } from './BlueprintDraftingGrid';
import { EngineStatusPopover } from './EngineStatusStrip';
import { BlueprintFloatingDock } from './BlueprintFloatingDock';
import { triggerHaptic } from '../utils/haptics';
import { PWAInstallButton } from './PWAInstallButton';
import { BlueprintLazyFallback } from './BlueprintLazyFallback';
import {
  buildDivisionQuickMatchPreferences,
  getDivisionMeta,
  type BangladeshDivisionId,
} from '../shared/divisions';
import type {
  AddaPassportData,
  StoryCardBorderAccentId,
} from '../shared/addaPassport';
import {
  LEGAL_PAGE_META,
  LEGAL_PAGE_SLUGS,
  type LegalPageSlug,
} from '../shared/legalRoutes';
import { VibeTagPicker } from './VibeTagPicker';
import { SponsorFooterStrip } from './SponsorFooterStrip';
import type { VibeTagId } from '../shared/vibeMatch';

const HERO_CAMPUS_QUICK_PICKS: readonly {
  institute: string;
  shortEn: string;
  shortBn: string;
}[] = [
  { institute: ANY_INSTITUTE, shortEn: 'Any Poly', shortBn: 'যেকোনো পলি' },
  {
    institute: 'Dhaka Polytechnic Institute',
    shortEn: 'Dhaka Poly',
    shortBn: 'ঢাকা পলি',
  },
  {
    institute: 'Chattogram Polytechnic Institute',
    shortEn: 'CTG Poly',
    shortBn: 'চট্টগ্রাম পলি',
  },
  {
    institute: 'Rajshahi Polytechnic Institute',
    shortEn: 'Rajshahi Poly',
    shortBn: 'রাজশাহী পলি',
  },
  {
    institute: 'Khulna Polytechnic Institute',
    shortEn: 'Khulna Poly',
    shortBn: 'খুলনা পলি',
  },
];

const LazyBangladeshPulseMap = lazy(() => import('./BangladeshPulseMap'));

interface LandingScreenProps {
  onlineCount: number;
  campusPulse: CampusPulsePayload;
  isSocketConnected: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  preferences: MatchPreferences;
  onChangePreferences: (next: MatchPreferences) => void;
  agreedToRules: boolean;
  onChangeAgreed: (checked: boolean) => void;
  onStartChatting: () => void;
  onOpenRules: (tab: 'rules' | 'privacy') => void;
  onOpenHelp: () => void;
  friends: FriendRecord[];
  onlineFriendsCount: number;
  savedChatsCount: number;
  onOpenFriends: () => void;
  onOpenSavedChats: () => void;
  incomingInvite: DirectChatInvite | null;
  onAcceptInvite: (inviteId: string) => void;
  onDeclineInvite: (inviteId: string) => void;
  turnstileSiteKey: string;
  turnstileToken: string | null;
  turnstileResetKey: number;
  onTurnstileToken: (token: string) => void;
  onTurnstileExpire: () => void;
  onTurnstileError: () => void;
  queueError: string | null;
  lang: UiLanguage;
  onToggleLang: () => void;
  vibes: CampusVibe[];
  vibeError: string | null;
  vibeCooldownUntil: number | null;
  onPostVibe: (text: string) => void;
  onClearVibeError: () => void;
  dailyPoll: DailyPollSnapshot | null;
  dailyPollError: string | null;
  onVoteDailyPoll: (pollId: string, optionId: string) => void;
  isNightOwl: boolean;
  bstClock: string;
  rainPlaying: boolean;
  onToggleRain: () => void;
  inviteWelcomeInstitute: string | null;
  onDismissInviteWelcome: () => void;
  campusInviteToast: string | null;
  onShareCampusInvite: (institute?: string) => void;
  onOpenTransparency: () => void;
  confessionsCount: number;
  onOpenConfessions: () => void;
  tongActiveCount: number;
  onOpenTongAdda: () => void;
  onOpenToolkit: () => void;
  hapticsEnabled: boolean;
  onToggleHaptics: () => void;
  sponsor?: SponsorConfig | null;
  onOpenLegal: (slug: LegalPageSlug) => void;
  passport: AddaPassportData;
  onSelectPassportAccent: (accentId: StoryCardBorderAccentId) => void;
  wsLatencyMs?: number | null;
  highShieldMode?: boolean;
  onOpenCommandPalette?: () => void;
  onStartDivisionMatch?: (division: BangladeshDivisionId) => void;
  vibeTags?: readonly VibeTagId[];
  onChangeVibeTags?: (next: VibeTagId[]) => void;
  onOpenShowdown?: () => void;
  onOpenNightOwlFm?: () => void;
}

export function LandingScreen({
  onlineCount,
  campusPulse,
  isSocketConnected,
  theme,
  onToggleTheme,
  preferences,
  onChangePreferences,
  agreedToRules,
  onChangeAgreed,
  onStartChatting,
  onOpenRules,
  onOpenHelp,
  friends,
  onlineFriendsCount,
  savedChatsCount,
  onOpenFriends,
  onOpenSavedChats,
  incomingInvite,
  onAcceptInvite,
  onDeclineInvite,
  turnstileSiteKey,
  turnstileToken,
  turnstileResetKey,
  onTurnstileToken,
  onTurnstileExpire,
  onTurnstileError,
  queueError,
  lang,
  onToggleLang,
  vibes,
  vibeError,
  vibeCooldownUntil,
  onPostVibe,
  onClearVibeError,
  dailyPoll,
  dailyPollError,
  onVoteDailyPoll,
  isNightOwl,
  bstClock,
  rainPlaying,
  onToggleRain,
  inviteWelcomeInstitute,
  onDismissInviteWelcome,
  campusInviteToast,
  onShareCampusInvite,
  onOpenTransparency,
  confessionsCount,
  onOpenConfessions,
  tongActiveCount,
  onOpenTongAdda,
  onOpenToolkit,
  hapticsEnabled,
  onToggleHaptics,
  sponsor = null,
  onOpenLegal,
  passport,
  onSelectPassportAccent,
  wsLatencyMs = null,
  highShieldMode = false,
  onOpenCommandPalette,
  onStartDivisionMatch,
  vibeTags = [],
  onChangeVibeTags,
  onOpenShowdown,
  onOpenNightOwlFm,
}: LandingScreenProps) {
  const s = getUiStrings(lang);
  const activeAccent = getDepartmentAccent(preferences.department);
  const currentChatMode = preferences.chatMode ?? 'adda';

  const toggleInterest = (tag: Interest) => {
    const exists = preferences.interests.includes(tag);
    if (exists) {
      onChangePreferences({
        ...preferences,
        interests: preferences.interests.filter((item) => item !== tag),
      });
      return;
    }
    if (preferences.interests.length >= MAX_INTERESTS) return;
    onChangePreferences({
      ...preferences,
      interests: [...preferences.interests, tag],
    });
  };

  const needsDepartmentHint =
    preferences.matchMode === 'same_department' &&
    preferences.department === 'Any Department';

  const needsInstituteHint =
    preferences.matchMode === 'same_institute' &&
    preferences.institute === ANY_INSTITUTE;

  return (
    <div className="blueprint-surface min-h-[100dvh] flex flex-col bg-stone-50/90 dark:bg-[#0b0e14] text-zinc-900 dark:text-zinc-100">
      {/* Interactive GPU-Composited Blueprint Drafting Grid */}
      <BlueprintDraftingGrid isNightOwl={isNightOwl} />

      {/* Single Ultra-Clean Top Bar (Desktop integrated nav + Live Online Dot + EN/বাং + ⌘K + Discreet Engine Status Popover + Theme) */}
      <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] border-b border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/92 dark:bg-[#12161f]/92 backdrop-blur-md">
        <div className="max-w-5xl mx-auto h-14 px-2.5 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-3">
          {/* Left: Brand */}
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-sm rotate-45 shrink-0 transition-colors duration-300 ${
                isNightOwl ? 'bg-amber-400' : 'bg-emerald-500'
              }`}
              aria-hidden="true"
            />
            <span className="font-display text-sm sm:text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-50 truncate">
              Polytechnic Strangers
            </span>
            {isNightOwl && (
              <span
                data-testid="header-night-owl-pill"
                className="hidden lg:inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-400 whitespace-nowrap shrink-0"
              >
                <Moon className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{s.nightOwlStatus}</span>
              </span>
            )}
          </div>

          {/* Center: Clean Integrated Desktop Navigation (replaces floating dock on >=768px) */}
          <nav
            aria-label={lang === 'bn' ? 'প্রধান নেভিগেশন' : 'Primary navigation'}
            className="hidden md:flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            <button
              type="button"
              onClick={onOpenTongAdda}
              className="px-2.5 py-1.5 rounded-lg hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-200/50 dark:hover:bg-white/[0.05] transition-colors cursor-pointer whitespace-nowrap"
            >
              {lang === 'bn' ? 'টং আড্ডা' : 'Tong'}
            </button>
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById('campus-pulse-map')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              }
              className="px-2.5 py-1.5 rounded-lg hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-200/50 dark:hover:bg-white/[0.05] transition-colors cursor-pointer whitespace-nowrap"
            >
              {lang === 'bn' ? 'পালস রাডার' : 'Radar'}
            </button>
            <button
              type="button"
              onClick={onOpenToolkit}
              className="px-2.5 py-1.5 rounded-lg hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-200/50 dark:hover:bg-white/[0.05] transition-colors cursor-pointer whitespace-nowrap"
            >
              {lang === 'bn' ? 'টুলকিট' : 'Toolkit'}
            </button>
            <button
              type="button"
              onClick={onOpenConfessions}
              className="px-2.5 py-1.5 rounded-lg hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-200/50 dark:hover:bg-white/[0.05] transition-colors cursor-pointer whitespace-nowrap"
            >
              {lang === 'bn' ? 'কনফেশন' : 'Wall'}
            </button>
            {onOpenShowdown && (
              <button
                type="button"
                onClick={onOpenShowdown}
                data-testid="nav-showdown-btn"
                className="px-2.5 py-1.5 rounded-lg hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-500/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                {lang === 'bn' ? 'শোডাউন' : 'Showdown'}
              </button>
            )}
          </nav>

          {/* Right: Live Online Dot + EN/বাং + Night Owl FM + ⌘K + Discreet Engine Status Popover + Theme */}
          <div className="flex items-center gap-0.5 min-[380px]:gap-1 sm:gap-1.5 shrink-0">
            <div
              data-testid="online-now-pill"
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#191e2a] px-2 min-[380px]:px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap shrink-0 tabular-nums"
              aria-live="polite"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isSocketConnected ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
                aria-hidden="true"
              />
              <span>
                {isSocketConnected ? (
                  <>
                    {onlineCount}
                    <span className="hidden min-[380px]:inline">
                      {' '}
                      {s.onlineShort}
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
              data-testid="lang-toggle-btn"
              aria-label={
                lang === 'en' ? 'Switch UI to Bangla' : 'Switch UI to English'
              }
              className="micro-spring min-h-[44px] min-w-[36px] min-[380px]:min-w-[40px] sm:min-h-[36px] sm:min-w-[38px] px-1.5 sm:px-2 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#191e2a] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'en' ? 'বাং' : 'EN'}
            </button>

            {onOpenNightOwlFm && (
              <button
                type="button"
                onClick={onOpenNightOwlFm}
                data-testid="landing-night-owl-fm-btn"
                aria-pressed={rainPlaying}
                aria-label={
                  lang === 'bn'
                    ? 'নাইট আউল এফএম অ্যাম্বিয়েন্ট সাউন্ড মিক্সার খুলুন'
                    : 'Open Night Owl FM Ambient Sound Mixer'
                }
                title={
                  lang === 'bn'
                    ? 'নাইট আউল এফএম (০ কেবি ওয়েব অডিও)'
                    : 'Night Owl FM (0 KB Web Audio Mixer)'
                }
                className={`micro-spring min-h-[44px] min-w-[38px] min-[380px]:min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer shrink-0 ${
                  rainPlaying
                    ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                    : isNightOwl
                      ? 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:border-amber-400/70'
                      : 'border-zinc-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#191e2a] text-zinc-600 dark:text-zinc-300 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300'
                }`}
              >
                <Headphones className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            )}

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
                title={
                  lang === 'bn' ? 'দ্রুত জাম্প (Ctrl+K)' : 'Quick Jump (Ctrl+K)'
                }
                className="micro-spring min-h-[44px] min-w-[38px] min-[380px]:min-w-[40px] sm:min-h-[36px] sm:min-w-0 sm:px-2.5 flex items-center justify-center gap-1 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#191e2a] hover:border-emerald-500/50 text-zinc-700 dark:text-zinc-200 text-xs font-medium cursor-pointer shrink-0"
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

            <div className="hidden min-[380px]:block shrink-0">
              <EngineStatusPopover
                lang={lang}
                connected={isSocketConnected}
                wsLatencyMs={wsLatencyMs}
                highShieldMode={highShieldMode}
                hapticsEnabled={hapticsEnabled}
                onToggleHaptics={onToggleHaptics}
                onOpenCommandPalette={onOpenCommandPalette}
              />
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              data-testid="theme-toggle-btn"
              aria-label={
                theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              className="micro-spring min-h-[44px] min-w-[38px] min-[380px]:min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-xl text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-emerald-500 cursor-pointer shrink-0"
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

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-3.5 sm:px-6 pt-4 sm:pt-7 pb-8 sm:pb-12 space-y-5 sm:space-y-7">

        {/* Smart Campus Invite Welcome Banner (?inst=<slug>) */}
        {inviteWelcomeInstitute && (
          <div
            role="status"
            data-testid="campus-invite-welcome"
            className="animate-bubble-in rounded-2xl border border-teal-300/80 dark:border-teal-800/80 bg-teal-50/90 dark:bg-teal-950/50 backdrop-blur-md px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-xs"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-teal-600/15 dark:bg-teal-400/15 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                <Link2 className="w-4 h-4" aria-hidden="true" />
              </span>
              <p className="text-xs sm:text-sm text-teal-950 dark:text-teal-100 leading-snug">
                {s.inviteWelcomePrefix}{' '}
                <strong className="font-semibold">
                  {inviteWelcomeInstitute}
                </strong>{' '}
                {s.inviteWelcomeSuffix}
              </p>
            </div>
            <button
              type="button"
              data-testid="dismiss-invite-welcome-btn"
              onClick={onDismissInviteWelcome}
              aria-label={s.closeLabel}
              className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-xl text-teal-800 dark:text-teal-200 hover:bg-teal-200/60 dark:hover:bg-teal-900/60 transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Automatic Midnight "Night Owl Lab" Bar (10:00 PM – 3:00 AM BST, UTC+6) */}
        {isNightOwl && (
          <div
            data-testid="night-owl-banner"
            className="animate-bubble-in rounded-2xl border border-amber-300/75 dark:border-amber-400/25 bg-gradient-to-r from-indigo-50/90 via-white/90 to-amber-50/85 dark:from-indigo-950/75 dark:via-zinc-900/85 dark:to-amber-950/45 backdrop-blur-md px-3.5 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xs"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-7 h-7 rounded-xl bg-amber-500/15 dark:bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-sm shrink-0"
                aria-hidden="true"
              >
                🌙
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-amber-100 leading-tight">
                    {s.nightOwlBadge}
                  </p>
                  <span className="font-mono text-[11px] font-medium text-amber-800 dark:text-amber-300/90 tabular-nums">
                    {bstClock}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              data-testid="lofi-rain-toggle-btn"
              aria-pressed={rainPlaying}
              onClick={onOpenNightOwlFm ?? onToggleRain}
              className={`min-h-[44px] sm:min-h-[36px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer ${
                rainPlaying
                  ? 'border-amber-500/70 bg-amber-500/20 dark:bg-amber-400/20 text-amber-950 dark:text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.22)]'
                  : 'border-zinc-300/90 dark:border-indigo-400/30 bg-white/85 dark:bg-zinc-950/60 text-zinc-800 dark:text-indigo-200 hover:border-amber-400/60'
              }`}
            >
              <CloudRain
                className={`w-4 h-4 shrink-0 ${
                  rainPlaying
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-indigo-600 dark:text-indigo-300'
                }`}
                aria-hidden="true"
              />
              <span>
                {rainPlaying
                  ? lang === 'bn'
                    ? 'নাইট আউল FM চালু'
                    : 'Night Owl FM On'
                  : lang === 'bn'
                    ? 'নাইট আউল FM'
                    : 'Night Owl FM'}
              </span>
            </button>
          </div>
        )}

        {incomingInvite && (
          <div
            role="status"
            data-testid="direct-invite-banner"
            className="animate-bubble-in rounded-2xl border border-teal-200 dark:border-teal-800 bg-teal-50/95 dark:bg-teal-950/60 backdrop-blur-md px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs"
          >
            <div className="space-y-0.5 min-w-0">
              <p className="text-sm font-semibold text-teal-900 dark:text-teal-100">
                {friends.find((f) => f.token === incomingInvite.fromToken)
                  ?.nickname ?? 'A friend'}{' '}
                wants to start a private chat
              </p>
              <p className="text-xs text-teal-700 dark:text-teal-300">
                {[incomingInvite.institute, incomingInvite.department]
                  .filter(Boolean)
                  .join(' · ') || 'Mutual friend direct room'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onAcceptInvite(incomingInvite.inviteId)}
                className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer active:scale-[0.98] transition-transform"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={() => onDeclineInvite(incomingInvite.inviteId)}
                className="min-h-[44px] px-3.5 rounded-xl border border-teal-300 dark:border-teal-800 text-teal-900 dark:text-teal-200 text-xs font-medium cursor-pointer"
              >
                Decline
              </button>
            </div>
          </div>
        )}

        {/* High-Focus Studio Hero Card (Borderless Live Pulse Line + Crisp Headline + 5 Quick Campuses + Primary Emerald CTA) */}
        <section
          data-testid="zero-friction-hero"
          aria-label={lang === 'bn' ? 'দ্রুত চ্যাট শুরু' : 'Quick start chat'}
          className="rounded-3xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f] p-5 sm:p-7 lg:p-8"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-9 items-center">
            {/* Left: Muted Live Pulse Line + Sharp Headline + Calm Subtitle + 5 Quick Campus Pills */}
            <div className="lg:col-span-7 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <AmbientActivityTicker
                    items={campusPulse.recentActivity}
                    connected={isSocketConnected}
                    lang={lang}
                    variant="inline"
                  />
                </div>
                <AddaPassportPill
                  passport={passport}
                  lang={lang}
                  onSelectAccent={onSelectPassportAccent}
                />
              </div>

              <h1
                className={`font-display text-2xl sm:text-3xl lg:text-[2.4rem] font-bold tracking-tight text-zinc-900 dark:text-zinc-50 [text-wrap:balance] ${
                  lang === 'bn' ? 'leading-[1.36]' : 'leading-[1.14]'
                }`}
              >
                {s.heroTagline}
              </h1>

              <p className="text-xs sm:text-sm lg:text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-400 max-w-xl">
                {s.heroSubtitle}
              </p>

              {/* Compact 1-Row Quick Campus Selector (5 clean picks + More campuses) */}
              <div className="pt-1">
                <div
                  data-testid="hero-campus-quickpick"
                  role="group"
                  aria-label={lang === 'bn' ? 'ক্যাম্পাস দ্রুত বাছাই' : 'Quick campus selector'}
                  className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
                >
                  {HERO_CAMPUS_QUICK_PICKS.map((pick) => {
                    const selected = preferences.institute === pick.institute;
                    return (
                      <button
                        key={pick.institute}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          onChangePreferences({
                            ...preferences,
                            institute: pick.institute,
                            division: 'any',
                          })
                        }
                        className={`micro-spring min-h-[44px] sm:min-h-[36px] px-3 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selected
                            ? 'border-emerald-500/70 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 font-semibold'
                            : 'border-zinc-200/90 dark:border-white/[0.08] bg-stone-50/90 dark:bg-[#0b0e14] text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/[0.18]'
                        }`}
                      >
                        {lang === 'bn' ? pick.shortBn : pick.shortEn}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      document
                        .getElementById('match-filters')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="micro-spring min-h-[44px] sm:min-h-[36px] px-3 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {lang === 'bn' ? 'আরো ক্যাম্পাস ↓' : 'More campuses ↓'}
                  </button>
                </div>

                {onChangeVibeTags && (
                  <VibeTagPicker
                    selectedTags={vibeTags}
                    onChangeTags={onChangeVibeTags}
                    lang={lang}
                    hapticsEnabled={hapticsEnabled}
                  />
                )}

                {onOpenShowdown && (
                  <div className="pt-1.5">
                    <button
                      type="button"
                      onClick={onOpenShowdown}
                      data-testid="landing-showdown-link"
                      className="inline-flex items-center gap-1.5 min-h-[36px] py-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer group"
                    >
                      <span aria-hidden="true">🏆</span>
                      <span>
                        {lang === 'bn' ? 'আজকের শীর্ষে:' : "Today's Leader:"}{' '}
                        <strong className="font-semibold text-zinc-900 dark:text-zinc-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-300">
                          {campusPulse.showdown?.leaderDept
                            ? lang === 'bn'
                              ? campusPulse.showdown.leaderDept.labelBn
                              : campusPulse.showdown.leaderDept.shortLabel
                            : 'CST'}
                        </strong>
                      </span>
                      <span aria-hidden="true" className="text-zinc-400 dark:text-zinc-600">
                        ·
                      </span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400 group-hover:underline underline-offset-2">
                        {lang === 'bn' ? 'শোডাউন দেখো →' : 'View Showdown →'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Right / Bottom Focal Action Block: Single Unmistakable Primary Start Chat CTA */}
            <div className="lg:col-span-5 space-y-3 lg:border-l lg:border-zinc-200/80 lg:dark:border-white/[0.08] lg:pl-7">
              <label
                htmlFor="hero-rules-agreement"
                className="flex items-start gap-2.5 cursor-pointer select-none"
              >
                <span className="pt-0.5 shrink-0">
                  <input
                    id="hero-rules-agreement"
                    type="checkbox"
                    checked={agreedToRules}
                    onChange={(e) => onChangeAgreed(e.target.checked)}
                    className="w-4 h-4 sm:w-5 sm:h-5 rounded border-zinc-300 dark:border-zinc-700 text-emerald-600 focus:ring-2 focus:ring-emerald-500 accent-emerald-600 cursor-pointer"
                  />
                </span>
                <span className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {s.agreePrefix}{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenRules('rules');
                    }}
                    className="font-semibold text-emerald-700 dark:text-emerald-400 underline underline-offset-2 cursor-pointer"
                  >
                    {s.communityRules}
                  </button>{' '}
                  {s.agreeSuffix}
                </span>
              </label>

              {turnstileSiteKey && (
                <TurnstileWidget
                  siteKey={turnstileSiteKey}
                  theme={theme}
                  resetKey={turnstileResetKey}
                  onToken={onTurnstileToken}
                  onExpire={onTurnstileExpire}
                  onError={onTurnstileError}
                />
              )}

              {queueError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
                >
                  {queueError}
                </p>
              )}

              {preferences.division && preferences.division !== 'any' && (
                <div
                  data-testid="active-division-filter-banner"
                  className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-50/85 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-400/35 dark:bg-emerald-950/40 dark:text-emerald-200"
                >
                  <span className="inline-flex min-w-0 items-center gap-2 font-semibold">
                    <Compass
                      className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {lang === 'bn'
                        ? `আঞ্চলিক ফিল্টার: ${getDivisionMeta(preferences.division).nameBn} বিভাগ`
                        : `Regional filter: ${getDivisionMeta(preferences.division).nameEn} Division`}
                    </span>
                  </span>
                  <button
                    type="button"
                    data-testid="clear-division-filter-btn"
                    onClick={() =>
                      onChangePreferences({
                        ...preferences,
                        division: 'any',
                      })
                    }
                    aria-label={
                      lang === 'bn'
                        ? 'বিভাগ ফিল্টার সরাও'
                        : 'Clear regional division filter'
                    }
                    className="inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center rounded-lg text-emerald-800 transition-colors hover:bg-emerald-200/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={
                  !agreedToRules || (Boolean(turnstileSiteKey) && !turnstileToken)
                }
                onClick={onStartChatting}
                data-testid="start-chatting-btn"
                className={`w-full min-h-[50px] px-5 py-3 rounded-2xl text-sm sm:text-base font-semibold flex items-center justify-center gap-2 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 ${
                  agreedToRules && (!turnstileSiteKey || Boolean(turnstileToken))
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm active:scale-[0.99] cursor-pointer'
                    : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 cursor-not-allowed'
                }`}
              >
                <span>{s.startChatting}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                <span className="truncate">
                  {preferences.institute !== ANY_INSTITUTE
                    ? preferences.institute
                    : lang === 'bn'
                      ? 'কোনো লগইন নেই · E2E সুরক্ষিত'
                      : 'Zero signup · E2E encrypted'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    document
                      .getElementById('match-filters')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="font-medium text-zinc-700 dark:text-zinc-300 hover:text-emerald-700 dark:hover:text-emerald-400 underline-offset-2 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lang === 'bn' ? 'ফিল্টার ও ডিপার্টমেন্ট ↓' : 'Filters & Dept ↓'}
                </button>
              </div>
            </div>
          </div>

          {/* Calm Low-Noise Secondary Mode Links (zero crowded badge stacks) */}
          <div className="mt-5 pt-3.5 border-t border-zinc-200/75 dark:border-white/[0.07] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
            <button
              type="button"
              onClick={() => {
                onChangePreferences({ ...preferences, chatMode: 'study' });
                document
                  .getElementById('match-filters')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="min-h-[36px] inline-flex items-center gap-1.5 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
            >
              <GraduationCap className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
              <span>{lang === 'bn' ? 'স্টাডি / DUET' : 'Study / DUET'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenTongAdda}
              className="min-h-[36px] inline-flex items-center gap-1.5 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
            >
              <Coffee className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
              <span>{lang === 'bn' ? 'টং আড্ডা' : 'Tong Adda'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById('campus-pulse-map')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              }
              className="min-h-[36px] inline-flex items-center gap-1.5 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
              <span>{lang === 'bn' ? 'ক্যাম্পাস পালস রাডার' : 'Campus Pulse Radar'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenConfessions}
              className="min-h-[36px] inline-flex items-center gap-1.5 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
            >
              <span>{lang === 'bn' ? 'কনফেশন ওয়াল' : 'Confessions'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenToolkit}
              className="min-h-[36px] inline-flex items-center gap-1.5 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
            >
              <span>{lang === 'bn' ? 'BTEB টুলকিট' : 'BTEB Toolkit'}</span>
            </button>
          </div>
        </section>

        {/* Live Ephemeral Campus Vibe Ticker */}
        <CampusVibeTicker
          vibes={vibes}
          vibeError={vibeError}
          cooldownUntil={vibeCooldownUntil}
          connected={isSocketConnected}
          lang={lang}
          onPostVibe={onPostVibe}
          onClearError={onClearVibeError}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column: Live Campus Pulse, Championship, 8-Division Map & Daily Poll */}
          <section className="lg:col-span-5 space-y-5">
            {/* Live Campus Pulse Bar (Server-Authoritative, Zero Identity Leakage) */}
            <div
              data-testid="live-campus-pulse"
              aria-live="polite"
              className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#12161f] px-4 py-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-200">
                  <Activity
                    className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{s.campusPulseTitle}</span>
                </span>
                <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {isSocketConnected
                    ? `${campusPulse.totalActive} ${s.activeCountSuffix}`
                    : s.syncing}
                </span>
              </div>

              <div className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-snug flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                  {s.activeNowLabel}
                </span>
                {campusPulse.topDepartments.length > 0 ? (
                  campusPulse.topDepartments.map((item, idx) => {
                    const accent = getDepartmentAccent(item.department);
                    return (
                      <span
                        key={item.department}
                        className="inline-flex items-center gap-1.5 font-medium text-zinc-900 dark:text-zinc-100"
                      >
                        {idx > 0 && (
                          <span
                            className="text-zinc-300 dark:text-zinc-700 select-none"
                            aria-hidden="true"
                          >
                            ·
                          </span>
                        )}
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${accent.swatchClass}`}
                          aria-hidden="true"
                        />
                        <span>{getShortDepartmentName(item.department)}</span>
                      </span>
                    );
                  })
                ) : (
                  <span className="font-medium text-zinc-800 dark:text-zinc-200">
                    {s.allCampuses}
                  </span>
                )}
              </div>
            </div>

            {/* Live Daily / Weekly "Campus Championship" & Department Battle */}
            <CampusChampionshipCard
              campusPulse={campusPulse}
              selectedInstitute={preferences.institute}
              lang={lang}
              rallyToast={campusInviteToast}
              onSelectInstitute={(institute) =>
                onChangePreferences({
                  ...preferences,
                  institute,
                })
              }
              onRallyCampus={(inst) => onShareCampusInvite(inst)}
            />

            {/* Lazy-Loaded Pure Inline SVG Bangladesh 8-Division Pulse Map */}
            <div id="campus-pulse-map" className="scroll-mt-20">
              <Suspense
                fallback={
                  <BlueprintLazyFallback
                    variant="inline"
                    label={
                      lang === 'bn'
                        ? 'বাংলাদেশ পালস ম্যাপ লোড হচ্ছে…'
                        : 'Loading Bangladesh Pulse Map…'
                    }
                  />
                }
              >
                <LazyBangladeshPulseMap
                  lang={lang}
                  divisionPulse={campusPulse.divisionPulse}
                  activeDivisionFilter={preferences.division ?? 'any'}
                  onSelectDivisionMatch={(division: BangladeshDivisionId) => {
                    onChangePreferences(
                      buildDivisionQuickMatchPreferences(preferences, division),
                    );
                  }}
                  onStartDivisionMatch={onStartDivisionMatch}
                  onClearDivisionFilter={() => {
                    onChangePreferences(
                      buildDivisionQuickMatchPreferences(preferences, 'any'),
                    );
                  }}
                />
              </Suspense>
            </div>

            {/* Daily National Polytechnic Poll (Rotates daily at 00:00 BD Time UTC+6) */}
            <div id="daily-poll-card" className="scroll-mt-20">
              <DailyPollCard
                poll={dailyPoll}
                connected={isSocketConnected}
                lang={lang}
                pollError={dailyPollError}
                onVote={onVoteDailyPoll}
              />
            </div>

            {/* Quick Access: Your Friends & Saved Chats */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenFriends}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/85 dark:bg-zinc-900/85 backdrop-blur-sm border border-zinc-200/90 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-sm font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-2 transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap tabular-nums"
              >
                <Users
                  className="w-4 h-4 text-teal-700 dark:text-teal-400"
                  aria-hidden="true"
                />
                <span>{s.yourFriends}</span>
                {friends.length > 0 && (
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    (
                    {onlineFriendsCount > 0
                      ? `${onlineFriendsCount} online`
                      : friends.length}
                    )
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onOpenSavedChats}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/85 dark:bg-zinc-900/85 backdrop-blur-sm border border-zinc-200/90 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-sm font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-2 transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap tabular-nums"
              >
                <Bookmark
                  className="w-4 h-4 text-teal-700 dark:text-teal-400"
                  aria-hidden="true"
                />
                <span>{s.savedChats}</span>
                {savedChatsCount > 0 && (
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    ({savedChatsCount})
                  </span>
                )}
              </button>

              <PWAInstallButton lang={lang} />
            </div>

            {/* Editorial Highlights on Desktop */}
            <div className="hidden lg:block pt-5 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Zero Accounts, Zero Server Logs
                </h2>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  No email, phone number, or college roll needed. Active chats
                  vanish cleanly when either student leaves.
                </p>
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Built for Campus Adda &amp; Mini-Games
                </h2>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Drop synchronized Polytechnic icebreakers, play live
                  Tic-Tac-Toe or Tech Quiz Duels, and unlock double-blind campus
                  reveals only when both say yes.
                </p>
              </div>
            </div>
          </section>

          {/* Right Column: Studio Matching Preferences & Deep Filters */}
          <section
            id="match-filters"
            aria-label="Matching preferences"
            className="lg:col-span-7 scroll-mt-16 bg-white/95 dark:bg-[#12161f] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-4 sm:p-6 shadow-[0_12px_36px_-20px_rgba(15,23,42,0.14)] dark:shadow-none space-y-4"
          >
            {/* Active Department Session Accent Header */}
            <div className="flex items-center justify-between gap-3 px-1">
              <div>
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {s.sessionBlueprint}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {s.sessionBlueprintSub}
                </p>
              </div>
              <span
                data-testid="department-accent-indicator"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold transition-colors duration-200 ${activeAccent.softBg} ${activeAccent.softBorder} ${activeAccent.accentText}`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${activeAccent.swatchClass}`}
                  aria-hidden="true"
                />
                <span>{activeAccent.shortLabel}</span>
              </span>
            </div>

            {/* Bento Cell 0: Adda Mode vs. Study / DUET / Career Mode */}
            <div className="rounded-2xl border border-zinc-200/75 dark:border-white/[0.07] bg-stone-50/75 dark:bg-[#0b0e14]/70 p-3.5 sm:p-4 space-y-2.5">
              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {s.chatModeLabel}
                </legend>
                <div
                  data-testid="chat-mode-toggle"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                  role="group"
                  aria-label={s.chatModeLabel}
                >
                  <button
                    type="button"
                    data-testid="mode-adda-btn"
                    aria-pressed={currentChatMode === 'adda'}
                    onClick={() =>
                      onChangePreferences({ ...preferences, chatMode: 'adda' })
                    }
                    className={`min-h-[56px] px-3.5 py-2.5 rounded-xl border text-left flex items-start gap-2.5 transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer ${
                      currentChatMode === 'adda'
                        ? 'bg-white dark:bg-zinc-900 border-teal-500/70 shadow-xs'
                        : 'bg-white/50 dark:bg-zinc-900/40 border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        currentChatMode === 'adda'
                          ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                          : 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      <Coffee className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-50 leading-tight">
                        {s.addaModeTitle}
                      </span>
                      <span className="block text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                        {s.addaModeSub}
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="mode-study-btn"
                    aria-pressed={currentChatMode === 'study'}
                    onClick={() =>
                      onChangePreferences({ ...preferences, chatMode: 'study' })
                    }
                    className={`min-h-[56px] px-3.5 py-2.5 rounded-xl border text-left flex items-start gap-2.5 transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer ${
                      currentChatMode === 'study'
                        ? 'bg-white dark:bg-zinc-900 border-emerald-500/75 shadow-xs'
                        : 'bg-white/50 dark:bg-zinc-900/40 border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        currentChatMode === 'study'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      <GraduationCap className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-50 leading-tight">
                        {s.studyModeTitle}
                      </span>
                      <span className="block text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                        {s.studyModeSub}
                      </span>
                    </span>
                  </button>
                </div>
              </fieldset>
            </div>

            {/* Bento Cell 1: Match Mode */}
            <div className="rounded-2xl border border-zinc-200/75 dark:border-zinc-800/80 bg-stone-50/75 dark:bg-zinc-950/60 p-3.5 sm:p-4 space-y-2.5">
              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {s.matchMode}
                </legend>
                <div
                  className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 rounded-xl bg-stone-200/60 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800"
                  role="group"
                  aria-label={s.matchMode}
                >
                  <button
                    type="button"
                    aria-pressed={preferences.matchMode === 'any'}
                    onClick={() =>
                      onChangePreferences({ ...preferences, matchMode: 'any' })
                    }
                    className={`min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-transform active:scale-[0.98] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer ${
                      preferences.matchMode === 'any'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {s.anyPolytechnic}
                  </button>
                  <button
                    type="button"
                    aria-pressed={preferences.matchMode === 'same_department'}
                    onClick={() =>
                      onChangePreferences({
                        ...preferences,
                        matchMode: 'same_department',
                      })
                    }
                    className={`min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-transform active:scale-[0.98] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer ${
                      preferences.matchMode === 'same_department'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {s.sameDepartment}
                  </button>
                  <button
                    type="button"
                    aria-pressed={preferences.matchMode === 'same_institute'}
                    onClick={() =>
                      onChangePreferences({
                        ...preferences,
                        matchMode: 'same_institute',
                      })
                    }
                    className={`min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-transform active:scale-[0.98] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer ${
                      preferences.matchMode === 'same_institute'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {s.sameInstitute}
                  </button>
                </div>
              </fieldset>
            </div>

            {/* Bento Cell 2: Campus & Academic Filters */}
            <div className="rounded-2xl border border-zinc-200/75 dark:border-zinc-800/80 bg-stone-50/75 dark:bg-zinc-950/60 p-3.5 sm:p-4 space-y-4">
              <InstituteSelector
                value={preferences.institute}
                onChange={(institute) =>
                  onChangePreferences({ ...preferences, institute })
                }
                lang={lang}
                helperText={
                  needsInstituteHint
                    ? 'Pick your institute to prioritize same-campus peers (falls back to anyone after 5s).'
                    : null
                }
              />

              {/* Smart Campus Invite Share Row (visible once an institute is picked) */}
              {preferences.institute !== ANY_INSTITUTE && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <button
                    type="button"
                    data-testid="invite-campus-btn"
                    onClick={() => onShareCampusInvite()}
                    className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-xl border border-teal-500/40 bg-teal-500/10 hover:bg-teal-500/15 dark:bg-teal-500/10 dark:hover:bg-teal-500/20 text-teal-800 dark:text-teal-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{s.inviteCampus}</span>
                  </button>

                  {campusInviteToast && (
                    <span
                      role="status"
                      data-testid="campus-invite-toast"
                      className="animate-bubble-in text-xs font-medium text-emerald-700 dark:text-emerald-300"
                    >
                      ✓ {campusInviteToast}
                    </span>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Department Dropdown */}
                <div className="space-y-2">
                    <label
                    htmlFor="department-select"
                    className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100"
                  >
                    {s.department}{' '}
                    <span className="font-normal text-zinc-500 dark:text-zinc-400">
                      {s.optional}
                    </span>
                  </label>
                  <div className="relative">
                    <select
                      id="department-select"
                      value={preferences.department}
                      onChange={(e) =>
                        onChangePreferences({
                          ...preferences,
                          department: e.target.value as Department,
                        })
                      }
                      className="w-full min-h-[44px] appearance-none pl-3.5 pr-10 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-teal-600 dark:focus:border-teal-500 focus:ring-2 focus:ring-teal-600/20 transition-colors cursor-pointer"
                    >
                      {DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 dark:text-zinc-400"
                      aria-hidden="true"
                    />
                  </div>
                  {needsDepartmentHint && (
                    <p className="text-xs text-teal-700 dark:text-teal-400">
                      Select a specific department to match strictly with
                      same-department peers.
                    </p>
                  )}
                </div>

                {/* Shift Selector */}
                <fieldset className="space-y-2">
                  <legend className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {s.shift}{' '}
                    <span className="font-normal text-zinc-500 dark:text-zinc-400">
                      {s.optional}
                    </span>
                  </legend>
                  <div
                    className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-200/60 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800"
                    role="group"
                    aria-label={s.shift}
                  >
                    {SHIFTS.map((shiftOption: Shift) => {
                      const active = preferences.shift === shiftOption;
                      return (
                        <button
                          key={shiftOption}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            onChangePreferences({
                              ...preferences,
                              shift: shiftOption,
                            })
                          }
                          className={`min-h-[44px] sm:min-h-[38px] px-2 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all active:scale-[0.98] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer ${
                            active
                              ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                          }`}
                        >
                          {shiftOption}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              </div>
            </div>

            {/* Bento Cell 3: Interest Tags */}
            <div className="rounded-2xl border border-zinc-200/75 dark:border-zinc-800/80 bg-stone-50/75 dark:bg-zinc-950/60 p-3.5 sm:p-4 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {s.interests}{' '}
                  <span className="font-normal text-zinc-500 dark:text-zinc-400">
                    {s.pickUpTo5}
                  </span>
                </span>
                <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {preferences.interests.length}/{MAX_INTERESTS}
                </span>
              </div>

              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="Interest tags"
              >
                {INTERESTS.map((tag) => {
                  const selected = preferences.interests.includes(tag);
                  const reachedLimit =
                    !selected && preferences.interests.length >= MAX_INTERESTS;
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={selected}
                      disabled={reachedLimit}
                      onClick={() => toggleInterest(tag)}
                      className={`min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium border transition-all active:scale-[0.97] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-600 ${
                        selected
                          ? `${activeAccent.solidBg} border-transparent text-white shadow-xs cursor-pointer`
                          : reachedLimit
                            ? 'bg-white/50 dark:bg-zinc-900/50 border-zinc-200/70 dark:border-zinc-800/70 text-zinc-400 dark:text-zinc-600 cursor-not-allowed'
                            : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600 cursor-pointer'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 18+ Agreement & Primary CTA */}
            <div className="pt-1 space-y-4">
              <label
                htmlFor="rules-agreement"
                className="flex items-start gap-3 cursor-pointer select-none group px-1"
              >
                <span className="pt-0.5 shrink-0">
                  <input
                    id="rules-agreement"
                    type="checkbox"
                    checked={agreedToRules}
                    onChange={(e) => onChangeAgreed(e.target.checked)}
                    className="w-5 h-5 rounded border-zinc-300 dark:border-zinc-700 text-teal-700 focus:ring-2 focus:ring-teal-600 focus:ring-offset-2 dark:focus:ring-offset-zinc-900 accent-teal-700 cursor-pointer"
                  />
                </span>
                <span className="text-xs sm:text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                  {s.agreePrefix}{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenRules('rules');
                    }}
                    className="font-semibold text-teal-700 dark:text-teal-400 underline underline-offset-2 hover:text-teal-800 dark:hover:text-teal-300 cursor-pointer"
                  >
                    {s.communityRules}
                  </button>{' '}
                  {s.agreeSuffix}
                </span>
              </label>

              <button
                type="button"
                disabled={
                  !agreedToRules || (Boolean(turnstileSiteKey) && !turnstileToken)
                }
                onClick={onStartChatting}
                data-testid="filters-start-chatting-btn"
                className={`w-full min-h-[50px] px-6 py-3 rounded-2xl text-sm sm:text-base font-semibold flex items-center justify-center gap-2 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                  agreedToRules && (!turnstileSiteKey || Boolean(turnstileToken))
                    ? `${activeAccent.solidBg} ${activeAccent.solidBgHover} text-white shadow-sm active:scale-[0.99] cursor-pointer`
                    : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 cursor-not-allowed'
                }`}
              >
                <span>{s.startChatting}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              {/* Secondary Entry Points: 4-Seat Tong Adda & 24h Campus Confessions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onOpenTongAdda}
                  data-testid="open-tong-adda-btn"
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl border border-amber-300/80 dark:border-amber-500/35 bg-amber-50/75 dark:bg-amber-950/30 hover:border-amber-500/70 dark:hover:border-amber-400/60 text-zinc-900 dark:text-amber-100 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-transform active:scale-[0.99] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Coffee
                      className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">{s.tongEntryBtn}</span>
                  </span>
                  <span
                    data-testid="landing-tong-count"
                    className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-300 tabular-nums shrink-0"
                  >
                    {tongActiveCount > 0 ? `${tongActiveCount}` : s.tongEntrySub}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenConfessions}
                  data-testid="open-confessions-btn"
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-stone-50/85 dark:bg-zinc-950/75 hover:border-teal-500/60 dark:hover:border-teal-500/50 text-zinc-800 dark:text-zinc-200 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-transform active:scale-[0.99] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <FileText
                      className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">{s.confessionsEntryBtn}</span>
                  </span>
                  <span
                    data-testid="landing-confessions-count"
                    className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 tabular-nums shrink-0"
                  >
                    {confessionsCount > 0 ? `${confessionsCount}` : '24h'}
                  </span>
                </button>
              </div>

              {/* Direct Entry Point: 100% Client-Side Offline BTEB Student Toolkit */}
              <button
                type="button"
                onClick={onOpenToolkit}
                data-testid="open-bteb-toolkit-btn"
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl border border-indigo-300/75 dark:border-indigo-500/35 bg-indigo-50/70 dark:bg-indigo-950/30 hover:border-indigo-500/70 dark:hover:border-indigo-400/60 text-zinc-900 dark:text-indigo-100 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-transform active:scale-[0.99] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <GraduationCap
                    className="w-4 h-4 text-indigo-700 dark:text-indigo-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">{s.toolkitEntryBtn}</span>
                </span>
                <span className="font-mono text-xs font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">
                  {s.toolkitEntrySub}
                </span>
              </button>
            </div>
          </section>
        </div>
      </main>

      {/* Quiet Minimal Footer (bottom-padded cleanly above Mobile Bottom Nav; crisp on Desktop) */}
      <footer className="pt-4 pb-24 md:pb-6 px-4 sm:px-6 border-t border-zinc-200/70 dark:border-zinc-800/70 bg-stone-50/70 dark:bg-zinc-950/70 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span>Polytechnic Strangers · polytechnicstrangers.bd</span>
            <SponsorFooterStrip lang={lang} />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button
              type="button"
              data-testid="safety-transparency-btn"
              onClick={onOpenTransparency}
              className="min-h-[44px] sm:min-h-[36px] px-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{s.safetyTransparencyBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenRules('rules')}
              className="min-h-[44px] sm:min-h-[36px] inline-flex items-center hover:text-zinc-900 dark:hover:text-zinc-200 underline-offset-2 hover:underline cursor-pointer"
            >
              {s.communityRules}
            </button>
            <button
              type="button"
              onClick={() => onOpenRules('privacy')}
              className="min-h-[44px] sm:min-h-[36px] inline-flex items-center hover:text-zinc-900 dark:hover:text-zinc-200 underline-offset-2 hover:underline cursor-pointer"
            >
              {s.privacyZeroHistory}
            </button>
            <button
              type="button"
              onClick={onOpenHelp}
              className="min-h-[44px] sm:min-h-[36px] inline-flex items-center font-medium text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-2 cursor-pointer"
            >
              {s.needHelp}
            </button>
            <span
              className="hidden sm:inline text-zinc-300 dark:text-zinc-700"
              aria-hidden="true"
            >
              |
            </span>
            <nav
              aria-label={lang === 'bn' ? 'আইনি লিংক' : 'Legal links'}
              className="flex flex-wrap items-center gap-x-3.5 gap-y-1"
            >
              {LEGAL_PAGE_SLUGS.map((slug) => {
                const meta = LEGAL_PAGE_META[slug];
                return (
                  <a
                    key={slug}
                    href={meta.path}
                    data-testid={`footer-link-${slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenLegal(slug);
                    }}
                    className="min-h-[44px] sm:min-h-[36px] inline-flex items-center hover:text-zinc-900 dark:hover:text-zinc-200 underline-offset-2 hover:underline"
                  >
                    {lang === 'bn' ? meta.titleBn : meta.titleEn}
                  </a>
                );
              })}
            </nav>
          </div>
        </div>
      </footer>

      {onOpenCommandPalette && (
        <BlueprintFloatingDock
          lang={lang}
          isNightOwl={isNightOwl}
          onStartAdda={() => {
            if (agreedToRules && (!turnstileSiteKey || turnstileToken)) {
              onStartChatting();
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          onOpenTong={onOpenTongAdda}
          onOpenToolkit={onOpenToolkit}
          onOpenConfessions={onOpenConfessions}
          onOpenCommandPalette={onOpenCommandPalette}
          onHapticTap={() => triggerHaptic('tap', hapticsEnabled)}
        />
      )}
    </div>
  );
}
