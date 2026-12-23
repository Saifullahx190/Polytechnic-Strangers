/**
 * Smart "Vibe Match" Engine (On-Device Cosine Similarity & Live Chemistry Preview)
 *
 * 100% Privacy-First:
 * - All selectable tags are strictly allowlisted static IDs (zero arbitrary strings).
 * - Selected tags live exclusively on-device (IndexedDB + BroadcastChannel) and are
 *   exchanged strictly inside an AES-256-GCM E2E encrypted room envelope after handshake.
 * - Cosine Similarity + Jaccard overlap and tailored bilingual (EN/বাংলা) icebreakers
 *   are computed deterministically on-device inside the Web Worker (or pure fallback).
 */

import type { UiLanguage } from './i18n.ts';

export const MAX_VIBE_TAGS = 5;
export const VIBE_WIRE_VERSION = 1;
export const VIBE_MAX_WIRE_BYTES = 320;
export const VIBE_MAX_CIPHERTEXT_B64_LEN = 512;

export type VibeTagCategory = 'department' | 'mood' | 'interest';

export interface VibeTagDefinition {
  readonly id: VibeTagId;
  readonly category: VibeTagCategory;
  readonly labelEn: string;
  readonly labelBn: string;
  readonly icebreakersEn: readonly [string, string];
  readonly icebreakersBn: readonly [string, string];
}

export const VIBE_TAG_DEFINITIONS = [
  // Departments (8)
  {
    id: 'dept_cst',
    category: 'department',
    labelEn: 'CST',
    labelBn: 'সিএসটি',
    icebreakersEn: [
      'Both in CST! Which language or framework are you building with right now?',
      'Fellow CST student — lab viva or coding project keeping you busy this week?',
    ],
    icebreakersBn: [
      'দুজনই সিএসটি! এখন কোন প্রোগ্রামিং ল্যাঙ্গুয়েজ বা প্রজেক্ট নিয়ে কাজ করছো?',
      'সিএসটি ভাই/বোন — এই সপ্তাহে ল্যাব ভাইভা নাকি কোডিং প্রজেক্টের চাপ বেশি?',
    ],
  },
  {
    id: 'dept_civil',
    category: 'department',
    labelEn: 'Civil',
    labelBn: 'সিভিল',
    icebreakersEn: [
      'Fellow Civil student! AutoCAD drafting or survey field lab — which do you enjoy more?',
      'Both in Civil! Which semester are you in and how are the structural labs going?',
    ],
    icebreakersBn: [
      'দুজনই সিভিল! অটোক্যাড ড্রাফটিং নাকি সার্ভে ফিল্ড ল্যাব — কোনটা বেশি ভালো লাগে?',
      'সিভিল ডিপার্টমেন্টের কোন সেমিস্টারে আছো? এস্টিমেটিং আর ল্যাব কেমন চলছে?',
    ],
  },
  {
    id: 'dept_eee',
    category: 'department',
    labelEn: 'EEE',
    labelBn: 'ইইই',
    icebreakersEn: [
      'Both in EEE! AC circuits or electrical machines — which lab tests your patience most?',
      'Fellow EEE mind! Have you built any cool relay or Arduino circuit lately?',
    ],
    icebreakersBn: [
      'দুজনই ইইই! এসি সার্কিট নাকি ইলেকট্রিক্যাল মেশিন — কোন ল্যাবটা বেশি চ্যালেঞ্জিং?',
      'ইইই ডিপার্টমেন্টে এখন কোন সেমিস্টার? কোনো মজার সার্কিট প্রজেক্ট বানালে নাকি?',
    ],
  },
  {
    id: 'dept_me',
    category: 'department',
    labelEn: 'ME',
    labelBn: 'মেকানিক্যাল',
    icebreakersEn: [
      'Both in Mechanical! Workshop lathe lab or SolidWorks CAD — which side are you on?',
      'Fellow ME student — thermodynamics or machine design, which one hits harder?',
    ],
    icebreakersBn: [
      'দুজনই মেকানিক্যাল! ওয়ার্কশপ ল্যাব নাকি সলিডওয়ার্কস ক্যাড — কোনটা বেশি মজার?',
      'মেকানিক্যালের কোন সেমিস্টারে আছো? থার্মোডাইনামিক্স নাকি মেশিন ডিজাইন সহজ লাগে?',
    ],
  },
  {
    id: 'dept_et',
    category: 'department',
    labelEn: 'ET',
    labelBn: 'ইলেকট্রনিক্স',
    icebreakersEn: [
      'Both in Electronics! Soldering PCBs or debugging breadboards — what is on your desk?',
      'Fellow ET student! Digital logic gates or microcontrollers, which do you love more?',
    ],
    icebreakersBn: [
      'দুজনই ইলেকট্রনিক্স! পিসিবি সোল্ডারিং নাকি ব্রেডবোর্ড ডিবাগিং — কোনটা বেশি করো?',
      'ইলেকট্রনিক্সের ডিজিটাল লজিক নাকি মাইক্রোকন্ট্রোলার — কোনটা তোমার ফেভারিট?',
    ],
  },
  {
    id: 'dept_rac',
    category: 'department',
    labelEn: 'RAC',
    labelBn: 'আরএসি',
    icebreakersEn: [
      'Both in RAC! How are the HVAC & refrigeration cycle labs treating you this semester?',
      'Fellow RAC student — practical compressor troubleshooting or theory, which is your strength?',
    ],
    icebreakersBn: [
      'দুজনই আরএসি! এই সেমিস্টারে এইচভিএসি আর রেফ্রিজারেশন ল্যাব কেমন চলছে?',
      'আরএসি-তে প্র্যাকটিক্যাল ওয়ার্কশপ নাকি থিওরি — কোনটায় তুমি বেশি স্ট্রং?',
    ],
  },
  {
    id: 'dept_power',
    category: 'department',
    labelEn: 'Power',
    labelBn: 'পাওয়ার',
    icebreakersEn: [
      'Both in Power Tech! Automotive engine lab or power plant systems — what excites you more?',
      'Fellow Power student! Which semester are you running right now?',
    ],
    icebreakersBn: [
      'দুজনই পাওয়ার টেকনোলজি! অটোমোটিভ ইঞ্জিন ল্যাব নাকি পাওয়ার প্ল্যান্ট — কোনটা বেশি পছন্দের?',
      'পাওয়ার ডিপার্টমেন্টে এখন কোন সেমিস্টারে আছো? ওয়ার্কশপ কেমন চলছে?',
    ],
  },
  {
    id: 'dept_arch',
    category: 'department',
    labelEn: 'Arch',
    labelBn: 'আর্কিটেকচার',
    icebreakersEn: [
      'Both in Architecture! Pulling late nights on studio sheets or 3D renders right now?',
      'Fellow Arch student — hand drafting with T-square or SketchUp/Revit renders?',
    ],
    icebreakersBn: [
      'দুজনই আর্কিটেকচার! স্টুডিও শিট নাকি থ্রিডি রেন্ডার নিয়ে রাত জাগছো নাকি?',
      'টি-স্কয়ার হ্যান্ড ড্রাফটিং নাকি স্কেচআপ/রেভিট — কোনটায় বেশি কমফোর্ট?',
    ],
  },

  // Current Mood (6)
  {
    id: 'mood_chai_adda',
    category: 'mood',
    labelEn: 'Chai & Adda',
    labelBn: 'চা ও আড্ডা',
    icebreakersEn: [
      'Chai & Adda vibe! Milk tea or lemon cha — what is your go-to campus tong order?',
      'Both here for pure Chai & Adda! What is the funniest campus story from your week?',
    ],
    icebreakersBn: [
      'চা ও আড্ডা মুড! দুধ চা নাকি লেবু চা — ক্যাম্পাসের টংয়ে তোমার ফেভারিট কোনটা?',
      'দুজনেরই চা-আড্ডার মুড! এই সপ্তাহে ক্যাম্পাসের সবচেয়ে মজার ঘটনা কী ছিল?',
    ],
  },
  {
    id: 'mood_late_study',
    category: 'mood',
    labelEn: 'Late-Night Study',
    labelBn: 'নাইট স্টাডি',
    icebreakersEn: [
      'Late-Night Study squad! What subject or lab report are you grinding through tonight?',
      'Both on night study mode — coffee, lo-fi rain, or pure deadline panic keeping you awake?',
    ],
    icebreakersBn: [
      'নাইট স্টাডি স্কোয়াড! আজ রাতে কোন সাবজেক্ট বা ল্যাব রিপোর্ট শেষ করছো?',
      'দুজনই রাত জেগে পড়ছো — কফি, বৃষ্টির সাউন্ড নাকি ডেডলাইনের ভয় তোমাকে জাগিয়ে রেখেছে?',
    ],
  },
  {
    id: 'mood_exam_stress',
    category: 'mood',
    labelEn: 'Exam Stress',
    labelBn: 'এক্সাম স্ট্রেস',
    icebreakersEn: [
      'Board exam stress hits hard! Which subject is giving you the biggest headache right now?',
      'Same Exam Stress boat — quick 5-minute breather before getting back to revision?',
    ],
    icebreakersBn: [
      'এক্সাম স্ট্রেসে আছো দেখছি! কোন সাবজেক্টটা সবচেয়ে বেশি টেনশন দিচ্ছে এখন?',
      'দুজনই পরীক্ষার চাপে — চলো ৫ মিনিট রিল্যাক্স আড্ডা দিয়ে আবার পড়া শুরু করি!',
    ],
  },
  {
    id: 'mood_project_partner',
    category: 'mood',
    labelEn: 'Project Partner',
    labelBn: 'প্রজেক্ট পার্টনার',
    icebreakersEn: [
      'Both looking for Project Partner energy! What kind of semester or final-year build are you planning?',
      'Fellow builder! Hardware prototype, web app, or IoT project — what is your dream idea?',
    ],
    icebreakersBn: [
      'দুজনই প্রজেক্ট পার্টনার খুঁজছো! সেমিস্টার বা ফাইনাল ইয়ার প্রজেক্টের কী আইডিয়া ভাবছো?',
      'হার্ডওয়্যার প্রোটোটাইপ, ওয়েব অ্যাপ নাকি আইওটি — কোন ধরনের প্রজেক্ট বানাতে চাও?',
    ],
  },
  {
    id: 'mood_duet_prep',
    category: 'mood',
    labelEn: 'DUET Prep',
    labelBn: 'ডুয়েট প্রস্তুতি',
    icebreakersEn: [
      'Both on the DUET Prep journey! Which department are you targeting and how is Math/Physics going?',
      'Fellow DUET aspirant! Studying self-paced or attending a Gazipur coaching batch?',
    ],
    icebreakersBn: [
      'দুজনই ডুয়েট প্রস্তুতি নিচ্ছো! কোন ডিপার্টমেন্ট টার্গেট করছো আর ম্যাথ-ফিজিক্স কেমন চলছে?',
      'ডুয়েট অ্যাডমিশনের জন্য কি নিজে পড়ছো নাকি কোচিংয়ে প্র্যাকটিস করছো?',
    ],
  },
  {
    id: 'mood_meme_duel',
    category: 'mood',
    labelEn: 'Meme Duel',
    labelBn: 'মিম ডুয়েল',
    icebreakersEn: [
      'Meme Duel energy! What is the most painfully relatable Polytechnic 1st-shift truth?',
      'Both here for laughs — drop your best BTEB exam hall or lab viva joke!',
    ],
    icebreakersBn: [
      'মিম ডুয়েল মুড! পলিটেকনিক ১ম শিফটের সবচেয়ে রিলেটেবল বাস্তবতা কোনটা বলো তো?',
      'চলো একটু হাসাহাসি হোক — বোর্ড পরীক্ষা বা ল্যাব ভাইভা নিয়ে সেরা মজার কথা কী?',
    ],
  },

  // Interests (6)
  {
    id: 'int_coding',
    category: 'interest',
    labelEn: 'Coding',
    labelBn: 'কোডিং',
    icebreakersEn: [
      'Shared Coding vibe! Web dev, Python, C, or mobile apps — what are you learning right now?',
      'Fellow coder! Want to try a quick live challenge in the built-in Codepad?',
    ],
    icebreakersBn: [
      'দুজনই কোডিং পছন্দ করো! ওয়েব ডেভ, পাইথন, সি নাকি অ্যাপ — এখন কী শিখছো?',
      'কোডিং জুটি! চাইলে নিচের কোডপ্যাড খুলে একটা ছোট কোডিং চ্যালেঞ্জ নিতে পারি!',
    ],
  },
  {
    id: 'int_hardware',
    category: 'interest',
    labelEn: 'Hardware',
    labelBn: 'হার্ডওয়্যার',
    icebreakersEn: [
      'Hardware tinkerers unite! Arduino, ESP32, or custom PCBs — what is your favorite build?',
      'Shared Hardware interest! Want to test a circuit together in the Logic Gate Lab?',
    ],
    icebreakersBn: [
      'দুজনই হার্ডওয়্যার প্রেমী! আরডুইনো, ইএসপি-৩২ নাকি সার্কিট ডিজাইন — কোনটা বেশি বানাও?',
      'হার্ডওয়্যার ভাইব! চাইলে লজিক গেট ল্যাবে একসাথে একটা সার্কিট টেস্ট করে দেখতে পারি!',
    ],
  },
  {
    id: 'int_gaming',
    category: 'interest',
    labelEn: 'Gaming',
    labelBn: 'গেমিং',
    icebreakersEn: [
      'Both into Gaming! Mobile squad games or PC titles — what are you grinding lately?',
      'Fellow gamer! Want to settle a quick Reflex or Tic-Tac-Toe duel in the Arcade?',
    ],
    icebreakersBn: [
      'দুজনই গেমিং পছন্দ করো! মোবাইল গেম নাকি পিসি গেম — এখন কোনটা বেশি খেলছো?',
      'গেমার জুটি! চাইলে আড্ডার পাশাপাশি আর্কেডে একটা কুইক গেম ডুয়েল খেলতে পারি!',
    ],
  },
  {
    id: 'int_music',
    category: 'interest',
    labelEn: 'Music',
    labelBn: 'মিউজিক',
    icebreakersEn: [
      'Shared Music vibe! Bangla rock bands, indie acoustic, or late-night lo-fi — what is on repeat?',
      'Fellow music lover! Drop one song every student should listen to on a rainy evening.',
    ],
    icebreakersBn: [
      'দুজনই মিউজিক লাভার! বাংলা ব্যান্ড, ইনডি নাকি লো-ফাই — এখন প্লেলিস্টে কী চলছে?',
      'বৃষ্টির বিকেলে শোনার মতো তোমার সবচেয়ে প্রিয় একটা গানের নাম বলো তো!',
    ],
  },
  {
    id: 'int_freelancing',
    category: 'interest',
    labelEn: 'Freelancing',
    labelBn: 'ফ্রিল্যান্সিং',
    icebreakersEn: [
      'Both into Freelancing! Web design, dev, graphics, or video — which skill are you sharpening?',
      'Fellow student freelancer! How do you balance client work with diploma semester classes?',
    ],
    icebreakersBn: [
      'দুজনই ফ্রিল্যান্সিংয়ে আগ্রহী! ওয়েব ডেভ, গ্রাফিক্স নাকি ভিডিও — কোন স্কিলে ফোকাস করছো?',
      'ডিপ্লোমা ক্লাসের পাশাপাশি ফ্রিল্যান্সিং বা স্কিল ডেভেলপমেন্ট কীভাবে ব্যালেন্স করছো?',
    ],
  },
  {
    id: 'int_photography',
    category: 'interest',
    labelEn: 'Photography',
    labelBn: 'ফটোগ্রাফি',
    icebreakersEn: [
      'Shared Photography eye! Mobile street shots, campus sunsets, or portraits — what do you shoot most?',
      'Fellow photographer! What is your favorite golden-hour spot around campus or town?',
    ],
    icebreakersBn: [
      'দুজনই ফটোগ্রাফি ভালোবাসো! মোবাইল স্ট্রিট ফটো, ক্যাম্পাসের বিকেল নাকি পোর্ট্রেট — কোনটা বেশি তোলো?',
      'ক্যাম্পাস বা শহরের কোন জায়গায় সবচেয়ে সুন্দর গোল্ডেন-আওয়ার ছবি ওঠে?',
    ],
  },
] as const;

export type VibeTagId = (typeof VIBE_TAG_DEFINITIONS)[number]['id'];

export const VIBE_TAG_MAP: ReadonlyMap<VibeTagId, VibeTagDefinition> = new Map(
  VIBE_TAG_DEFINITIONS.map((def) => [def.id, def]),
);

const VIBE_TAG_INDEX: ReadonlyMap<VibeTagId, number> = new Map(
  VIBE_TAG_DEFINITIONS.map((def, idx) => [def.id, idx]),
);

export const VIBE_CATEGORIES: ReadonlyArray<{
  id: VibeTagCategory;
  labelEn: string;
  labelBn: string;
}> = [
  { id: 'department', labelEn: 'Departments', labelBn: 'ডিপার্টমেন্ট' },
  { id: 'mood', labelEn: 'Current Mood', labelBn: 'বর্তমান মুড' },
  { id: 'interest', labelEn: 'Interests', labelBn: 'আগ্রহ' },
];

const NEUTRAL_ICEBREAKERS_EN: readonly [string, string] = [
  'Assalamu Alaikum! Which Polytechnic department and shift are you in?',
  'Chai break adda! How is your current semester treating you so far?',
];

const NEUTRAL_ICEBREAKERS_BN: readonly [string, string] = [
  'আসসালামু আলাইকুম! তুমি কোন পলিটেকনিক ডিপার্টমেন্ট আর কোন শিফটে আছো?',
  'চা বিরতির আড্ডা! তোমার এই সেমিস্টার কেমন চলছে বলো?',
];

const FRESH_VIBE_ICEBREAKERS_EN: readonly [string, string] = [
  'Different vibes today — tell me what makes your department or hobby awesome!',
  'Opposite poles attract! What are you up to right now on campus or at home?',
];

const FRESH_VIBE_ICEBREAKERS_BN: readonly [string, string] = [
  'দুজনের ভাইব একদম আলাদা — তোমার ডিপার্টমেন্ট বা পছন্দের কাজের সবচেয়ে মজার দিক কী?',
  'ভিন্ন ভাইবে নতুন আড্ডা! এখন ক্যাম্পাসে নাকি বাসায় সময় কাটাচ্ছো?',
];

export type VibeMatchStatus = 'matched' | 'fresh' | 'neutral_fallback';

export interface VibeMatchRequest {
  ownTags: readonly VibeTagId[];
  peerTags: readonly VibeTagId[];
  lang: UiLanguage;
}

export interface VibeMatchPreview {
  status: VibeMatchStatus;
  /** Exact mathematical cosine similarity in [0, 1] */
  cosineSimilarity: number;
  /** Exact mathematical Jaccard overlap in [0, 1] */
  jaccardOverlap: number;
  /** Clean display percentage (1..100 for matched, 0 for disjoint, null on empty-tag fallback) */
  matchPercent: number | null;
  /** Strictly allowlisted shared tag IDs, sorted in canonical catalog order */
  sharedTags: VibeTagId[];
  /** Exactly 2 localized, tailored (or friendly neutral fallback) 1-tap icebreakers */
  icebreakers: [string, string];
}

export function isValidVibeTagId(raw: unknown): raw is VibeTagId {
  return typeof raw === 'string' && VIBE_TAG_MAP.has(raw as VibeTagId);
}

/**
 * Strictly allowlists and deduplicates untrusted tag arrays (max 5 items).
 * Zero arbitrary strings can pass through.
 */
export function sanitizeVibeTags(raw: unknown): VibeTagId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<VibeTagId>();
  const out: VibeTagId[] = [];
  for (const item of raw) {
    if (out.length >= MAX_VIBE_TAGS) break;
    if (!isValidVibeTagId(item) || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
  }
  return out;
}

export function getVibeTagLabel(id: VibeTagId, lang: UiLanguage): string {
  const def = VIBE_TAG_MAP.get(id);
  if (!def) return '';
  return lang === 'bn' ? def.labelBn : def.labelEn;
}

/**
 * Encodes allowlisted vibe tags into a strictly bounded UTF-8 JSON buffer
 * ready for AES-256-GCM E2E encryption.
 */
export function encodeVibeTagsWirePayload(tags: readonly VibeTagId[]): Uint8Array {
  const clean = sanitizeVibeTags(tags);
  const json = JSON.stringify({ v: VIBE_WIRE_VERSION, t: clean });
  return new TextEncoder().encode(json);
}

/**
 * Decodes and validates a decrypted E2E vibe-tag buffer.
 * Enforces strict byte bounds, version check, array length <= 5, and tag allowlist.
 */
export function decodeVibeTagsWirePayload(bytes: Uint8Array): VibeTagId[] | null {
  if (
    !(bytes instanceof Uint8Array) ||
    bytes.byteLength === 0 ||
    bytes.byteLength > VIBE_MAX_WIRE_BYTES
  ) {
    return null;
  }
  try {
    const text = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    if (parsed.v !== VIBE_WIRE_VERSION || !Array.isArray(parsed.t)) {
      return null;
    }
    if (parsed.t.length > MAX_VIBE_TAGS) {
      return null;
    }
    // Reject if any element is not strictly an allowlisted tag ID
    for (const item of parsed.t) {
      if (!isValidVibeTagId(item)) {
        return null;
      }
    }
    return sanitizeVibeTags(parsed.t);
  } catch {
    return null;
  }
}

/**
 * Deterministic on-device Cosine Similarity & Jaccard Overlap calculator.
 * Safe to invoke inside the dedicated Web Worker or directly on the main thread.
 */
export function computeVibeMatchPreview(req: VibeMatchRequest): VibeMatchPreview {
  const own = sanitizeVibeTags(req.ownTags);
  const peer = sanitizeVibeTags(req.peerTags);
  const isBn = req.lang === 'bn';

  // Graceful fallback whenever either peer skipped tags
  if (own.length === 0 || peer.length === 0) {
    return {
      status: 'neutral_fallback',
      cosineSimilarity: 0,
      jaccardOverlap: 0,
      matchPercent: null,
      sharedTags: [],
      icebreakers: isBn
        ? [NEUTRAL_ICEBREAKERS_BN[0], NEUTRAL_ICEBREAKERS_BN[1]]
        : [NEUTRAL_ICEBREAKERS_EN[0], NEUTRAL_ICEBREAKERS_EN[1]],
    };
  }

  const peerSet = new Set<VibeTagId>(peer);
  const shared = own
    .filter((id) => peerSet.has(id))
    .sort((a, b) => (VIBE_TAG_INDEX.get(a) ?? 0) - (VIBE_TAG_INDEX.get(b) ?? 0));

  const intersectionCount = shared.length;
  const unionCount = new Set<VibeTagId>([...own, ...peer]).size;

  // Binary vector Cosine Similarity: (A · B) / (||A|| * ||B||) = |A ∩ B| / sqrt(|A| * |B|)
  const rawCosine = intersectionCount / Math.sqrt(own.length * peer.length);
  const rawJaccard = unionCount > 0 ? intersectionCount / unionCount : 0;

  const cosineSimilarity = Math.round(rawCosine * 10000) / 10000;
  const jaccardOverlap = Math.round(rawJaccard * 10000) / 10000;

  if (shared.length === 0) {
    return {
      status: 'fresh',
      cosineSimilarity: 0,
      jaccardOverlap: 0,
      matchPercent: 0,
      sharedTags: [],
      icebreakers: isBn
        ? [FRESH_VIBE_ICEBREAKERS_BN[0], FRESH_VIBE_ICEBREAKERS_BN[1]]
        : [FRESH_VIBE_ICEBREAKERS_EN[0], FRESH_VIBE_ICEBREAKERS_EN[1]],
    };
  }

  // Weighted blend favoring cosine direction (75%) with Jaccard set tightness (25%)
  const blended = cosineSimilarity * 0.75 + jaccardOverlap * 0.25;
  const matchPercent = Math.max(1, Math.min(100, Math.round(blended * 100)));

  // Pick 2 distinct, tailored icebreakers from the top shared tags
  const firstDef = VIBE_TAG_MAP.get(shared[0])!;
  const secondDef = shared.length >= 2 ? VIBE_TAG_MAP.get(shared[1])! : null;

  const firstPrompt = isBn ? firstDef.icebreakersBn[0] : firstDef.icebreakersEn[0];
  const secondPrompt = secondDef
    ? isBn
      ? secondDef.icebreakersBn[0]
      : secondDef.icebreakersEn[0]
    : isBn
      ? firstDef.icebreakersBn[1]
      : firstDef.icebreakersEn[1];

  return {
    status: 'matched',
    cosineSimilarity,
    jaccardOverlap,
    matchPercent,
    sharedTags: shared,
    icebreakers: [firstPrompt, secondPrompt],
  };
}
