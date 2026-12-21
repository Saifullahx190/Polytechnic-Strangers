// ---------------------------------------------------------------------------
// Creative & Brain 2-Player Synchronized Arcade Games
// 1. Blueprint Sketch & Guess (45-Second Pictionary)
// 2. Campus Word Guess (Hangman — Preset or Custom 4–12 Letter Word)
//
// Pure, deterministic, server-authoritative game logic with strict double-blind
// serialization (secret words are NEVER sent to the guesser while active).
// ---------------------------------------------------------------------------

export interface PictionaryWordEntry {
  readonly id: string;
  readonly word: string;
  readonly category: 'Lab' | 'Campus' | 'Tech' | 'BD Life';
  readonly hintBn: string;
}

export const PICTIONARY_ROUND_DURATION_MS = 45_000;
export const PICTIONARY_MAX_GUESS_LEN = 48;
export const PICTIONARY_MAX_HISTORY = 12;

export const PICTIONARY_WORD_BANK: readonly PictionaryWordEntry[] = [
  { id: 'multimeter', word: 'Multimeter', category: 'Lab', hintBn: 'ভোল্টেজ ও রেজিস্ট্যান্স মাপার যন্ত্র' },
  { id: 'tong-cha', word: 'Tong Cha', category: 'BD Life', hintBn: 'ক্যাম্পাসের পাশের দোকানের লাল চা' },
  { id: 'lab-report', word: 'Lab Report', category: 'Campus', hintBn: 'প্র্যাকটিক্যাল খাতা ও জমা দেওয়ার কাজ' },
  { id: 'soldering-iron', word: 'Soldering Iron', category: 'Lab', hintBn: 'সার্কিট ঝালাই করার তাতাল' },
  { id: 'rickshaw', word: 'Rickshaw', category: 'BD Life', hintBn: 'তিন চাকার পরিচিত যানবাহন' },
  { id: 'duet', word: 'DUET', category: 'Campus', hintBn: 'ডিপ্লোমা ইঞ্জিনিয়ারদের স্বপ্নের বিশ্ববিদ্যালয়' },
  { id: 'breadboard', word: 'Breadboard', category: 'Lab', hintBn: 'সোল্ডার ছাড়া সার্কিট বানানোর বোর্ড' },
  { id: 'circuit', word: 'Circuit', category: 'Tech', hintBn: 'ইলেকট্রনিক পথ বা সংযোগ' },
  { id: 'hostel', word: 'Hostel', category: 'Campus', hintBn: 'ছাত্রাবাস যেখানে বন্ধুরা থাকে' },
  { id: 'helmet', word: 'Helmet', category: 'Lab', hintBn: 'ওয়ার্কশপ বা সিভিল সাইটের সুরক্ষা টুপি' },
  { id: 'oscilloscope', word: 'Oscilloscope', category: 'Lab', hintBn: 'ওয়েভফর্ম দেখার ল্যাব যন্ত্র' },
  { id: 'wifi-router', word: 'Wi-Fi Router', category: 'Tech', hintBn: 'ইন্টারনেট সিগন্যাল ছড়ানোর যন্ত্র' },
  { id: 'bteb-exam', word: 'BTEB Exam', category: 'Campus', hintBn: 'সেমিস্টার ফাইনাল বোর্ড পরীক্ষা' },
  { id: 'laptop', word: 'Laptop', category: 'Tech', hintBn: 'কোডিং ও প্রেজেন্টেশনের পোর্টেবল কম্পিউটার' },
  { id: 'canteen', word: 'Canteen', category: 'Campus', hintBn: 'ক্লাসের ফাঁকে নাস্তার আড্ডাখানা' },
  { id: 'singara', word: 'Singara', category: 'BD Life', hintBn: 'ক্যান্টিনের সবচেয়ে জনপ্রিয় নাস্তা' },
  { id: 'vernier-caliper', word: 'Vernier Caliper', category: 'Lab', hintBn: 'সূক্ষ্ম দৈর্ঘ্য মাপার স্কেল' },
  { id: 'transistor', word: 'Transistor', category: 'Tech', hintBn: 'তিন পায়ের সেমিকন্ডাক্টর ডিভাইস' },
  { id: 'transformer', word: 'Transformer', category: 'Lab', hintBn: 'ভোল্টেজ বাড়ানো-কমানোর যন্ত্র' },
  { id: 'autocad', word: 'AutoCAD', category: 'Tech', hintBn: 'ইঞ্জিনিয়ারিং ড্রইং সফটওয়্যার' },
  { id: 'gear', word: 'Gear', category: 'Lab', hintBn: 'মেকানিক্যাল দাঁতওয়ালা চাকা' },
  { id: 'bridge', word: 'Bridge', category: 'Tech', hintBn: 'নদীর ওপর সিভিল ইঞ্জিনিয়ারিং স্থাপনা' },
  { id: 'arduino', word: 'Arduino', category: 'Tech', hintBn: 'রোবোটিক্স প্রজেক্টের জনপ্রিয় বোর্ড' },
  { id: 'keyboard', word: 'Keyboard', category: 'Tech', hintBn: 'টাইপিং স্প্রিন্টের প্রধান হাতিয়ার' },
  { id: 'attendance', word: 'Attendance', category: 'Campus', hintBn: 'ক্লাসে রোল কল ও হাজিরা' },
  { id: 'backpack', word: 'Backpack', category: 'Campus', hintBn: 'খাতা-কলম ও ল্যাপটপ রাখার ব্যাগ' },
  { id: 'projector', word: 'Projector', category: 'Campus', hintBn: 'স্লাইড দেখানোর ক্লাসরুম যন্ত্র' },
  { id: 'calculator', word: 'Calculator', category: 'Campus', hintBn: 'পরীক্ষার হলে অঙ্ক কষার সায়েন্টিফিক বন্ধু' },
  { id: 'resistor', word: 'Resistor', category: 'Lab', hintBn: 'কালার কোডওয়ালা কারেন্ট বাধা দেওয়া যন্ত্র' },
  { id: 'battery', word: 'Battery', category: 'Lab', hintBn: 'ডিসি পাওয়ার স্টোর করার সেল' },
  { id: 'electric-motor', word: 'Electric Motor', category: 'Lab', hintBn: 'বিদ্যুৎ থেকে ঘূর্ণন শক্তি বানানোর যন্ত্র' },
  { id: 'wrench', word: 'Wrench', category: 'Lab', hintBn: 'নাট-বোল্ট টাইট করার রেঞ্জ' },
  { id: 'headphones', word: 'Headphones', category: 'Tech', hintBn: 'লofi বৃষ্টি আর গান শোনার যন্ত্র' },
  { id: 'coffee-mug', word: 'Coffee Mug', category: 'BD Life', hintBn: 'রাত জেগে পড়ার সঙ্গী' },
  { id: 'bicycle', word: 'Bicycle', category: 'BD Life', hintBn: 'দুই চাকার পরিবেশবান্ধব সাইকেল' },
  { id: 'umbrella', word: 'Umbrella', category: 'BD Life', hintBn: 'বর্ষাকালে ক্যাম্পাসে যাওয়ার ভরসা' },
  { id: 'ceiling-fan', word: 'Ceiling Fan', category: 'Campus', hintBn: 'গরমে ক্লাসরুমের ওপরের পাখা' },
  { id: 'water-bottle', word: 'Water Bottle', category: 'Campus', hintBn: 'ব্যাগে থাকা পানির বোতল' },
  { id: 'id-card', word: 'ID Card', category: 'Campus', hintBn: 'গলায় ঝুলানো স্টুডেন্ট পরিচয়পত্র' },
  { id: 'code-bug', word: 'Code Bug', category: 'Tech', hintBn: 'প্রোগ্রামে এরর ধরার পোকা' },
  { id: 'campus-gate', word: 'Campus Gate', category: 'Campus', hintBn: 'ইনস্টিটিউটে ঢোকার প্রধান ফটক' },
  { id: 'drone', word: 'Drone', category: 'Tech', hintBn: 'চার প্রপেলারের উড়ন্ত প্রজেক্ট' },
  { id: 'solar-panel', word: 'Solar Panel', category: 'Tech', hintBn: 'সূর্যের আলো থেকে বিদ্যুৎ বানানোর প্লেট' },
  { id: 'bus', word: 'Campus Bus', category: 'BD Life', hintBn: 'স্টুডেন্টদের যাতায়াতের বড় গাড়ি' },
];

export interface PictionaryGuessItem {
  id: string;
  senderSocketId: string;
  text: string;
  correct: boolean;
  timestamp: number;
}

export interface PictionaryServerState {
  type: 'pictionary';
  round: number;
  phase: 'drawing' | 'round_over';
  drawerSocketId: string;
  guesserSocketId: string;
  wordId: string;
  secretWord: string;
  category: PictionaryWordEntry['category'];
  hintBn: string;
  startedAt: number;
  endsAt: number;
  usedWordIds: string[];
  guesses: PictionaryGuessItem[];
  outcome: 'guessed' | 'timeout' | null;
  lastGuesserPoints: number;
  lastDrawerPoints: number;
  scores: Record<string, number>;
}

export interface PictionaryClientView {
  type: 'pictionary';
  round: number;
  phase: 'drawing' | 'round_over';
  role: 'drawer' | 'guesser';
  category: PictionaryWordEntry['category'];
  hintBn: string;
  /** Visible ONLY to the drawer while drawing, and to both peers once round_over. */
  secretWord: string | null;
  /** Masked pattern like "_ _ _ _   _ _ _" visible to both peers. */
  maskedWord: string;
  wordLength: number;
  startedAt: number;
  endsAt: number;
  guesses: Array<{ id: string; isSelf: boolean; text: string; correct: boolean }>;
  outcome: 'guessed' | 'timeout' | null;
  lastGuesserPoints: number;
  lastDrawerPoints: number;
  myScore: number;
  partnerScore: number;
}

export function normalizePictionaryWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

export function buildMaskedPictionaryWord(word: string): string {
  return word
    .split('')
    .map((ch) => {
      if (ch === ' ') return '   ';
      if (ch === '-') return ' - ';
      return '_';
    })
    .join(' ');
}

function pickPictionaryWord(
  usedIds: readonly string[],
  rng: () => number = Math.random
): PictionaryWordEntry {
  const unused = PICTIONARY_WORD_BANK.filter((w) => !usedIds.includes(w.id));
  const pool = unused.length > 0 ? unused : PICTIONARY_WORD_BANK;
  const idx = Math.floor(rng() * pool.length) % pool.length;
  return pool[idx];
}

export function createPictionaryGame(
  drawerSocketId: string,
  guesserSocketId: string,
  now = Date.now(),
  rng: () => number = Math.random
): PictionaryServerState {
  const entry = pickPictionaryWord([], rng);
  return {
    type: 'pictionary',
    round: 1,
    phase: 'drawing',
    drawerSocketId,
    guesserSocketId,
    wordId: entry.id,
    secretWord: entry.word,
    category: entry.category,
    hintBn: entry.hintBn,
    startedAt: now,
    endsAt: now + PICTIONARY_ROUND_DURATION_MS,
    usedWordIds: [entry.id],
    guesses: [],
    outcome: null,
    lastGuesserPoints: 0,
    lastDrawerPoints: 0,
    scores: {
      [drawerSocketId]: 0,
      [guesserSocketId]: 0,
    },
  };
}

export function submitPictionaryGuess(
  state: PictionaryServerState,
  socketId: string,
  guessText: string,
  now = Date.now()
): {
  ok: boolean;
  correct?: boolean;
  error?: string;
} {
  if (state.phase !== 'drawing') {
    return { ok: false, error: 'Round already finished. Start the next round!' };
  }
  if (socketId !== state.guesserSocketId) {
    return { ok: false, error: 'Only the guesser can submit guesses this round.' };
  }

  const cleaned = guessText.replace(/\s+/g, ' ').trim().slice(0, PICTIONARY_MAX_GUESS_LEN);
  if (!cleaned) {
    return { ok: false, error: 'Type a guess first.' };
  }

  const normalizedGuess = normalizePictionaryWord(cleaned);
  const normalizedSecret = normalizePictionaryWord(state.secretWord);
  const isCorrect = normalizedGuess.length > 0 && normalizedGuess === normalizedSecret;

  const guessItem: PictionaryGuessItem = {
    id: `${now}-${state.guesses.length + 1}`,
    senderSocketId: socketId,
    text: cleaned,
    correct: isCorrect,
    timestamp: now,
  };
  state.guesses = [...state.guesses.slice(-(PICTIONARY_MAX_HISTORY - 1)), guessItem];

  if (isCorrect) {
    const remainingMs = Math.max(0, state.endsAt - now);
    const remainingSec = Math.ceil(remainingMs / 1000);
    // Speed-based points: faster guess awards up to 25 pts to Guesser & 14 pts to Drawer
    const guesserPts = 10 + Math.ceil(remainingSec / 3);
    const drawerPts = 5 + Math.ceil(remainingSec / 5);

    state.scores[state.guesserSocketId] = (state.scores[state.guesserSocketId] ?? 0) + guesserPts;
    state.scores[state.drawerSocketId] = (state.scores[state.drawerSocketId] ?? 0) + drawerPts;
    state.lastGuesserPoints = guesserPts;
    state.lastDrawerPoints = drawerPts;
    state.outcome = 'guessed';
    state.phase = 'round_over';
  }

  return { ok: true, correct: isCorrect };
}

export function finalizePictionaryTimeout(
  state: PictionaryServerState
): { changed: boolean } {
  if (state.phase !== 'drawing') return { changed: false };
  state.phase = 'round_over';
  state.outcome = 'timeout';
  state.lastGuesserPoints = 0;
  state.lastDrawerPoints = 0;
  return { changed: true };
}

export function advancePictionaryRound(
  state: PictionaryServerState,
  now = Date.now(),
  rng: () => number = Math.random
): PictionaryServerState {
  // Auto-swap Drawer and Guesser every round!
  const nextDrawer = state.guesserSocketId;
  const nextGuesser = state.drawerSocketId;
  const usedIds = state.usedWordIds.length >= PICTIONARY_WORD_BANK.length ? [] : state.usedWordIds;
  const entry = pickPictionaryWord(usedIds, rng);

  return {
    type: 'pictionary',
    round: state.round + 1,
    phase: 'drawing',
    drawerSocketId: nextDrawer,
    guesserSocketId: nextGuesser,
    wordId: entry.id,
    secretWord: entry.word,
    category: entry.category,
    hintBn: entry.hintBn,
    startedAt: now,
    endsAt: now + PICTIONARY_ROUND_DURATION_MS,
    usedWordIds: [...usedIds, entry.id],
    guesses: [],
    outcome: null,
    lastGuesserPoints: 0,
    lastDrawerPoints: 0,
    scores: { ...state.scores },
  };
}

export function serializePictionaryForSocket(
  state: PictionaryServerState,
  socketId: string
): PictionaryClientView {
  const isDrawer = state.drawerSocketId === socketId;
  const peerId = isDrawer ? state.guesserSocketId : state.drawerSocketId;
  const revealWord = isDrawer || state.phase === 'round_over';

  return {
    type: 'pictionary',
    round: state.round,
    phase: state.phase,
    role: isDrawer ? 'drawer' : 'guesser',
    category: state.category,
    hintBn: state.hintBn,
    secretWord: revealWord ? state.secretWord : null,
    maskedWord: buildMaskedPictionaryWord(state.secretWord),
    wordLength: state.secretWord.replace(/[^a-zA-Z0-9]/g, '').length,
    startedAt: state.startedAt,
    endsAt: state.endsAt,
    guesses: state.guesses.map((g) => ({
      id: g.id,
      isSelf: g.senderSocketId === socketId,
      text: g.text,
      correct: g.correct,
    })),
    outcome: state.outcome,
    lastGuesserPoints: state.lastGuesserPoints,
    lastDrawerPoints: state.lastDrawerPoints,
    myScore: state.scores[socketId] ?? 0,
    partnerScore: state.scores[peerId] ?? 0,
  };
}

// ---------------------------------------------------------------------------
// 2. Campus Word Guess (Hangman)
// ---------------------------------------------------------------------------

export const HANGMAN_MAX_WRONG = 6;
export const HANGMAN_MIN_WORD_LEN = 4;
export const HANGMAN_MAX_WORD_LEN = 12;
export const HANGMAN_MAX_HINT_LEN = 48;

export interface HangmanPresetWord {
  readonly id: string;
  readonly word: string;
  readonly hint: string;
}

export const HANGMAN_PRESET_WORDS: readonly HangmanPresetWord[] = [
  { id: 'multimeter', word: 'MULTIMETER', hint: 'Measures voltage & resistance' },
  { id: 'breadboard', word: 'BREADBOARD', hint: 'Solderless circuit board' },
  { id: 'capacitor', word: 'CAPACITOR', hint: 'Stores electric charge' },
  { id: 'transformer', word: 'TRANSFORMER', hint: 'Steps AC voltage up or down' },
  { id: 'microchip', word: 'MICROCHIP', hint: 'Tiny silicon brain' },
  { id: 'rickshaw', word: 'RICKSHAW', hint: 'Iconic BD 3-wheel ride' },
  { id: 'polytechnic', word: 'POLYTECHNIC', hint: 'Diploma engineering campus' },
  { id: 'diploma', word: 'DIPLOMA', hint: '4-year BTEB engineering degree' },
  { id: 'semester', word: 'SEMESTER', hint: '6-month academic term' },
  { id: 'practical', word: 'PRACTICAL', hint: 'Hands-on lab session' },
  { id: 'workshop', word: 'WORKSHOP', hint: 'Tools, lathe & welding room' },
  { id: 'algorithm', word: 'ALGORITHM', hint: 'Step-by-step code logic' },
  { id: 'database', word: 'DATABASE', hint: 'Structured data storage' },
  { id: 'compiler', word: 'COMPILER', hint: 'Translates source code' },
  { id: 'circuit', word: 'CIRCUIT', hint: 'Closed electronic loop' },
  { id: 'hostel', word: 'HOSTEL', hint: 'Student residence hall' },
  { id: 'canteen', word: 'CANTEEN', hint: 'Campus tea & singara hub' },
  { id: 'probidhan', word: 'PROBIDHAN', hint: 'BTEB syllabus regulation' },
  { id: 'engineer', word: 'ENGINEER', hint: 'Builder of tech & systems' },
  { id: 'robotics', word: 'ROBOTICS', hint: 'Autonomous machines field' },
  { id: 'arduino', word: 'ARDUINO', hint: 'Popular project microcontroller' },
  { id: 'soldering', word: 'SOLDERING', hint: 'Joining wires with hot tin' },
  { id: 'voltmeter', word: 'VOLTMETER', hint: 'Checks potential difference' },
  { id: 'resistor', word: 'RESISTOR', hint: 'Limits electrical current' },
  { id: 'network', word: 'NETWORK', hint: 'Connected routers & devices' },
  { id: 'terminal', word: 'TERMINAL', hint: 'Command-line interface' },
  { id: 'keyboard', word: 'KEYBOARD', hint: 'Typing sprint essential' },
  { id: 'drawing', word: 'DRAWING', hint: 'Engineering drafting sheet' },
  { id: 'campus', word: 'CAMPUS', hint: 'Where polytechnic life happens' },
  { id: 'duet', word: 'DUET', hint: 'Gazipur dream university' },
  { id: 'singara', word: 'SINGARA', hint: 'Crispy 10-taka campus snack' },
  { id: 'viva', word: 'VIVA', hint: 'Oral practical examination' },
];

export interface HangmanServerState {
  type: 'hangman';
  round: number;
  phase: 'choosing' | 'guessing' | 'won' | 'lost';
  setterSocketId: string;
  guesserSocketId: string;
  secretWord: string;
  hint: string;
  isCustomWord: boolean;
  guessedLetters: string[];
  wrongLetters: string[];
  scores: Record<string, number>;
}

export interface HangmanClientView {
  type: 'hangman';
  round: number;
  phase: 'choosing' | 'guessing' | 'won' | 'lost';
  role: 'setter' | 'guesser';
  /** Visible ONLY to the setter, or to both peers once phase is won/lost. */
  secretWord: string | null;
  /** Masked letters: revealed letters are A–Z strings, hidden letters are null. */
  displayLetters: Array<string | null>;
  wordLength: number;
  hint: string;
  isCustomWord: boolean;
  guessedLetters: string[];
  wrongLetters: string[];
  wrongCount: number;
  maxWrong: number;
  myScore: number;
  partnerScore: number;
}

export function validateHangmanCustomWord(
  rawWord: unknown,
  rawHint?: unknown
): { ok: true; word: string; hint: string } | { ok: false; error: string } {
  if (typeof rawWord !== 'string') {
    return { ok: false, error: 'Enter an English word (4–12 letters).' };
  }
  const word = rawWord.trim().toUpperCase();
  if (word.length < HANGMAN_MIN_WORD_LEN || word.length > HANGMAN_MAX_WORD_LEN) {
    return {
      ok: false,
      error: `Word must be ${HANGMAN_MIN_WORD_LEN}–${HANGMAN_MAX_WORD_LEN} letters long.`,
    };
  }
  if (!/^[A-Z]+$/.test(word)) {
    return { ok: false, error: 'Use English letters A–Z only (no spaces or symbols).' };
  }

  let hint = '';
  if (typeof rawHint === 'string') {
    hint = rawHint.replace(/\s+/g, ' ').trim().slice(0, HANGMAN_MAX_HINT_LEN);
  }

  return { ok: true, word, hint };
}

export function createHangmanGame(
  setterSocketId: string,
  guesserSocketId: string,
  existingScores?: Record<string, number>,
  round = 1
): HangmanServerState {
  return {
    type: 'hangman',
    round,
    phase: 'choosing',
    setterSocketId,
    guesserSocketId,
    secretWord: '',
    hint: '',
    isCustomWord: false,
    guessedLetters: [],
    wrongLetters: [],
    scores: existingScores
      ? { ...existingScores }
      : {
          [setterSocketId]: 0,
          [guesserSocketId]: 0,
        },
  };
}

export function setHangmanWord(
  state: HangmanServerState,
  socketId: string,
  word: string,
  hint: string,
  isCustomWord: boolean
): { ok: boolean; error?: string } {
  if (state.phase !== 'choosing') {
    return { ok: false, error: 'A word is already active for this round.' };
  }
  if (socketId !== state.setterSocketId) {
    return { ok: false, error: 'Only the word setter can choose the word.' };
  }

  const check = validateHangmanCustomWord(word, hint);
  if (!check.ok) {
    return { ok: false, error: check.error };
  }

  state.secretWord = check.word;
  state.hint = check.hint;
  state.isCustomWord = isCustomWord;
  state.guessedLetters = [];
  state.wrongLetters = [];
  state.phase = 'guessing';
  return { ok: true };
}

export function pickRandomHangmanPreset(
  rng: () => number = Math.random
): HangmanPresetWord {
  const idx = Math.floor(rng() * HANGMAN_PRESET_WORDS.length) % HANGMAN_PRESET_WORDS.length;
  return HANGMAN_PRESET_WORDS[idx];
}

export function applyHangmanLetter(
  state: HangmanServerState,
  socketId: string,
  rawLetter: unknown
): {
  ok: boolean;
  hit?: boolean;
  finished?: boolean;
  error?: string;
} {
  if (state.phase !== 'guessing') {
    return { ok: false, error: 'Round is not accepting letter guesses right now.' };
  }
  if (socketId !== state.guesserSocketId) {
    return { ok: false, error: 'Only the guesser can pick letters.' };
  }
  if (typeof rawLetter !== 'string') {
    return { ok: false, error: 'Invalid letter.' };
  }

  const letter = rawLetter.trim().toUpperCase();
  if (!/^[A-Z]$/.test(letter)) {
    return { ok: false, error: 'Pick a single letter A–Z.' };
  }
  if (state.guessedLetters.includes(letter)) {
    return { ok: false, error: `Letter "${letter}" was already guessed.` };
  }

  state.guessedLetters = [...state.guessedLetters, letter];
  const isHit = state.secretWord.includes(letter);

  if (!isHit) {
    state.wrongLetters = [...state.wrongLetters, letter];
    if (state.wrongLetters.length >= HANGMAN_MAX_WRONG) {
      state.phase = 'lost';
      state.scores[state.setterSocketId] = (state.scores[state.setterSocketId] ?? 0) + 1;
      return { ok: true, hit: false, finished: true };
    }
    return { ok: true, hit: false, finished: false };
  }

  // Check if all unique letters of secretWord have been guessed
  const allRevealed = state.secretWord
    .split('')
    .every((ch) => state.guessedLetters.includes(ch));

  if (allRevealed) {
    state.phase = 'won';
    state.scores[state.guesserSocketId] = (state.scores[state.guesserSocketId] ?? 0) + 1;
    return { ok: true, hit: true, finished: true };
  }

  return { ok: true, hit: true, finished: false };
}

export function advanceHangmanRematch(
  state: HangmanServerState
): HangmanServerState {
  // Auto-swap Setter & Guesser on rematch!
  return createHangmanGame(
    state.guesserSocketId,
    state.setterSocketId,
    state.scores,
    state.round + 1
  );
}

export function serializeHangmanForSocket(
  state: HangmanServerState,
  socketId: string
): HangmanClientView {
  const isSetter = state.setterSocketId === socketId;
  const peerId = isSetter ? state.guesserSocketId : state.setterSocketId;
  const revealWord = isSetter || state.phase === 'won' || state.phase === 'lost';

  const displayLetters: Array<string | null> = state.secretWord
    ? state.secretWord.split('').map((ch) => {
        if (state.phase === 'won' || state.phase === 'lost') return ch;
        return state.guessedLetters.includes(ch) ? ch : null;
      })
    : [];

  return {
    type: 'hangman',
    round: state.round,
    phase: state.phase,
    role: isSetter ? 'setter' : 'guesser',
    secretWord: revealWord && state.secretWord ? state.secretWord : null,
    displayLetters,
    wordLength: state.secretWord.length,
    hint: state.hint,
    isCustomWord: state.isCustomWord,
    guessedLetters: [...state.guessedLetters],
    wrongLetters: [...state.wrongLetters],
    wrongCount: state.wrongLetters.length,
    maxWrong: HANGMAN_MAX_WRONG,
    myScore: state.scores[socketId] ?? 0,
    partnerScore: state.scores[peerId] ?? 0,
  };
}
