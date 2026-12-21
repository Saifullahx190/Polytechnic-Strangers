import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  Lock,
  RotateCcw,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import type {
  ReflexClientView,
  RpsClientView,
  RpsMove,
  WyrClientView,
  WyrPick,
} from '../shared/arcadeGames';
import type { UiLanguage } from '../shared/i18n';
import { triggerHaptic } from '../utils/haptics';

interface ArcadeNewGamesProps {
  game: RpsClientView | ReflexClientView | WyrClientView;
  disabled: boolean;
  lang: UiLanguage;
  hapticsEnabled: boolean;
  onRpsMove: (move: RpsMove) => void;
  onRpsNext: () => void;
  onReflexTap: () => void;
  onWyrPick: (pick: WyrPick) => void;
  onWyrNext: () => void;
  onRematch: () => void;
}

const RPS_META: Record<
  RpsMove,
  { emoji: string; labelEn: string; labelBn: string }
> = {
  rock: { emoji: '✊', labelEn: 'Rock', labelBn: 'পাথর' },
  paper: { emoji: '✋', labelEn: 'Paper', labelBn: 'কাগজ' },
  scissors: { emoji: '✌️', labelEn: 'Scissors', labelBn: 'কাঁচি' },
};

function RoundPips({
  wins,
  target,
  tone,
}: {
  wins: number;
  target: number;
  tone: 'teal' | 'amber';
}) {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      {Array.from({ length: target }).map((_, idx) => {
        const filled = idx < wins;
        return (
          <span
            key={idx}
            className={`w-2.5 h-2.5 rounded-full border transition-all duration-300 ${
              filled
                ? tone === 'teal'
                  ? 'bg-teal-500 border-teal-400 scale-110'
                  : 'bg-amber-500 border-amber-400 scale-110'
                : 'bg-transparent border-zinc-300 dark:border-zinc-700'
            }`}
          />
        );
      })}
    </span>
  );
}

// ─── 1. ROCK-PAPER-SCISSORS (BEST OF 3) ────────────────────────────────────────

function RpsPanel({
  game,
  disabled,
  lang,
  hapticsEnabled,
  onRpsMove,
  onRpsNext,
  onRematch,
}: {
  game: RpsClientView;
  disabled: boolean;
  lang: UiLanguage;
  hapticsEnabled: boolean;
  onRpsMove: (move: RpsMove) => void;
  onRpsNext: () => void;
  onRematch: () => void;
}) {
  const revealKey = game.reveal
    ? `${game.matchNumber}:${game.reveal.subRound}:${game.reveal.revealedAt}`
    : '';
  // Crisp 3-2-1 flip reveal animation (650ms total: 3 -> 2 -> 1 -> flipped!)
  const [countdownStep, setCountdownStep] = useState<1 | 2 | 3>(3);
  const [completedRevealKey, setCompletedRevealKey] = useState<string>('');

  useEffect(() => {
    if (!revealKey) {
      setCountdownStep(3);
      return;
    }
    setCountdownStep(3);
    const t1 = window.setTimeout(() => setCountdownStep(2), 210);
    const t2 = window.setTimeout(() => setCountdownStep(1), 420);
    const t3 = window.setTimeout(() => setCompletedRevealKey(revealKey), 650);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [revealKey]);

  const isCountingDown = Boolean(revealKey) && completedRevealKey !== revealKey;
  const showFlipped = Boolean(revealKey) && completedRevealKey === revealKey;

  return (
    <div data-testid="rps-panel" className="space-y-3">
      {/* Best-of-3 Header & Round Pips */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/90 dark:bg-zinc-950/70 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
            {lang === 'bn' ? 'বেস্ট অফ ৩' : 'Best of 3'} ·{' '}
            {lang === 'bn' ? `রাউন্ড ${game.subRound}` : `Round ${game.subRound}`}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono">
          <span
            data-testid="rps-round-score"
            className="inline-flex items-center gap-1.5 text-teal-700 dark:text-teal-300 font-semibold"
          >
            <span>{lang === 'bn' ? 'তুমি' : 'You'}</span>
            <RoundPips
              wins={game.roundScore.you}
              target={game.winsToClinch}
              tone="teal"
            />
          </span>
          <span className="text-zinc-400">vs</span>
          <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-semibold">
            <RoundPips
              wins={game.roundScore.stranger}
              target={game.winsToClinch}
              tone="amber"
            />
            <span>{lang === 'bn' ? 'স্ট্রেঞ্জার' : 'Stranger'}</span>
          </span>
        </div>
      </div>

      {/* Arena: Selection OR 3-2-1 Flip Reveal */}
      {game.reveal ? (
        <div
          data-testid="rps-reveal-stage"
          className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/80 p-4 text-center space-y-3"
        >
          {isCountingDown ? (
            <div className="py-5 flex flex-col items-center justify-center gap-2">
              <span className="text-xs uppercase tracking-widest font-semibold text-teal-600 dark:text-teal-400">
                {lang === 'bn' ? 'শোডাউন হচ্ছে…' : 'Flipping Moves…'}
              </span>
              <span
                key={countdownStep}
                className="font-display text-5xl font-black text-teal-600 dark:text-teal-400 animate-bubble-in tabular-nums"
              >
                {countdownStep}
              </span>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto">
                <div
                  className={`rounded-2xl border p-3 transition-all duration-300 animate-bubble-in ${
                    game.reveal.roundOutcome === 'won'
                      ? 'border-emerald-500/60 bg-emerald-500/10'
                      : game.reveal.roundOutcome === 'lost'
                        ? 'border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/70 opacity-80'
                        : 'border-amber-500/50 bg-amber-500/10'
                  }`}
                >
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {lang === 'bn' ? 'তোমার চাল' : 'You'}
                  </span>
                  <span className="block text-4xl my-1.5" aria-hidden="true">
                    {RPS_META[game.reveal.yourMove].emoji}
                  </span>
                  <span className="block text-xs font-bold text-zinc-900 dark:text-zinc-100">
                    {lang === 'bn'
                      ? RPS_META[game.reveal.yourMove].labelBn
                      : RPS_META[game.reveal.yourMove].labelEn}
                  </span>
                </div>

                <div
                  className={`rounded-2xl border p-3 transition-all duration-300 animate-bubble-in ${
                    game.reveal.roundOutcome === 'lost'
                      ? 'border-rose-500/60 bg-rose-500/10'
                      : game.reveal.roundOutcome === 'won'
                        ? 'border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/70 opacity-80'
                        : 'border-amber-500/50 bg-amber-500/10'
                  }`}
                >
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {lang === 'bn' ? 'স্ট্রেঞ্জার' : 'Stranger'}
                  </span>
                  <span className="block text-4xl my-1.5" aria-hidden="true">
                    {RPS_META[game.reveal.strangerMove].emoji}
                  </span>
                  <span className="block text-xs font-bold text-zinc-900 dark:text-zinc-100">
                    {lang === 'bn'
                      ? RPS_META[game.reveal.strangerMove].labelBn
                      : RPS_META[game.reveal.strangerMove].labelEn}
                  </span>
                </div>
              </div>

              {showFlipped && (
                <div className="space-y-2.5">
                  <div
                    data-testid="rps-outcome-badge"
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                      game.matchFinished
                        ? game.matchStatus === 'won'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : game.reveal.roundOutcome === 'won'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : game.reveal.roundOutcome === 'lost'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {game.matchFinished && <Trophy className="w-3.5 h-3.5" />}
                    <span>
                      {game.matchFinished
                        ? game.matchStatus === 'won'
                          ? lang === 'bn'
                            ? '🏆 তুমি ম্যাচ জিতেছো! (Best of 3)'
                            : '🏆 You won the Best-of-3 match!'
                          : lang === 'bn'
                            ? 'স্ট্রেঞ্জার ম্যাচ জিতেছে — আরেকবার?'
                            : 'Stranger won the match — rematch?'
                        : game.reveal.roundOutcome === 'won'
                          ? lang === 'bn'
                            ? 'তুমি এই রাউন্ড জিতেছো!'
                            : 'You win this round!'
                          : game.reveal.roundOutcome === 'lost'
                            ? lang === 'bn'
                              ? 'স্ট্রেঞ্জার এই রাউন্ড জিতেছে'
                              : 'Stranger takes this round'
                            : lang === 'bn'
                              ? 'ড্র! দুজনেই একই চাল দিয়েছো'
                              : 'Draw! Same move'}
                    </span>
                  </div>

                  <div className="flex justify-center">
                    {game.matchFinished ? (
                      <button
                        type="button"
                        data-testid="rps-rematch-btn"
                        disabled={disabled}
                        onClick={() => {
                          triggerHaptic('tap', hapticsEnabled);
                          onRematch();
                        }}
                        className="min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'আবার খেলো (Rematch)' : 'Instant Rematch'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid="rps-next-round-btn"
                        disabled={disabled}
                        onClick={() => {
                          triggerHaptic('tap', hapticsEnabled);
                          onRpsNext();
                        }}
                        className="min-h-[44px] px-4 rounded-xl border border-teal-500/40 bg-teal-500/10 hover:bg-teal-500/20 text-teal-700 dark:text-teal-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <span>{lang === 'bn' ? 'পরবর্তী রাউন্ড' : 'Next Round'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs px-1">
            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-600 dark:text-zinc-300">
              <Lock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              {game.youLocked
                ? lang === 'bn'
                  ? 'তোমার চাল লক হয়েছে — স্ট্রেঞ্জারের অপেক্ষায়…'
                  : 'Move locked · Waiting for stranger…'
                : game.strangerLocked
                  ? lang === 'bn'
                    ? 'স্ট্রেঞ্জার চাল লক করেছে! এবার তোমার পালা'
                    : 'Stranger locked in! Pick your move'
                  : lang === 'bn'
                    ? 'দুজনেই গোপনে চাল বাছো (একসাথে রিভিল হবে)'
                    : 'Double-blind pick · Reveals simultaneously'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(['rock', 'paper', 'scissors'] as const).map((move) => {
              const meta = RPS_META[move];
              const isSelected = game.yourPendingMove === move;
              return (
                <button
                  key={move}
                  type="button"
                  data-testid={`rps-move-${move}`}
                  disabled={disabled || game.youLocked}
                  onClick={() => {
                    triggerHaptic('tap', hapticsEnabled);
                    onRpsMove(move);
                  }}
                  className={`min-h-[76px] rounded-2xl border p-2.5 flex flex-col items-center justify-center gap-1 transition-all active:scale-[0.96] cursor-pointer disabled:cursor-not-allowed ${
                    isSelected
                      ? 'border-teal-500 bg-teal-500/15 ring-2 ring-teal-500/30 text-teal-800 dark:text-teal-200'
                      : game.youLocked
                        ? 'border-zinc-200 dark:border-zinc-800 bg-stone-50/50 dark:bg-zinc-950/40 opacity-45'
                        : 'border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950/80 hover:border-teal-500/60 hover:bg-teal-500/5 text-zinc-900 dark:text-zinc-100'
                  }`}
                >
                  <span className="text-3xl leading-none" aria-hidden="true">
                    {meta.emoji}
                  </span>
                  <span className="text-xs font-bold">
                    {lang === 'bn' ? meta.labelBn : meta.labelEn}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── 2. REFLEX TAP DUEL (MILLISECOND SPEED BATTLE) ─────────────────────────────

function ReflexPanel({
  game,
  disabled,
  lang,
  hapticsEnabled,
  onReflexTap,
  onRematch,
}: {
  game: ReflexClientView;
  disabled: boolean;
  lang: UiLanguage;
  hapticsEnabled: boolean;
  onReflexTap: () => void;
  onRematch: () => void;
}) {
  const isWaiting = game.phase === 'waiting';
  const isGo = game.phase === 'go';
  const isRoundResult = game.phase === 'round_result';
  const isFinished = game.phase === 'finished';

  return (
    <div data-testid="reflex-panel" className="space-y-3">
      {/* Best-of-3 Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/90 dark:bg-zinc-950/70 px-3 py-2">
        <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5">
          <Zap className="w-3.5 h-3.5 text-emerald-500" />
          {lang === 'bn' ? 'রিফ্লেক্স ডুয়েল' : 'Reflex Duel'} ·{' '}
          {lang === 'bn' ? `রাউন্ড ${game.subRound}` : `Round ${game.subRound}`}
        </span>
        <div className="flex items-center gap-3 text-xs font-mono">
          <span
            data-testid="reflex-round-score"
            className="inline-flex items-center gap-1.5 text-teal-700 dark:text-teal-300 font-semibold"
          >
            <span>{lang === 'bn' ? 'তুমি' : 'You'}</span>
            <RoundPips
              wins={game.roundScore.you}
              target={game.winsToClinch}
              tone="teal"
            />
          </span>
          <span className="text-zinc-400">vs</span>
          <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-semibold">
            <RoundPips
              wins={game.roundScore.stranger}
              target={game.winsToClinch}
              tone="amber"
            />
            <span>{lang === 'bn' ? 'স্ট্রেঞ্জার' : 'Stranger'}</span>
          </span>
        </div>
      </div>

      {/* Main Tactile Reflex Tap Pad */}
      {isWaiting || isGo ? (
        <button
          type="button"
          data-testid="reflex-tap-pad"
          data-phase={game.phase}
          disabled={disabled || (isGo && game.youTapped)}
          onPointerDown={(e) => {
            if (disabled || (isGo && game.youTapped)) return;
            e.preventDefault();
            triggerHaptic(isGo ? 'tap' : 'reveal', hapticsEnabled);
            onReflexTap();
          }}
          onClick={(e) => {
            // Keyboard accessibility fallback (detail === 0 means Enter/Space trigger)
            if (e.detail !== 0 || disabled || (isGo && game.youTapped)) return;
            triggerHaptic(isGo ? 'tap' : 'reveal', hapticsEnabled);
            onReflexTap();
          }}
          className={`w-full min-h-[156px] rounded-2xl border-2 px-4 py-5 flex flex-col items-center justify-center gap-2 text-center select-none touch-manipulation transition-all cursor-pointer disabled:cursor-default ${
            isGo
              ? game.youTapped
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                : 'border-emerald-300 bg-emerald-500 text-zinc-950 shadow-[0_0_32px_rgba(16,185,129,0.5)] active:scale-[0.98]'
              : 'border-amber-500/40 bg-zinc-900 text-zinc-100 dark:bg-zinc-950 hover:border-amber-400/60'
          }`}
        >
          {isWaiting ? (
            <>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[11px] font-mono uppercase tracking-wider">
                {lang === 'bn' ? 'প্রস্তুত হও…' : 'Steady…'}
              </span>
              <span className="font-display text-xl sm:text-2xl font-bold text-white">
                {lang === 'bn'
                  ? 'সবুজ হলেই ট্যাপ করো!'
                  : 'Wait for Neon Green…'}
              </span>
              <span className="text-xs text-zinc-400">
                {lang === 'bn'
                  ? 'আগে ট্যাপ করলে ফাউল হবে (প্রতিপক্ষ পয়েন্ট পাবে)'
                  : "Don't tap early — false start gives opponent the round!"}
              </span>
            </>
          ) : game.youTapped ? (
            <>
              <span className="font-mono text-3xl font-black tabular-nums">
                {game.yourReactionMs}ms
              </span>
              <span className="text-xs font-semibold">
                {lang === 'bn'
                  ? 'ট্যাপ রেকর্ড হয়েছে! স্ট্রেঞ্জারের জন্য অপেক্ষা…'
                  : 'Locked! Waiting for stranger’s tap…'}
              </span>
            </>
          ) : (
            <>
              <span className="font-display text-3xl sm:text-4xl font-black tracking-tight uppercase">
                ⚡ {lang === 'bn' ? 'এখনই ট্যাপ করো!' : 'TAP NOW!'}
              </span>
              <span className="text-xs font-bold text-emerald-950/80">
                {lang === 'bn'
                  ? 'যত দ্রুত পারো ট্যাপ করো!'
                  : 'Fastest millisecond wins the round'}
              </span>
            </>
          )}
        </button>
      ) : (
        <div
          data-testid="reflex-result-card"
          className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/90 dark:bg-zinc-950/80 p-4 text-center space-y-3 animate-bubble-in"
        >
          {game.lastRound?.falseStartBy ? (
            <div className="space-y-1">
              <span
                data-testid="reflex-false-start-badge"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold"
              >
                ⚠️{' '}
                {game.lastRound.falseStartBy === 'you'
                  ? lang === 'bn'
                    ? 'খুব তাড়াতাড়ি ট্যাপ করেছো! (Too early!)'
                    : 'Too early! False start'
                  : lang === 'bn'
                    ? 'স্ট্রেঞ্জার আগে ট্যাপ করেছে! (Too early!)'
                    : 'Stranger tapped too early!'}
              </span>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                {game.lastRound.falseStartBy === 'you'
                  ? lang === 'bn'
                    ? 'এই রাউন্ড স্ট্রেঞ্জার পেলো।'
                    : 'Opponent wins this round.'
                  : lang === 'bn'
                    ? 'এই রাউন্ড তুমি জিতেছো!'
                    : 'You win this round by false-start penalty!'}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div
                data-testid="reflex-ms-readout"
                className="flex items-center justify-center gap-4 font-mono"
              >
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2 min-w-[104px]">
                  <span className="block text-[10px] uppercase text-zinc-500 dark:text-zinc-400">
                    {lang === 'bn' ? 'তুমি' : 'You'}
                  </span>
                  <span
                    className={`block text-xl font-black tabular-nums ${
                      game.lastRound?.roundOutcome === 'won'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    {game.lastRound?.yourMs !== null &&
                    game.lastRound?.yourMs !== undefined
                      ? `${game.lastRound.yourMs}ms`
                      : '—'}
                  </span>
                </div>
                <span className="text-xs font-bold text-zinc-400">VS</span>
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2 min-w-[104px]">
                  <span className="block text-[10px] uppercase text-zinc-500 dark:text-zinc-400">
                    {lang === 'bn' ? 'স্ট্রেঞ্জার' : 'Stranger'}
                  </span>
                  <span
                    className={`block text-xl font-black tabular-nums ${
                      game.lastRound?.roundOutcome === 'lost'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    {game.lastRound?.strangerMs !== null &&
                    game.lastRound?.strangerMs !== undefined
                      ? `${game.lastRound.strangerMs}ms`
                      : '—'}
                  </span>
                </div>
              </div>

              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                  game.lastRound?.roundOutcome === 'won'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : game.lastRound?.roundOutcome === 'lost'
                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                }`}
              >
                {game.lastRound?.roundOutcome === 'won'
                  ? lang === 'bn'
                    ? '⚡ তুমি দ্রুততর ছিলে!'
                    : '⚡ You were faster!'
                  : game.lastRound?.roundOutcome === 'lost'
                    ? lang === 'bn'
                      ? 'স্ট্রেঞ্জার দ্রুততর ছিলো!'
                      : 'Stranger was faster!'
                    : lang === 'bn'
                      ? 'একদম সমান মিলিসেকেন্ড! (Draw)'
                      : 'Exact millisecond tie!'}
              </div>
            </div>
          )}

          {isFinished ? (
            <div className="pt-1 space-y-2">
              <p
                data-testid="reflex-winner-badge"
                className={`text-sm font-bold inline-flex items-center gap-1.5 ${
                  game.matchStatus === 'won'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                <Trophy className="w-4 h-4" />
                {game.matchStatus === 'won'
                  ? lang === 'bn'
                    ? 'চ্যাম্পিয়ন! তুমি রিফ্লেক্স ডুয়েল জিতেছো'
                    : 'Winner! You clinched the Reflex Duel'
                  : lang === 'bn'
                    ? 'স্ট্রেঞ্জার রিফ্লেক্স ডুয়েল জিতেছে'
                    : 'Stranger won the Reflex Duel'}
              </p>
              <div>
                <button
                  type="button"
                  data-testid="reflex-rematch-btn"
                  disabled={disabled}
                  onClick={() => {
                    triggerHaptic('tap', hapticsEnabled);
                    onRematch();
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'আবার খেলো (Rematch)' : 'Play Again'}</span>
                </button>
              </div>
            </div>
          ) : (
            isRoundResult && (
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {lang === 'bn'
                  ? 'পরবর্তী রাউন্ড ২ সেকেন্ডে শুরু হচ্ছে…'
                  : 'Next round starting in 2 seconds…'}
              </p>
            )
          )}
        </div>
      )}
    </div>
  );
}

// ─── 3. WOULD YOU RATHER — POLYTECHNIC EDITION ─────────────────────────────────

function WyrPanel({
  game,
  disabled,
  lang,
  hapticsEnabled,
  onWyrPick,
  onWyrNext,
}: {
  game: WyrClientView;
  disabled: boolean;
  lang: UiLanguage;
  hapticsEnabled: boolean;
  onWyrPick: (pick: WyrPick) => void;
  onWyrNext: () => void;
}) {
  return (
    <div data-testid="wyr-panel" className="space-y-3">
      {/* Dilemma Meta Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-800 dark:text-zinc-100">
          <Sparkles className="w-3.5 h-3.5 text-violet-500" />
          <span>{game.dilemma.tag}</span>
          <span className="text-zinc-400 font-normal">· #{game.round}</span>
        </span>
        <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
          {lang === 'bn'
            ? `মিল: ${game.matchedCount}/${game.totalCompleted}`
            : `Matches: ${game.matchedCount}/${game.totalCompleted}`}
        </span>
      </div>

      {/* Double-blind A vs B Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {(['A', 'B'] as const).map((option) => {
          const text =
            option === 'A' ? game.dilemma.optionA : game.dilemma.optionB;
          const youPicked = game.yourPick === option;
          const strangerPickedThis =
            game.revealed && game.strangerPick === option;
          const bothPickedThis = youPicked && strangerPickedThis;

          return (
            <button
              key={option}
              type="button"
              data-testid={`wyr-option-${option}`}
              disabled={disabled || game.revealed}
              onClick={() => {
                triggerHaptic('tap', hapticsEnabled);
                onWyrPick(option);
              }}
              className={`min-h-[76px] rounded-2xl border p-3.5 text-left transition-all active:scale-[0.98] cursor-pointer disabled:cursor-default space-y-2 ${
                bothPickedThis
                  ? 'border-emerald-500 bg-emerald-500/12 ring-2 ring-emerald-500/25'
                  : youPicked
                    ? 'border-teal-500 bg-teal-500/12 ring-1 ring-teal-500/30'
                    : strangerPickedThis
                      ? 'border-amber-500/70 bg-amber-500/10'
                      : 'border-zinc-200 dark:border-zinc-800 bg-stone-50/90 dark:bg-zinc-950/80 hover:border-teal-500/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-zinc-200/80 dark:bg-zinc-800 text-[11px] font-mono font-bold text-zinc-700 dark:text-zinc-200">
                  {option}
                </span>
                <div className="flex items-center gap-1 flex-wrap justify-end">
                  {youPicked && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-teal-600 text-white">
                      {lang === 'bn' ? 'তুমি' : 'You'}
                    </span>
                  )}
                  {strangerPickedThis && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500 text-zinc-950">
                      {lang === 'bn' ? 'স্ট্রেঞ্জার' : 'Stranger'}
                    </span>
                  )}
                </div>
              </div>
              <p className="text-sm font-semibold leading-relaxed text-zinc-900 dark:text-zinc-100">
                {text}
              </p>
            </button>
          );
        })}
      </div>

      {/* Status OR Simultaneous Flip Result */}
      {game.revealed ? (
        <div
          data-testid="wyr-reveal-banner"
          className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/90 dark:bg-zinc-950/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 animate-bubble-in"
        >
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-bold ${
              game.matched
                ? 'text-emerald-700 dark:text-emerald-300'
                : 'text-amber-700 dark:text-amber-300'
            }`}
          >
            {game.matched ? (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? '🤝 একদম মিলে গেছে! (Same Vibe Match)'
                    : '🤝 Match! Same Polytechnic Wavelength'}
                </span>
              </>
            ) : (
              <>
                <Flame className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? '🔥 বিপরীত চয়েস! (Opposite Vibes)'
                    : '🔥 Opposite Vibes! Debate it in chat'}
                </span>
              </>
            )}
          </span>

          <button
            type="button"
            data-testid="wyr-next-btn"
            disabled={disabled}
            onClick={() => {
              triggerHaptic('tap', hapticsEnabled);
              onWyrNext();
            }}
            className="min-h-[44px] sm:min-h-[36px] px-3.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span>{lang === 'bn' ? 'পরবর্তী প্রশ্ন' : 'Next Dilemma'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400 px-1">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            {game.yourPick
              ? lang === 'bn'
                ? 'তোমার উত্তর লক হয়েছে — স্ট্রেঞ্জার বাছলেই রিভিল হবে!'
                : 'Locked in · Reveals once stranger picks!'
              : game.strangerPicked
                ? lang === 'bn'
                  ? 'স্ট্রেঞ্জার উত্তর দিয়েছে! তোমার চয়েস দাও'
                  : 'Stranger picked! Lock yours to reveal'
                : lang === 'bn'
                  ? 'যেকোনো একটি বেছে নাও (একসাথে রিভিল হবে)'
                  : 'Pick A or B · Both reveal simultaneously'}
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              triggerHaptic('tap', hapticsEnabled);
              onWyrNext();
            }}
            className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline shrink-0 cursor-pointer disabled:opacity-50"
          >
            {lang === 'bn' ? 'অন্য প্রশ্ন' : 'Skip'}
          </button>
        </div>
      )}
    </div>
  );
}

export function ArcadeNewGames(props: ArcadeNewGamesProps) {
  const { game } = props;
  if (game.type === 'rps') {
    return (
      <RpsPanel
        game={game}
        disabled={props.disabled}
        lang={props.lang}
        hapticsEnabled={props.hapticsEnabled}
        onRpsMove={props.onRpsMove}
        onRpsNext={props.onRpsNext}
        onRematch={props.onRematch}
      />
    );
  }
  if (game.type === 'reflex') {
    return (
      <ReflexPanel
        game={game}
        disabled={props.disabled}
        lang={props.lang}
        hapticsEnabled={props.hapticsEnabled}
        onReflexTap={props.onReflexTap}
        onRematch={props.onRematch}
      />
    );
  }
  return (
    <WyrPanel
      game={game}
      disabled={props.disabled}
      lang={props.lang}
      hapticsEnabled={props.hapticsEnabled}
      onWyrPick={props.onWyrPick}
      onWyrNext={props.onWyrNext}
    />
  );
}
