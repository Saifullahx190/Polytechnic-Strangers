import { useEffect, useRef, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  ChevronUp,
  Grid3X3,
  Keyboard,
  RotateCcw,
  Timer,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import type { RoomGameClientView } from '../shared/miniGames';

interface MiniGameDrawerProps {
  open: boolean;
  game: RoomGameClientView | null;
  disabled: boolean;
  onStartGame: (gameType: 'tictactoe' | 'trivia' | 'typing') => void;
  onTicTacToeMove: (cellIndex: number) => void;
  onTriviaAnswer: (optionIndex: number) => void;
  onTypingProgress: (typedText: string) => void;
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
  onRematch,
  onCloseGameForRoom,
  onCollapse,
}: MiniGameDrawerProps) {
  const [typedInput, setTypedInput] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const typingInputRef = useRef<HTMLInputElement | null>(null);

  const typingRoundKey =
    game?.type === 'typing' ? `${game.round}:${game.startedAt}` : '';
  const isTypingActive = game?.type === 'typing' && !game.finished;

  useEffect(() => {
    setTypedInput('');
    setNowMs(Date.now());
    if (typingRoundKey && open) {
      window.setTimeout(() => typingInputRef.current?.focus(), 40);
    }
  }, [typingRoundKey, open]);

  useEffect(() => {
    if (!isTypingActive) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [isTypingActive]);

  if (!open) return null;

  return (
    <section
      aria-label="In-chat mini-game widget"
      data-testid="mini-game-drawer"
      className="shrink-0 max-h-[46dvh] overflow-y-auto overscroll-contain border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md animate-bubble-in"
    >
      <div className="max-w-3xl mx-auto px-3 sm:px-5 py-2.5 sm:py-3 space-y-2.5 sm:space-y-3">
        {/* Top Mode Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 max-w-full overflow-x-auto"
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
          </div>

          <div className="flex items-center gap-1 shrink-0 ml-auto">
            {game && (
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
      </div>
    </section>
  );
}
