import { BarChart3, CheckCircle2 } from 'lucide-react';
import type { DailyPollSnapshot } from '../shared/dailyPoll';
import { getUiStrings, type UiLanguage } from '../shared/i18n';

interface DailyPollCardProps {
  poll: DailyPollSnapshot | null;
  connected: boolean;
  lang: UiLanguage;
  pollError: string | null;
  onVote: (pollId: string, optionId: string) => void;
}

export function DailyPollCard({
  poll,
  connected,
  lang,
  pollError,
  onVote,
}: DailyPollCardProps) {
  const s = getUiStrings(lang);

  if (!poll) {
    return (
      <div
        data-testid="daily-poll-card"
        className="rounded-2xl border border-zinc-200/90 dark:border-zinc-800/90 bg-white/80 dark:bg-zinc-900/75 backdrop-blur-md px-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-200">
            <BarChart3
              className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0"
              aria-hidden="true"
            />
            <span>{s.dailyPollTitle}</span>
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            BD Time
          </span>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {s.syncing}…
        </p>
      </div>
    );
  }

  const showResults = poll.hasVoted;

  return (
    <section
      aria-label={s.dailyPollTitle}
      data-testid="daily-poll-card"
      data-poll-id={poll.pollId}
      data-poll-voted={String(poll.hasVoted)}
      className="rounded-2xl border border-zinc-200/90 dark:border-zinc-800/90 bg-white/80 dark:bg-zinc-900/75 backdrop-blur-md px-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3"
    >
      {/* Clean unboxed header */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-200">
          <BarChart3
            className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0"
            aria-hidden="true"
          />
          <span>{s.dailyPollTitle}</span>
        </span>
        <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
          {poll.dateKey} · BD
        </span>
      </div>

      {/* Bangla / Banglish Daily Question */}
      <h2
        data-testid="daily-poll-question"
        className="text-sm sm:text-[15px] font-semibold text-zinc-900 dark:text-zinc-50 leading-snug"
      >
        {poll.question}
      </h2>

      {/* Interactive Option Rows / Live Animated Percentage Bars */}
      <div className="space-y-1.5" role="group" aria-label={poll.question}>
        {poll.options.map((opt) => {
          const isSelected = poll.selectedOptionId === opt.id;
          const canVote = connected && !poll.hasVoted;
          const barScale = showResults
            ? Math.max(opt.votes > 0 ? 0.04 : 0, opt.pct / 100)
            : 0;

          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`daily-poll-option-${opt.id}`}
              data-pct={opt.pct}
              disabled={!canVote}
              aria-pressed={isSelected}
              onClick={() => onVote(poll.pollId, opt.id)}
              className={`relative w-full min-h-[44px] rounded-xl border px-3 py-2 text-left overflow-hidden transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-teal-600 ${
                isSelected
                  ? 'border-teal-500/70 bg-teal-50/75 dark:bg-teal-950/40 cursor-default'
                  : canVote
                    ? 'border-zinc-200/80 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/60 hover:border-teal-500/60 hover:bg-white dark:hover:bg-zinc-900 cursor-pointer'
                    : 'border-zinc-200/70 dark:border-zinc-800/80 bg-stone-50/50 dark:bg-zinc-950/45 cursor-default'
              }`}
            >
              {/* GPU-composited percentage bar fill */}
              {showResults && (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-0 left-0 w-full origin-left transition-transform duration-500 ease-out ${
                    isSelected
                      ? 'bg-teal-500/20 dark:bg-teal-400/20'
                      : 'bg-zinc-300/35 dark:bg-zinc-700/35'
                  }`}
                  style={{ transform: `scaleX(${barScale})` }}
                />
              )}

              <span className="relative z-10 flex items-center justify-between gap-2.5 text-xs sm:text-[13px]">
                <span className="flex items-center gap-1.5 min-w-0">
                  {isSelected && (
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`leading-snug break-words ${
                      isSelected
                        ? 'font-semibold text-teal-900 dark:text-teal-100'
                        : 'font-medium text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </span>
                </span>

                {showResults && (
                  <span
                    data-testid={`daily-poll-pct-${opt.id}`}
                    className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                      isSelected
                        ? 'text-teal-700 dark:text-teal-300'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {opt.pct}%
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {pollError && (
        <p
          role="alert"
          className="text-[11px] text-rose-600 dark:text-rose-400"
        >
          {pollError}
        </p>
      )}

      {/* Quiet metadata footer */}
      <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 pt-0.5">
        <span data-testid="daily-poll-total" className="font-mono tabular-nums">
          {poll.totalVotes} {s.dailyPollVotes}
        </span>
        <span>
          {poll.hasVoted ? s.dailyPollVotedHint : s.dailyPollTapHint}
        </span>
      </div>
    </section>
  );
}
