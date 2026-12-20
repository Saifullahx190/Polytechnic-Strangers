import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Coffee,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  TONG_SEAT_STYLES,
  TONG_TOPICS,
  type TongSeatNumber,
  type TongTopicCountsSnapshot,
  type TongTopicId,
} from '../shared/tongAdda';
import { getUiStrings, type UiLanguage } from '../shared/i18n';
import type { ThemeMode } from '../hooks/useTheme';
import { TurnstileWidget } from './TurnstileWidget';

interface TongTopicModalProps {
  open: boolean;
  onClose: () => void;
  lang: UiLanguage;
  theme: ThemeMode;
  agreedToRules: boolean;
  onChangeAgreed: (checked: boolean) => void;
  topicCounts: TongTopicCountsSnapshot;
  selectedTopic: TongTopicId;
  onSelectTopic: (topic: TongTopicId) => void;
  onJoinTopic: (topic: TongTopicId) => void;
  error: string | null;
  onClearError: () => void;
  turnstileSiteKey: string;
  turnstileToken: string | null;
  turnstileResetKey: number;
  onTurnstileToken: (token: string) => void;
  onTurnstileExpire: () => void;
  onTurnstileError: () => void;
}

const PREVIEW_SEATS: readonly TongSeatNumber[] = [1, 2, 3, 4];

export function TongTopicModal({
  open,
  onClose,
  lang,
  theme,
  agreedToRules,
  onChangeAgreed,
  topicCounts,
  selectedTopic,
  onSelectTopic,
  onJoinTopic,
  error,
  onClearError,
  turnstileSiteKey,
  turnstileToken,
  turnstileResetKey,
  onTurnstileToken,
  onTurnstileExpire,
  onTurnstileError,
}: TongTopicModalProps) {
  const s = getUiStrings(lang);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (!open) {
      setJoining(false);
    }
  }, [open]);

  useEffect(() => {
    if (error) {
      setJoining(false);
    }
  }, [error]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const canJoin =
    agreedToRules && (!turnstileSiteKey || Boolean(turnstileToken)) && !joining;

  const handleJoin = () => {
    if (!canJoin) return;
    onClearError();
    setJoining(true);
    onJoinTopic(selectedTopic);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tong-modal-heading"
      data-testid="tong-topic-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-2xl overflow-hidden animate-bubble-in">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Coffee className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="tong-modal-heading"
                className="font-display text-base sm:text-lg font-bold leading-tight truncate"
              >
                {s.tongModalTitle}
              </h2>
              <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400">
                {topicCounts.totalActive > 0
                  ? `${topicCounts.totalActive} ${s.activeCountSuffix} · ${topicCounts.totalTables} ${lang === 'bn' ? 'টেবিল' : topicCounts.totalTables === 1 ? 'table' : 'tables'}`
                  : lang === 'bn'
                    ? '৪ সিটের অ্যানোনিমাস গ্রুপ টেবিল'
                    : '4-seat anonymous micro-group tables'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            data-testid="close-tong-modal-btn"
            aria-label={s.closeLabel}
            className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-stone-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {s.tongModalSubtitle}
          </p>

          {/* 4-Seat Blueprint Color Preview */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            {PREVIEW_SEATS.map((seatNum) => {
              const st = TONG_SEAT_STYLES[seatNum];
              return (
                <span
                  key={seatNum}
                  className="inline-flex items-center gap-1.5 font-medium"
                >
                  <span
                    className={`w-2 h-2 rounded-full ${st.dotClass}`}
                    aria-hidden="true"
                  />
                  <span>{lang === 'bn' ? st.badgeTextBn : st.badgeTextEn}</span>
                </span>
              );
            })}
          </div>

          {/* Topic Selection List */}
          <div className="space-y-2" role="radiogroup" aria-label={s.tongPickTopicLabel}>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {s.tongPickTopicLabel}
            </p>
            {TONG_TOPICS.map((topic) => {
              const active = selectedTopic === topic.id;
              const liveCount = topicCounts.byTopic[topic.id] ?? 0;
              return (
                <button
                  key={topic.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-testid={`tong-topic-${topic.id}`}
                  onClick={() => {
                    onSelectTopic(topic.id);
                    onClearError();
                  }}
                  className={`w-full min-h-[58px] px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all active:scale-[0.99] cursor-pointer ${
                    active
                      ? 'border-teal-500/75 bg-teal-50/75 dark:bg-teal-950/35 shadow-xs'
                      : 'border-zinc-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/50 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className="text-lg leading-none pt-0.5 shrink-0"
                      aria-hidden="true"
                    >
                      {topic.emoji}
                    </span>
                    <div className="min-w-0">
                      <span className="block text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-50 leading-snug">
                        {lang === 'bn' ? topic.labelBn : topic.labelEn}
                      </span>
                      <span className="block text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug mt-0.5">
                        {lang === 'bn' ? topic.descBn : topic.descEn}
                      </span>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 tabular-nums shrink-0">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{liveCount}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Quick 18+ Agreement if not already checked on Landing */}
          {!agreedToRules && (
            <label
              htmlFor="tong-rules-agreement"
              className="flex items-start gap-2.5 rounded-xl border border-amber-300/70 dark:border-amber-800/70 bg-amber-50/75 dark:bg-amber-950/30 p-3 cursor-pointer select-none"
            >
              <input
                id="tong-rules-agreement"
                data-testid="tong-rules-checkbox"
                type="checkbox"
                checked={agreedToRules}
                onChange={(e) => onChangeAgreed(e.target.checked)}
                className="mt-0.5 w-5 h-5 rounded accent-teal-700 shrink-0 cursor-pointer"
              />
              <span className="text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                {s.agreePrefix} {s.communityRules} {s.agreeSuffix}
              </span>
            </label>
          )}

          {/* Optional Cloudflare Turnstile widget when configured */}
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

          {/* Error / 5m Kick Cooldown Banner */}
          {error && (
            <div
              role="alert"
              data-testid="tong-modal-error"
              className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/45 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span>{s.tongVoteKickHint}</span>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-4 sm:px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-zinc-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/60 shrink-0">
          <button
            type="button"
            disabled={!canJoin}
            onClick={handleJoin}
            data-testid="tong-join-submit-btn"
            className={`w-full min-h-[48px] px-5 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.99] ${
              canJoin
                ? 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white cursor-pointer shadow-sm'
                : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 cursor-not-allowed'
            }`}
          >
            <span>{joining ? s.connecting : s.tongJoinTableBtn}</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
