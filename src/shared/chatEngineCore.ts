import {
  computeChemistryState,
  type ChemistryState,
} from './chemistry.ts';
import type { ChatMode } from './constants.ts';
import type { UiLanguage } from './i18n.ts';
import {
  filterMessageWithServerRules,
  SAFETY_WARNING_MESSAGE,
  STRIKE_LIMIT,
  type SafetyFilterResult,
} from '../../server/safetyFilter.ts';

export interface SmartReplyMessageSample {
  sender: 'you' | 'stranger' | 'system';
  text: string;
  kind?: 'text' | 'icebreaker' | 'stamp';
}

export interface SmartQuickReplyRequest {
  messages: SmartReplyMessageSample[];
  lang: UiLanguage;
  chatMode: ChatMode;
  userDepartment?: string;
}

export interface PreflightSafetyResponse {
  result: SafetyFilterResult;
  warningMessage: string;
  strikeLimit: number;
}

export interface ChemistryComputeRequest {
  points: number;
  delta?: number;
}

const GREETING_RE =
  /\b(hi|hello|hey|salam|assalamu|assalam|hlw|hlo|kemon|kmn|ki\s*obostha)\b|আসসালামু|সালাম|হাই|হ্যালো|কেমন\s*আছ|কি\s*অবস্থা/i;
const DEPT_SHIFT_RE =
  /\b(dept|department|tech|technology|semester|sem|shift|poly|institute|campus|kon\s+college)\b|ডিপার্টমেন্ট|সেমিস্টার|শিফট|কোন\s*ক্যাম্পাস|কোন\s*পলিটেকনিক/i;
const STUDY_DUET_RE =
  /\b(duet|exam|board|cgpa|gpa|probidhan|lab|report|viva|study|subject|book|notes|result)\b|ডুয়েট|ডুয়েট|পরীক্ষা|বোর্ড|সিজিপিএ|ল্যাব|ভাইভা|পড়াশোনা|প্রবিধান/i;
const CAREER_CODE_RE =
  /\b(code|coding|program|web|react|python|java|js|freelanc|fiverr|upwork|job|career|project|github|internship)\b|কোডিং|ফ্রিল্যান্সিং|প্রজেক্ট|জব|ক্যারিয়ার|ইন্টার্নশিপ/i;
const GAME_BORED_RE =
  /\b(game|play|bored|boring|truth|dare|vibe|trivia|typing|sketch|draw|fun)\b|খেলা|খেলব|বোর|ট্রুথ|ডেয়ার|ডেয়ার|ভাইব/i;

function shortDeptLabel(raw?: string): string | null {
  if (!raw || raw === 'Any Department') return null;
  const acronymMatch = raw.match(/\(([A-Za-z0-9/&-]{2,12})\)/);
  if (acronymMatch?.[1]) {
    return acronymMatch[1];
  }
  const first = raw.split('/')[0]?.trim();
  if (!first) return null;
  return first.length <= 20 ? first : `${first.slice(0, 18).trim()}…`;
}

/**
 * Generates context-aware, polite Bangla/Banglish/English 1-tap quick-reply chips
 * for 1-on-1 Polytechnic chat. Designed to run inside the dedicated Web Worker
 * (or identically on the main-thread fallback) with zero UI jank.
 */
export function computeSmartQuickReplies(
  req: SmartQuickReplyRequest,
): string[] {
  const isBn = req.lang === 'bn';
  const isStudy = req.chatMode === 'study';
  const dept = shortDeptLabel(req.userDepartment);

  const nonSystem = req.messages.filter(
    (m) => m.sender !== 'system' && m.kind !== 'stamp' && m.text.trim().length > 0,
  );

  // 1. Conversation openers (no messages yet)
  if (nonSystem.length === 0) {
    if (isStudy) {
      return isBn
        ? [
            'আসসালামু আলাইকুম! DUET বা বোর্ড প্রিপারেশন কেমন চলছে?',
            'কোন সেমিস্টার আর কোন ডিপার্টমেন্ট তোমার?',
            'Probidhan 2022 নাকি 2016 ব্যাচ?',
            'এখন কোন সাবজেক্ট বা স্কিল নিয়ে কাজ করছো?',
          ]
        : [
            'Assalamu Alaikum! How is DUET / exam prep going?',
            'Which semester & department are you in?',
            'Probidhan 2022 or 2016 batch?',
            'Learning any tech stack or freelancing skill?',
          ];
    }

    return isBn
      ? [
          'আসসালামু আলাইকুম! কেমন আছো?',
          'কোন ডিপার্টমেন্ট আর কোন শিফট তোমার?',
          '১ম শিফটের ঘুম নাকি ২য় শিফটের আড্ডা?',
          'চলো একটা 3-Question Vibe Check খেলি! ⚡',
        ]
      : [
          'Assalamu Alaikum! Kemon acho?',
          'Which department & shift are you in?',
          '1st Shift morning grind or 2nd Shift adda?',
          'Wanna play 3-Question Vibe Check? ⚡',
        ];
  }

  // Look at the latest stranger message if available, else the latest message
  const lastStranger = [...nonSystem]
    .reverse()
    .find((m) => m.sender === 'stranger');
  const latest = nonSystem[nonSystem.length - 1];
  const sampleText = (lastStranger?.text ?? latest.text).trim();

  // 2. Contextual replies when stranger greeted you
  if (lastStranger && GREETING_RE.test(sampleText) && nonSystem.length <= 4) {
    return isBn
      ? [
          'ওয়ালাইকুম আসসালাম! আলহামদুলিল্লাহ ভালো, তুমি কেমন?',
          dept
            ? `আমি ${dept} ডিপার্টমেন্টের, তোমার কোন ডিপার্টমেন্ট?`
            : 'কোন ডিপার্টমেন্ট আর কোন সেমিস্টার তোমার?',
          '১ম শিফট নাকি ২য় শিফট?',
          'চলো Campus Reveal দেই!',
        ]
      : [
          'Walaikum Assalam! Doing great, tumi kemon?',
          dept
            ? `I'm from ${dept}, what about you?`
            : 'Which department & semester are you in?',
          '1st Shift or 2nd Shift?',
          'Want to do a mutual Campus Reveal?',
        ];
  }

  // 3. Department / Campus / Shift context
  if (DEPT_SHIFT_RE.test(sampleText)) {
    return isBn
      ? [
          dept
            ? `আমি ${dept} ডিপার্টমেন্টে পড়ি — তোমার কোনটা?`
            : 'আমার টেকনোলজি তো বেশ মজার — তোমারটা বলো!',
          '১ম শিফট, সকালেই ক্লাস শুরু 😅',
          '২য় শিফট — বিকেলের ল্যাব আর টং আড্ডা!',
          'চলো 3D Campus Reveal কার্ড অন করি!',
        ]
      : [
          dept
            ? `I'm in ${dept} — what's your department?`
            : 'Nice! Which semester are you running?',
          '1st Shift — early morning lab grind 😅',
          '2nd Shift — afternoon lab & tong adda!',
          'Let’s trigger mutual 3D Campus Reveal!',
        ];
  }

  // 4. DUET / Board Exam / CGPA / Lab context
  if (STUDY_DUET_RE.test(sampleText)) {
    return isBn
      ? [
          'DUET টার্গেট আছে নাকি ডিপ্লোমা শেষে জব?',
          'ল্যাব রিপোর্ট আর ভাইভা নিয়েই তো আসল চাপ 😅',
          'সিজিপিএ কতো টার্গেট করছো এই সেমিস্টারে?',
          'কোন গাইড বা ইউটিউব চ্যানেল ফলো করো?',
        ]
      : [
          'Targeting DUET or job/freelancing after Diploma?',
          'Lab reports & viva are the real boss fight 😅',
          'What CGPA are you targeting this semester?',
          'Any good study guide or channel you recommend?',
        ];
  }

  // 5. Coding / Freelancing / Career context
  if (CAREER_CODE_RE.test(sampleText)) {
    return isBn
      ? [
          'দারুণ! কোন টেক স্ট্যাক বা স্কিল শিখছো এখন?',
          'ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট কোথায় করার প্ল্যান?',
          'একটা ২০-সেকেন্ড Speed Typing Sprint খেলবে? ⌨️',
          'কোনো কুল প্রজেক্ট বানিয়েছো সম্প্রতি?',
        ]
      : [
          'Awesome! Which tech stack or skill are you learning?',
          'Where are you planning Industrial Attachment?',
          'Up for a 20s Speed Typing Sprint? ⌨️',
          'Built any cool project recently?',
        ];
  }

  // 6. Games / Bored / Fun context
  if (GAME_BORED_RE.test(sampleText)) {
    return isBn
      ? [
          'চলো Truth or Dare হুইল ঘোরাই! 🎲',
          '3-Question Vibe Check খেলি — দেখি কত % মিলে! ⚡',
          'Polytechnic Trivia Duel চ্যালেঞ্জ নেবে?',
          'Blueprint Sketchpad এ কিছু আঁকি চলো! ✏️',
        ]
      : [
          'Let’s spin Truth or Dare! 🎲',
          '3-Question Vibe Check — let’s see our match %! ⚡',
          'Up for a Polytechnic Trivia Duel?',
          'Let’s draw something on Blueprint Sketchpad! ✏️',
        ];
  }

  // 7. General friendly conversational continuations
  return isBn
    ? [
        'একদম ঠিক বলেছো! 😄',
        'বাহ দারুণ তো! তারপর বলো?',
        'তোমার ক্যাম্পাসের সবচেয়ে মজার স্মৃতি কী?',
        'Truth or Dare নাকি Speed Typing খেলবে?',
      ]
    : [
        'Haha so true! 😄',
        'That’s awesome! Tell me more',
        'Best memory at your Polytechnic campus?',
        'Wanna play Truth or Dare or Typing Sprint?',
      ];
}

/**
 * Runs the full BD Polytechnic safety filter (phone numbers, disguised links,
 * handles, Banglish/Bengali/English abuse, Auto-Blur Shield) off-main-thread.
 */
export function runPreflightSafetyScreen(
  text: string,
): PreflightSafetyResponse {
  return {
    result: filterMessageWithServerRules(text),
    warningMessage: SAFETY_WARNING_MESSAGE,
    strikeLimit: STRIKE_LIMIT,
  };
}

/**
 * Computes Adda Chemistry progression & stamp unlock state off-main-thread.
 */
export function computeWorkerChemistryState(
  req: ChemistryComputeRequest,
): ChemistryState {
  const nextPoints = Math.max(
    0,
    Math.min(100, (req.points || 0) + (req.delta || 0)),
  );
  return computeChemistryState(nextPoints);
}
