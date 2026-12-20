export type TicTacToeSymbol = 'X' | 'O';
export type TicTacToeCell = TicTacToeSymbol | null;

export interface TicTacToeServerState {
  type: 'tictactoe';
  board: TicTacToeCell[];
  symbolBySocket: Record<string, TicTacToeSymbol>;
  turnSocketId: string;
  winnerSocketId: string | null;
  isDraw: boolean;
  winningLine: [number, number, number] | null;
  scoresBySocket: Record<string, number>;
  draws: number;
  round: number;
}

export interface TicTacToeClientView {
  type: 'tictactoe';
  board: TicTacToeCell[];
  yourSymbol: TicTacToeSymbol;
  strangerSymbol: TicTacToeSymbol;
  isYourTurn: boolean;
  status: 'playing' | 'won' | 'lost' | 'draw';
  winningLine: [number, number, number] | null;
  score: { you: number; stranger: number; draws: number };
  round: number;
}

export interface TriviaQuestion {
  id: string;
  topic: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
}

export interface TriviaRoundResult {
  questionIndex: number;
  correctIndex: 0 | 1 | 2 | 3;
  choicesBySocket: Record<string, number>;
}

export interface TriviaServerState {
  type: 'trivia';
  questions: TriviaQuestion[];
  currentIndex: number;
  answersBySocket: Record<string, number>;
  scoresBySocket: Record<string, number>;
  lastResult: TriviaRoundResult | null;
  finished: boolean;
  round: number;
}

export interface TriviaClientView {
  type: 'trivia';
  round: number;
  totalQuestions: number;
  currentIndex: number;
  finished: boolean;
  question: {
    id: string;
    topic: string;
    prompt: string;
    options: [string, string, string, string];
  } | null;
  youAnswered: boolean;
  yourChoice: number | null;
  strangerAnswered: boolean;
  reveal: {
    correctIndex: number;
    yourChoice: number | null;
    strangerChoice: number | null;
  } | null;
  score: { you: number; stranger: number };
}

export interface TypingPrompt {
  id: string;
  category: string;
  text: string;
}

export interface TypingPlayerProgress {
  typedChars: number;
  correctChars: number;
  progressPct: number;
  wpm: number;
  accuracy: number;
  finishedAt: number | null;
}

export interface TypingSprintServerState {
  type: 'typing';
  prompt: TypingPrompt;
  startedAt: number;
  endsAt: number;
  durationMs: number;
  players: Record<string, TypingPlayerProgress>;
  scoresBySocket: Record<string, number>;
  finished: boolean;
  winnerSocketId: string | null;
  isDraw: boolean;
  round: number;
}

export interface TypingSprintClientView {
  type: 'typing';
  round: number;
  promptText: string;
  promptCategory: string;
  startedAt: number;
  endsAt: number;
  durationMs: number;
  finished: boolean;
  status: 'playing' | 'won' | 'lost' | 'draw';
  you: TypingPlayerProgress;
  stranger: TypingPlayerProgress;
  score: { you: number; stranger: number };
}

export type RoomGameServerState =
  | TicTacToeServerState
  | TriviaServerState
  | TypingSprintServerState;
export type RoomGameClientView =
  | TicTacToeClientView
  | TriviaClientView
  | TypingSprintClientView;

export const TRIVIA_QUESTIONS_PER_MATCH = 5;
export const TYPING_SPRINT_DURATION_MS = 20_000;

export const POLYTECHNIC_TYPING_PROMPTS: readonly TypingPrompt[] = [
  {
    id: 'ts-ohms',
    category: 'Electrical · JS',
    text: 'const voltage = current * resistance; // Ohms Law in action',
  },
  {
    id: 'ts-git',
    category: 'CST · Dev',
    text: 'git commit -m "fixed semester project bug before lab viva"',
  },
  {
    id: 'ts-duet',
    category: 'DUET · SQL',
    text: 'SELECT name FROM duet_toppers WHERE polytechnic_rank <= 50;',
  },
  {
    id: 'ts-bteb',
    category: 'Polytechnic BD',
    text: 'BTEB 8th semester industrial attachment builds real engineering skills',
  },
  {
    id: 'ts-autocad',
    category: 'Civil · CAD',
    text: 'AutoCAD trim shortcut TR saves hours during campus blueprint drafting',
  },
  {
    id: 'ts-motor',
    category: 'Power · AC',
    text: 'Three-phase induction motors run smoothly on 50Hz AC supply in BD',
  },
  {
    id: 'ts-python',
    category: 'CST · Python',
    text: 'for sem in range(1, 9): print("Diploma Engineer Loading", sem)',
  },
  {
    id: 'ts-arduino',
    category: 'Electronics · IoT',
    text: 'digitalWrite(LED_BUILTIN, HIGH); // Arduino robotics club sprint',
  },
  {
    id: 'ts-concrete',
    category: 'Civil · Mix',
    text: 'Standard M20 concrete nominal mix ratio is 1 : 1.5 : 3 by volume',
  },
  {
    id: 'ts-freelance',
    category: 'Career · Tech',
    text: 'Clean portfolio projects win remote freelance clients faster than luck',
  },
];

export const POLYTECHNIC_TRIVIA_BANK: readonly TriviaQuestion[] = [
  {
    id: 'q-ac-freq',
    topic: 'Electrical',
    prompt: 'What is the standard AC mains frequency in Bangladesh?',
    options: ['50 Hz', '60 Hz', '45 Hz', '100 Hz'],
    correctIndex: 0,
  },
  {
    id: 'q-ohms-law',
    topic: 'Electrical',
    prompt: 'If a 12V source drives a 4Ω resistor, what is the current?',
    options: ['2 A', '3 A', '4 A', '48 A'],
    correctIndex: 1,
  },
  {
    id: 'q-http-status',
    topic: 'CST / Web',
    prompt: 'Which HTTP status code means "Resource Not Found"?',
    options: ['200', '301', '404', '502'],
    correctIndex: 2,
  },
  {
    id: 'q-binary',
    topic: 'CST / Digital',
    prompt: 'What is the decimal value of binary 10101?',
    options: ['19', '20', '21', '25'],
    correctIndex: 2,
  },
  {
    id: 'q-m20-mix',
    topic: 'Civil',
    prompt: 'What is the standard nominal mix ratio (Cement:Sand:Aggregate) for M20 concrete?',
    options: ['1 : 1.5 : 3', '1 : 2 : 4', '1 : 3 : 6', '1 : 1 : 2'],
    correctIndex: 0,
  },
  {
    id: 'q-cement-bag',
    topic: 'Civil',
    prompt: 'What is the standard weight of 1 bag of Portland cement in Bangladesh?',
    options: ['25 kg', '40 kg', '50 kg', '60 kg'],
    correctIndex: 2,
  },
  {
    id: 'q-duet-city',
    topic: 'Polytechnic BD',
    prompt: 'Where is DUET (Dhaka University of Engineering & Technology) located?',
    options: ['Mirpur, Dhaka', 'Gazipur', 'Narayanganj', 'Savar'],
    correctIndex: 1,
  },
  {
    id: 'q-bteb',
    topic: 'Polytechnic BD',
    prompt: 'How many semesters are in a Diploma-in-Engineering program under BTEB?',
    options: ['6 semesters', '7 semesters', '8 semesters', '10 semesters'],
    correctIndex: 2,
  },
  {
    id: 'q-diode',
    topic: 'Electronics',
    prompt: 'What is the typical forward voltage drop of a silicon diode?',
    options: ['0.2 V', '0.7 V', '1.5 V', '3.3 V'],
    correctIndex: 1,
  },
  {
    id: 'q-git-stage',
    topic: 'CST / Dev',
    prompt: 'Which Git command stages modified files for your next commit?',
    options: ['git push', 'git pull', 'git add', 'git branch'],
    correctIndex: 2,
  },
  {
    id: 'q-thermo-1st',
    topic: 'Mechanical',
    prompt: 'The First Law of Thermodynamics is a statement of conservation of:',
    options: ['Momentum', 'Energy', 'Entropy', 'Pressure'],
    correctIndex: 1,
  },
  {
    id: 'q-four-stroke',
    topic: 'Automobile',
    prompt: 'Which sequence correctly lists the 4 strokes of an IC engine?',
    options: [
      'Intake, Compression, Power, Exhaust',
      'Compression, Intake, Exhaust, Power',
      'Intake, Power, Compression, Exhaust',
      'Power, Intake, Compression, Exhaust',
    ],
    correctIndex: 0,
  },
  {
    id: 'q-autocad',
    topic: 'Architecture',
    prompt: 'In AutoCAD, which command shortcut trims objects at cutting edges?',
    options: ['EX', 'TR', 'OF', 'MI'],
    correctIndex: 1,
  },
  {
    id: 'q-sql-pk',
    topic: 'CST / Database',
    prompt: 'Which SQL constraint uniquely identifies every record in a table?',
    options: ['FOREIGN KEY', 'INDEX', 'PRIMARY KEY', 'GROUP BY'],
    correctIndex: 2,
  },
  {
    id: 'q-power-unit',
    topic: 'Power',
    prompt: '1 Horsepower (mechanical) is approximately equal to how many Watts?',
    options: ['500 W', '746 W', '1000 W', '1250 W'],
    correctIndex: 1,
  },
];

const WINNING_LINES: readonly [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function evaluateTicTacToeBoard(board: readonly TicTacToeCell[]): {
  winnerSymbol: TicTacToeSymbol | null;
  winningLine: [number, number, number] | null;
  isDraw: boolean;
} {
  for (const line of WINNING_LINES) {
    const [a, b, c] = line;
    const cell = board[a];
    if (cell && cell === board[b] && cell === board[c]) {
      return { winnerSymbol: cell, winningLine: line, isDraw: false };
    }
  }
  const isDraw = board.every((cell) => cell !== null);
  return { winnerSymbol: null, winningLine: null, isDraw };
}

export function createTicTacToeGame(
  socketA: string,
  socketB: string,
  prev?: TicTacToeServerState,
): TicTacToeServerState {
  const nextRound = prev ? prev.round + 1 : 1;
  // Swap X/O starting roles on rematch so both players get first move
  const xSocket = nextRound % 2 === 1 ? socketA : socketB;
  const oSocket = xSocket === socketA ? socketB : socketA;

  return {
    type: 'tictactoe',
    board: Array<TicTacToeCell>(9).fill(null),
    symbolBySocket: {
      [xSocket]: 'X',
      [oSocket]: 'O',
    },
    turnSocketId: xSocket,
    winnerSocketId: null,
    isDraw: false,
    winningLine: null,
    scoresBySocket: {
      [socketA]: prev?.scoresBySocket[socketA] ?? 0,
      [socketB]: prev?.scoresBySocket[socketB] ?? 0,
    },
    draws: prev?.draws ?? 0,
    round: nextRound,
  };
}

export function applyTicTacToeMove(
  state: TicTacToeServerState,
  socketId: string,
  cellIndex: number,
  peerSocketId: string,
): { ok: true; state: TicTacToeServerState } | { ok: false; error: string } {
  if (state.winnerSocketId || state.isDraw) {
    return { ok: false, error: 'Round already finished. Start a rematch!' };
  }
  if (state.turnSocketId !== socketId) {
    return { ok: false, error: 'Wait for your turn.' };
  }
  if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex > 8) {
    return { ok: false, error: 'Invalid board cell.' };
  }
  if (state.board[cellIndex] !== null) {
    return { ok: false, error: 'That square is already taken.' };
  }

  const symbol = state.symbolBySocket[socketId];
  if (!symbol) {
    return { ok: false, error: 'You are not part of this game.' };
  }

  const nextBoard = [...state.board];
  nextBoard[cellIndex] = symbol;

  const outcome = evaluateTicTacToeBoard(nextBoard);
  const nextScores = { ...state.scoresBySocket };
  let nextDraws = state.draws;
  let winnerSocketId: string | null = null;

  if (outcome.winnerSymbol) {
    winnerSocketId = socketId;
    nextScores[socketId] = (nextScores[socketId] ?? 0) + 1;
  } else if (outcome.isDraw) {
    nextDraws += 1;
  }

  return {
    ok: true,
    state: {
      ...state,
      board: nextBoard,
      turnSocketId: peerSocketId,
      winnerSocketId,
      isDraw: outcome.isDraw,
      winningLine: outcome.winningLine,
      scoresBySocket: nextScores,
      draws: nextDraws,
    },
  };
}

export function serializeTicTacToeForSocket(
  state: TicTacToeServerState,
  socketId: string,
  peerSocketId: string,
): TicTacToeClientView {
  const yourSymbol = state.symbolBySocket[socketId] ?? 'X';
  const strangerSymbol: TicTacToeSymbol = yourSymbol === 'X' ? 'O' : 'X';

  let status: TicTacToeClientView['status'] = 'playing';
  if (state.winnerSocketId === socketId) status = 'won';
  else if (state.winnerSocketId === peerSocketId) status = 'lost';
  else if (state.isDraw) status = 'draw';

  return {
    type: 'tictactoe',
    board: [...state.board],
    yourSymbol,
    strangerSymbol,
    isYourTurn: status === 'playing' && state.turnSocketId === socketId,
    status,
    winningLine: state.winningLine,
    score: {
      you: state.scoresBySocket[socketId] ?? 0,
      stranger: state.scoresBySocket[peerSocketId] ?? 0,
      draws: state.draws,
    },
    round: state.round,
  };
}

function pickTriviaQuestions(
  count: number,
  randomFn: () => number = Math.random,
): TriviaQuestion[] {
  const pool = [...POLYTECHNIC_TRIVIA_BANK];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

export function createTriviaDuel(
  socketA: string,
  socketB: string,
  prev?: TriviaServerState,
  randomFn: () => number = Math.random,
): TriviaServerState {
  return {
    type: 'trivia',
    questions: pickTriviaQuestions(TRIVIA_QUESTIONS_PER_MATCH, randomFn),
    currentIndex: 0,
    answersBySocket: {},
    scoresBySocket: {
      [socketA]: 0,
      [socketB]: 0,
    },
    lastResult: null,
    finished: false,
    round: prev ? prev.round + 1 : 1,
  };
}

export function applyTriviaAnswer(
  state: TriviaServerState,
  socketId: string,
  optionIndex: number,
  participants: [string, string],
): { ok: true; state: TriviaServerState; roundResolved: boolean } | { ok: false; error: string } {
  if (state.finished) {
    return { ok: false, error: 'Quiz duel already finished.' };
  }
  if (state.lastResult !== null) {
    return { ok: false, error: 'Advancing to the next question...' };
  }
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) {
    return { ok: false, error: 'Invalid option selected.' };
  }
  if (socketId in state.answersBySocket) {
    return { ok: false, error: 'Answer already submitted.' };
  }

  const question = state.questions[state.currentIndex];
  if (!question) {
    return { ok: false, error: 'No active question.' };
  }

  const nextAnswers = {
    ...state.answersBySocket,
    [socketId]: optionIndex,
  };

  const [sockA, sockB] = participants;
  const bothAnswered = sockA in nextAnswers && sockB in nextAnswers;

  if (!bothAnswered) {
    return {
      ok: true,
      roundResolved: false,
      state: {
        ...state,
        answersBySocket: nextAnswers,
      },
    };
  }

  const nextScores = { ...state.scoresBySocket };
  for (const pid of participants) {
    if (nextAnswers[pid] === question.correctIndex) {
      nextScores[pid] = (nextScores[pid] ?? 0) + 1;
    }
  }

  return {
    ok: true,
    roundResolved: true,
    state: {
      ...state,
      answersBySocket: nextAnswers,
      scoresBySocket: nextScores,
      lastResult: {
        questionIndex: state.currentIndex,
        correctIndex: question.correctIndex,
        choicesBySocket: nextAnswers,
      },
    },
  };
}

export function advanceTriviaQuestion(
  state: TriviaServerState,
): TriviaServerState {
  if (state.finished) return state;
  const nextIndex = state.currentIndex + 1;
  if (nextIndex >= state.questions.length) {
    return {
      ...state,
      finished: true,
      answersBySocket: {},
      lastResult: null,
    };
  }
  return {
    ...state,
    currentIndex: nextIndex,
    answersBySocket: {},
    lastResult: null,
  };
}

export function serializeTriviaForSocket(
  state: TriviaServerState,
  socketId: string,
  peerSocketId: string,
): TriviaClientView {
  const current = state.finished ? null : (state.questions[state.currentIndex] ?? null);
  const yourChoice =
    socketId in state.answersBySocket ? state.answersBySocket[socketId] : null;
  const strangerAnswered = peerSocketId in state.answersBySocket;

  return {
    type: 'trivia',
    round: state.round,
    totalQuestions: state.questions.length,
    currentIndex: state.currentIndex,
    finished: state.finished,
    question: current
      ? {
          id: current.id,
          topic: current.topic,
          prompt: current.prompt,
          options: current.options,
        }
      : null,
    youAnswered: yourChoice !== null,
    yourChoice,
    strangerAnswered,
    reveal: state.lastResult
      ? {
          correctIndex: state.lastResult.correctIndex,
          yourChoice: state.lastResult.choicesBySocket[socketId] ?? null,
          strangerChoice: state.lastResult.choicesBySocket[peerSocketId] ?? null,
        }
      : null,
    score: {
      you: state.scoresBySocket[socketId] ?? 0,
      stranger: state.scoresBySocket[peerSocketId] ?? 0,
    },
  };
}

function emptyTypingProgress(): TypingPlayerProgress {
  return {
    typedChars: 0,
    correctChars: 0,
    progressPct: 0,
    wpm: 0,
    accuracy: 100,
    finishedAt: null,
  };
}

export function createTypingSprint(
  socketA: string,
  socketB: string,
  prev?: TypingSprintServerState,
  now = Date.now(),
  randomFn: () => number = Math.random,
): TypingSprintServerState {
  const pool = prev
    ? POLYTECHNIC_TYPING_PROMPTS.filter((p) => p.id !== prev.prompt.id)
    : POLYTECHNIC_TYPING_PROMPTS;
  const chosenPool = pool.length > 0 ? pool : POLYTECHNIC_TYPING_PROMPTS;
  const prompt =
    chosenPool[Math.floor(randomFn() * chosenPool.length)] ??
    POLYTECHNIC_TYPING_PROMPTS[0];

  return {
    type: 'typing',
    prompt,
    startedAt: now,
    endsAt: now + TYPING_SPRINT_DURATION_MS,
    durationMs: TYPING_SPRINT_DURATION_MS,
    players: {
      [socketA]: emptyTypingProgress(),
      [socketB]: emptyTypingProgress(),
    },
    scoresBySocket: {
      [socketA]: prev?.scoresBySocket[socketA] ?? 0,
      [socketB]: prev?.scoresBySocket[socketB] ?? 0,
    },
    finished: false,
    winnerSocketId: null,
    isDraw: false,
    round: prev ? prev.round + 1 : 1,
  };
}

export function evaluateTypingInput(
  promptText: string,
  rawTyped: string,
  elapsedMs: number,
): TypingPlayerProgress & { completed: boolean } {
  const cleanTyped = rawTyped.slice(0, promptText.length + 12);
  const typedChars = cleanTyped.length;
  let correctChars = 0;
  let prefixMatched = 0;
  let prefixOpen = true;

  const limit = Math.min(typedChars, promptText.length);
  for (let i = 0; i < limit; i++) {
    if (cleanTyped[i] === promptText[i]) {
      correctChars += 1;
      if (prefixOpen) prefixMatched += 1;
    } else {
      prefixOpen = false;
    }
  }

  const completed = prefixMatched >= promptText.length;
  const progressPct = Math.min(
    100,
    Math.round((prefixMatched / Math.max(1, promptText.length)) * 100),
  );
  const accuracy =
    typedChars === 0 ? 100 : Math.round((correctChars / typedChars) * 100);
  // Require at least 1.5s floor so initial keystroke bursts stay realistic
  const minutes = Math.max(elapsedMs, 1500) / 60_000;
  const wpm = Math.min(240, Math.round(correctChars / 5 / minutes));

  return {
    typedChars,
    correctChars,
    progressPct,
    wpm,
    accuracy,
    finishedAt: null,
    completed,
  };
}

export function finalizeTypingSprint(
  state: TypingSprintServerState,
  participants: [string, string],
  now = Date.now(),
): TypingSprintServerState {
  if (state.finished) return state;

  const [sockA, sockB] = participants;
  const pA = state.players[sockA] ?? emptyTypingProgress();
  const pB = state.players[sockB] ?? emptyTypingProgress();

  // Rank by: (1) completed status / progressPct, (2) WPM, (3) earlier finish time, (4) accuracy
  let winnerSocketId: string | null = null;
  let isDraw = false;

  const scoreA =
    (pA.finishedAt !== null ? 10_000 : 0) +
    pA.progressPct * 10 +
    pA.wpm * 3 +
    pA.accuracy;
  const scoreB =
    (pB.finishedAt !== null ? 10_000 : 0) +
    pB.progressPct * 10 +
    pB.wpm * 3 +
    pB.accuracy;

  if (pA.typedChars === 0 && pB.typedChars === 0) {
    isDraw = true;
  } else if (scoreA > scoreB) {
    winnerSocketId = sockA;
  } else if (scoreB > scoreA) {
    winnerSocketId = sockB;
  } else if (pA.finishedAt !== null && pB.finishedAt !== null) {
    if (pA.finishedAt < pB.finishedAt) winnerSocketId = sockA;
    else if (pB.finishedAt < pA.finishedAt) winnerSocketId = sockB;
    else isDraw = true;
  } else {
    isDraw = true;
  }

  const nextScores = { ...state.scoresBySocket };
  if (winnerSocketId) {
    nextScores[winnerSocketId] = (nextScores[winnerSocketId] ?? 0) + 1;
  }

  return {
    ...state,
    endsAt: Math.min(state.endsAt, now),
    scoresBySocket: nextScores,
    finished: true,
    winnerSocketId,
    isDraw,
  };
}

export function applyTypingProgress(
  state: TypingSprintServerState,
  socketId: string,
  typedText: string,
  participants: [string, string],
  now = Date.now(),
): { ok: true; state: TypingSprintServerState; finishedNow: boolean } | { ok: false; error: string } {
  if (state.finished) {
    return { ok: false, error: 'Typing sprint already finished.' };
  }
  if (!participants.includes(socketId)) {
    return { ok: false, error: 'Not a participant in this sprint.' };
  }
  if (now >= state.endsAt) {
    const ended = finalizeTypingSprint(state, participants, now);
    return { ok: true, state: ended, finishedNow: true };
  }

  const existing = state.players[socketId] ?? emptyTypingProgress();
  if (existing.finishedAt !== null) {
    return { ok: true, state, finishedNow: false };
  }

  // Soft anti-paste guard: reject sudden single-event jumps larger than 28 characters
  if (typedText.length - existing.typedChars > 28) {
    return { ok: false, error: 'Paste is disabled during Speed Typing Sprint.' };
  }

  const elapsedMs = Math.max(250, now - state.startedAt);
  const evaluated = evaluateTypingInput(state.prompt.text, typedText, elapsedMs);
  const updatedPlayer: TypingPlayerProgress = {
    typedChars: evaluated.typedChars,
    correctChars: evaluated.correctChars,
    progressPct: evaluated.progressPct,
    wpm: evaluated.wpm,
    accuracy: evaluated.accuracy,
    finishedAt: evaluated.completed ? now : null,
  };

  const nextState: TypingSprintServerState = {
    ...state,
    players: {
      ...state.players,
      [socketId]: updatedPlayer,
    },
  };

  const [sockA, sockB] = participants;
  const bothFinished =
    nextState.players[sockA]?.finishedAt !== null &&
    nextState.players[sockB]?.finishedAt !== null;

  if (bothFinished) {
    return {
      ok: true,
      state: finalizeTypingSprint(nextState, participants, now),
      finishedNow: true,
    };
  }

  return { ok: true, state: nextState, finishedNow: false };
}

export function serializeTypingForSocket(
  state: TypingSprintServerState,
  socketId: string,
  peerSocketId: string,
): TypingSprintClientView {
  let status: TypingSprintClientView['status'] = 'playing';
  if (state.finished) {
    if (state.winnerSocketId === socketId) status = 'won';
    else if (state.winnerSocketId === peerSocketId) status = 'lost';
    else status = 'draw';
  }

  return {
    type: 'typing',
    round: state.round,
    promptText: state.prompt.text,
    promptCategory: state.prompt.category,
    startedAt: state.startedAt,
    endsAt: state.endsAt,
    durationMs: state.durationMs,
    finished: state.finished,
    status,
    you: state.players[socketId] ?? emptyTypingProgress(),
    stranger: state.players[peerSocketId] ?? emptyTypingProgress(),
    score: {
      you: state.scoresBySocket[socketId] ?? 0,
      stranger: state.scoresBySocket[peerSocketId] ?? 0,
    },
  };
}

