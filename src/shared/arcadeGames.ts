// Server-authoritative game logic for the 3 Polytechnic Arcade games:
// 1. Rock-Paper-Scissors (Best of 3, double-blind simultaneous lock + flip reveal)
// 2. Reflex Tap Duel (Best of 3, server-timed random 2–5s wait, false-start penalty, ms readout)
// 3. Would You Rather — Polytechnic Edition (28 relatable Bangla/Banglish dilemmas, double-blind)

// ─── 1. ROCK-PAPER-SCISSORS (BEST OF 3) ────────────────────────────────────────

export type RpsMove = 'rock' | 'paper' | 'scissors';

export const RPS_MOVES: readonly RpsMove[] = ['rock', 'paper', 'scissors'] as const;
export const RPS_WINS_TO_CLINCH = 2; // Best of 3 -> first to 2 round wins

export function isValidRpsMove(value: unknown): value is RpsMove {
  return value === 'rock' || value === 'paper' || value === 'scissors';
}

export function evaluateRpsRound(
  moveA: RpsMove,
  moveB: RpsMove,
): 'A' | 'B' | 'draw' {
  if (moveA === moveB) return 'draw';
  if (
    (moveA === 'rock' && moveB === 'scissors') ||
    (moveA === 'paper' && moveB === 'rock') ||
    (moveA === 'scissors' && moveB === 'paper')
  ) {
    return 'A';
  }
  return 'B';
}

export interface RpsRoundReveal {
  subRound: number;
  movesBySocket: Record<string, RpsMove>;
  winnerSocketId: string | null;
  isDraw: boolean;
  revealedAt: number;
}

export interface RpsServerState {
  type: 'rps';
  matchNumber: number;
  subRound: number;
  roundWinsBySocket: Record<string, number>;
  matchScoreBySocket: Record<string, number>;
  pendingMovesBySocket: Record<string, RpsMove | null>;
  reveal: RpsRoundReveal | null;
  matchFinished: boolean;
  matchWinnerSocketId: string | null;
}

export interface RpsClientView {
  type: 'rps';
  matchNumber: number;
  subRound: number;
  winsToClinch: number;
  youLocked: boolean;
  yourPendingMove: RpsMove | null;
  strangerLocked: boolean;
  reveal: {
    subRound: number;
    yourMove: RpsMove;
    strangerMove: RpsMove;
    roundOutcome: 'won' | 'lost' | 'draw';
    revealedAt: number;
  } | null;
  roundScore: { you: number; stranger: number };
  matchFinished: boolean;
  matchStatus: 'playing' | 'won' | 'lost';
  score: { you: number; stranger: number };
}

export function createRpsGame(
  socketA: string,
  socketB: string,
  previous?: RpsServerState,
): RpsServerState {
  return {
    type: 'rps',
    matchNumber: previous ? previous.matchNumber + 1 : 1,
    subRound: 1,
    roundWinsBySocket: {
      [socketA]: 0,
      [socketB]: 0,
    },
    matchScoreBySocket: previous
      ? {
          [socketA]: previous.matchScoreBySocket[socketA] ?? 0,
          [socketB]: previous.matchScoreBySocket[socketB] ?? 0,
        }
      : {
          [socketA]: 0,
          [socketB]: 0,
        },
    pendingMovesBySocket: {
      [socketA]: null,
      [socketB]: null,
    },
    reveal: null,
    matchFinished: false,
    matchWinnerSocketId: null,
  };
}

export function applyRpsMove(
  state: RpsServerState,
  socketId: string,
  move: RpsMove,
  participants: [string, string],
  now = Date.now(),
): {
  ok: true;
  state: RpsServerState;
  revealedNow: boolean;
  matchFinishedNow: boolean;
} | { ok: false; error: string } {
  if (state.matchFinished) {
    return { ok: false, error: 'Match already finished.' };
  }
  if (state.reveal) {
    return { ok: false, error: 'Wait for next round.' };
  }
  if (!isValidRpsMove(move)) {
    return { ok: false, error: 'Invalid move.' };
  }
  if (!participants.includes(socketId)) {
    return { ok: false, error: 'Invalid player.' };
  }
  if (state.pendingMovesBySocket[socketId] !== null) {
    return { ok: false, error: 'Move already locked.' };
  }

  const nextPending: Record<string, RpsMove | null> = {
    ...state.pendingMovesBySocket,
    [socketId]: move,
  };

  const [sockA, sockB] = participants;
  const moveA = nextPending[sockA];
  const moveB = nextPending[sockB];

  if (!moveA || !moveB) {
    return {
      ok: true,
      revealedNow: false,
      matchFinishedNow: false,
      state: {
        ...state,
        pendingMovesBySocket: nextPending,
      },
    };
  }

  // Both players locked in -> evaluate simultaneously
  const outcome = evaluateRpsRound(moveA, moveB);
  const nextRoundWins = { ...state.roundWinsBySocket };
  const nextMatchScore = { ...state.matchScoreBySocket };
  let winnerSocketId: string | null = null;
  let isDraw = false;

  if (outcome === 'A') {
    winnerSocketId = sockA;
    nextRoundWins[sockA] = (nextRoundWins[sockA] ?? 0) + 1;
  } else if (outcome === 'B') {
    winnerSocketId = sockB;
    nextRoundWins[sockB] = (nextRoundWins[sockB] ?? 0) + 1;
  } else {
    isDraw = true;
  }

  let matchFinished = false;
  let matchWinnerSocketId: string | null = null;
  if (winnerSocketId && (nextRoundWins[winnerSocketId] ?? 0) >= RPS_WINS_TO_CLINCH) {
    matchFinished = true;
    matchWinnerSocketId = winnerSocketId;
    nextMatchScore[winnerSocketId] = (nextMatchScore[winnerSocketId] ?? 0) + 1;
  }

  return {
    ok: true,
    revealedNow: true,
    matchFinishedNow: matchFinished,
    state: {
      ...state,
      pendingMovesBySocket: nextPending,
      roundWinsBySocket: nextRoundWins,
      matchScoreBySocket: nextMatchScore,
      reveal: {
        subRound: state.subRound,
        movesBySocket: {
          [sockA]: moveA,
          [sockB]: moveB,
        },
        winnerSocketId,
        isDraw,
        revealedAt: now,
      },
      matchFinished,
      matchWinnerSocketId,
    },
  };
}

export function advanceRpsRound(
  state: RpsServerState,
  participants: [string, string],
): RpsServerState {
  if (state.matchFinished || !state.reveal) {
    return state;
  }
  const [sockA, sockB] = participants;
  return {
    ...state,
    subRound: state.subRound + 1,
    pendingMovesBySocket: {
      [sockA]: null,
      [sockB]: null,
    },
    reveal: null,
  };
}

export function serializeRpsForSocket(
  state: RpsServerState,
  socketId: string,
  peerSocketId: string,
): RpsClientView {
  const yourPending = state.pendingMovesBySocket[socketId] ?? null;
  const strangerPending = state.pendingMovesBySocket[peerSocketId] ?? null;

  let revealView: RpsClientView['reveal'] = null;
  if (state.reveal) {
    const yourMove = state.reveal.movesBySocket[socketId] ?? 'rock';
    const strangerMove = state.reveal.movesBySocket[peerSocketId] ?? 'rock';
    let roundOutcome: 'won' | 'lost' | 'draw' = 'draw';
    if (!state.reveal.isDraw && state.reveal.winnerSocketId) {
      roundOutcome = state.reveal.winnerSocketId === socketId ? 'won' : 'lost';
    }
    revealView = {
      subRound: state.reveal.subRound,
      yourMove,
      strangerMove,
      roundOutcome,
      revealedAt: state.reveal.revealedAt,
    };
  }

  let matchStatus: RpsClientView['matchStatus'] = 'playing';
  if (state.matchFinished && state.matchWinnerSocketId) {
    matchStatus = state.matchWinnerSocketId === socketId ? 'won' : 'lost';
  }

  return {
    type: 'rps',
    matchNumber: state.matchNumber,
    subRound: state.subRound,
    winsToClinch: RPS_WINS_TO_CLINCH,
    // Strictly double-blind: never transmit stranger's move until reveal exists
    youLocked: yourPending !== null,
    yourPendingMove: yourPending,
    strangerLocked: strangerPending !== null,
    reveal: revealView,
    roundScore: {
      you: state.roundWinsBySocket[socketId] ?? 0,
      stranger: state.roundWinsBySocket[peerSocketId] ?? 0,
    },
    matchFinished: state.matchFinished,
    matchStatus,
    score: {
      you: state.matchScoreBySocket[socketId] ?? 0,
      stranger: state.matchScoreBySocket[peerSocketId] ?? 0,
    },
  };
}

// ─── 2. REFLEX TAP DUEL (MILLISECOND SPEED BATTLE, BEST OF 3) ──────────────────

export type ReflexPhase = 'waiting' | 'go' | 'round_result' | 'finished';

export const REFLEX_MIN_WAIT_MS = 2_000;
export const REFLEX_MAX_WAIT_MS = 5_000;
export const REFLEX_SECOND_TAP_TIMEOUT_MS = 4_000;
export const REFLEX_WINS_TO_CLINCH = 2; // Best of 3 -> first to 2 round wins

export interface ReflexRoundSummary {
  subRound: number;
  winnerSocketId: string | null;
  isDraw: boolean;
  falseStartSocketId: string | null;
  reactionMsBySocket: Record<string, number | null>;
}

export interface ReflexServerState {
  type: 'reflex';
  matchNumber: number;
  subRound: number;
  phase: ReflexPhase;
  // Server-only fields (NEVER sent to clients while phase === 'waiting')
  waitDelayMs: number;
  goTriggeredAt: number | null;
  reactionMsBySocket: Record<string, number | null>;
  falseStartSocketId: string | null;
  lastRound: ReflexRoundSummary | null;
  roundWinsBySocket: Record<string, number>;
  matchScoreBySocket: Record<string, number>;
  matchWinnerSocketId: string | null;
}

export interface ReflexClientView {
  type: 'reflex';
  matchNumber: number;
  subRound: number;
  winsToClinch: number;
  phase: ReflexPhase;
  youTapped: boolean;
  yourReactionMs: number | null;
  strangerTapped: boolean;
  lastRound: {
    subRound: number;
    roundOutcome: 'won' | 'lost' | 'draw';
    falseStartBy: 'you' | 'stranger' | null;
    yourMs: number | null;
    strangerMs: number | null;
  } | null;
  roundScore: { you: number; stranger: number };
  matchStatus: 'playing' | 'won' | 'lost';
  score: { you: number; stranger: number };
}

export function pickReflexWaitDelayMs(rng: () => number = Math.random): number {
  const span = REFLEX_MAX_WAIT_MS - REFLEX_MIN_WAIT_MS;
  return REFLEX_MIN_WAIT_MS + Math.floor(Math.max(0, Math.min(0.9999, rng())) * span);
}

export function createReflexGame(
  socketA: string,
  socketB: string,
  previous?: ReflexServerState,
  rng: () => number = Math.random,
): ReflexServerState {
  return {
    type: 'reflex',
    matchNumber: previous ? previous.matchNumber + 1 : 1,
    subRound: 1,
    phase: 'waiting',
    waitDelayMs: pickReflexWaitDelayMs(rng),
    goTriggeredAt: null,
    reactionMsBySocket: {
      [socketA]: null,
      [socketB]: null,
    },
    falseStartSocketId: null,
    lastRound: null,
    roundWinsBySocket: {
      [socketA]: 0,
      [socketB]: 0,
    },
    matchScoreBySocket: previous
      ? {
          [socketA]: previous.matchScoreBySocket[socketA] ?? 0,
          [socketB]: previous.matchScoreBySocket[socketB] ?? 0,
        }
      : {
          [socketA]: 0,
          [socketB]: 0,
        },
    matchWinnerSocketId: null,
  };
}

export function triggerReflexGo(
  state: ReflexServerState,
  now = Date.now(),
): ReflexServerState {
  if (state.phase !== 'waiting') return state;
  return {
    ...state,
    phase: 'go',
    goTriggeredAt: now,
  };
}

function finalizeReflexRoundState(
  state: ReflexServerState,
  participants: [string, string],
  winnerSocketId: string | null,
  isDraw: boolean,
  falseStartSocketId: string | null,
  reactionMsBySocket: Record<string, number | null>,
): ReflexServerState {
  const [sockA, sockB] = participants;
  const nextRoundWins = { ...state.roundWinsBySocket };
  const nextMatchScore = { ...state.matchScoreBySocket };

  if (winnerSocketId && !isDraw) {
    nextRoundWins[winnerSocketId] = (nextRoundWins[winnerSocketId] ?? 0) + 1;
  }

  let matchWinnerSocketId: string | null = null;
  let nextPhase: ReflexPhase = 'round_result';

  if (
    winnerSocketId &&
    (nextRoundWins[winnerSocketId] ?? 0) >= REFLEX_WINS_TO_CLINCH
  ) {
    matchWinnerSocketId = winnerSocketId;
    nextPhase = 'finished';
    nextMatchScore[winnerSocketId] = (nextMatchScore[winnerSocketId] ?? 0) + 1;
  }

  return {
    ...state,
    phase: nextPhase,
    reactionMsBySocket: {
      [sockA]: reactionMsBySocket[sockA] ?? null,
      [sockB]: reactionMsBySocket[sockB] ?? null,
    },
    falseStartSocketId,
    lastRound: {
      subRound: state.subRound,
      winnerSocketId,
      isDraw,
      falseStartSocketId,
      reactionMsBySocket: {
        [sockA]: reactionMsBySocket[sockA] ?? null,
        [sockB]: reactionMsBySocket[sockB] ?? null,
      },
    },
    roundWinsBySocket: nextRoundWins,
    matchScoreBySocket: nextMatchScore,
    matchWinnerSocketId,
  };
}

export function applyReflexTap(
  state: ReflexServerState,
  socketId: string,
  participants: [string, string],
  now = Date.now(),
): {
  ok: true;
  state: ReflexServerState;
  roundResolved: boolean;
  firstGoTap: boolean;
  falseStart: boolean;
  matchFinishedNow: boolean;
} | { ok: false; error: string } {
  if (!participants.includes(socketId)) {
    return { ok: false, error: 'Invalid player.' };
  }
  if (state.phase === 'round_result' || state.phase === 'finished') {
    return { ok: false, error: 'Round already resolved.' };
  }

  const [sockA, sockB] = participants;
  const peerId = sockA === socketId ? sockB : sockA;

  // False start during 'waiting' -> immediate penalty, opponent wins round
  if (state.phase === 'waiting') {
    const resolved = finalizeReflexRoundState(
      state,
      participants,
      peerId,
      false,
      socketId,
      { [sockA]: null, [sockB]: null },
    );
    return {
      ok: true,
      state: resolved,
      roundResolved: true,
      firstGoTap: false,
      falseStart: true,
      matchFinishedNow: resolved.phase === 'finished',
    };
  }

  // Valid 'go' phase tap -> server-authoritative reaction ms
  if (state.reactionMsBySocket[socketId] !== null) {
    return { ok: false, error: 'Already tapped this round.' };
  }

  const goAt = state.goTriggeredAt ?? now;
  const reactionMs = Math.max(1, Math.min(9999, Math.round(now - goAt)));
  const nextReactions: Record<string, number | null> = {
    ...state.reactionMsBySocket,
    [socketId]: reactionMs,
  };

  const msA = nextReactions[sockA];
  const msB = nextReactions[sockB];

  // Wait briefly for the second player so both see exact ms comparison (e.g. 224ms vs 310ms)
  if (msA === null || msB === null) {
    return {
      ok: true,
      state: {
        ...state,
        reactionMsBySocket: nextReactions,
      },
      roundResolved: false,
      firstGoTap: true,
      falseStart: false,
      matchFinishedNow: false,
    };
  }

  let winnerSocketId: string | null = null;
  let isDraw = false;
  if (msA < msB) {
    winnerSocketId = sockA;
  } else if (msB < msA) {
    winnerSocketId = sockB;
  } else {
    isDraw = true;
  }

  const resolved = finalizeReflexRoundState(
    state,
    participants,
    winnerSocketId,
    isDraw,
    null,
    nextReactions,
  );
  return {
    ok: true,
    state: resolved,
    roundResolved: true,
    firstGoTap: false,
    falseStart: false,
    matchFinishedNow: resolved.phase === 'finished',
  };
}

export function resolveReflexTimeout(
  state: ReflexServerState,
  participants: [string, string],
): ReflexServerState {
  if (state.phase !== 'go') return state;
  const [sockA, sockB] = participants;
  const msA = state.reactionMsBySocket[sockA];
  const msB = state.reactionMsBySocket[sockB];

  let winnerSocketId: string | null = null;
  let isDraw = false;
  if (msA !== null && msB === null) {
    winnerSocketId = sockA;
  } else if (msB !== null && msA === null) {
    winnerSocketId = sockB;
  } else if (msA !== null && msB !== null) {
    if (msA < msB) winnerSocketId = sockA;
    else if (msB < msA) winnerSocketId = sockB;
    else isDraw = true;
  } else {
    isDraw = true;
  }

  return finalizeReflexRoundState(
    state,
    participants,
    winnerSocketId,
    isDraw,
    null,
    state.reactionMsBySocket,
  );
}

export function advanceReflexRound(
  state: ReflexServerState,
  participants: [string, string],
  rng: () => number = Math.random,
): ReflexServerState {
  if (state.phase !== 'round_result') return state;
  const [sockA, sockB] = participants;
  return {
    ...state,
    subRound: state.subRound + 1,
    phase: 'waiting',
    waitDelayMs: pickReflexWaitDelayMs(rng),
    goTriggeredAt: null,
    reactionMsBySocket: {
      [sockA]: null,
      [sockB]: null,
    },
    falseStartSocketId: null,
  };
}

export function serializeReflexForSocket(
  state: ReflexServerState,
  socketId: string,
  peerSocketId: string,
): ReflexClientView {
  const yourReactionMs = state.reactionMsBySocket[socketId] ?? null;
  const strangerReactionMs = state.reactionMsBySocket[peerSocketId] ?? null;

  let lastRoundView: ReflexClientView['lastRound'] = null;
  if (state.lastRound) {
    let roundOutcome: 'won' | 'lost' | 'draw' = 'draw';
    if (!state.lastRound.isDraw && state.lastRound.winnerSocketId) {
      roundOutcome = state.lastRound.winnerSocketId === socketId ? 'won' : 'lost';
    }
    let falseStartBy: 'you' | 'stranger' | null = null;
    if (state.lastRound.falseStartSocketId) {
      falseStartBy =
        state.lastRound.falseStartSocketId === socketId ? 'you' : 'stranger';
    }
    lastRoundView = {
      subRound: state.lastRound.subRound,
      roundOutcome,
      falseStartBy,
      yourMs: state.lastRound.reactionMsBySocket[socketId] ?? null,
      strangerMs: state.lastRound.reactionMsBySocket[peerSocketId] ?? null,
    };
  }

  let matchStatus: ReflexClientView['matchStatus'] = 'playing';
  if (state.phase === 'finished' && state.matchWinnerSocketId) {
    matchStatus = state.matchWinnerSocketId === socketId ? 'won' : 'lost';
  }

  // Strictly omit waitDelayMs & goTriggeredAt so clients cannot read timer and cheat
  return {
    type: 'reflex',
    matchNumber: state.matchNumber,
    subRound: state.subRound,
    winsToClinch: REFLEX_WINS_TO_CLINCH,
    phase: state.phase,
    youTapped: yourReactionMs !== null,
    yourReactionMs,
    strangerTapped: strangerReactionMs !== null,
    lastRound: lastRoundView,
    roundScore: {
      you: state.roundWinsBySocket[socketId] ?? 0,
      stranger: state.roundWinsBySocket[peerSocketId] ?? 0,
    },
    matchStatus,
    score: {
      you: state.matchScoreBySocket[socketId] ?? 0,
      stranger: state.matchScoreBySocket[peerSocketId] ?? 0,
    },
  };
}

// ─── 3. WOULD YOU RATHER — POLYTECHNIC EDITION ─────────────────────────────────

export type WyrPick = 'A' | 'B';

export interface WyrDilemma {
  id: string;
  tag: string;
  optionA: string;
  optionB: string;
}

export const WYR_DILEMMA_BANK: readonly WyrDilemma[] = [
  {
    id: 'wyr-01',
    tag: 'Shift & Lab',
    optionA: 'সকাল ৮টার ১ম ক্লাস (প্রতিদিন ঘুম থেকে উঠে)',
    optionB: 'রাত ২টায় ল্যাব রিপোর্ট (হাতে লিখে জমা)',
  },
  {
    id: 'wyr-02',
    tag: 'Career Goal',
    optionA: 'DUET-এ চান্স পাওয়া (B.Sc in Engineering)',
    optionB: 'ডিপ্লোমা শেষেই সরাসরি সরকারি চাকরি',
  },
  {
    id: 'wyr-03',
    tag: 'Campus Life',
    optionA: 'ক্রাশের সাথে পুরো সেমিস্টার ল্যাব পার্টনার',
    optionB: 'কোনো পড়া ছাড়াই সব সাবজেক্টে A+',
  },
  {
    id: 'wyr-04',
    tag: 'BTEB Exam',
    optionA: 'পরীক্ষার আগে রাত জেগে কমন সাজেশন পড়া',
    optionB: 'সারা সেমিস্টার রেগুলার নোট করে পড়া',
  },
  {
    id: 'wyr-05',
    tag: 'Shift Battle',
    optionA: '1st Shift — সকালে ক্লাস, দুপুর থেকে ফ্রি',
    optionB: '2nd Shift — বেলা ১১টা পর্যন্ত ঘুম, বিকেলে ক্লাস',
  },
  {
    id: 'wyr-06',
    tag: 'Tong Adda',
    optionA: 'বৃষ্টির দিনে ক্যাম্পাস গেটে মালাই চা + সিঙ্গারা',
    optionB: 'সিনিয়রের ট্রিটে বিরিয়ানি + কোল্ড ড্রিংকস',
  },
  {
    id: 'wyr-07',
    tag: 'Lab Viva',
    optionA: 'সবচেয়ে কড়া স্যারের সামনে একা বোর্ড ভাইভা',
    optionB: 'নষ্ট প্রজেক্ট নিয়ে ৪ জনের গ্রুপ প্রেজেন্টেশন',
  },
  {
    id: 'wyr-08',
    tag: 'Attendance',
    optionA: '৮০% অ্যাটেনডেন্স কিন্তু ইন্টারনাল মার্ক কম',
    optionB: 'কোনোমতে প্রক্সি দিয়ে ফুল অ্যাটেনডেন্স মার্ক',
  },
  {
    id: 'wyr-09',
    tag: 'Hostel & Mess',
    optionA: 'ক্যাম্পাস হোস্টেলে বন্ধুদের সাথে চিৎকার-আড্ডা',
    optionB: 'বাসায় বসে মায়ের হাতের খাবার + শান্তি',
  },
  {
    id: 'wyr-10',
    tag: 'Tech Skill',
    optionA: 'সেমিস্টার চলতেই ফ্রিল্যান্সিংয়ে ডলার ইনকাম',
    optionB: 'CGPA 3.90+ রেখে টপার স্কলারশিপ পাওয়া',
  },
  {
    id: 'wyr-11',
    tag: 'Class Vibe',
    optionA: 'লাস্ট বেঞ্চে বসে চুপচাপ ফোনে গেম/আড্ডা',
    optionB: 'ফার্স্ট বেঞ্চে বসে স্যারের ফেভারিট স্টুডেন্ট',
  },
  {
    id: 'wyr-12',
    tag: 'Industrial Training',
    optionA: 'ঢাকার বড় টেক ফার্মে ৮ম সেমিস্টার অ্যাটাচমেন্ট',
    optionB: 'নিজের শহরের চিল ট্রেনিং + বন্ধুদের সাথে ট্যুর',
  },
  {
    id: 'wyr-13',
    tag: 'Practical Lab',
    optionA: 'CST কম্পিউটার ল্যাবে AC-র নিচে কোডিং',
    optionB: 'ওয়েল্ডিং/মেশিন শপে হাতে-কলমে হার্ডওয়্যার কাজ',
  },
  {
    id: 'wyr-14',
    tag: 'Exam Hall',
    optionA: 'পরীক্ষার হলে কলমের কালি শেষ, কিন্তু কমন প্রশ্ন',
    optionB: '৩টা নতুন কলম আছে, কিন্তু প্রশ্ন সব আনকমন',
  },
  {
    id: 'wyr-15',
    tag: 'Campus Tour',
    optionA: 'সাজেক ভ্যালি — মেঘের রাজ্যে ব্যাচ ট্যুর',
    optionB: 'কক্সবাজার — সমুদ্রের পাড়ে রাতভর গান-আড্ডা',
  },
  {
    id: 'wyr-16',
    tag: 'Assignment',
    optionA: '৫০ পেজের জব-শিট নিজের হাতে সুন্দর করে আঁকা',
    optionB: 'স্যারের সামনে ১০ মিনিট ইংরেজিতে প্রেজেন্টেশন',
  },
  {
    id: 'wyr-17',
    tag: 'Result Day',
    optionA: 'রেজাল্টের দিন সার্ভার ডাউন, রাত ১২টায় রেজাল্ট দেখা',
    optionB: 'সকাল ৯টায় সবার আগে রেজাল্ট দেখা (টেনশন শেষ)',
  },
  {
    id: 'wyr-18',
    tag: 'Load Shedding',
    optionA: 'মেসে Wi-Fi আছে কিন্তু রাত ২টায় কারেন্ট নেই',
    optionB: 'কারেন্ট আছে কিন্তু ডেটা প্যাক একদম ০ MB',
  },
  {
    id: 'wyr-19',
    tag: 'Department Pride',
    optionA: 'নিজের ডিপার্টমেন্টের রোবটিক্স/টেক ক্লাবের প্রেসিডেন্ট',
    optionB: 'ক্যাম্পাস ক্রিকেট/ফুটবল টুর্নামেন্টের ক্যাপ্টেন',
  },
  {
    id: 'wyr-20',
    tag: 'Future Abroad',
    optionA: 'ডিপ্লোমা শেষে স্কলারশিপ নিয়ে বিদেশে হায়ার স্টাডি',
    optionB: 'দেশে নিজের ইঞ্জিনিয়ারিং স্টার্টআপ গড়া',
  },
  {
    id: 'wyr-21',
    tag: 'Mess Menu',
    optionA: 'সপ্তাহে ৫ দিন মেসের ডাল-ভাজি-ডিম',
    optionB: 'নিজে রান্না করা কিন্তু প্রতিদিন বাসন ধোয়া',
  },
  {
    id: 'wyr-22',
    tag: 'Exam Night',
    optionA: 'রাত ৩টায় কফি খেয়ে গ্রুপ স্টাডি কল',
    optionB: 'রাত ১১টায় ঘুমিয়ে ভোরে উঠে রিভিশন',
  },
  {
    id: 'wyr-23',
    tag: 'Semester Project',
    optionA: 'একাই পুরো প্রজেক্ট বানিয়ে ১০০% ক্রেডিট নেওয়া',
    optionB: '৪ বন্ধু মিলে বানানো (যদিও ২ জন শুধু চা আনে)',
  },
  {
    id: 'wyr-24',
    tag: 'Campus Crush',
    optionA: 'নিজের ডিপার্টমেন্টের ক্লাসমেটকে প্রপোজ করা',
    optionB: 'অন্য ডিপার্টমেন্টের সিনিয়র/জুনিয়রের সাথে ক্যান্টিন ডেট',
  },
  {
    id: 'wyr-25',
    tag: 'Drawing Sheet',
    optionA: 'ইঞ্জিনিয়ারিং ড্রইং শিট T-Square দিয়ে নিখুঁত আঁকা',
    optionB: 'AutoCAD-এ ১০ মিনিটে ডিজাইন কমপ্লিট করা',
  },
  {
    id: 'wyr-26',
    tag: 'Rag Day',
    optionA: 'ব্যাচের র‍্যাগ ডে কনসার্টে স্টেজে গান গাওয়া',
    optionB: 'টি-শার্ট সিগনেচার + বন্ধুদের সাথে ফটোশুট',
  },
  {
    id: 'wyr-27',
    tag: 'Tech Gadget',
    optionA: 'নতুন গেমিং ল্যাপটপ (কোডিং + গেমিংয়ের জন্য)',
    optionB: 'একটা দারুণ বাইক (ক্যাম্পাস রাইডের জন্য)',
  },
  {
    id: 'wyr-28',
    tag: 'Final Choice',
    optionA: 'আরও ১টা সেমিস্টার বন্ধুদের সাথে ক্যাম্পাসে থাকা',
    optionB: 'আজই গ্র্যাজুয়েট হয়ে নিজের প্রথম বেতন হাতে পাওয়া',
  },
];

export interface WyrServerState {
  type: 'wyr';
  round: number;
  dilemma: WyrDilemma;
  usedDilemmaIds: string[];
  picksBySocket: Record<string, WyrPick | null>;
  revealed: boolean;
  matched: boolean | null;
  matchedCount: number;
  totalCompleted: number;
}

export interface WyrClientView {
  type: 'wyr';
  round: number;
  dilemma: WyrDilemma;
  yourPick: WyrPick | null;
  strangerPicked: boolean;
  revealed: boolean;
  // Strictly double-blind: null until both players lock in
  strangerPick: WyrPick | null;
  matched: boolean | null;
  matchedCount: number;
  totalCompleted: number;
  score: { you: number; stranger: number };
}

function pickNextWyrDilemma(
  usedIds: readonly string[],
  rng: () => number,
): { dilemma: WyrDilemma; nextUsedIds: string[] } {
  const usedSet = new Set(usedIds);
  const remaining = WYR_DILEMMA_BANK.filter((d) => !usedSet.has(d.id));
  const pool = remaining.length > 0 ? remaining : [...WYR_DILEMMA_BANK];
  const idx = Math.floor(Math.max(0, Math.min(0.9999, rng())) * pool.length);
  const dilemma = pool[idx] ?? WYR_DILEMMA_BANK[0];
  const nextUsedIds =
    remaining.length > 0 ? [...usedIds, dilemma.id] : [dilemma.id];
  return { dilemma, nextUsedIds };
}

export function createWyrGame(
  socketA: string,
  socketB: string,
  previous?: WyrServerState,
  rng: () => number = Math.random,
): WyrServerState {
  const { dilemma, nextUsedIds } = pickNextWyrDilemma(
    previous?.usedDilemmaIds ?? [],
    rng,
  );
  return {
    type: 'wyr',
    round: previous ? previous.round + 1 : 1,
    dilemma,
    usedDilemmaIds: nextUsedIds,
    picksBySocket: {
      [socketA]: null,
      [socketB]: null,
    },
    revealed: false,
    matched: null,
    matchedCount: previous?.matchedCount ?? 0,
    totalCompleted: previous?.totalCompleted ?? 0,
  };
}

export function applyWyrPick(
  state: WyrServerState,
  socketId: string,
  pick: WyrPick,
  participants: [string, string],
): { ok: true; state: WyrServerState; revealedNow: boolean } | { ok: false; error: string } {
  if (state.revealed) {
    return { ok: false, error: 'Already revealed.' };
  }
  if (pick !== 'A' && pick !== 'B') {
    return { ok: false, error: 'Invalid option.' };
  }
  if (!participants.includes(socketId)) {
    return { ok: false, error: 'Invalid player.' };
  }

  const nextPicks: Record<string, WyrPick | null> = {
    ...state.picksBySocket,
    [socketId]: pick,
  };

  const [sockA, sockB] = participants;
  const pickA = nextPicks[sockA];
  const pickB = nextPicks[sockB];

  if (pickA && pickB) {
    const matched = pickA === pickB;
    return {
      ok: true,
      revealedNow: true,
      state: {
        ...state,
        picksBySocket: nextPicks,
        revealed: true,
        matched,
        matchedCount: state.matchedCount + (matched ? 1 : 0),
        totalCompleted: state.totalCompleted + 1,
      },
    };
  }

  return {
    ok: true,
    revealedNow: false,
    state: {
      ...state,
      picksBySocket: nextPicks,
    },
  };
}

export function serializeWyrForSocket(
  state: WyrServerState,
  socketId: string,
  peerSocketId: string,
): WyrClientView {
  const yourPick = state.picksBySocket[socketId] ?? null;
  const peerPick = state.picksBySocket[peerSocketId] ?? null;
  return {
    type: 'wyr',
    round: state.round,
    dilemma: state.dilemma,
    yourPick,
    strangerPicked: peerPick !== null,
    revealed: state.revealed,
    // Strictly double-blind until revealed
    strangerPick: state.revealed ? peerPick : null,
    matched: state.revealed ? state.matched : null,
    matchedCount: state.matchedCount,
    totalCompleted: state.totalCompleted,
    score: {
      you: state.matchedCount,
      stranger: state.matchedCount,
    },
  };
}
