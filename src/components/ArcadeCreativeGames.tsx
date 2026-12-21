import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Dices,
  Lightbulb,
  Palette,
  RotateCcw,
  Send,
  Sparkles,
  Timer,
  Trophy,
} from 'lucide-react';
import {
  HANGMAN_MAX_WORD_LEN,
  HANGMAN_MIN_WORD_LEN,
  HANGMAN_PRESET_WORDS,
  type HangmanClientView,
  type PictionaryClientView,
} from '../shared/miniGames';
import type { SketchStroke } from '../shared/sketchpad';
import type { UiLanguage } from '../shared/i18n';
import { triggerHaptic } from '../utils/haptics';
import { BlueprintSketchpad } from './BlueprintSketchpad';

export interface ArcadeCreativeGamesProps {
  game: PictionaryClientView | HangmanClientView;
  sketchStrokes: SketchStroke[];
  disabled: boolean;
  isSocketConnected: boolean;
  isP2pActive: boolean;
  remoteCursor: { x: number; y: number } | null;
  lang: UiLanguage;
  hapticsEnabled: boolean;
  onEmitStroke: (stroke: SketchStroke) => void;
  onEmitCursor: (cursor: { x: number; y: number } | null) => void;
  onClearSketchpad: () => void;
  onPictionaryGuess: (guess: string) => void;
  onPictionaryNext: () => void;
  onHangmanSetWord: (payload: {
    mode: 'preset' | 'custom';
    presetId?: string;
    word?: string;
    hint?: string;
  }) => void;
  onHangmanGuess: (letter: string) => void;
  onRematch: () => void;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const QUICK_PRESET_SAMPLE = HANGMAN_PRESET_WORDS.slice(0, 6);

// ---------------------------------------------------------------------------
// Blueprint SVG Hangman Figure (6 wrong tries -> 6 crisp geometric parts)
// ---------------------------------------------------------------------------
function HangmanBlueprintSvg({ wrongCount }: { wrongCount: number }) {
  const strokeAccent = wrongCount >= 5 ? '#fb7185' : '#22d3ee';
  return (
    <svg
      viewBox="0 0 140 132"
      className="h-28 w-28 sm:h-32 sm:w-32 shrink-0 rounded-xl border border-slate-700/80 bg-[#081220] p-1.5"
      role="img"
      aria-label={`Hangman diagram: ${wrongCount} of 6 wrong tries`}
    >
      {/* Blueprint drafting grid lines */}
      <g stroke="rgba(56, 189, 248, 0.12)" strokeWidth="0.7">
        <line x1="0" y1="33" x2="140" y2="33" />
        <line x1="0" y1="66" x2="140" y2="66" />
        <line x1="0" y1="99" x2="140" y2="99" />
        <line x1="35" y1="0" x2="35" y2="132" />
        <line x1="70" y1="0" x2="70" y2="132" />
        <line x1="105" y1="0" x2="105" y2="132" />
      </g>

      {/* Base Gallows Frame */}
      <g stroke="#64748b" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <line x1="18" y1="118" x2="88" y2="118" />
        <line x1="36" y1="118" x2="36" y2="16" />
        <line x1="36" y1="16" x2="94" y2="16" />
        <line x1="36" y1="34" x2="54" y2="16" />
        <line x1="94" y1="16" x2="94" y2="30" />
      </g>

      {/* 6 Progressive Wrong-Try Parts */}
      <g
        stroke={strokeAccent}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        {/* 1. Head */}
        {wrongCount >= 1 && <circle cx="94" cy="42" r="11" />}
        {/* 2. Body */}
        {wrongCount >= 2 && <line x1="94" y1="53" x2="94" y2="85" />}
        {/* 3. Left Arm */}
        {wrongCount >= 3 && <line x1="94" y1="61" x2="76" y2="74" />}
        {/* 4. Right Arm */}
        {wrongCount >= 4 && <line x1="94" y1="61" x2="112" y2="74" />}
        {/* 5. Left Leg */}
        {wrongCount >= 5 && <line x1="94" y1="85" x2="79" y2="106" />}
        {/* 6. Right Leg */}
        {wrongCount >= 6 && <line x1="94" y1="85" x2="109" y2="106" />}
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// 1. Blueprint Sketch & Guess (45-Second Pictionary)
// ---------------------------------------------------------------------------
function PictionaryPanel({
  game,
  sketchStrokes,
  disabled,
  isSocketConnected,
  isP2pActive,
  remoteCursor,
  lang,
  hapticsEnabled,
  onEmitStroke,
  onEmitCursor,
  onClearSketchpad,
  onPictionaryGuess,
  onPictionaryNext,
}: {
  game: PictionaryClientView;
  sketchStrokes: SketchStroke[];
  disabled: boolean;
  isSocketConnected: boolean;
  isP2pActive: boolean;
  remoteCursor: { x: number; y: number } | null;
  lang: UiLanguage;
  hapticsEnabled: boolean;
  onEmitStroke: (stroke: SketchStroke) => void;
  onEmitCursor: (cursor: { x: number; y: number } | null) => void;
  onClearSketchpad: () => void;
  onPictionaryGuess: (guess: string) => void;
  onPictionaryNext: () => void;
}) {
  const [guessText, setGuessText] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isDrawer = game.role === 'drawer';
  const isDrawingPhase = game.phase === 'drawing';

  useEffect(() => {
    setGuessText('');
    setNowMs(Date.now());
  }, [game.round, game.startedAt]);

  useEffect(() => {
    if (!isDrawingPhase) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [isDrawingPhase]);

  const remainingMs = isDrawingPhase ? Math.max(0, game.endsAt - nowMs) : 0;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progressRatio = Math.max(0, Math.min(1, remainingMs / 45_000));
  const isLowTime = isDrawingPhase && remainingSec <= 10;

  const handleSubmitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guessText.trim();
    if (!trimmed || disabled || isDrawer || !isDrawingPhase) return;
    if (hapticsEnabled) triggerHaptic('tap', hapticsEnabled);
    onPictionaryGuess(trimmed);
    setGuessText('');
  };

  return (
    <div className="space-y-2.5" data-testid="pictionary-panel">
      {/* Round Header + Role + 45s Countdown Bar */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/90 dark:bg-zinc-950/75 p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span
              data-testid="pictionary-role-badge"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                isDrawer
                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/35'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35'
              }`}
            >
              <Palette className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                {isDrawer
                  ? lang === 'bn'
                    ? 'তুমি আঁকছো'
                    : 'You Draw'
                  : lang === 'bn'
                    ? 'তুমি অনুমান করবে'
                    : 'You Guess'}
              </span>
            </span>
            <span className="rounded-md bg-zinc-200/80 dark:bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-600 dark:text-zinc-300">
              R{game.round} · {game.category}
            </span>
          </div>

          <span
            data-testid="pictionary-timer"
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
              isLowTime
                ? 'border-rose-400/60 bg-rose-500/15 text-rose-600 dark:text-rose-400'
                : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100'
            }`}
          >
            <Timer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isDrawingPhase ? `${remainingSec}s` : 'Done'}</span>
          </span>
        </div>

        {/* Secret Word (Drawer) or Masked Blanks (Guesser) */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          {isDrawer || !isDrawingPhase ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {isDrawingPhase
                  ? lang === 'bn'
                    ? 'আঁকার শব্দ:'
                    : 'Draw this:'
                  : lang === 'bn'
                    ? 'সঠিক শব্দ:'
                    : 'Word:'}
              </span>
              <span
                data-testid="pictionary-secret-word"
                className="font-display text-base sm:text-lg font-extrabold tracking-wide text-teal-700 dark:text-cyan-300"
              >
                {game.secretWord}
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-testid="pictionary-masked-word"
                className="font-mono text-sm sm:text-base font-bold tracking-widest text-zinc-900 dark:text-zinc-100"
              >
                {game.maskedWord}
              </span>
              <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                ({game.wordLength})
              </span>
            </div>
          )}

          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
            💡 {game.hintBn}
          </span>
        </div>

        {/* Smooth 45s Progress Bar */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
          <div
            className={`h-full w-full origin-left rounded-full transition-transform duration-200 ${
              isLowTime
                ? 'bg-gradient-to-r from-rose-500 to-amber-500'
                : 'bg-gradient-to-r from-teal-500 to-cyan-400'
            }`}
            style={{ transform: `scaleX(${progressRatio})` }}
          />
        </div>
      </div>

      {/* Shared Blueprint Drafting Canvas (Direct P2P when open, automatic WS fallback) */}
      <BlueprintSketchpad
        strokes={sketchStrokes}
        disabled={disabled || !isSocketConnected || !isDrawingPhase}
        readOnly={!isDrawer || !isDrawingPhase}
        isP2pActive={isP2pActive}
        remoteCursor={remoteCursor}
        embedded
        lang={lang}
        placeholderText={
          isDrawer
            ? lang === 'bn'
              ? `"${game.secretWord}" এঁকে সঙ্গীকে বোঝাও!`
              : `Sketch "${game.secretWord}" so your partner guesses it!`
            : lang === 'bn'
              ? 'সঙ্গী আঁকা শুরু করলেই এখানে লাইভ দেখা যাবে…'
              : 'Watch the live sketch and type your guess below…'
        }
        onEmitStroke={onEmitStroke}
        onEmitCursor={onEmitCursor}
        onClearBoard={onClearSketchpad}
      />

      {/* Live Guesses Feed */}
      {game.guesses.length > 0 && (
        <div
          data-testid="pictionary-guesses-feed"
          className="flex flex-wrap items-center gap-1.5 max-h-20 overflow-y-auto"
        >
          {game.guesses.map((g) => (
            <span
              key={g.id}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium ${
                g.correct
                  ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold'
                  : 'border border-zinc-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              {g.correct && <CheckCircle2 className="h-3 w-3 shrink-0" />}
              <span>{g.text}</span>
            </span>
          ))}
        </div>
      )}

      {/* Dedicated Live Guess Input Bar (for Guesser during active drawing) */}
      {isDrawingPhase && !isDrawer && (
        <form onSubmit={handleSubmitGuess} className="flex items-center gap-2">
          <input
            type="text"
            data-testid="pictionary-guess-input"
            value={guessText}
            disabled={disabled}
            maxLength={48}
            autoComplete="off"
            onChange={(e) => setGuessText(e.target.value)}
            placeholder={
              lang === 'bn'
                ? 'শব্দটি অনুমান করে লেখো (যেমন: Multimeter)…'
                : 'Type your guess (e.g. Multimeter)…'
            }
            className="min-h-[44px] flex-1 min-w-0 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
          />
          <button
            type="submit"
            data-testid="pictionary-guess-submit"
            disabled={disabled || !guessText.trim()}
            className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-3.5 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-45 cursor-pointer"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span className="hidden min-[380px]:inline">
              {lang === 'bn' ? 'পাঠাও' : 'Guess'}
            </span>
          </button>
        </form>
      )}

      {/* Round Result Card + 1-Tap Role Swap */}
      {!isDrawingPhase && (
        <div
          data-testid="pictionary-round-over"
          className="animate-bubble-in rounded-2xl border border-teal-500/35 bg-teal-50/75 dark:bg-teal-950/35 p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-teal-700 dark:text-teal-300">
              {game.outcome === 'guessed' ? (
                <Trophy className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                {game.outcome === 'guessed'
                  ? lang === 'bn'
                    ? `সঠিক অনুমান! শব্দটি ছিল "${game.secretWord}"`
                    : `Nailed it! Word was "${game.secretWord}"`
                  : lang === 'bn'
                    ? `সময় শেষ! শব্দটি ছিল "${game.secretWord}"`
                    : `Time's up! Word was "${game.secretWord}"`}
              </p>
              <p className="text-xs font-mono text-zinc-600 dark:text-zinc-300 tabular-nums">
                {game.outcome === 'guessed'
                  ? `Guesser +${game.lastGuesserPoints} pts · Drawer +${game.lastDrawerPoints} pts`
                  : lang === 'bn'
                    ? 'পরের রাউন্ডে রোল অদল-বদল হবে!'
                    : 'Roles swap automatically next round!'}
              </p>
            </div>
          </div>

          {!disabled && (
            <button
              type="button"
              data-testid="pictionary-next-btn"
              onClick={() => {
                if (hapticsEnabled) triggerHaptic('tap', hapticsEnabled);
                onPictionaryNext();
              }}
              className="min-h-[44px] w-full sm:w-auto shrink-0 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-4 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'bn' ? 'রোল বদলাও ও পরের রাউন্ড' : 'Swap Roles & Next Round'}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Campus Word Guess (Hangman)
// ---------------------------------------------------------------------------
function HangmanPanel({
  game,
  disabled,
  lang,
  hapticsEnabled,
  onHangmanSetWord,
  onHangmanGuess,
  onRematch,
}: {
  game: HangmanClientView;
  disabled: boolean;
  lang: UiLanguage;
  hapticsEnabled: boolean;
  onHangmanSetWord: (payload: {
    mode: 'preset' | 'custom';
    presetId?: string;
    word?: string;
    hint?: string;
  }) => void;
  onHangmanGuess: (letter: string) => void;
  onRematch: () => void;
}) {
  const [customWord, setCustomWord] = useState('');
  const [customHint, setCustomHint] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const isSetter = game.role === 'setter';

  useEffect(() => {
    setCustomWord('');
    setCustomHint('');
    setLocalError(null);
  }, [game.round, game.phase]);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customWord.trim().toUpperCase();
    if (cleaned.length < HANGMAN_MIN_WORD_LEN || cleaned.length > HANGMAN_MAX_WORD_LEN) {
      setLocalError(
        lang === 'bn'
          ? '৪ থেকে ১২ অক্ষরের ইংরেজি শব্দ লেখো।'
          : `Word must be ${HANGMAN_MIN_WORD_LEN}–${HANGMAN_MAX_WORD_LEN} letters.`,
      );
      return;
    }
    if (!/^[A-Z]+$/.test(cleaned)) {
      setLocalError(
        lang === 'bn'
          ? 'শুধু ইংরেজি A–Z অক্ষর ব্যবহার করো (স্পেস ছাড়া)।'
          : 'Use English letters A–Z only (no spaces).',
      );
      return;
    }
    setLocalError(null);
    if (hapticsEnabled) triggerHaptic('tap', hapticsEnabled);
    onHangmanSetWord({
      mode: 'custom',
      word: cleaned,
      hint: customHint.trim(),
    });
  };

  // Phase 1: Word Setter picks a preset or types a custom 4–12 letter word
  if (game.phase === 'choosing') {
    if (!isSetter) {
      return (
        <div
          data-testid="hangman-waiting-setter"
          className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-stone-50/80 dark:bg-zinc-950/60 p-5 text-center space-y-2"
        >
          <p className="text-xs font-mono uppercase tracking-wider text-teal-600 dark:text-teal-400">
            Round {game.round} · Campus Word Guess
          </p>
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {lang === 'bn'
              ? '⏳ সঙ্গী তোমার জন্য একটি গোপন শব্দ বেছে নিচ্ছে…'
              : '⏳ Stranger is picking a secret campus word for you…'}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {lang === 'bn'
              ? '৬টি ভুল চেষ্টার আগেই শব্দটি বের করতে হবে!'
              : 'You will have 6 tries to crack the word.'}
          </p>
        </div>
      );
    }

    return (
      <div data-testid="hangman-setter-picker" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
              {lang === 'bn'
                ? 'রাউন্ড ' + game.round + ' · একটি গোপন শব্দ সেট করো'
                : `Round ${game.round} · Set a Secret Word`}
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {lang === 'bn'
                ? 'প্রিসেট থেকে র‍্যান্ডম নাও অথবা নিজের ৪–১২ অক্ষরের ইংরেজি শব্দ দাও।'
                : 'Pick an instant Polytechnic word or enter your own 4–12 letter word.'}
            </p>
          </div>
          <button
            type="button"
            data-testid="hangman-random-btn"
            disabled={disabled}
            onClick={() => {
              if (hapticsEnabled) triggerHaptic('tap', hapticsEnabled);
              onHangmanSetWord({ mode: 'preset' });
            }}
            className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Dices className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{lang === 'bn' ? 'র‍্যান্ডম শব্দ' : 'Random Word'}</span>
          </button>
        </div>

        {/* Quick Preset Chips */}
        <div className="flex flex-wrap gap-1.5">
          {QUICK_PRESET_SAMPLE.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-testid={`hangman-preset-${preset.id}`}
              disabled={disabled}
              onClick={() => {
                if (hapticsEnabled) triggerHaptic('tap', hapticsEnabled);
                onHangmanSetWord({ mode: 'preset', presetId: preset.id });
              }}
              className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 hover:border-teal-500/60 text-xs font-mono font-semibold text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
            >
              {preset.word}
            </button>
          ))}
        </div>

        {/* Custom Word Form */}
        <form
          onSubmit={handleCustomSubmit}
          className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/70 p-3 space-y-2"
        >
          <p className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
            {lang === 'bn'
              ? 'অথবা নিজের কাস্টম শব্দ লেখো (৪–১২ অক্ষর, A–Z):'
              : 'Or type a custom word (4–12 letters, A–Z):'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              data-testid="hangman-custom-word-input"
              value={customWord}
              maxLength={HANGMAN_MAX_WORD_LEN}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => {
                setCustomWord(e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase());
                setLocalError(null);
              }}
              placeholder="e.g. CIRCUIT"
              className="min-h-[44px] w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 font-mono text-sm uppercase tracking-wider text-zinc-900 dark:text-zinc-100 placeholder:normal-case placeholder:tracking-normal placeholder:text-zinc-400 focus:border-teal-500 focus:outline-none"
            />
            <input
              type="text"
              data-testid="hangman-custom-hint-input"
              value={customHint}
              maxLength={48}
              autoComplete="off"
              onChange={(e) => setCustomHint(e.target.value)}
              placeholder={
                lang === 'bn' ? 'ঐচ্ছিক হিন্ট (যেমন: ইলেকট্রনিক্স ল্যাব)' : 'Optional short hint…'
              }
              className="min-h-[44px] w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-teal-500 focus:outline-none"
            />
          </div>
          {localError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {localError}
            </p>
          )}
          <button
            type="submit"
            data-testid="hangman-custom-submit"
            disabled={disabled || customWord.trim().length < HANGMAN_MIN_WORD_LEN}
            className="min-h-[44px] w-full sm:w-auto px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-bold transition-colors disabled:opacity-45 cursor-pointer"
          >
            {lang === 'bn' ? 'কাস্টম শব্দ লক করো →' : 'Lock Custom Word →'}
          </button>
        </form>
      </div>
    );
  }

  // Phase 2 & 3: Active Guessing / Won / Lost
  const isFinished = game.phase === 'won' || game.phase === 'lost';
  const triesLeft = Math.max(0, game.maxWrong - game.wrongCount);

  return (
    <div data-testid="hangman-play-panel" className="space-y-3">
      {/* Diagram + Word Slots + Status */}
      <div className="flex flex-col sm:flex-row items-center gap-3.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/90 dark:bg-zinc-950/75 p-3">
        <HangmanBlueprintSvg wrongCount={game.wrongCount} />

        <div className="flex-1 w-full min-w-0 space-y-2.5 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2 text-xs">
            <span className="font-mono font-semibold text-zinc-500 dark:text-zinc-400">
              R{game.round} · {isSetter ? (lang === 'bn' ? 'তুমি শব্দ দিয়েছো' : 'You Set Word') : (lang === 'bn' ? 'তুমি অনুমান করছো' : 'Your Guess')}
            </span>
            <span
              data-testid="hangman-tries-left"
              className={`rounded-lg px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                triesLeft <= 2
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  : 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
              }`}
            >
              {triesLeft}/{game.maxWrong} {lang === 'bn' ? 'সুযোগ বাকি' : 'tries left'}
            </span>
          </div>

          {/* Masked / Revealed Letter Slots */}
          <div
            data-testid="hangman-word-slots"
            className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5"
          >
            {game.displayLetters.map((ch, idx) => (
              <span
                key={idx}
                className={`inline-flex h-9 w-7 sm:h-10 sm:w-8 items-center justify-center rounded-lg border-b-2 font-mono text-base sm:text-lg font-extrabold ${
                  ch
                    ? game.phase === 'lost' && !game.guessedLetters.includes(ch)
                      ? 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                      : 'border-teal-500 bg-teal-500/10 text-zinc-900 dark:text-cyan-200'
                    : 'border-zinc-400 dark:border-zinc-600 bg-white/80 dark:bg-zinc-900 text-transparent'
                }`}
              >
                {ch ?? '_'}
              </span>
            ))}
          </div>

          {game.hint && (
            <p className="inline-flex items-center gap-1 rounded-lg bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 text-xs text-amber-800 dark:text-amber-200">
              <Lightbulb className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{game.hint}</span>
            </p>
          )}

          {isSetter && !isFinished && game.secretWord && (
            <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
              {lang === 'bn' ? 'তোমার গোপন শব্দ:' : 'Your secret word:'}{' '}
              <strong className="text-zinc-800 dark:text-zinc-200">{game.secretWord}</strong>
            </p>
          )}
        </div>
      </div>

      {/* Win / Loss Banner + 1-Tap Role-Swap Rematch */}
      {isFinished && (
        <div
          data-testid="hangman-result-banner"
          className={`animate-bubble-in rounded-2xl border p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 ${
            game.phase === 'won'
              ? 'border-emerald-500/40 bg-emerald-50/75 dark:bg-emerald-950/35'
              : 'border-rose-500/40 bg-rose-50/75 dark:bg-rose-950/35'
          }`}
        >
          <div>
            <p className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
              {game.phase === 'won'
                ? isSetter
                  ? lang === 'bn'
                    ? 'সঙ্গী শব্দটি ধরে ফেলেছে!'
                    : 'Stranger cracked your word!'
                  : lang === 'bn'
                    ? 'দারুণ! তুমি শব্দটি বের করে ফেলেছো!'
                    : 'You cracked the campus word!'
                : isSetter
                  ? lang === 'bn'
                    ? 'তুমি জিতেছো! সঙ্গী শব্দটি ধরতে পারেনি।'
                    : 'You stumped the stranger!'
                  : lang === 'bn'
                    ? 'সুযোগ শেষ! শব্দটি ছিল ' + (game.secretWord ?? '')
                    : `Out of tries! Word was ${game.secretWord ?? ''}`}
            </p>
            <p className="text-xs text-zinc-600 dark:text-zinc-300 font-mono">
              {lang === 'bn' ? 'শব্দ:' : 'Word:'} {game.secretWord} ·{' '}
              {lang === 'bn' ? 'রিম্যাচে রোল বদলাবে' : 'Roles swap on rematch'}
            </p>
          </div>
          {!disabled && (
            <button
              type="button"
              data-testid="hangman-rematch-btn"
              onClick={() => {
                if (hapticsEnabled) triggerHaptic('tap', hapticsEnabled);
                onRematch();
              }}
              className="min-h-[44px] w-full sm:w-auto shrink-0 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 px-4 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{lang === 'bn' ? 'রোল বদলাও ও রিম্যাচ' : 'Swap Roles & Rematch'}</span>
            </button>
          )}
        </div>
      )}

      {/* 44px Touch-Target Blueprint A–Z Keyboard (6 cols on 320px -> >=44px wide & tall!) */}
      {!isFinished && (
        <div className="space-y-1.5">
          {isSetter && (
            <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
              {lang === 'bn'
                ? 'সঙ্গী অক্ষর অনুমান করছে — লাইভ আপডেট দেখো!'
                : 'Watching stranger guess letters live…'}
            </p>
          )}
          <div
            data-testid="hangman-keyboard"
            className="grid grid-cols-6 sm:grid-cols-9 gap-1.5"
          >
            {ALPHABET.map((letter) => {
              const alreadyGuessed = game.guessedLetters.includes(letter);
              const isWrong = game.wrongLetters.includes(letter);
              const isHit = alreadyGuessed && !isWrong;
              const canTap = !disabled && !isSetter && !alreadyGuessed && !isFinished;

              return (
                <button
                  key={letter}
                  type="button"
                  data-testid={`hangman-key-${letter}`}
                  disabled={!canTap}
                  onClick={() => {
                    if (hapticsEnabled) triggerHaptic('tap', hapticsEnabled);
                    onHangmanGuess(letter);
                  }}
                  className={`min-h-[44px] w-full rounded-xl border font-mono text-sm font-bold flex items-center justify-center transition-all active:scale-95 ${
                    isHit
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : isWrong
                        ? 'border-rose-500/35 bg-rose-500/10 text-rose-500/70 line-through opacity-55'
                        : canTap
                          ? 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 hover:border-teal-500 hover:bg-teal-500/10 cursor-pointer'
                          : 'border-zinc-200/70 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-950/50 text-zinc-400 cursor-default'
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lazy Entry Component
// ---------------------------------------------------------------------------
export const ArcadeCreativeGames: React.FC<ArcadeCreativeGamesProps> = (props) => {
  if (props.game.type === 'pictionary') {
    return (
      <PictionaryPanel
        game={props.game}
        sketchStrokes={props.sketchStrokes}
        disabled={props.disabled}
        isSocketConnected={props.isSocketConnected}
        isP2pActive={props.isP2pActive}
        remoteCursor={props.remoteCursor}
        lang={props.lang}
        hapticsEnabled={props.hapticsEnabled}
        onEmitStroke={props.onEmitStroke}
        onEmitCursor={props.onEmitCursor}
        onClearSketchpad={props.onClearSketchpad}
        onPictionaryGuess={props.onPictionaryGuess}
        onPictionaryNext={props.onPictionaryNext}
      />
    );
  }

  return (
    <HangmanPanel
      game={props.game}
      disabled={props.disabled}
      lang={props.lang}
      hapticsEnabled={props.hapticsEnabled}
      onHangmanSetWord={props.onHangmanSetWord}
      onHangmanGuess={props.onHangmanGuess}
      onRematch={props.onRematch}
    />
  );
};
