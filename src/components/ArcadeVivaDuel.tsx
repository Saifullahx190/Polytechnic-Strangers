import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  Timer,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  VIVA_DEPARTMENTS,
  VIVA_QUESTION_DURATION_MS,
  type VivaDepartmentId,
  type VivaDuelClientView,
} from '../shared/miniGames';
import type { UiLanguage } from '../shared/i18n';
import { triggerHaptic } from '../utils/haptics';

interface ArcadeVivaDuelProps {
  game: VivaDuelClientView;
  disabled: boolean;
  lang: UiLanguage;
  hapticsEnabled: boolean;
  onPickDept: (dept: VivaDepartmentId) => void;
  onAnswer: (optionIndex: number) => void;
  onRematch: () => void;
}

export function ArcadeVivaDuel({
  game,
  disabled,
  lang,
  hapticsEnabled,
  onPickDept,
  onAnswer,
  onRematch,
}: ArcadeVivaDuelProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (game.phase !== 'question') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [game.phase, game.currentIndex, game.questionEndsAt]);

  useEffect(() => {
    if (game.phase === 'finished') {
      triggerHaptic(game.matchStatus === 'won' ? 'win' : 'reveal', hapticsEnabled);
    } else if (game.phase === 'reveal') {
      triggerHaptic('reveal', hapticsEnabled);
    }
  }, [game.phase, game.matchStatus, game.currentIndex, hapticsEnabled]);

  const deptMeta = VIVA_DEPARTMENTS.find((d) => d.id === game.selectedDepartment);
  const strangerDeptMeta = VIVA_DEPARTMENTS.find(
    (d) => d.id === game.strangerDeptPick,
  );

  // Phase 1: Synchronized Department Picker
  if (game.phase === 'picking_dept') {
    return (
      <div className="space-y-3" data-testid="viva-dept-picker">
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? '৫ প্রশ্ন · ১০ সেকেন্ড র‍্যাপিড-ফায়ার ভাইভা!'
                  : '5 Questions · 10s Rapid-Fire Viva Duel!'}
              </span>
            </p>
            <p className="text-[11px] text-amber-900/80 dark:text-amber-300/80 mt-0.5">
              {game.yourDeptPick
                ? lang === 'bn'
                  ? 'তোমার ডিপার্টমেন্ট লক হয়েছে — অপরিচিত বন্ধুর জন্য অপেক্ষা করছি…'
                  : 'Locked! Waiting for stranger to pick a department…'
                : lang === 'bn'
                  ? 'কোন ডিপার্টমেন্টে ভাইভা লড়াই করতে চাও বেছে নাও:'
                  : 'Pick your department track to start the board:'}
            </p>
          </div>
          {game.strangerDeptPick && (
            <span className="shrink-0 text-[10px] font-mono font-semibold px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
              {strangerDeptMeta
                ? `${strangerDeptMeta.emoji} ${lang === 'bn' ? 'রেডি' : 'Ready'}`
                : 'Ready'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {VIVA_DEPARTMENTS.map((dept) => {
            const isPicked = game.yourDeptPick === dept.id;
            return (
              <button
                key={dept.id}
                type="button"
                data-testid={`viva-dept-${dept.id}`}
                disabled={disabled}
                onClick={() => {
                  triggerHaptic('tap', hapticsEnabled);
                  onPickDept(dept.id);
                }}
                className={`min-h-[54px] px-3 py-2.5 rounded-xl border text-left transition-all active:scale-[0.97] cursor-pointer disabled:opacity-50 flex items-center gap-2 ${
                  isPicked
                    ? 'border-teal-500 bg-teal-500/15 ring-1 ring-teal-500/30 text-teal-900 dark:text-teal-100'
                    : 'border-zinc-200 dark:border-zinc-800 bg-stone-50/90 dark:bg-zinc-950/70 text-zinc-800 dark:text-zinc-200 hover:border-teal-500/60'
                }`}
              >
                <span className="text-lg leading-none shrink-0" aria-hidden="true">
                  {dept.emoji}
                </span>
                <span className="text-xs font-semibold leading-tight min-w-0 truncate">
                  {lang === 'bn' ? dept.labelBn : dept.labelEn}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Phase 3: Final Scoreboard & Winner Badge
  if (game.phase === 'finished') {
    const headline =
      game.matchStatus === 'won'
        ? lang === 'bn'
          ? '🏆 তুমি BTEB ভাইভা চ্যাম্পিয়ন!'
          : '🏆 Viva Champion — You Won!'
        : game.matchStatus === 'lost'
          ? lang === 'bn'
            ? '⚡ অপরিচিত বন্ধু ভাইভায় জিতেছে!'
            : '⚡ Stranger Won the Viva Duel!'
          : lang === 'bn'
            ? '🤝 ভাইভা ডুয়েল ড্র হয়েছে!'
            : '🤝 Viva Duel Tied!';

    return (
      <div
        data-testid="viva-finished"
        className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/70 p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                game.matchStatus === 'won'
                  ? 'bg-amber-500/15 border-amber-400/50 text-amber-500'
                  : 'bg-teal-500/15 border-teal-500/30 text-teal-600 dark:text-teal-400'
              }`}
            >
              <Trophy className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-display font-bold text-zinc-900 dark:text-zinc-50">
                {headline}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {deptMeta
                  ? `${deptMeta.emoji} ${lang === 'bn' ? deptMeta.labelBn : deptMeta.labelEn}`
                  : 'BTEB Viva'}{' '}
                · {lang === 'bn' ? 'ম্যাচ' : 'Match'} #{game.matchNumber}
              </p>
            </div>
          </div>

          {!disabled && (
            <button
              type="button"
              data-testid="viva-rematch-btn"
              onClick={onRematch}
              className="min-h-[44px] sm:min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'আবার খেলো' : 'Instant Rematch'}</span>
            </button>
          )}
        </div>

        {/* Side-by-side Live Scoreboard */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-teal-500/35 bg-teal-500/10 px-3 py-2.5">
            <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
              {lang === 'bn' ? 'তুমি' : 'You'}
            </p>
            <p className="text-lg font-mono font-bold text-zinc-900 dark:text-zinc-50 tabular-nums">
              {game.score.you}{' '}
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                pts
              </span>
            </p>
            <p className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 tabular-nums">
              {game.correctCounts.you}/{game.totalQuestions}{' '}
              {lang === 'bn' ? 'সঠিক' : 'correct'}
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/70 px-3 py-2.5">
            <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              {lang === 'bn' ? 'অপরিচিত বন্ধু' : 'Stranger'}
            </p>
            <p className="text-lg font-mono font-bold text-zinc-900 dark:text-zinc-50 tabular-nums">
              {game.score.stranger}{' '}
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                pts
              </span>
            </p>
            <p className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 tabular-nums">
              {game.correctCounts.stranger}/{game.totalQuestions}{' '}
              {lang === 'bn' ? 'সঠিক' : 'correct'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Phase 2: Active 10-Second Question / Reveal
  const remainingMs =
    game.phase === 'question' ? Math.max(0, game.questionEndsAt - nowMs) : 0;
  const remainingPct = Math.min(
    1,
    Math.max(0, remainingMs / VIVA_QUESTION_DURATION_MS),
  );
  const isLowTime = game.phase === 'question' && remainingMs <= 3500;
  const question = game.question;

  if (!question) return null;

  const promptText = lang === 'bn' ? question.promptBn : question.promptEn;
  const options = lang === 'bn' ? question.optionsBn : question.optionsEn;

  return (
    <div className="space-y-2.5" data-testid="viva-question-stage">
      {/* Header Row: Q Progress, Dept Badge, Live 10s Countdown */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100 tabular-nums shrink-0">
            Q{game.currentIndex + 1}/{game.totalQuestions}
          </span>
          {deptMeta && (
            <span className="px-2 py-0.5 rounded-md border border-teal-500/30 bg-teal-500/10 text-[11px] font-semibold text-teal-700 dark:text-teal-300 truncate">
              {deptMeta.emoji} {lang === 'bn' ? deptMeta.labelBn : deptMeta.labelEn}
            </span>
          )}
        </span>

        <span
          data-testid="viva-timer"
          className={`inline-flex items-center gap-1 font-mono font-bold tabular-nums px-2 py-0.5 rounded-lg border shrink-0 ${
            game.phase === 'reveal'
              ? 'border-teal-500/40 bg-teal-500/10 text-teal-700 dark:text-teal-300'
              : isLowTime
                ? 'border-rose-500/60 bg-rose-500/15 text-rose-600 dark:text-rose-400'
                : 'border-zinc-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-100'
          }`}
        >
          <Timer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {game.phase === 'reveal'
              ? lang === 'bn'
                ? 'রিভিল'
                : 'Reveal'
              : `${(remainingMs / 1000).toFixed(1)}s`}
          </span>
        </span>
      </div>

      {/* Smooth 10-Second Speed Progress Bar */}
      <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
        <div
          className={`h-full w-full origin-left rounded-full transition-transform duration-100 ${
            isLowTime
              ? 'bg-gradient-to-r from-rose-500 to-amber-500'
              : 'bg-gradient-to-r from-teal-500 to-cyan-400'
          }`}
          style={{ transform: `scaleX(${remainingPct})` }}
        />
      </div>

      {/* Question Prompt */}
      <p
        data-testid="viva-prompt"
        className="text-sm sm:text-[15px] font-semibold text-zinc-900 dark:text-zinc-50 leading-snug pt-0.5"
      >
        {promptText}
      </p>

      {/* 4 Large >=48px Option Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {options.map((opt, idx) => {
          const isYourChoice = game.yourChoice === idx;
          const isCorrect = game.reveal?.correctIndex === idx;
          const isWrongChoice = Boolean(game.reveal) && isYourChoice && !isCorrect;
          const isStrangerChoice = game.reveal?.strangerChoice === idx;

          let btnStyle =
            'border-zinc-200 dark:border-zinc-800 bg-stone-50/90 dark:bg-zinc-950/75 text-zinc-800 dark:text-zinc-200 hover:border-teal-500';
          if (game.reveal) {
            if (isCorrect) {
              btnStyle =
                'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-100';
            } else if (isWrongChoice) {
              btnStyle =
                'border-rose-400 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200';
            } else {
              btnStyle =
                'border-zinc-200/60 dark:border-zinc-800/60 bg-stone-50/40 dark:bg-zinc-950/40 text-zinc-500 dark:text-zinc-400';
            }
          } else if (isYourChoice) {
            btnStyle =
              'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-100';
          }

          return (
            <button
              key={idx}
              type="button"
              data-testid={`viva-option-${idx}`}
              disabled={disabled || game.youAnswered || Boolean(game.reveal)}
              onClick={() => {
                triggerHaptic('tap', hapticsEnabled);
                onAnswer(idx);
              }}
              className={`min-h-[48px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-medium text-left flex items-center justify-between gap-2 transition-transform active:scale-[0.98] cursor-pointer disabled:cursor-default ${btnStyle}`}
            >
              <span className="min-w-0 break-words leading-snug">{opt}</span>
              <span className="inline-flex items-center gap-1 shrink-0">
                {game.reveal && isStrangerChoice && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300">
                    {lang === 'bn' ? 'বন্ধু' : 'Peer'}
                  </span>
                )}
                {game.reveal && isCorrect && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                )}
                {isWrongChoice && (
                  <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Live Status / Speed Points Strip */}
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400 pt-0.5">
        <span className="tabular-nums whitespace-nowrap shrink-0">
          {lang === 'bn' ? 'তুমি' : 'You'}:{' '}
          <strong className="text-zinc-800 dark:text-zinc-100">{game.score.you}</strong>
          {' · '}
          {lang === 'bn' ? 'বন্ধু' : 'Peer'}:{' '}
          <strong className="text-zinc-800 dark:text-zinc-100">
            {game.score.stranger}
          </strong>
        </span>

        <span className="truncate text-right min-w-0">
          {game.reveal ? (
            game.reveal.yourPointsEarned > 0 ? (
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                +{game.reveal.yourPointsEarned} speed pts!
              </span>
            ) : (
              <span>{lang === 'bn' ? 'পরের প্রশ্ন আসছে…' : 'Next question…'}</span>
            )
          ) : game.youAnswered ? (
            lang === 'bn' ? 'অপরিচিত বন্ধুর অপেক্ষা…' : 'Waiting for peer…'
          ) : game.strangerAnswered ? (
            <span className="text-amber-600 dark:text-amber-400 font-semibold">
              {lang === 'bn' ? 'বন্ধু উত্তর দিয়েছে!' : 'Peer answered!'}
            </span>
          ) : lang === 'bn' ? (
            'দ্রুত উত্তর = বেশি পয়েন্ট'
          ) : (
            'Faster = more pts'
          )}
        </span>
      </div>
    </div>
  );
}
