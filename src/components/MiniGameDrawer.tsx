import { useEffect, useRef, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  ChevronUp,
  Dices,
  Grid3X3,
  Keyboard,
  Lock,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import type {
  RoomGameClientView,
  RoomGameType,
  TruthOrDareSpinChoice,
  VibeCheckPick,
} from '../shared/miniGames';

interface MiniGameDrawerProps {
  open: boolean;
  game: RoomGameClientView | null;
  disabled: boolean;
  onStartGame: (gameType: RoomGameType) => void;
  onTicTacToeMove: (cellIndex: number) => void;
  onTriviaAnswer: (optionIndex: number) => void;
  onTypingProgress: (typedText: string) => void;
  onTruthOrDareSpin: (choice?: TruthOrDareSpinChoice) => void;
  onVibeCheckAnswer: (questionIndex: number, pick: VibeCheckPick) => void;
  onRematch: () => void;
  onCloseGameForRoom: () => void;
  onCollapse: () => void;
}

export function MiniGameDrawer({
  open,
  game,
  disabled,
  onStartGame,
  onTicTacToeMove,
  onTriviaAnswer,
  onTypingProgress,
  onTruthOrDareSpin,
  onVibeCheckAnswer,
  onRematch,
  onCloseGameForRoom,
  onCollapse,
}: MiniGameDrawerProps) {
  const [typedInput, setTypedInput] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const typingInputRef = useRef<HTMLInputElement | null>(null);
  const tabListRef = useRef<HTMLDivElement | null>(null);

  const typingRoundKey =
    game?.type === 'typing' ? `${game.round}:${game.startedAt}` : '';
  const isTypingActive = game?.type === 'typing' && !game.finished;

  useEffect(() => {
    setTypedInput('');
    setNowMs(Date.now());
    if (typingRoundKey && open) {
      const focusTimer = window.setTimeout(
        () => typingInputRef.current?.focus(),
        40,
      );
      return () => window.clearTimeout(focusTimer);
    }
  }, [typingRoundKey, open]);

  useEffect(() => {
    if (!isTypingActive) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [isTypingActive]);

  useEffect(() => {
    if (!open || !game?.type || !tabListRef.current) return;
    const activeTab = tabListRef.current.querySelector<HTMLElement>(
      '[aria-selected="true"]',
    );
    activeTab?.scrollIntoView({
      behavior: 'smooth',
      inline: 'nearest',
      block: 'nearest',
    });
  }, [open, game?.type]);

  if (!open) return null;

  return (
    <section
      aria-label="In-chat mini-game widget"
      data-testid="mini-game-drawer"
      className="shrink-0 max-h-[56dvh] sm:max-h-[50dvh] overflow-y-auto overscroll-contain border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md animate-bubble-in"
    >
      <div className="max-w-3xl mx-auto px-3 sm:px-5 py-2.5 sm:py-3 space-y-2.5 sm:space-y-3">
        {/* Top Mode Bar — single compact row on mobile & desktop */}
        <div className="flex items-center justify-between gap-1.5 sm:gap-2">
          <div
            ref={tabListRef}
            className="flex-1 min-w-0 inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 overflow-x-auto"
            role="tablist"
            aria-label="Choose mini-game"
          >
            <button
              type="button"
              role="tab"
              aria-selected={game?.type === 'tictactoe'}
              disabled={disabled}
              onClick={() => onStartGame('tictactoe')}
              className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                game?.type === 'tictactoe'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Tic-Tac-Toe</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={game?.type === 'trivia'}
              disabled={disabled}
              onClick={() => onStartGame('trivia')}
              className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                game?.type === 'trivia'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <Brain className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Quiz Duel</span>
            </button>
            <button
              type="button"
              role="tab"
              data-testid="tab-typing-sprint"
              aria-selected={game?.type === 'typing'}
              disabled={disabled}
              onClick={() => onStartGame('typing')}
              className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                game?.type === 'typing'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Speed Sprint</span>
            </button>
            <button
              type="button"
              role="tab"
              data-testid="tab-truth-or-dare"
              aria-selected={game?.type === 'truth_or_dare'}
              disabled={disabled}
              onClick={() => onStartGame('truth_or_dare')}
              className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                game?.type === 'truth_or_dare'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <Dices className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Truth or Dare</span>
            </button>
            <button
              type="button"
              role="tab"
              data-testid="tab-vibe-check"
              aria-selected={game?.type === 'vibe_check'}
              disabled={disabled}
              onClick={() => onStartGame('vibe_check')}
              className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                game?.type === 'vibe_check'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Vibe Check</span>
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0 ml-auto">
            {game &&
              game.type !== 'truth_or_dare' &&
              game.type !== 'vibe_check' && (
                <span
                  data-testid="game-score-readout"
                  className="text-xs font-mono font-semibold text-zinc-700 dark:text-zinc-300 tabular-nums px-1.5 sm:px-2"
                >
                  You {game.score.you} – {game.score.stranger}
                  <span className="hidden min-[380px]:inline"> Stranger</span>
                </span>
              )}
            <button
              type="button"
              onClick={onCollapse}
              aria-label="Collapse game drawer"
              title="Minimize"
              className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            {game && !disabled && (
              <button
                type="button"
                onClick={() => {
                  onCloseGameForRoom();
                  onCollapse();
                }}
                aria-label="End game for both players"
                title="End game"
                className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-rose-600 hover:bg-rose-50 dark:text-zinc-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Picker Empty State */}
        {!game && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onStartGame('tictactoe')}
              className="min-h-[56px] p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/60 hover:border-teal-500/60 text-left transition-colors cursor-pointer disabled:opacity-50"
            >
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Play Tic-Tac-Toe
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Live synced 3×3 match with instant rematch
              </p>
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onStartGame('trivia')}
              className="min-h-[56px] p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/60 hover:border-teal-500/60 text-left transition-colors cursor-pointer disabled:opacity-50"
            >
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                5-Question Tech Duel
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                CST, Electrical, Civil, Mechanical &amp; BTEB rapid trivia
              </p>
            </button>
            <button
              type="button"
              data-testid="pick-typing-sprint-btn"
              disabled={disabled}
              onClick={() => onStartGame('typing')}
              className="min-h-[56px] p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/60 hover:border-teal-500/60 text-left transition-colors cursor-pointer disabled:opacity-50"
            >
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                20s Speed Typing Sprint
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Race Polytechnic &amp; coding lines with live WPM bars
              </p>
            </button>
            <button
              type="button"
              data-testid="pick-truth-or-dare-btn"
              disabled={disabled}
              onClick={() => onStartGame('truth_or_dare')}
              className="min-h-[56px] p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/60 hover:border-amber-500/60 text-left transition-colors cursor-pointer disabled:opacity-50"
            >
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Truth or Dare Spinner
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Synced campus wheel with hilarious BD Polytechnic prompts
              </p>
            </button>
            <button
              type="button"
              data-testid="pick-vibe-check-btn"
              disabled={disabled}
              onClick={() => onStartGame('vibe_check')}
              className="min-h-[56px] p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/60 hover:border-violet-500/60 text-left transition-colors cursor-pointer disabled:opacity-50 sm:col-span-2"
            >
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                3-Question Vibe Check
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Secretly pick A/B on 3 campus choices — flips open together with Compatibility %
              </p>
            </button>
          </div>
        )}

        {/* Tic-Tac-Toe Live Board */}
        {game && game.type === 'tictactoe' && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-1">
            <div
              className="grid grid-cols-3 gap-1.5 w-[162px] sm:w-[186px] shrink-0"
              role="grid"
              aria-label="Tic-Tac-Toe board"
            >
              {game.board.map((cell, idx) => {
                const isWinningCell = game.winningLine?.includes(idx) ?? false;
                const canPlay =
                  !disabled &&
                  game.status === 'playing' &&
                  game.isYourTurn &&
                  cell === null;

                return (
                  <button
                    key={idx}
                    type="button"
                    data-testid={`ttt-cell-${idx}`}
                    disabled={!canPlay}
                    onClick={() => onTicTacToeMove(idx)}
                    aria-label={`Square ${idx + 1}${cell ? `, ${cell}` : ''}`}
                    className={`h-[50px] w-[50px] sm:h-[58px] sm:w-[58px] rounded-xl border text-lg sm:text-xl font-display font-bold flex items-center justify-center transition-all active:scale-95 ${
                      isWinningCell
                        ? 'bg-teal-600 border-teal-600 text-white shadow-xs'
                        : cell === 'X'
                          ? 'bg-teal-50/80 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300'
                          : cell === 'O'
                            ? 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                            : canPlay
                              ? 'bg-stone-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 hover:border-teal-500 dark:hover:border-teal-500 cursor-pointer'
                              : 'bg-stone-50/60 dark:bg-zinc-950/60 border-zinc-200/70 dark:border-zinc-800/70 cursor-default'
                    }`}
                  >
                    {cell}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 w-full sm:w-auto text-center sm:text-left space-y-2">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Round {game.round} · You are{' '}
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {game.yourSymbol}
                </span>
                {game.score.draws > 0 ? ` · ${game.score.draws} draws` : ''}
              </p>

              <p
                data-testid="ttt-status"
                className="text-sm font-semibold text-zinc-900 dark:text-zinc-100"
              >
                {game.status === 'playing'
                  ? game.isYourTurn
                    ? 'Your turn — tap any open square'
                    : "Stranger's turn..."
                  : game.status === 'won'
                    ? 'You won this round!'
                    : game.status === 'lost'
                      ? 'Stranger won this round!'
                      : "It's a draw!"}
              </p>

              {game.status !== 'playing' && !disabled && (
                <button
                  type="button"
                  onClick={onRematch}
                  className="min-h-[44px] sm:min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Instant Rematch</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* 5-Question Tech / Polytechnic Trivia Duel */}
        {game && game.type === 'trivia' && (
          <div className="space-y-3">
            {game.finished ? (
              <div
                data-testid="trivia-finished"
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/60 p-4 flex flex-col sm:flex-row items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                    <Trophy className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {game.score.you > game.score.stranger
                        ? 'You won the Tech Quiz Duel!'
                        : game.score.you < game.score.stranger
                          ? 'Stranger won the Tech Quiz Duel!'
                          : 'Quiz Duel tied!'}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      Final score: You {game.score.you}/{game.totalQuestions} ·
                      Stranger {game.score.stranger}/{game.totalQuestions}
                    </p>
                  </div>
                </div>
                {!disabled && (
                  <button
                    type="button"
                    onClick={onRematch}
                    className="min-h-[44px] sm:min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Instant Rematch</span>
                  </button>
                )}
              </div>
            ) : (
              game.question && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span>
                      Question {game.currentIndex + 1} of {game.totalQuestions} ·{' '}
                      <span className="font-medium text-zinc-700 dark:text-zinc-300">
                        {game.question.topic}
                      </span>
                    </span>
                    <span className="tabular-nums">
                      {game.reveal
                        ? 'Next question…'
                        : game.youAnswered
                          ? 'Waiting for stranger…'
                          : game.strangerAnswered
                            ? 'Stranger answered!'
                            : 'Pick an answer'}
                    </span>
                  </div>

                  <p
                    data-testid="trivia-prompt"
                    className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-snug"
                  >
                    {game.question.prompt}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {game.question.options.map((opt, idx) => {
                      const isYourChoice = game.yourChoice === idx;
                      const isCorrect = game.reveal?.correctIndex === idx;
                      const isWrongChoice =
                        Boolean(game.reveal) && isYourChoice && !isCorrect;

                      let btnStyle =
                        'border-zinc-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/70 text-zinc-800 dark:text-zinc-200 hover:border-teal-500 dark:hover:border-teal-500';
                      if (game.reveal) {
                        if (isCorrect) {
                          btnStyle =
                            'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-100';
                        } else if (isWrongChoice) {
                          btnStyle =
                            'border-rose-400 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200';
                        } else {
                          btnStyle =
                            'border-zinc-200/60 dark:border-zinc-800/60 bg-stone-50/40 dark:bg-zinc-950/40 text-zinc-500 dark:text-zinc-400';
                        }
                      } else if (isYourChoice) {
                        btnStyle =
                          'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-900 dark:text-teal-100';
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          data-testid={`trivia-option-${idx}`}
                          disabled={disabled || game.youAnswered || Boolean(game.reveal)}
                          onClick={() => onTriviaAnswer(idx)}
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-medium text-left flex items-center justify-between gap-2 transition-transform active:scale-[0.99] cursor-pointer disabled:cursor-default ${btnStyle}`}
                        >
                          <span className="min-w-0 truncate">{opt}</span>
                          {game.reveal && isCorrect && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          )}
                          {isWrongChoice && (
                            <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* 20-Second Speed Typing / Tech Sprint */}
        {game && game.type === 'typing' && (() => {
          const remainingMs = game.finished
            ? 0
            : Math.max(0, game.endsAt - nowMs);
          const remainingSecLabel = `${(remainingMs / 1000).toFixed(1)}s`;
          const isLowTime = !game.finished && remainingMs <= 5000;
          const youCompleted = game.you.finishedAt !== null;
          const typingLocked = disabled || game.finished || youCompleted;

          return (
            <div className="space-y-3" data-testid="typing-sprint-panel">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-zinc-500 dark:text-zinc-400">
                  Round {game.round} ·{' '}
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                    {game.promptCategory}
                  </span>
                </span>
                <span
                  data-testid="typing-timer"
                  className={`inline-flex items-center gap-1 font-mono font-semibold tabular-nums px-2 py-0.5 rounded-lg border ${
                    isLowTime
                      ? 'border-rose-400/60 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                      : 'border-zinc-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-200'
                  }`}
                >
                  <Timer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{game.finished ? 'Done' : remainingSecLabel}</span>
                </span>
              </div>

              {/* Dual Live Synchronized Progress Bars + WPM Readouts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div
                  data-testid="typing-you-progress"
                  className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/60 px-3 py-2 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-teal-700 dark:text-teal-300">
                      You {youCompleted ? '✓' : ''}
                    </span>
                    <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200 tabular-nums">
                      {game.you.wpm} WPM · {game.you.progressPct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full w-full origin-left rounded-full bg-gradient-to-r from-teal-500 to-cyan-400 transition-transform duration-150"
                      style={{
                        transform: `scaleX(${Math.max(0.03, game.you.progressPct / 100)})`,
                      }}
                    />
                  </div>
                </div>

                <div
                  data-testid="typing-stranger-progress"
                  className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/60 px-3 py-2 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-amber-700 dark:text-amber-300">
                      Stranger {game.stranger.finishedAt !== null ? '✓' : ''}
                    </span>
                    <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200 tabular-nums">
                      {game.stranger.wpm} WPM · {game.stranger.progressPct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full w-full origin-left rounded-full bg-gradient-to-r from-amber-500 to-orange-400 transition-transform duration-150"
                      style={{
                        transform: `scaleX(${Math.max(0.03, game.stranger.progressPct / 100)})`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {game.finished ? (
                <div
                  data-testid="typing-finished"
                  className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/60 p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                      <Trophy className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {game.status === 'won'
                          ? `You won · ${game.you.wpm} WPM!`
                          : game.status === 'lost'
                            ? `Stranger won · ${game.stranger.wpm} WPM!`
                            : 'Speed Sprint tied!'}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                        You: {game.you.wpm} WPM ({game.you.accuracy}%) · Stranger:{' '}
                        {game.stranger.wpm} WPM ({game.stranger.accuracy}%)
                      </p>
                    </div>
                  </div>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={onRematch}
                      className="min-h-[44px] sm:min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Instant Rematch</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {/* Live Highlighted Target Sentence */}
                  <p
                    data-testid="typing-prompt-text"
                    className="select-none rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-100/80 dark:bg-zinc-950 px-3.5 py-2.5 font-mono text-xs sm:text-sm leading-relaxed break-words"
                  >
                    {game.promptText.split('').map((ch, idx) => {
                      let charClass = 'text-zinc-500 dark:text-zinc-400';
                      if (idx < typedInput.length) {
                        charClass =
                          typedInput[idx] === ch
                            ? 'text-teal-700 dark:text-teal-300 font-semibold'
                            : 'text-rose-600 dark:text-rose-400 bg-rose-500/15 rounded-xs';
                      } else if (idx === typedInput.length) {
                        charClass =
                          'text-zinc-900 dark:text-zinc-100 underline decoration-teal-500 decoration-2 underline-offset-4';
                      }
                      return (
                        <span key={idx} className={charClass}>
                          {ch}
                        </span>
                      );
                    })}
                  </p>

                  {/* Anti-Paste Sprint Input */}
                  <input
                    ref={typingInputRef}
                    type="text"
                    data-testid="typing-sprint-input"
                    value={typedInput}
                    disabled={typingLocked}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    onPaste={(e) => e.preventDefault()}
                    onDrop={(e) => e.preventDefault()}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      if (nextVal.length - typedInput.length > 20) return;
                      setTypedInput(nextVal);
                      onTypingProgress(nextVal);
                    }}
                    placeholder={
                      youCompleted
                        ? 'Finished! Waiting for stranger or timer…'
                        : 'Type the line above as fast as you can (paste disabled)…'
                    }
                    className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 font-mono text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-teal-600 dark:focus:border-teal-500 focus:ring-2 focus:ring-teal-600/20 disabled:opacity-60"
                  />
                </div>
              )}
            </div>
          );
        })()}

        {/* Synchronized "Truth or Dare — Polytechnic Edition" Spinner */}
        {game && game.type === 'truth_or_dare' && (
          <div
            data-testid="truth-or-dare-panel"
            className="flex flex-col sm:flex-row items-center gap-4 py-1"
          >
            {/* Precision Engineering Blueprint 6-Slice Wheel */}
            <div className="relative w-32 h-32 sm:w-36 sm:h-36 shrink-0 flex items-center justify-center">
              {/* Fixed 12 o'clock Pointer */}
              <div
                aria-hidden="true"
                className="absolute -top-1 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[7px] border-r-[7px] border-t-[12px] border-l-transparent border-r-transparent border-t-zinc-900 dark:border-t-white drop-shadow-xs"
              />
              <div
                data-testid="tod-wheel"
                data-wheel-degrees={game.wheelDegrees}
                className="w-full h-full rounded-full p-1 bg-zinc-200/80 dark:bg-zinc-800 shadow-inner transition-transform duration-[1150ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:duration-0 will-change-transform"
                style={{ transform: `rotate(${game.wheelDegrees}deg)` }}
              >
                <svg
                  viewBox="0 0 120 120"
                  className="w-full h-full rounded-full"
                  role="img"
                  aria-label="Truth or Dare wheel"
                >
                  {/* 6 alternating 60-degree wedges starting from 12 o'clock (-90deg) */}
                  <path d="M60,60 L60,4 A56,56 0 0,1 108.5,32 Z" fill="#0d9488" />
                  <path d="M60,60 L108.5,32 A56,56 0 0,1 108.5,88 Z" fill="#d97706" />
                  <path d="M60,60 L108.5,88 A56,56 0 0,1 60,116 Z" fill="#0f766e" />
                  <path d="M60,60 L60,116 A56,56 0 0,1 11.5,88 Z" fill="#e11d48" />
                  <path d="M60,60 L11.5,88 A56,56 0 0,1 11.5,32 Z" fill="#0891b2" />
                  <path d="M60,60 L11.5,32 A56,56 0 0,1 60,4 Z" fill="#ea580c" />
                  {/* Crisp radial slice borders */}
                  <g stroke="rgba(255,255,255,0.35)" strokeWidth="1.2">
                    <line x1="60" y1="60" x2="60" y2="4" />
                    <line x1="60" y1="60" x2="108.5" y2="32" />
                    <line x1="60" y1="60" x2="108.5" y2="88" />
                    <line x1="60" y1="60" x2="60" y2="116" />
                    <line x1="60" y1="60" x2="11.5" y2="88" />
                    <line x1="60" y1="60" x2="11.5" y2="32" />
                  </g>
                  {/* Wedge labels */}
                  <g
                    fill="#ffffff"
                    fontSize="8.5"
                    fontWeight="700"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    style={{ fontFamily: 'ui-monospace, monospace' }}
                  >
                    <text x="79" y="27" transform="rotate(30 79 27)">
                      TRUTH
                    </text>
                    <text x="98" y="60" transform="rotate(90 98 60)">
                      DARE
                    </text>
                    <text x="79" y="93" transform="rotate(150 79 93)">
                      TRUTH
                    </text>
                    <text x="41" y="93" transform="rotate(210 41 93)">
                      DARE
                    </text>
                    <text x="22" y="60" transform="rotate(270 22 60)">
                      TRUTH
                    </text>
                    <text x="41" y="27" transform="rotate(330 41 27)">
                      DARE
                    </text>
                  </g>
                  {/* Center Hub */}
                  <circle
                    cx="60"
                    cy="60"
                    r="13"
                    fill="#090d16"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <circle cx="60" cy="60" r="4" fill="#14b8a6" />
                </svg>
              </div>
            </div>

            {/* Prompt Stage & Controls */}
            <div className="flex-1 w-full min-w-0 space-y-2.5">
              {game.lastSpin ? (
                <div
                  key={game.lastSpin.spinId}
                  data-testid="tod-prompt-card"
                  data-tod-mode={game.lastSpin.mode}
                  className={`animate-bubble-in rounded-2xl border p-3.5 space-y-1.5 ${
                    game.lastSpin.mode === 'truth'
                      ? 'border-teal-500/45 bg-teal-50/75 dark:bg-teal-950/35'
                      : 'border-amber-500/45 bg-amber-50/75 dark:bg-amber-950/35'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span
                      className={`font-mono font-bold uppercase tracking-wider ${
                        game.lastSpin.mode === 'truth'
                          ? 'text-teal-700 dark:text-teal-300'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {game.lastSpin.mode === 'truth' ? 'TRUTH' : 'DARE'} ·{' '}
                      {game.lastSpin.tag}
                    </span>
                    <span
                      data-testid="tod-target-role"
                      className="font-mono text-zinc-600 dark:text-zinc-300 tabular-nums"
                    >
                      {game.lastSpin.targetRole === 'you'
                        ? 'Your turn!'
                        : "Stranger's turn!"}{' '}
                      · #{game.lastSpin.spinId}
                    </span>
                  </div>
                  <p
                    data-testid="tod-prompt-text"
                    className="text-sm sm:text-[15px] font-semibold text-zinc-900 dark:text-zinc-50 leading-snug"
                  >
                    {game.lastSpin.text}
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-stone-50/70 dark:bg-zinc-950/50 p-3.5 space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Truth or Dare · Polytechnic Edition
                  </p>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    Tap Spin below — both screens spin together and land on the exact same campus Truth or Dare!
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="tod-spin-random-btn"
                  disabled={disabled}
                  onClick={() => onTruthOrDareSpin('random')}
                  className="min-h-[44px] sm:min-h-[38px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  <Dices className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{game.lastSpin ? 'Spin Again' : 'Spin Wheel'}</span>
                </button>
                <button
                  type="button"
                  data-testid="tod-spin-truth-btn"
                  disabled={disabled}
                  onClick={() => onTruthOrDareSpin('truth')}
                  className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-xl border border-teal-500/45 bg-teal-500/10 hover:bg-teal-500/20 text-teal-700 dark:text-teal-300 text-xs font-semibold transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  Truth
                </button>
                <button
                  type="button"
                  data-testid="tod-spin-dare-btn"
                  disabled={disabled}
                  onClick={() => onTruthOrDareSpin('dare')}
                  className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-xl border border-amber-500/45 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  Dare
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Rapid "3-Question Vibe Check" (Double-Blind Secret A/B -> Synced Flip Reveal) */}
        {game && game.type === 'vibe_check' && (
          <div className="space-y-2.5" data-testid="vibe-check-panel">
            {/* Top Status / Compatibility Result Banner */}
            {game.revealed && game.compatibilityPct !== null ? (
              <div
                data-testid="vibe-revealed-banner"
                className="animate-bubble-in rounded-2xl border border-violet-500/45 bg-gradient-to-r from-teal-500/10 via-violet-500/10 to-amber-500/10 px-3.5 py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    data-testid="vibe-compatibility-badge"
                    className={`px-3 py-1.5 rounded-xl font-mono text-sm sm:text-base font-bold tabular-nums shrink-0 shadow-xs ${
                      game.compatibilityPct >= 67
                        ? 'bg-emerald-600 text-white shadow-emerald-500/25'
                        : game.compatibilityPct >= 33
                          ? 'bg-amber-500 text-zinc-950 shadow-amber-500/25'
                          : 'bg-violet-600 text-white shadow-violet-500/25'
                    }`}
                  >
                    {game.compatibilityPct}%
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-50 leading-snug">
                      {game.verdict}
                    </p>
                    <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                      Matched {game.matchedCount}/{game.questions.length} · Round{' '}
                      {game.round}
                    </p>
                  </div>
                </div>
                {!disabled && (
                  <button
                    type="button"
                    data-testid="vibe-rematch-btn"
                    onClick={onRematch}
                    className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-transform active:scale-[0.98] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>New 3 Questions</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-zinc-700 dark:text-zinc-300">
                  <Lock
                    className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Secret picks flip open together once both finish</span>
                </span>
                <span
                  data-testid="vibe-progress-status"
                  className="font-mono text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 tabular-nums"
                >
                  You {game.yourAnsweredCount}/3 · Stranger{' '}
                  {game.strangerAnsweredCount}/3
                </span>
              </div>
            )}

            {/* 3 Rapid-Fire A/B Choice Cards */}
            <div className="space-y-2">
              {game.questions.map((q, qIdx) => {
                const yourPick = game.yourPicks[qIdx];
                const strangerPick = game.strangerPicks?.[qIdx] ?? null;
                const isMatch =
                  game.revealed &&
                  yourPick !== null &&
                  yourPick === strangerPick;

                if (game.revealed) {
                  const yourLabel = yourPick === 'A' ? q.optionA : q.optionB;
                  const strangerLabel =
                    strangerPick === 'A' ? q.optionA : q.optionB;

                  return (
                    <div
                      key={q.id}
                      data-testid={`vibe-reveal-row-${qIdx}`}
                      className={`animate-bubble-in rounded-xl border px-3 py-2.5 space-y-1.5 ${
                        isMatch
                          ? 'border-emerald-500/45 bg-emerald-50/70 dark:bg-emerald-950/35'
                          : 'border-zinc-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {qIdx + 1}. {q.prompt}
                        </span>
                        <span
                          className={`font-mono text-[11px] font-semibold shrink-0 ${
                            isMatch
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {isMatch ? '✓ Match' : '≠ Split'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px] sm:text-xs">
                        <div className="rounded-lg bg-white/80 dark:bg-zinc-900/80 border border-zinc-200/70 dark:border-zinc-800 px-2.5 py-1.5">
                          <span className="text-zinc-500 dark:text-zinc-400">
                            You:{' '}
                          </span>
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {yourLabel}
                          </span>
                        </div>
                        <div className="rounded-lg bg-white/80 dark:bg-zinc-900/80 border border-zinc-200/70 dark:border-zinc-800 px-2.5 py-1.5">
                          <span className="text-zinc-500 dark:text-zinc-400">
                            Stranger:{' '}
                          </span>
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {strangerLabel}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={q.id}
                    className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-stone-50/75 dark:bg-zinc-950/55 px-3 py-2 space-y-1.5"
                  >
                    <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                      <span className="font-mono text-zinc-500 dark:text-zinc-400 mr-1.5">
                        Q{qIdx + 1}
                      </span>
                      {q.prompt}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {(['A', 'B'] as const).map((choice) => {
                        const label = choice === 'A' ? q.optionA : q.optionB;
                        const active = yourPick === choice;
                        return (
                          <button
                            key={choice}
                            type="button"
                            data-testid={`vibe-q${qIdx}-${choice}`}
                            aria-pressed={active}
                            disabled={disabled}
                            onClick={() => onVibeCheckAnswer(qIdx, choice)}
                            className={`min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-medium text-left flex items-center gap-1.5 transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-50 ${
                              active
                                ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/50 text-violet-900 dark:text-violet-100 shadow-xs'
                                : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:border-violet-400 dark:hover:border-violet-500'
                            }`}
                          >
                            <span
                              className={`font-mono text-[10px] font-bold w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                                active
                                  ? 'bg-violet-600 text-white'
                                  : 'bg-stone-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                              }`}
                            >
                              {choice}
                            </span>
                            <span className="leading-tight break-words">
                              {label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {!game.revealed && game.yourLocked && !game.strangerLocked && (
              <p
                data-testid="vibe-waiting-stranger"
                className="text-center text-xs font-medium text-violet-700 dark:text-violet-300 flex items-center justify-center gap-1.5 pt-0.5"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  All 3 locked! Waiting for Stranger ({game.strangerAnsweredCount}
                  /3)…
                </span>
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
