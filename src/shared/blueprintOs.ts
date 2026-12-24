export type BlueprintScreen =
  | 'landing'
  | 'matching'
  | 'chat'
  | 'toolkit'
  | 'tong'
  | 'confessions'
  | 'admin'
  | 'legal'
  | 'about'
  | 'privacy'
  | 'terms'
  | 'contact'
  | 'polytechnic'
  | 'department'
  | 'guides'
  | 'not_found';

export type CommandActionId =
  | 'start-adda'
  | 'study-duet'
  | 'campus-map'
  | 'campus-showdown'
  | 'tong-adda'
  | 'confessions'
  | 'arcade-games'
  | 'codepad-lab'
  | 'logic-lab'
  | 'schematic-canvas'
  | 'night-owl-fm'
  | 'bteb-result'
  | 'pass-rescue'
  | 'cgpa-calc'
  | 'theme-toggle'
  | 'language-toggle'
  | 'safety-guide';

export type CommandCategory = 'connect' | 'labs' | 'toolkit' | 'system';

export interface BlueprintCommandItem {
  id: CommandActionId;
  category: CommandCategory;
  labelEn: string;
  labelBn: string;
  descEn: string;
  descBn: string;
  keywords: readonly string[];
  shortcutHint?: string;
  /** When true, action runs directly inside active chat or starts a quick session / opens info cleanly */
  prefersActiveChat?: boolean;
}

export const BLUEPRINT_COMMANDS: readonly BlueprintCommandItem[] = [
  {
    id: 'start-adda',
    category: 'connect',
    labelEn: 'Start Instant Adda',
    labelBn: 'তাৎক্ষণিক আড্ডা শুরু করুন',
    descEn: 'Jump straight into 1-on-1 anonymous campus matchmaking',
    descBn: '১-অন-১ অ্যানোনিমাস পলিটেকনিক ম্যাচমেকিংয়ে যান',
    keywords: ['start', 'adda', 'chat', 'match', 'stranger', 'আড্ডা', 'চ্যাট', 'শুরু'],
    shortcutHint: '↵',
  },
  {
    id: 'study-duet',
    category: 'connect',
    labelEn: 'Study & DUET Mode',
    labelBn: 'স্টাডি ও ডুয়েট (DUET) মোড',
    descEn: 'Match with Polytechnic peers for DUET prep, Semester & Codepad',
    descBn: 'ডুয়েট ভর্তি, সেমিস্টার প্রিপ ও কোডপ্যাড স্টাডি ম্যাচ',
    keywords: ['study', 'duet', 'career', 'exam', 'prep', 'পড়া', 'ডুয়েট', 'স্টাডি'],
  },
  {
    id: 'campus-map',
    category: 'connect',
    labelEn: 'Campus Pulse Radar (8 Divisions)',
    labelBn: 'ক্যাম্পাস পালস রাডার (৮ বিভাগ)',
    descEn: 'Open live 8-division Bangladesh radar & 1-tap regional matching',
    descBn: 'বাংলাদেশের ৮ বিভাগের লাইভ ক্যাম্পাস পালস রাডার ও ১-ট্যাপ ম্যাচ',
    keywords: ['radar', 'pulse', 'map', 'division', 'campus', 'bangladesh', 'রাডার', 'পালস', 'ম্যাপ', 'বিভাগ', 'ক্যাম্পাস'],
  },
  {
    id: 'campus-showdown',
    category: 'connect',
    labelEn: 'Live Campus Showdown (Dept & Govt vs. Private)',
    labelBn: 'লাইভ ক্যাম্পাস শোডাউন (ডিপার্টমেন্ট বনাম সেক্টর)',
    descEn: 'Open 24/7 Dept vs. Dept rankings, Govt vs. Private tug-of-war & 9:16 card',
    descBn: '২৪/৭ ডিপার্টমেন্ট র‍্যাঙ্কিং, সরকারি বনাম বেসরকারি টাগ-অফ-ওয়ার ও ৯:১৬ কার্ড',
    keywords: ['showdown', 'tug', 'dept', 'department', 'govt', 'private', 'leaderboard', 'cst', 'civil', 'eee', 'trophy', 'শোডাউন', 'ডিপার্টমেন্ট', 'সরকারি', 'বেসরকারি', 'লিডারবোর্ড'],
  },
  {
    id: 'tong-adda',
    category: 'connect',
    labelEn: 'Tong Adda (Campus Lounge)',
    labelBn: 'টং আড্ডা (ক্যাম্পাস লাউঞ্জ)',
    descEn: 'Open live multi-student campus tea-stall chat lounges',
    descBn: 'লাইভ মাল্টি-স্টুডেন্ট ক্যাম্পাস চায়ের দোকান আড্ডা',
    keywords: ['tong', 'lounge', 'group', 'tea', 'টং', 'গ্রুপ', 'চা'],
  },
  {
    id: 'confessions',
    category: 'connect',
    labelEn: 'Campus Confessions Wall',
    labelBn: 'ক্যাম্পাস কনফেশন ওয়াল',
    descEn: 'Read and post moderated anonymous polytechnic stories',
    descBn: 'পলিটেকনিক ছাত্র-ছাত্রীদের অ্যানোনিমাস কনফেশন পড়ুন ও লিখুন',
    keywords: ['confession', 'wall', 'story', 'secret', 'কনফেশন', 'গল্প'],
  },
  {
    id: 'arcade-games',
    category: 'labs',
    labelEn: '12 Arcade Mini-Games',
    labelBn: '১২টি আর্কেড মিনি-গেমস',
    descEn: 'Open Tic-Tac-Toe, Connect 4, Word Sprint, Chess Blitz & more',
    descBn: 'চ্যাট চলাকালীন বা সরাসরি ১২টি আর্কেড গেম খেলুন',
    keywords: ['arcade', 'game', 'play', 'chess', 'quiz', 'tic', 'গেম', 'আর্কেড'],
    prefersActiveChat: true,
  },
  {
    id: 'codepad-lab',
    category: 'labs',
    labelEn: 'Live Collaborative Codepad',
    labelBn: 'লাইভ কোলাবোরেটিভ কোডপ্যাড',
    descEn: 'Sync C, Python, JS & HTML snippets live with your chat partner',
    descBn: 'C, Python, JS ও HTML কোড রিয়েল-টাইমে শেয়ার করুন',
    keywords: ['code', 'codepad', 'c', 'python', 'javascript', 'html', 'cst', 'কোড', 'কোডপ্যাড'],
    prefersActiveChat: true,
  },
  {
    id: 'logic-lab',
    category: 'labs',
    labelEn: 'Digital Logic-Gate Sandbox',
    labelBn: 'ডিজিটাল লজিক-গেট স্যান্ডবক্স',
    descEn: 'Simulate AND, OR, NOT, NAND, NOR, XOR & live truth tables',
    descBn: 'AND, OR, NAND, XOR গেট ও লাইভ ট্রুথ টেবিল সিমুলেট করুন',
    keywords: ['logic', 'gate', 'circuit', 'eee', 'electronics', 'nand', 'xor', 'লজিক', 'সার্কিট'],
    prefersActiveChat: true,
  },
  {
    id: 'schematic-canvas',
    category: 'labs',
    labelEn: 'Blueprint Schematic & Chalkboard',
    labelBn: 'ব্লুপ্রিন্ট স্কেমেটিক ও চকবোর্ড',
    descEn: 'Collaborate live on circuit diagrams, flowcharts & CAD sketches (P2P / E2E)',
    descBn: 'সার্কিট ডায়াগ্রাম, ফ্লোচার্ট ও ব্লুপ্রিন্ট স্কেচ একসাথে আঁকুন',
    keywords: ['schematic', 'chalkboard', 'canvas', 'draw', 'cad', 'blueprint', 'flowchart', 'diagram', 'স্কেমেটিক', 'চকবোর্ড', 'আঁকা', 'ডায়াগ্রাম'],
    prefersActiveChat: true,
  },
  {
    id: 'night-owl-fm',
    category: 'labs',
    labelEn: 'Night Owl FM · Ambient Sound Mixer',
    labelBn: 'নাইট আউল এফএম · অ্যাম্বিয়েন্ট সাউন্ড মিক্সার',
    descEn: '0 KB Web Audio: Monsoon Rain, Dhaka Tong, Lo-Fi Keys & Hostel Fan',
    descBn: '০ কেবি ওয়েব অডিও: বর্ষার বৃষ্টি, টং দোকান, লো-ফাই কিস ও হোস্টেল ফ্যান',
    keywords: ['night', 'owl', 'fm', 'sound', 'mixer', 'rain', 'tong', 'lofi', 'fan', 'ambient', 'music', 'sleep', 'timer', 'focus', 'নাইট', 'আউল', 'বৃষ্টি', 'সাউন্ড', 'ফ্যান'],
  },
  {
    id: 'bteb-result',
    category: 'toolkit',
    labelEn: 'BTEB Result Finder',
    labelBn: 'BTEB রেজাল্ট ফাইন্ডার',
    descEn: 'Check BTEB Diploma results with instant semester history',
    descBn: 'দ্রুত ডিপ্লোমা বোর্ড রেজাল্ট ও হিস্ট্রি দেখুন',
    keywords: ['bteb', 'result', 'roll', 'board', 'diploma', 'রেজাল্ট', 'বোর্ড', 'রোল'],
  },
  {
    id: 'pass-rescue',
    category: 'toolkit',
    labelEn: 'Pass Rescue & SM-2 Flashcards',
    labelBn: 'পাস রেসকিউ ও SM-2 ফ্ল্যাশকার্ড',
    descEn: 'Referred subject recovery: SM-2 flashcards, 40% pass-mark strategist & 14-day plan',
    descBn: 'রেফার্ড সাবজেক্ট পাস করার SM-2 ফ্ল্যাশকার্ড, ৪০% পাস-মার্ক ও ১৪ দিনের প্ল্যান',
    keywords: ['rescue', 'pass', 'referred', 'sm2', 'flashcard', 'study', 'plan', 'fail', 'math', 'physics', 'রেফার্ড', 'পাস', 'রেসকিউ', 'ফ্ল্যাশকার্ড'],
  },
  {
    id: 'cgpa-calc',
    category: 'toolkit',
    labelEn: 'BTEB CGPA & Attendance Calculator',
    labelBn: 'CGPA ও উপস্থিতি ক্যালকুলেটর',
    descEn: 'Calculate Probidhan 2022/2016 CGPA, attendance & student age',
    descBn: 'প্রবিধান ২০২২/২০১৬ সিজিপিএ ও এটেনডেন্স হিসাব করুন',
    keywords: ['cgpa', 'gpa', 'probidhan', 'calculator', 'attendance', 'age', 'toolkit', 'সিজিপিএ', 'হিসাব'],
  },
  {
    id: 'theme-toggle',
    category: 'system',
    labelEn: 'Toggle Studio Dark / Light Theme',
    labelBn: 'ডার্ক / লাইট থিম পরিবর্তন',
    descEn: 'Switch between calm graphite dark blueprint and daylight sheet',
    descBn: 'ডার্ক ব্লুপ্রিন্ট ও লাইট ডে-শিট থিম বদলান',
    keywords: ['theme', 'dark', 'light', 'night', 'owl', 'mode', 'থিম', 'ডার্ক', 'নাইট'],
  },
  {
    id: 'language-toggle',
    category: 'system',
    labelEn: 'Switch Language (English / বাংলা)',
    labelBn: 'ভাষা পরিবর্তন করুন (বাংলা / English)',
    descEn: 'Instantly switch interface copy between English and Hind Siliguri Bangla',
    descBn: 'বাংলা ও ইংরেজি ইন্টারফেস পরিবর্তন করুন',
    keywords: ['language', 'bangla', 'bengali', 'english', 'bn', 'en', 'ভাষা', 'বাংলা'],
  },
  {
    id: 'safety-guide',
    category: 'system',
    labelEn: 'Safety, E2EE & Campus Rules',
    labelBn: 'নিরাপত্তা, E2EE ও নিয়মাবলী',
    descEn: 'Review end-to-end encryption, privacy rules & reporting tools',
    descBn: 'এন্ড-টু-এন্ড এনক্রিপশন, প্রাইভেসি ও কমিউনিটি নিয়মাবলী দেখুন',
    keywords: ['safety', 'rules', 'privacy', 'e2ee', 'security', 'help', 'নিরাপত্তা', 'নিয়ম'],
  },
];

function subsequenceScore(needle: string, haystack: string): number {
  if (!needle || !haystack) return 0;
  let nIdx = 0;
  let consecutive = 0;
  let score = 0;

  for (let hIdx = 0; hIdx < haystack.length && nIdx < needle.length; hIdx++) {
    if (haystack[hIdx] === needle[nIdx]) {
      nIdx++;
      consecutive++;
      score += 4 + consecutive * 3;
    } else {
      consecutive = 0;
    }
  }
  return nIdx === needle.length ? score : 0;
}

export function fuzzyScoreCommand(query: string, item: BlueprintCommandItem): number {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return 1;

  const fields = [
    { text: item.labelEn.toLowerCase(), weight: 3.0 },
    { text: item.labelBn.toLowerCase(), weight: 3.0 },
    { text: item.descEn.toLowerCase(), weight: 1.5 },
    { text: item.descBn.toLowerCase(), weight: 1.5 },
    ...item.keywords.map((kw) => ({ text: kw.toLowerCase(), weight: 2.5 })),
  ];

  const tokens = normalized.split(/\s+/).filter(Boolean);
  let totalScore = 0;

  for (const token of tokens) {
    let bestTokenScore = 0;
    for (const field of fields) {
      if (field.text === token) {
        bestTokenScore = Math.max(bestTokenScore, 120 * field.weight);
      } else if (field.text.startsWith(token)) {
        bestTokenScore = Math.max(bestTokenScore, 90 * field.weight);
      } else {
        const idx = field.text.indexOf(token);
        if (idx !== -1) {
          bestTokenScore = Math.max(bestTokenScore, (65 - Math.min(idx, 30)) * field.weight);
        } else {
          const sub = subsequenceScore(token, field.text);
          if (sub > 0) {
            bestTokenScore = Math.max(bestTokenScore, Math.min(sub, 45) * field.weight * 0.7);
          }
        }
      }
    }
    if (bestTokenScore === 0) return 0;
    totalScore += bestTokenScore;
  }

  return Math.round(totalScore);
}

export function filterBlueprintCommands(
  items: readonly BlueprintCommandItem[],
  query: string,
): BlueprintCommandItem[] {
  const trimmed = query.trim();
  if (!trimmed) return [...items];

  return items
    .map((item, index) => ({
      item,
      index,
      score: fuzzyScoreCommand(trimmed, item),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.item);
}

export interface ChatMatchedGuardParams {
  currentScreen: BlueprintScreen;
  activeRoomId: string | null;
  incomingRoomId: string;
  isDirectChat?: boolean;
}

export type ChatMatchedDecision = 'accept' | 'ignore_duplicate' | 'reject_stale';

/**
 * Prevents two subtle matchmaking race conditions:
 * 1. Duplicate `chat:matched` payloads for the same roomId wiping active E2EE keys/messages.
 * 2. Stale non-direct `chat:matched` events arriving right after the student cancelled matching.
 */
export function evaluateChatMatchedEvent(params: ChatMatchedGuardParams): ChatMatchedDecision {
  const { currentScreen, activeRoomId, incomingRoomId, isDirectChat } = params;

  if (!incomingRoomId) return 'reject_stale';

  if (currentScreen === 'chat' && activeRoomId && activeRoomId === incomingRoomId) {
    return 'ignore_duplicate';
  }

  if (!isDirectChat && currentScreen !== 'matching' && currentScreen !== 'chat') {
    return 'reject_stale';
  }

  return 'accept';
}

/**
 * Re-entrancy guard against rapid double-taps on Start Chat while already queued.
 */
export function canEnterMatchmaking(currentScreen: BlueprintScreen): boolean {
  return currentScreen !== 'matching';
}

export type LatencyTier = 'optimal' | 'steady' | 'high' | 'offline';

export function getEngineLatencyTier(ms: number | null, connected: boolean): LatencyTier {
  if (!connected || ms === null || !Number.isFinite(ms) || ms < 0) return 'offline';
  if (ms < 85) return 'optimal';
  if (ms < 220) return 'steady';
  return 'high';
}

export function formatLatencyMs(ms: number | null, connected: boolean): string {
  if (!connected || ms === null || !Number.isFinite(ms) || ms < 0) return '—';
  const clamped = Math.max(1, Math.min(9999, Math.round(ms)));
  return `${clamped}ms`;
}
