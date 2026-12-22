import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Dices,
  Gamepad2,
  Lock,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import type {
  RoomGameClientView,
  RoomGameType,
  RpsMove,
  TruthOrDareSpinChoice,
  VibeCheckPick,
  VivaDepartmentId,
  WyrPick,
} from '../shared/miniGames';
import type { SketchStroke } from '../shared/sketchpad';
import {
  INITIAL_CODEPAD_STATE,
  INITIAL_LOGIC_LAB_STATE,
  type CodepadState,
  type LogicLabState,
} from '../shared/engineeringLab';
import type { UiLanguage } from '../shared/i18n';
import { BlueprintLazyFallback } from './BlueprintLazyFallback';

const LazyArcadeNewGames = lazy(() =>
  import('./ArcadeNewGames').then((m) => ({ default: m.ArcadeNewGames })),
);

const LazyArcadeCreativeGames = lazy(() =>
  import('./ArcadeCreativeGames').then((m) => ({
    default: m.ArcadeCreativeGames,
  })),
);

const LazyArcadeVivaDuel = lazy(() =>
  import('./ArcadeVivaDuel').then((m) => ({
    default: m.ArcadeVivaDuel,
  })),
);

const LazyBlueprintSketchpad = lazy(() =>
  import('./BlueprintSketchpad').then((m) => ({
    default: m.BlueprintSketchpad,
  })),
);

const LazyCollaborativeCodepad = lazy(() =>
  import('./CollaborativeCodepad').then((m) => ({
    default: m.CollaborativeCodepad,
  })),
);

const LazyDigitalLogicLab = lazy(() =>
  import('./DigitalLogicLab').then((m) => ({
    default: m.DigitalLogicLab,
  })),
);

interface MiniGameDrawerProps {
  open: boolean;
  game: RoomGameClientView | null;
  sketchpadActive: boolean;
  sketchStrokes: SketchStroke[];
  codepadActive?: boolean;
  codepadState?: CodepadState;
  codepadError?: string | null;
  logicLabActive?: boolean;
  logicLabState?: LogicLabState;
  isP2pActive: boolean;
  remoteCursor: { x: number; y: number } | null;
  disabled: boolean;
  isSocketConnected: boolean;
  lang: UiLanguage;
  hapticsEnabled: boolean;
  onStartGame: (gameType: RoomGameType) => void;
  onOpenSketchpad: () => void;
  onCloseSketchpad: () => void;
  onOpenCodepad?: () => void;
  onCloseCodepad?: () => void;
  onChangeCodepad?: (next: CodepadState) => void;
  onOpenLogicLab?: () => void;
  onCloseLogicLab?: () => void;
  onChangeLogicLab?: (next: LogicLabState) => void;
  onEmitStroke: (stroke: SketchStroke) => void;
  onEmitCursor: (cursor: { x: number; y: number } | null) => void;
  onClearSketchpad: () => void;
  onTicTacToeMove: (cellIndex: number) => void;
  onTriviaAnswer: (optionIndex: number) => void;
  onTypingProgress: (typedText: string) => void;
  onTruthOrDareSpin: (choice?: TruthOrDareSpinChoice) => void;
  onVibeCheckAnswer: (questionIndex: number, pick: VibeCheckPick) => void;
  onRpsMove: (move: RpsMove) => void;
  onRpsNext: () => void;
  onReflexTap: () => void;
  onWyrPick: (pick: WyrPick) => void;
  onWyrNext: () => void;
  onPictionaryGuess: (guess: string) => void;
  onPictionaryNext: () => void;
  onHangmanSetWord: (payload: {
    mode: 'preset' | 'custom';
    presetId?: string;
    word?: string;
    hint?: string;
  }) => void;
  onHangmanGuess: (letter: string) => void;
  onVivaPickDept: (dept: VivaDepartmentId) => void;
  onVivaAnswer: (optionIndex: number) => void;
  onRematch: () => void;
  onCloseGameForRoom: () => void;
  onCollapse: () => void;
}

interface ArcadeGameCard {
  id: RoomGameType | 'sketchpad' | 'codepad' | 'logic_lab';
  emoji: string;
  titleEn: string;
  titleBn: string;
  subEn: string;
  subBn: string;
  isNew?: boolean;
  accentBorder: string;
}

const ARCADE_CATALOG: readonly ArcadeGameCard[] = [
  {
    id: 'codepad',
    emoji: '💻',
    titleEn: 'Live Codepad',
    titleBn: 'লাইভ কোডপ্যাড',
    subEn: 'C, Python, JS & HTML · P2P',
    subBn: 'C, Python, JS ও HTML সিঙ্ক',
    isNew: true,
    accentBorder: 'hover:border-emerald-500/70',
  },
  {
    id: 'logic_lab',
    emoji: '🔌',
    titleEn: 'Digital Logic Lab',
    titleBn: 'ডিজিটাল লজিক ল্যাব',
    subEn: '7 Gates · SVG Circuit & Table',
    subBn: '৭ গেট · লাইভ সার্কিট ও টেবিল',
    isNew: true,
    accentBorder: 'hover:border-emerald-500/70',
  },
  {
    id: 'viva',
    emoji: '⚡',
    titleEn: 'BTEB Viva Duel',
    titleBn: 'BTEB ভাইভা ডুয়েল',
    subEn: '5×10s Dept rapid-fire battle',
    subBn: '৫×১০ সে. ডিপার্টমেন্ট ভাইভা',
    accentBorder: 'hover:border-amber-500/70',
  },
  {
    id: 'pictionary',
    emoji: '🎨',
    titleEn: 'Sketch & Guess',
    titleBn: 'আঁকো আর গেস করো',
    subEn: '45s Pictionary · 44 BD words',
    subBn: '৪৫ সেকেন্ড পিকশনারি · P2P',
    accentBorder: 'hover:border-cyan-500/70',
  },
  {
    id: 'hangman',
    emoji: '🕵️',
    titleEn: 'Campus Word Guess',
    titleBn: 'ক্যাম্পাস ওয়ার্ড গেস',
    subEn: 'Hangman · Preset or custom',
    subBn: 'হ্যাংম্যান · ৬ সুযোগে শব্দ বের করো',
    accentBorder: 'hover:border-emerald-500/70',
  },
  {
    id: 'rps',
    emoji: '✊✋✌️',
    titleEn: 'Rock Paper Scissors',
    titleBn: 'পাথর-কাগজ-কাঁচি',
    subEn: 'Best of 3 · Double-blind flip',
    subBn: 'বেস্ট অফ ৩ · ৩-২-১ রিভিল',
    accentBorder: 'hover:border-teal-500/70',
  },
  {
    id: 'reflex',
    emoji: '⚡',
    titleEn: 'Reflex Tap Duel',
    titleBn: 'রিফ্লেক্স ট্যাপ ডুয়েল',
    subEn: 'Millisecond reaction battle',
    subBn: 'মিলিসেকেন্ড স্পিড ব্যাটল',
    accentBorder: 'hover:border-emerald-500/70',
  },
  {
    id: 'wyr',
    emoji: '🤔',
    titleEn: 'Would You Rather',
    titleBn: 'কোনটা বেছে নেবে?',
    subEn: '28 Polytechnic dilemmas',
    subBn: '২৮+ পলিটেকনিক ডাইলেমা',
    accentBorder: 'hover:border-violet-500/70',
  },
  {
    id: 'tictactoe',
    emoji: '❌⭕',
    titleEn: 'Tic-Tac-Toe',
    titleBn: 'টিক-ট্যাক-টো',
    subEn: 'Synced 3×3 board',
    subBn: 'লাইভ ৩×৩ বোর্ড',
    accentBorder: 'hover:border-sky-500/70',
  },
  {
    id: 'trivia',
    emoji: '🧠',
    titleEn: 'Tech Quiz Duel',
    titleBn: 'টেক কুইজ ডুয়েল',
    subEn: '5-Q BTEB & Eng trivia',
    subBn: '৫ প্রশ্নের টেক ট্রিভিয়া',
    accentBorder: 'hover:border-cyan-500/70',
  },
  {
    id: 'typing',
    emoji: '⌨️',
    titleEn: 'Speed Sprint',
    titleBn: 'স্পিড টাইপিং',
    subEn: '20s live WPM race',
    subBn: '২০ সেকেন্ড WPM রেস',
    accentBorder: 'hover:border-amber-500/70',
  },
  {
    id: 'truth_or_dare',
    emoji: '🎲',
    titleEn: 'Truth or Dare',
    titleBn: 'ট্রুথ অর ডেয়ার',
    subEn: 'Campus wheel spinner',
    subBn: 'ক্যাম্পাস হুইল স্পিনার',
    accentBorder: 'hover:border-amber-500/70',
  },
  {
    id: 'vibe_check',
    emoji: '💜',
    titleEn: '3Q Vibe Check',
    titleBn: '৩-প্রশ্নের ভাইব চেক',
    subEn: 'Double-blind compatibility',
    subBn: 'সঙ্গতি % ম্যাচিং গেম',
    accentBorder: 'hover:border-violet-500/70',
  },
  {
    id: 'sketchpad',
    emoji: '📐',
    titleEn: 'Blueprint Sketchpad',
    titleBn: 'ব্লুপ্রিন্ট স্কেচপ্যাড',
    subEn: 'Live shared vector board (P2P)',
    subBn: 'একসাথে ড্রইং ও ডায়াগ্রাম (P2P)',
    accentBorder: 'hover:border-teal-500/70',
  },
];

function getActiveExperienceTitle(
  game: RoomGameClientView | null,
  sketchpadActive: boolean,
  codepadActive: boolean,
  logicLabActive: boolean,
  lang: UiLanguage,
): string {
  if (codepadActive) {
    return lang === 'bn' ? '💻 লাইভ কোডপ্যাড' : '💻 Live Codepad';
  }
  if (logicLabActive) {
    return lang === 'bn' ? '🔌 ডিজিটাল লজিক ল্যাব' : '🔌 Digital Logic Lab';
  }
  if (sketchpadActive) {
    return lang === 'bn' ? '📐 ব্লুপ্রিন্ট স্কেচপ্যাড' : '📐 Blueprint Sketchpad';
  }
  if (!game) {
    return lang === 'bn' ? '🎮 পলিটেকনিক আর্কেড ও ল্যাব' : '🎮 Polytechnic Arcade & Lab';
  }
  const found = ARCADE_CATALOG.find((c) => c.id === game.type);
  if (!found) return '🎮 Polytechnic Arcade';
  return `${found.emoji} ${lang === 'bn' ? found.titleBn : found.titleEn}`;
}

export function MiniGameDrawer({
  open,
  game,
  sketchpadActive,
  sketchStrokes,
  codepadActive = false,
  codepadState = INITIAL_CODEPAD_STATE,
  codepadError = null,
  logicLabActive = false,
  logicLabState = INITIAL_LOGIC_LAB_STATE,
  isP2pActive,
  remoteCursor,
  disabled,
  isSocketConnected,
  lang,
  hapticsEnabled,
  onStartGame,
  onOpenSketchpad,
  onCloseSketchpad,
  onOpenCodepad,
  onCloseCodepad,
  onChangeCodepad,
  onOpenLogicLab,
  onCloseLogicLab,
  onChangeLogicLab,
  onEmitStroke,
  onEmitCursor,
  onClearSketchpad,
  onTicTacToeMove,
  onTriviaAnswer,
  onTypingProgress,
  onTruthOrDareSpin,
  onVibeCheckAnswer,
  onRpsMove,
  onRpsNext,
  onReflexTap,
  onWyrPick,
  onWyrNext,
  onPictionaryGuess,
  onPictionaryNext,
  onHangmanSetWord,
  onHangmanGuess,
  onVivaPickDept,
  onVivaAnswer,
  onRematch,
  onCloseGameForRoom,
  onCollapse,
}: MiniGameDrawerProps) {
  const [typedInput, setTypedInput] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showLobbyOverride, setShowLobbyOverride] = useState(false);
  const typingInputRef = useRef<HTMLInputElement | null>(null);
  const prevGameKeyRef = useRef<string | null>(null);
  const prevToolKeyRef = useRef<string>('');

  const typingRoundKey =
    game?.type === 'typing' ? `${game.round}:${game.startedAt}` : '';
  const isTypingActive = game?.type === 'typing' && !game.finished;
  const activeToolKey = codepadActive
    ? 'codepad'
    : logicLabActive
      ? 'logic_lab'
      : sketchpadActive
        ? 'sketchpad'
        : '';

  // Automatically jump into newly started/switched game or newly opened engineering tool
  useEffect(() => {
    const nextGameKey = game
      ? `${game.type}:${'round' in game ? game.round : game.matchNumber}`
      : null;
    if (nextGameKey && nextGameKey !== prevGameKeyRef.current) {
      setShowLobbyOverride(false);
    }
    prevGameKeyRef.current = nextGameKey;

    if (activeToolKey && activeToolKey !== prevToolKeyRef.current) {
      setShowLobbyOverride(false);
    }
    prevToolKeyRef.current = activeToolKey;
  }, [game, activeToolKey]);

  useEffect(() => {
    setTypedInput('');
    setNowMs(Date.now());
    if (typingRoundKey && open && !showLobbyOverride && !activeToolKey) {
      const focusTimer = window.setTimeout(
        () => typingInputRef.current?.focus(),
        40,
      );
      return () => window.clearTimeout(focusTimer);
    }
  }, [typingRoundKey, open, showLobbyOverride, activeToolKey]);

  useEffect(() => {
    if (!isTypingActive) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [isTypingActive]);

  // Close bottom-sheet on Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCollapse();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCollapse]);

  if (!open) return null;

  const hasActiveTool = sketchpadActive || codepadActive || logicLabActive;
  const isViewingLobby = showLobbyOverride || (!game && !hasActiveTool);
  const showScorePill =
    !isViewingLobby &&
    !hasActiveTool &&
    game &&
    game.type !== 'truth_or_dare' &&
    game.type !== 'vibe_check' &&
    game.type !== 'wyr';

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col justify-end"
      role="dialog"
      aria-modal="false"
      aria-label={lang === 'bn' ? 'পলিটেকনিক আর্কেড' : 'Polytechnic Arcade'}
      data-testid="mini-game-drawer"
    >
      {/* Subtle Backdrop (tap to minimize sheet while keeping active game alive) */}
      <div
        className="fixed inset-0 bg-zinc-950/55 backdrop-blur-[2px] transition-opacity"
        onClick={onCollapse}
        aria-hidden="true"
      />

      {/* Dark Blueprint Bottom-Sheet Container */}
      <section className="relative z-10 w-full max-w-2xl mx-auto max-h-[82dvh] flex flex-col rounded-t-3xl border-t border-x border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl animate-bubble-in pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {/* Mobile Drag Handle Bar */}
        <div className="shrink-0 flex justify-center pt-2.5 pb-1">
          <span
            className="w-10 h-1 rounded-full bg-zinc-300 dark:bg-zinc-700"
            aria-hidden="true"
          />
        </div>

        {/* Unified Arcade Header Bar */}
        <div className="shrink-0 px-3.5 sm:px-5 pb-2.5 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {!isViewingLobby ? (
              <button
                type="button"
                data-testid="arcade-back-lobby-btn"
                onClick={() => {
                  if (sketchpadActive) onCloseSketchpad();
                  if (codepadActive) onCloseCodepad?.();
                  if (logicLabActive) onCloseLogicLab?.();
                  setShowLobbyOverride(true);
                }}
                className="min-h-[44px] sm:min-h-[36px] px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 hover:border-teal-500/50 text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden min-[360px]:inline">
                  {lang === 'bn' ? 'সব টুল' : 'Arcade'}
                </span>
              </button>
            ) : (
              <span className="w-8 h-8 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                <Gamepad2 className="w-4 h-4" />
              </span>
            )}

            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-display font-bold text-zinc-900 dark:text-zinc-50 truncate">
                {isViewingLobby
                  ? lang === 'bn'
                    ? 'পলিটেকনিক আর্কেড ও ল্যাব'
                    : 'Polytechnic Arcade & Lab'
                  : getActiveExperienceTitle(
                      game,
                      sketchpadActive,
                      codepadActive,
                      logicLabActive,
                      lang,
                    )}
              </h2>
              {isViewingLobby && (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                  {lang === 'bn'
                    ? 'লাইভ কোডপ্যাড, লজিক ল্যাব ও ১২টি ২-প্লেয়ার গেম'
                    : 'Live Codepad, Logic Lab & 12 synced 2-player games'}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {showScorePill && (
              <span
                data-testid="game-score-readout"
                className="text-xs font-mono font-semibold text-zinc-700 dark:text-zinc-300 tabular-nums px-2 py-1 rounded-lg bg-stone-100 dark:bg-zinc-800"
              >
                {game.type === 'pictionary' || game.type === 'hangman'
                  ? `${game.myScore}–${game.partnerScore}`
                  : `${game.score.you}–${game.score.stranger}`}
              </span>
            )}

            <button
              type="button"
              data-testid="arcade-minimize-btn"
              onClick={onCollapse}
              aria-label="Minimize Arcade"
              title="Minimize"
              className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <ChevronDown className="w-5 h-5" />
            </button>

            {(game || hasActiveTool) && !disabled && !isViewingLobby && (
              <button
                type="button"
                data-testid="arcade-end-game-btn"
                onClick={() => {
                  if (codepadActive) {
                    onCloseCodepad?.();
                  } else if (logicLabActive) {
                    onCloseLogicLab?.();
                  } else if (sketchpadActive) {
                    onCloseSketchpad();
                  } else {
                    onCloseGameForRoom();
                  }
                  setShowLobbyOverride(false);
                  onCollapse();
                }}
                aria-label="Close active tool or end game"
                title="Close"
                className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-rose-600 hover:bg-rose-50 dark:text-zinc-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Sheet Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-3.5 sm:px-5 py-3 space-y-3">
          {/* Unified 9-Experience Arcade Lobby */}
          {isViewingLobby && (
            <div className="space-y-3">
              {/* Active Session Resume Strip if user pressed "Arcade" while a game is running */}
              {game && (
                <button
                  type="button"
                  onClick={() => setShowLobbyOverride(false)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-teal-500/40 bg-teal-500/10 text-teal-800 dark:text-teal-200 text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span>
                    {lang === 'bn' ? 'চলমান গেমে ফিরে যাও:' : 'Resume active game:'}{' '}
                    {getActiveExperienceTitle(game, false, false, false, lang)}
                  </span>
                  <span className="font-mono text-[11px] underline">
                    {lang === 'bn' ? 'খোলো →' : 'Open →'}
                  </span>
                </button>
              )}

              <div
                data-testid="arcade-lobby-grid"
                className="grid grid-cols-2 sm:grid-cols-3 gap-2"
              >
                {ARCADE_CATALOG.map((item) => {
                  const isActive =
                    item.id === 'codepad'
                      ? codepadActive
                      : item.id === 'logic_lab'
                        ? logicLabActive
                        : item.id === 'sketchpad'
                          ? sketchpadActive
                          : game?.type === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`arcade-card-${item.id}`}
                      disabled={disabled}
                      onClick={() => {
                        setShowLobbyOverride(false);
                        if (item.id === 'codepad') {
                          if (sketchpadActive) onCloseSketchpad();
                          if (logicLabActive) onCloseLogicLab?.();
                          onOpenCodepad?.();
                        } else if (item.id === 'logic_lab') {
                          if (sketchpadActive) onCloseSketchpad();
                          if (codepadActive) onCloseCodepad?.();
                          onOpenLogicLab?.();
                        } else if (item.id === 'sketchpad') {
                          if (codepadActive) onCloseCodepad?.();
                          if (logicLabActive) onCloseLogicLab?.();
                          onOpenSketchpad();
                        } else {
                          if (sketchpadActive) onCloseSketchpad();
                          if (codepadActive) onCloseCodepad?.();
                          if (logicLabActive) onCloseLogicLab?.();
                          onStartGame(item.id);
                        }
                      }}
                      className={`relative min-h-[82px] p-3 rounded-2xl border text-left transition-all active:scale-[0.97] cursor-pointer disabled:opacity-50 flex flex-col justify-between gap-1.5 ${
                        isActive
                          ? 'border-teal-500 bg-teal-500/10 ring-1 ring-teal-500/30'
                          : `border-zinc-200 dark:border-zinc-800 bg-stone-50/90 dark:bg-zinc-950/70 ${item.accentBorder}`
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-lg leading-none" aria-hidden="true">
                          {item.emoji}
                        </span>
                        {item.isNew ? (
                          <span className="text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                            NEW
                          </span>
                        ) : isActive ? (
                          <span className="w-2 h-2 rounded-full bg-teal-500" />
                        ) : null}
                      </div>
                      <div>
                        <p className="text-xs sm:text-[13px] font-bold text-zinc-900 dark:text-zinc-100 leading-snug">
                          {lang === 'bn' ? item.titleBn : item.titleEn}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight mt-0.5 line-clamp-2">
                          {lang === 'bn' ? item.subBn : item.subEn}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Lazy-Loaded Live Collaborative Codepad */}
          {!isViewingLobby && codepadActive && onChangeCodepad && (
            <Suspense
              fallback={
                <BlueprintLazyFallback
                  variant="inline"
                  label="Loading Live Codepad…"
                />
              }
            >
              <LazyCollaborativeCodepad
                state={codepadState}
                disabled={disabled || !isSocketConnected}
                isP2pActive={isP2pActive}
                lang={lang}
                hapticsEnabled={hapticsEnabled}
                errorMessage={codepadError}
                onChangeState={onChangeCodepad}
              />
            </Suspense>
          )}

          {/* Lazy-Loaded Interactive Digital Logic-Gate Circuit Sandbox */}
          {!isViewingLobby && !codepadActive && logicLabActive && onChangeLogicLab && (
            <Suspense
              fallback={
                <BlueprintLazyFallback
                  variant="inline"
                  label="Loading Digital Logic Lab…"
                />
              }
            >
              <LazyDigitalLogicLab
                state={logicLabState}
                disabled={disabled || !isSocketConnected}
                isP2pActive={isP2pActive}
                lang={lang}
                hapticsEnabled={hapticsEnabled}
                onChangeState={onChangeLogicLab}
              />
            </Suspense>
          )}

          {/* Blueprint Sketchpad (integrated inside Arcade Drawer, P2P enabled) */}
          {!isViewingLobby && !codepadActive && !logicLabActive && sketchpadActive && (
            <Suspense
              fallback={
                <BlueprintLazyFallback
                  variant="inline"
                  label="Loading Blueprint Sketchpad…"
                />
              }
            >
              <LazyBlueprintSketchpad
                strokes={sketchStrokes}
                disabled={disabled || !isSocketConnected}
                isP2pActive={isP2pActive}
                remoteCursor={remoteCursor}
                lang={lang}
                onEmitStroke={onEmitStroke}
                onEmitCursor={onEmitCursor}
                onClearBoard={onClearSketchpad}
                onClose={() => {
                  onCloseSketchpad();
                  setShowLobbyOverride(true);
                }}
              />
            </Suspense>
          )}

          {/* Lazy-Loaded BTEB Viva Rapid-Fire Duel */}
          {!isViewingLobby && !hasActiveTool && game && game.type === 'viva' && (
            <Suspense
              fallback={
                <BlueprintLazyFallback
                  variant="inline"
                  label="Loading BTEB Viva Duel…"
                />
              }
            >
              <LazyArcadeVivaDuel
                game={game}
                disabled={disabled}
                lang={lang}
                hapticsEnabled={hapticsEnabled}
                onPickDept={onVivaPickDept}
                onAnswer={onVivaAnswer}
                onRematch={onRematch}
              />
            </Suspense>
          )}

          {/* 2 Lazy-Loaded Creative/Brain Games (Sketch & Guess Pictionary + Campus Word Guess Hangman) */}
          {!isViewingLobby &&
            !hasActiveTool &&
            game &&
            (game.type === 'pictionary' || game.type === 'hangman') && (
              <Suspense
                fallback={
                  <BlueprintLazyFallback
                    variant="inline"
                    label="Loading Creative Game…"
                  />
                }
              >
                <LazyArcadeCreativeGames
                  game={game}
                  sketchStrokes={sketchStrokes}
                  disabled={disabled}
                  isSocketConnected={isSocketConnected}
                  isP2pActive={isP2pActive}
                  remoteCursor={remoteCursor}
                  lang={lang}
                  hapticsEnabled={hapticsEnabled}
                  onEmitStroke={onEmitStroke}
                  onEmitCursor={onEmitCursor}
                  onClearSketchpad={onClearSketchpad}
                  onPictionaryGuess={onPictionaryGuess}
                  onPictionaryNext={onPictionaryNext}
                  onHangmanSetWord={onHangmanSetWord}
                  onHangmanGuess={onHangmanGuess}
                  onRematch={onRematch}
                />
              </Suspense>
            )}

          {/* 3 Synchronized Arcade Games (RPS, Reflex Tap Duel, Would You Rather) */}
          {!isViewingLobby &&
            !hasActiveTool &&
            game &&
            (game.type === 'rps' ||
              game.type === 'reflex' ||
              game.type === 'wyr') && (
              <Suspense
                fallback={
                  <BlueprintLazyFallback
                    variant="inline"
                    label="Loading Arcade Game…"
                  />
                }
              >
                <LazyArcadeNewGames
                  game={game}
                  disabled={disabled}
                  lang={lang}
                  hapticsEnabled={hapticsEnabled}
                  onRpsMove={onRpsMove}
                  onRpsNext={onRpsNext}
                  onReflexTap={onReflexTap}
                  onWyrPick={onWyrPick}
                  onWyrNext={onWyrNext}
                  onRematch={onRematch}
                />
              </Suspense>
            )}

          {/* Existing 5 Games (only rendered when not in lobby & not sketchpad) */}
          {!isViewingLobby && !hasActiveTool && game && (
            <>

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
            </>
          )}
        </div>
      </section>
    </div>
  );
}
