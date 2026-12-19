import {
  Activity,
  ArrowRight,
  Bookmark,
  ChevronDown,
  Moon,
  Sun,
  Users,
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
import type { ThemeMode } from '../hooks/useTheme';
import { InstituteSelector } from './InstituteSelector';
import { TurnstileWidget } from './TurnstileWidget';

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
}: LandingScreenProps) {
  const activeAccent = getDepartmentAccent(preferences.department);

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
    <div className="blueprint-surface min-h-[100dvh] flex flex-col bg-stone-50/90 dark:bg-zinc-950/95 text-zinc-900 dark:text-zinc-100 transition-colors">
      {/* Animated Architectural / Engineering Blueprint Dot-Grid Layer */}
      <div className="blueprint-grid-layer" aria-hidden="true" />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] border-b border-zinc-200/80 dark:border-zinc-800/80 bg-stone-50/85 dark:bg-zinc-950/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto h-14 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-sm rotate-45 shrink-0 transition-colors duration-300 ${activeAccent.swatchClass}`}
              aria-hidden="true"
            />
            <span className="font-display text-sm sm:text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50 truncate">
              Polytechnic Strangers
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Live "Online Now" status pill backed by real WebSocket count */}
            <div
              data-testid="online-now-pill"
              className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-zinc-200/90 dark:border-zinc-800 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-sm px-2.5 sm:px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap shrink-0 tabular-nums"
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
                    {onlineCount} Online
                    <span className="hidden min-[380px]:inline"> Now</span>
                  </>
                ) : (
                  'Connecting…'
                )}
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer"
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

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 lg:py-12 space-y-6">
        {incomingInvite && (
          <div
            role="status"
            data-testid="direct-invite-banner"
            className="animate-bubble-in rounded-2xl border border-teal-200 dark:border-teal-800 bg-teal-50/95 dark:bg-teal-950/60 backdrop-blur-md px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs"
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
                className="min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer active:scale-[0.98] transition-transform"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={() => onDeclineInvite(incomingInvite.inviteId)}
                className="min-h-[40px] px-3 rounded-xl border border-teal-300 dark:border-teal-800 text-teal-900 dark:text-teal-200 text-xs font-medium cursor-pointer"
              >
                Decline
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-start">
          {/* Left Column: Hero, Live Campus Pulse & Quick Actions */}
          <section className="lg:col-span-5 lg:pt-3 space-y-6">
            <div className="space-y-3.5">
              <p className="font-mono text-xs font-medium tracking-tight text-teal-700 dark:text-teal-400">
                polytechnicstrangers.bd · BTEB Student Network
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 leading-[1.14] [text-wrap:balance]">
                Talk to a random Polytechnic student — No signup, zero history.
              </h1>
              <p className="text-sm sm:text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
                Instant 1-on-1 text adda with Diploma Engineering peers across
                50+ institutes in Bangladesh. Chat freely in English, Banglish,
                or বাংলা — everything vanishes the moment you leave.
              </p>
            </div>

            {/* Live Campus Pulse Bar (Server-Authoritative, Zero Identity Leakage) */}
            <div
              data-testid="live-campus-pulse"
              aria-live="polite"
              className="rounded-2xl border border-zinc-200/90 dark:border-zinc-800/90 bg-white/80 dark:bg-zinc-900/75 backdrop-blur-md px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-200">
                  <Activity
                    className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Live Campus Pulse</span>
                </span>
                <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {isSocketConnected
                    ? `${campusPulse.totalActive} active`
                    : 'syncing'}
                </span>
              </div>

              <div className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-snug flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                  Active Now:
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
                    All Polytechnic Campuses
                  </span>
                )}
              </div>
            </div>

            {/* Quick Access: Your Friends & Saved Chats */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenFriends}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/85 dark:bg-zinc-900/85 backdrop-blur-sm border border-zinc-200/90 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-sm font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-2 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap tabular-nums"
              >
                <Users
                  className="w-4 h-4 text-teal-700 dark:text-teal-400"
                  aria-hidden="true"
                />
                <span>Your Friends</span>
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
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/85 dark:bg-zinc-900/85 backdrop-blur-sm border border-zinc-200/90 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-sm font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-2 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap tabular-nums"
              >
                <Bookmark
                  className="w-4 h-4 text-teal-700 dark:text-teal-400"
                  aria-hidden="true"
                />
                <span>Saved Chats</span>
                {savedChatsCount > 0 && (
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    ({savedChatsCount})
                  </span>
                )}
              </button>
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

          {/* Right Column: Bento-Style Glassmorphic Matching Preferences & 18+ Gate */}
          <section
            aria-label="Matching preferences"
            className="lg:col-span-7 bg-white/85 dark:bg-zinc-900/80 backdrop-blur-md border border-zinc-200/90 dark:border-zinc-800/90 rounded-3xl p-4 sm:p-6 shadow-[0_12px_36px_-20px_rgba(15,23,42,0.18)] dark:shadow-[0_16px_42px_-20px_rgba(0,0,0,0.65)] space-y-4"
          >
            {/* Active Department Session Accent Header */}
            <div className="flex items-center justify-between gap-3 px-1">
              <div>
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Session Blueprint
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Tune your match filters or jump straight in
                </p>
              </div>
              <span
                data-testid="department-accent-indicator"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold transition-colors duration-300 ${activeAccent.softBg} ${activeAccent.softBorder} ${activeAccent.accentText}`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${activeAccent.swatchClass}`}
                  aria-hidden="true"
                />
                <span>{activeAccent.shortLabel}</span>
              </span>
            </div>

            {/* Bento Cell 1: Match Mode */}
            <div className="rounded-2xl border border-zinc-200/75 dark:border-zinc-800/80 bg-stone-50/75 dark:bg-zinc-950/60 p-3.5 sm:p-4 space-y-2.5">
              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Match Mode
                </legend>
                <div
                  className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 rounded-xl bg-stone-200/60 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800"
                  role="group"
                  aria-label="Match Mode"
                >
                  <button
                    type="button"
                    aria-pressed={preferences.matchMode === 'any'}
                    onClick={() =>
                      onChangePreferences({ ...preferences, matchMode: 'any' })
                    }
                    className={`min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all active:scale-[0.98] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer ${
                      preferences.matchMode === 'any'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    Any Polytechnic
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
                    className={`min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all active:scale-[0.98] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer ${
                      preferences.matchMode === 'same_department'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    Same Department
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
                    className={`min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all active:scale-[0.98] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer ${
                      preferences.matchMode === 'same_institute'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    Same Institute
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
                helperText={
                  needsInstituteHint
                    ? 'Pick your institute to prioritize same-campus peers (falls back to anyone after 5s).'
                    : null
                }
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Department Dropdown */}
                <div className="space-y-2">
                  <label
                    htmlFor="department-select"
                    className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100"
                  >
                    Department{' '}
                    <span className="font-normal text-zinc-500 dark:text-zinc-400">
                      (Optional)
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
                    Shift{' '}
                    <span className="font-normal text-zinc-500 dark:text-zinc-400">
                      (Optional)
                    </span>
                  </legend>
                  <div
                    className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-200/60 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800"
                    role="group"
                    aria-label="Shift"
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
                  Interests{' '}
                  <span className="font-normal text-zinc-500 dark:text-zinc-400">
                    (Pick up to {MAX_INTERESTS})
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
                  I am 18 or older and agree to the{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenRules('rules');
                    }}
                    className="font-semibold text-teal-700 dark:text-teal-400 underline underline-offset-2 hover:text-teal-800 dark:hover:text-teal-300 cursor-pointer"
                  >
                    Community Rules
                  </button>{' '}
                  (Be respectful, no sexual content, no phone
                  numbers/links/spam, no bots).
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
                  className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
                >
                  {queueError}
                </p>
              )}

              <button
                type="button"
                disabled={
                  !agreedToRules || (Boolean(turnstileSiteKey) && !turnstileToken)
                }
                onClick={onStartChatting}
                className={`w-full min-h-[50px] px-6 py-3 rounded-2xl text-sm sm:text-base font-semibold flex items-center justify-center gap-2 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                  agreedToRules && (!turnstileSiteKey || Boolean(turnstileToken))
                    ? `${activeAccent.solidBg} ${activeAccent.solidBgHover} text-white shadow-sm active:scale-[0.99] cursor-pointer`
                    : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 cursor-not-allowed'
                }`}
              >
                <span>Start Chatting</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      </main>

      {/* Quiet Minimal Footer */}
      <footer className="pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] px-4 sm:px-6 border-t border-zinc-200/70 dark:border-zinc-800/70 bg-stone-50/70 dark:bg-zinc-950/70 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
          <span>Polytechnic Strangers · polytechnicstrangers.bd</span>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onOpenRules('rules')}
              className="hover:text-zinc-900 dark:hover:text-zinc-200 underline-offset-2 hover:underline cursor-pointer"
            >
              Community Rules
            </button>
            <button
              type="button"
              onClick={() => onOpenRules('privacy')}
              className="hover:text-zinc-900 dark:hover:text-zinc-200 underline-offset-2 hover:underline cursor-pointer"
            >
              Privacy (Zero History)
            </button>
            <button
              type="button"
              onClick={onOpenHelp}
              className="font-medium text-teal-700 dark:text-teal-400 hover:underline underline-offset-2 cursor-pointer"
            >
              Need Help?
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
