import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Coffee,
  Eye,
  MoreVertical,
  Moon,
  RefreshCw,
  Send,
  ShieldAlert,
  Sun,
  UserX,
  WifiOff,
  X,
} from 'lucide-react';
import {
  MAX_MESSAGE_LENGTH,
  type SafetyWarningPayload,
} from '../shared/constants';
import {
  TONG_SEAT_STYLES,
  TONG_TOPICS,
  TONG_VOTE_KICK_THRESHOLD,
  computeTongMessageGroupPosition,
  getTongTopicMeta,
  type TongChatMessage,
  type TongMessageGroupPosition,
  type TongSeatNumber,
  type TongSeatSnapshot,
  type TongTableSnapshot,
  type TongTopicId,
} from '../shared/tongAdda';
import { formatCountdown } from '../shared/validation';
import { getUiStrings, type UiLanguage } from '../shared/i18n';
import type { ThemeMode } from '../hooks/useTheme';
import type {
  ReactionBurstEmoji,
  ReactionBurstParticle,
} from '../shared/reactionBursts';
import {
  ReactionBurstBar,
  ReactionBurstOverlay,
} from './ReactionBurstOverlay';

interface TongAddaScreenProps {
  table: TongTableSnapshot;
  messages: TongChatMessage[];
  typingSeats: TongSeatNumber[];
  isSocketConnected: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  lang: UiLanguage;
  onToggleLang: () => void;
  tongError: string | null;
  onDismissError: () => void;
  safetyWarning: SafetyWarningPayload | null;
  onDismissSafetyWarning: () => void;
  cooldownUntil: number | null;
  onSendMessage: (text: string) => void;
  onTypingChange: (isTyping: boolean) => void;
  onSwitchTable: (topic?: TongTopicId) => void;
  onVoteKick: (targetSeat: TongSeatNumber) => void;
  onLeaveToHome: () => void;
  burstParticles: readonly ReactionBurstParticle[];
  onSendReactionBurst: (emoji: ReactionBurstEmoji) => void;
}

function formatMsgTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function getBubbleRadius(
  isYou: boolean,
  pos: TongMessageGroupPosition,
): string {
  if (pos === 'single') {
    return isYou
      ? 'rounded-2xl rounded-br-md'
      : 'rounded-2xl rounded-bl-md';
  }
  if (pos === 'first') {
    return isYou
      ? 'rounded-2xl rounded-br-md'
      : 'rounded-2xl rounded-bl-md';
  }
  if (pos === 'middle') {
    return isYou
      ? 'rounded-2xl rounded-r-md'
      : 'rounded-2xl rounded-l-md';
  }
  return isYou
    ? 'rounded-2xl rounded-tr-md'
    : 'rounded-2xl rounded-tl-md';
}

export function TongAddaScreen({
  table,
  messages,
  typingSeats,
  isSocketConnected,
  theme,
  onToggleTheme,
  lang,
  onToggleLang,
  tongError,
  onDismissError,
  safetyWarning,
  onDismissSafetyWarning,
  cooldownUntil,
  onSendMessage,
  onTypingChange,
  onSwitchTable,
  onVoteKick,
  onLeaveToHome,
  burstParticles,
  onSendReactionBurst,
}: TongAddaScreenProps) {
  const s = getUiStrings(lang);
  const topicMeta = getTongTopicMeta(table.topic);

  const [draft, setDraft] = useState('');
  const [confirmSwitch, setConfirmSwitch] = useState(false);
  const [selectedSeatForMod, setSelectedSeatForMod] =
    useState<TongSeatNumber | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const switchTimerRef = useRef<number | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const isTypingSentRef = useRef(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Sync visualViewport height so mobile keyboards never cover composer
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setViewportHeight(Math.round(vv.height));
    update();
    vv.addEventListener('resize', update);
    return () => vv.removeEventListener('resize', update);
  }, []);

  // Tick cooldown timer if active
  useEffect(() => {
    if (!cooldownUntil || cooldownUntil <= Date.now()) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [cooldownUntil]);

  // Clear seat moderation panel if that seat leaves
  useEffect(() => {
    if (selectedSeatForMod === null) return;
    const stillHere = table.seats.some(
      (st) => st.seat === selectedSeatForMod && st.occupied && !st.isYou,
    );
    if (!stillHere) {
      setSelectedSeatForMod(null);
    }
  }, [table.seats, selectedSeatForMod]);

  // Close menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [menuOpen]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, typingSeats.length]);

  useEffect(() => {
    return () => {
      if (switchTimerRef.current) window.clearTimeout(switchTimerRef.current);
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    };
  }, []);

  const cooldownRemainingMs =
    cooldownUntil && cooldownUntil > nowMs ? cooldownUntil - nowMs : 0;
  const isCoolingDown = cooldownRemainingMs > 0;
  const inputLocked = !isSocketConnected || isCoolingDown;

  const stopTypingSignal = () => {
    if (typingTimerRef.current) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (isTypingSentRef.current) {
      isTypingSentRef.current = false;
      onTypingChange(false);
    }
  };

  const handleDraftChange = (nextVal: string) => {
    setDraft(nextVal);
    if (!isSocketConnected || isCoolingDown) return;

    const hasText = nextVal.trim().length > 0;
    if (hasText && !isTypingSentRef.current) {
      isTypingSentRef.current = true;
      onTypingChange(true);
    }
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    if (hasText) {
      typingTimerRef.current = window.setTimeout(() => {
        isTypingSentRef.current = false;
        onTypingChange(false);
      }, 2200);
    } else if (isTypingSentRef.current) {
      isTypingSentRef.current = false;
      onTypingChange(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned || inputLocked) return;
    stopTypingSignal();
    onSendMessage(cleaned);
    setDraft('');
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as unknown as FormEvent);
    }
  };

  const handleSwitchTap = () => {
    if (!confirmSwitch) {
      setConfirmSwitch(true);
      if (switchTimerRef.current) window.clearTimeout(switchTimerRef.current);
      switchTimerRef.current = window.setTimeout(() => {
        setConfirmSwitch(false);
      }, 3200);
      return;
    }
    if (switchTimerRef.current) window.clearTimeout(switchTimerRef.current);
    setConfirmSwitch(false);
    setSelectedSeatForMod(null);
    stopTypingSignal();
    onSwitchTable(table.topic);
  };

  const selectedModSeatObj: TongSeatSnapshot | null = useMemo(() => {
    if (selectedSeatForMod === null) return null;
    return (
      table.seats.find(
        (st) => st.seat === selectedSeatForMod && st.occupied && !st.isYou,
      ) ?? null
    );
  }, [selectedSeatForMod, table.seats]);

  const typingText = useMemo(() => {
    if (typingSeats.length === 0) return null;
    const names = typingSeats.map((seatNum) => {
      const meta = TONG_SEAT_STYLES[seatNum];
      return lang === 'bn' ? meta.badgeTextBn : meta.badgeTextEn;
    });
    if (names.length === 1) {
      return `${names[0]} ${s.tongTypingSingular}`;
    }
    return `${names.join(', ')} ${s.tongTypingPlural}`;
  }, [typingSeats, lang, s.tongTypingSingular, s.tongTypingPlural]);

  return (
    <div
      data-testid="tong-adda-screen"
      className="blueprint-surface flex flex-col bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 overflow-hidden"
      style={{
        height: viewportHeight ? `${viewportHeight}px` : '100dvh',
      }}
    >
      {/* Top Bar */}
      <header className="shrink-0 z-30 pt-[env(safe-area-inset-top)] border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md">
        <div className="max-w-3xl mx-auto h-14 px-2.5 sm:px-5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopTypingSignal();
                onLeaveToHome();
              }}
              data-testid="tong-leave-home-btn"
              aria-label={s.tongLeaveTable}
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-xl text-zinc-600 hover:text-zinc-900 hover:bg-stone-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-sm shrink-0" aria-hidden="true">
                  {topicMeta.emoji}
                </span>
                <h1 className="font-display text-sm sm:text-base font-bold leading-tight truncate">
                  {lang === 'bn' ? topicMeta.labelBn : topicMeta.labelEn}
                </h1>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums truncate">
                <span data-testid="tong-table-code">{table.tableCode}</span>
                <span aria-hidden="true"> · </span>
                <span data-testid="tong-occupancy-pill">
                  {table.occupancy}/{table.maxSeats} {s.tongAtTableSuffix}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={onToggleLang}
              data-testid="tong-lang-toggle-btn"
              aria-label={
                lang === 'en' ? 'Switch UI to Bangla' : 'Switch UI to English'
              }
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[40px] px-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer shrink-0"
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
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-xl text-zinc-600 hover:bg-stone-100 dark:text-zinc-400 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                data-testid="tong-menu-btn"
                aria-label="Table options"
                aria-expanded={menuOpen}
                className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-xl text-zinc-600 hover:bg-stone-100 dark:text-zinc-400 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-56 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl py-1.5 z-50 animate-bubble-in"
                >
                  <p className="px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {s.tongChangeTopic}
                  </p>
                  {TONG_TOPICS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        setSelectedSeatForMod(null);
                        stopTypingSignal();
                        onSwitchTable(t.id);
                      }}
                      className={`w-full min-h-[44px] px-3.5 py-2 text-left text-xs font-medium flex items-center gap-2 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer ${
                        t.id === table.topic
                          ? 'text-teal-700 dark:text-teal-300 font-semibold'
                          : 'text-zinc-700 dark:text-zinc-200'
                      }`}
                    >
                      <span aria-hidden="true">{t.emoji}</span>
                      <span className="truncate">
                        {lang === 'bn' ? t.labelBn : t.labelEn}
                      </span>
                    </button>
                  ))}
                  <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      stopTypingSignal();
                      onLeaveToHome();
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2 text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    {s.tongLeaveTable}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Live 4-Seat Blueprint Occupancy Strip (Tap any other occupied seat to Vote Kick) */}
        <div
          data-testid="tong-seat-strip"
          className="border-t border-zinc-200/80 dark:border-zinc-800/80 bg-stone-50/90 dark:bg-zinc-950/70 px-2.5 sm:px-5 py-2"
        >
          <div className="max-w-3xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {table.seats.map((seatObj) => {
              const st = TONG_SEAT_STYLES[seatObj.seat];
              const isSelectedForMod = selectedSeatForMod === seatObj.seat;
              const clickable = seatObj.occupied && !seatObj.isYou;
              const subInfo = [seatObj.departmentShort, seatObj.instituteShort]
                .filter(Boolean)
                .join(' · ');

              return (
                <button
                  key={seatObj.seat}
                  type="button"
                  disabled={!clickable}
                  data-testid={`tong-seat-badge-${seatObj.seat}`}
                  aria-label={
                    clickable
                      ? `${lang === 'bn' ? st.badgeTextBn : st.badgeTextEn} — ${s.tongSeatTapHint}`
                      : lang === 'bn'
                        ? st.badgeTextBn
                        : st.badgeTextEn
                  }
                  onClick={() => {
                    if (!clickable) return;
                    setSelectedSeatForMod((prev) =>
                      prev === seatObj.seat ? null : seatObj.seat,
                    );
                  }}
                  className={`min-h-[44px] px-2.5 py-1.5 rounded-xl border text-left transition-all flex items-center justify-between gap-1.5 ${
                    !seatObj.occupied
                      ? 'border-dashed border-zinc-300/80 dark:border-zinc-800 bg-transparent text-zinc-400 dark:text-zinc-600 cursor-default'
                      : isSelectedForMod
                        ? 'border-rose-500/70 bg-rose-500/10 text-rose-800 dark:text-rose-200 cursor-pointer'
                        : `${st.badgeClass} ${clickable ? 'hover:brightness-105 active:scale-[0.98] cursor-pointer' : 'cursor-default'}`
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold leading-tight">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          seatObj.occupied
                            ? st.dotClass
                            : 'bg-zinc-300 dark:bg-zinc-700'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {lang === 'bn' ? st.badgeTextBn : st.badgeTextEn}
                      </span>
                    </span>
                    <span className="block text-[10px] opacity-80 truncate mt-0.5 leading-tight">
                      {!seatObj.occupied
                        ? s.tongEmptySeat
                        : seatObj.isYou
                          ? `${s.tongYouTag}${subInfo ? ` · ${subInfo}` : ''}`
                          : subInfo || s.tongSeatTapHint}
                    </span>
                  </span>

                  {seatObj.occupied && seatObj.voteKickCount > 0 && (
                    <span
                      data-testid={`tong-seat-votes-${seatObj.seat}`}
                      className="font-mono text-[10px] font-bold text-rose-600 dark:text-rose-400 tabular-nums shrink-0"
                    >
                      {seatObj.voteKickCount}/{TONG_VOTE_KICK_THRESHOLD}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Inline Democratic Vote Kick Bar when a peer seat is tapped */}
          {selectedModSeatObj && (
            <div
              data-testid="tong-vote-kick-bar"
              className="max-w-3xl mx-auto mt-2 animate-bubble-in rounded-xl border border-rose-300/75 dark:border-rose-900 bg-rose-50/90 dark:bg-rose-950/45 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="min-w-0 text-xs text-rose-900 dark:text-rose-200">
                <p className="font-semibold">
                  {lang === 'bn'
                    ? TONG_SEAT_STYLES[selectedModSeatObj.seat].badgeTextBn
                    : TONG_SEAT_STYLES[selectedModSeatObj.seat].badgeTextEn}{' '}
                  · {selectedModSeatObj.voteKickCount}/
                  {TONG_VOTE_KICK_THRESHOLD}
                </p>
                <p className="text-[11px] opacity-85">{s.tongVoteKickHint}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="tong-confirm-vote-kick-btn"
                  disabled={selectedModSeatObj.youVotedKick}
                  onClick={() => onVoteKick(selectedModSeatObj.seat)}
                  className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    selectedModSeatObj.youVotedKick
                      ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 cursor-not-allowed'
                      : 'bg-rose-600 hover:bg-rose-700 text-white cursor-pointer active:scale-[0.98]'
                  }`}
                >
                  <UserX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {selectedModSeatObj.youVotedKick
                      ? s.tongVoteKickVoted
                      : s.tongVoteKickBtn}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedSeatForMod(null)}
                  aria-label={s.closeLabel}
                  className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-xl text-rose-800 dark:text-rose-200 hover:bg-rose-200/60 dark:hover:bg-rose-900/60 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Reconnecting Banner */}
      {!isSocketConnected && (
        <div
          role="status"
          className="shrink-0 z-20 border-b border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/50 px-3 py-2 flex items-center justify-center gap-2 text-xs font-medium text-amber-900 dark:text-amber-200"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{s.reconnectingPlaceholder}</span>
        </div>
      )}

      {/* Scrollable Group Chat Feed */}
      <main className="relative flex-1 overflow-y-auto overscroll-contain">
        <div className="max-w-3xl mx-auto px-3 sm:px-6 py-4 space-y-3 min-h-full flex flex-col lg:border-x lg:border-zinc-200/70 lg:dark:border-zinc-800/70 lg:bg-stone-50/40 lg:dark:bg-zinc-950/40">
          {/* Welcome / Safety Hint */}
          <div className="mx-auto max-w-md text-center space-y-1.5 py-2">
            <p className="text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-300 bg-white/90 dark:bg-zinc-900/90 border border-zinc-200/80 dark:border-zinc-800 rounded-xl px-4 py-2.5">
              <Coffee
                className="w-3.5 h-3.5 inline-block mr-1.5 text-amber-600 dark:text-amber-400 -mt-0.5"
                aria-hidden="true"
              />
              {table.occupancy === 1
                ? s.tongWaitingOthers
                : s.tongSafetyBarHint}
            </p>
          </div>

          {/* Messages (Telegram-grade consecutive grouping) */}
          <div
            data-testid="tong-messages"
            className="flex-1 flex flex-col justify-end"
          >
            {messages.map((msg, idx) => {
              if (msg.isSystem || msg.seat === 0) {
                return (
                  <div
                    key={msg.id}
                    className="my-2 text-center text-[11px] font-medium text-zinc-500 dark:text-zinc-400 px-3"
                  >
                    {msg.text}
                  </div>
                );
              }

              const seatStyle = TONG_SEAT_STYLES[msg.seat];
              const groupPos = computeTongMessageGroupPosition(messages, idx);
              const showSenderHeader =
                groupPos === 'single' || groupPos === 'first';
              const showTimestamp =
                groupPos === 'single' || groupPos === 'last';
              const marginTop =
                groupPos === 'single' || groupPos === 'first'
                  ? 'mt-3'
                  : 'mt-0.5';
              const isBlurred =
                Boolean(msg.flaggedBlur) && !revealedIds[msg.id];

              return (
                <div
                  key={msg.id}
                  data-testid="tong-message-item"
                  className={`${marginTop} flex flex-col ${
                    msg.isYou ? 'items-end' : 'items-start'
                  }`}
                >
                  {showSenderHeader && (
                    <div className="flex items-center gap-1.5 px-1 mb-1 text-[11px]">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${seatStyle.dotClass}`}
                        aria-hidden="true"
                      />
                      <span className={`font-semibold ${seatStyle.nameTextClass}`}>
                        {lang === 'bn'
                          ? seatStyle.badgeTextBn
                          : seatStyle.badgeTextEn}
                      </span>
                      {msg.isYou && (
                        <span className="text-zinc-500 dark:text-zinc-400">
                          ({s.tongYouTag})
                        </span>
                      )}
                      {!msg.isYou && msg.departmentShort && (
                        <span className="text-zinc-500 dark:text-zinc-400">
                          · {msg.departmentShort}
                        </span>
                      )}
                    </div>
                  )}

                  <div
                    className={`max-w-[84%] sm:max-w-[75%] px-3.5 py-2 text-sm sm:text-[15px] leading-relaxed break-words whitespace-pre-wrap ${getBubbleRadius(
                      msg.isYou,
                      groupPos,
                    )} ${
                      msg.isYou
                        ? 'bg-teal-700 dark:bg-teal-600 text-white'
                        : `bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border ${seatStyle.bubbleAccentBorder}`
                    }`}
                  >
                    {isBlurred ? (
                      <div className="space-y-2 py-0.5">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                          <span>{s.blurShieldNotice}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedIds((prev) => ({
                                ...prev,
                                [msg.id]: true,
                              }))
                            }
                            className="min-h-[44px] sm:min-h-[32px] px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{s.tapToView}</span>
                          </button>
                          {!msg.isYou && (
                            <button
                              type="button"
                              onClick={() => setSelectedSeatForMod(msg.seat as TongSeatNumber)}
                              className="min-h-[44px] sm:min-h-[32px] px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <UserX className="w-3.5 h-3.5" />
                              <span>{s.tongVoteKickBtn}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      msg.text
                    )}
                  </div>

                  {showTimestamp && (
                    <span className="mt-1 px-1 text-[10px] text-zinc-400 dark:text-zinc-500 font-mono tabular-nums">
                      {formatMsgTime(msg.timestamp)}
                    </span>
                  )}
                </div>
              );
            })}

            {/* Live Typing Indicator */}
            {typingText && (
              <div
                data-testid="tong-typing-indicator"
                className="mt-3 animate-bubble-in flex items-center gap-2 self-start px-3.5 py-2 rounded-2xl rounded-bl-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400"
                aria-live="polite"
              >
                <span>{typingText}</span>
                <span
                  className="inline-flex items-center gap-0.5"
                  aria-hidden="true"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 animate-typing-dot" />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 animate-typing-dot"
                    style={{ animationDelay: '0.18s' }}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 animate-typing-dot"
                    style={{ animationDelay: '0.36s' }}
                  />
                </span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>
      </main>

      {/* Bottom Ergonomic Composer (Switch Table -> Really? + Input + Send, 320px single-row safe) */}
      <footer className="shrink-0 z-30 border-t border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md pb-[max(0.25rem,env(safe-area-inset-bottom))]">
        <div className="max-w-3xl mx-auto px-2.5 sm:px-5 py-2 space-y-2">
          {isCoolingDown && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs text-rose-800 dark:text-rose-200"
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Clock className="w-4 h-4 shrink-0" />
                <span className="truncate">Safety cooldown active</span>
              </span>
              <span className="font-mono font-semibold tabular-nums shrink-0">
                {formatCountdown(cooldownRemainingMs)}
              </span>
            </div>
          )}

          {!isCoolingDown && safetyWarning && (
            <div
              role="status"
              data-testid="tong-safety-warning"
              className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/45 border border-amber-200 dark:border-amber-900 px-3 py-2 text-xs text-amber-900 dark:text-amber-200"
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span className="leading-snug">
                  {safetyWarning.message} ({safetyWarning.strikes}/
                  {safetyWarning.maxStrikes})
                </span>
              </span>
              <button
                type="button"
                onClick={onDismissSafetyWarning}
                aria-label="Dismiss warning"
                className="p-1 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/50 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {tongError && (
            <div
              role="alert"
              data-testid="tong-error-banner"
              className="flex items-center justify-between gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
            >
              <span>{tongError}</span>
              <button
                type="button"
                onClick={onDismissError}
                aria-label="Dismiss error"
                className="p-1 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/60 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* 60fps GPU-Only Quick Vibe Burst Bar for 4-Seat Tong Adda */}
          <div className="flex items-center justify-center sm:justify-between gap-2">
            <span className="hidden sm:inline text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {lang === 'bn' ? 'টেবিল ভাইব বার্স্ট' : 'Table Vibe Burst'}
            </span>
            <ReactionBurstBar
              compact
              disabled={inputLocked}
              onBurst={onSendReactionBurst}
              ariaLabel={
                lang === 'bn'
                  ? 'টং আড্ডা রিঅ্যাকশন বার্স্ট'
                  : 'Tong Adda reaction burst'
              }
            />
          </div>

          {/* Single-Row Mobile-Ergonomic Composer (320px safe, >=44px touch targets) */}
          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-1.5 sm:gap-2"
          >
            <button
              type="button"
              data-testid="tong-switch-btn"
              onClick={handleSwitchTap}
              aria-label={confirmSwitch ? s.really : s.tongSwitchTable}
              className={`min-h-[44px] px-2.5 sm:px-3.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1 transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer ${
                confirmSwitch
                  ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm'
                  : 'bg-stone-100 hover:bg-stone-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-100 border border-zinc-200/80 dark:border-zinc-700/80'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">
                {confirmSwitch ? s.really : s.tongSwitchShort}
              </span>
              <span className="hidden sm:inline">
                {confirmSwitch ? s.really : s.tongSwitchTable}
              </span>
            </button>

            <div className="flex-1 min-w-0 relative">
              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                maxLength={MAX_MESSAGE_LENGTH}
                disabled={inputLocked}
                onChange={(e) => handleDraftChange(e.target.value)}
                onKeyDown={handleKeyDown}
                data-testid="tong-message-input"
                aria-label="Tong Adda message input"
                placeholder={
                  !isSocketConnected
                    ? s.reconnectingPlaceholder
                    : isCoolingDown
                      ? `Paused (${formatCountdown(cooldownRemainingMs)})…`
                      : s.tongPlaceholder
                }
                className="w-full min-h-[44px] max-h-28 resize-none rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-3 py-2.5 text-sm sm:text-[15px] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-teal-600 dark:focus:border-teal-500 focus:ring-2 focus:ring-teal-600/20 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              />
            </div>

            <button
              type="submit"
              data-testid="tong-send-btn"
              disabled={inputLocked || draft.trim().length === 0}
              aria-label="Send message"
              className={`min-h-[44px] min-w-[44px] px-3 sm:px-4 rounded-xl inline-flex items-center justify-center gap-1.5 text-sm font-semibold transition-all active:scale-[0.98] shrink-0 ${
                !inputLocked && draft.trim().length > 0
                  ? 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white cursor-pointer'
                  : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-600 cursor-not-allowed'
              }`}
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">{s.send}</span>
            </button>
          </form>
        </div>
      </footer>

      <ReactionBurstOverlay particles={burstParticles} />
    </div>
  );
}
