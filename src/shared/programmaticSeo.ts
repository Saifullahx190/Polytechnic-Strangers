/**
 * Programmatic SEO Registry for 127+ Bangladesh Polytechnic Institutes
 * (`/polytechnic/:slug`) and 8 Core BTEB Diploma Departments (`/department/:slug`).
 *
 * Pure, zero-DOM, Node.js ESM-safe module shared across Express (`server.ts`),
 * SEO injector (`seoRoutes.ts`), and lazy React templates.
 */

import {
  ALL_DIRECTORY_ITEMS,
  type InstituteDirectoryItem,
  type InstituteType,
} from './institutes.ts';
import type { Department } from './constants.ts';
import {
  BOOKLIST_DEPARTMENTS,
  type BooklistDeptId,
} from './btebBooklist.ts';

export interface ProgrammaticFaqItem {
  questionEn: string;
  questionBn: string;
  answerEn: string;
  answerBn: string;
}

export interface PolytechnicSeoPage {
  slug: string;
  path: string;
  name: string;
  btebCode?: string;
  division: string;
  divisionBn: string;
  type: InstituteType;
  typeLabelEn: string;
  typeLabelBn: string;
  nearbySlugs: readonly string[];
  faqs: readonly ProgrammaticFaqItem[];
}

export interface DepartmentSeoPage {
  slug: BooklistDeptId;
  path: string;
  deptId: BooklistDeptId;
  chatDepartment: Department;
  techCode: string;
  shortLabel: string;
  titleEn: string;
  titleBn: string;
  summaryEn: string;
  summaryBn: string;
  duetTipsEn: readonly string[];
  duetTipsBn: readonly string[];
  careerPathsEn: readonly string[];
  careerPathsBn: readonly string[];
  faqs: readonly ProgrammaticFaqItem[];
}

const DIVISION_BN_MAP: Readonly<Record<string, string>> = {
  'Dhaka Division': 'ঢাকা বিভাগ',
  'Mymensingh Division': 'ময়মনসিংহ বিভাগ',
  'Chattogram Division': 'চট্টগ্রাম বিভাগ',
  'Khulna Division': 'খুলনা বিভাগ',
  'Rajshahi Division': 'রাজশাহী বিভাগ',
  'Rangpur Division': 'রংপুর বিভাগ',
  'Barishal Division': 'বরিশাল বিভাগ',
  'Sylhet Division': 'সিলেট বিভাগ',
};

/**
 * Generates a clean, URL-safe, lowercase kebab-case SEO slug from an institute name.
 * Example: "Cox's Bazar Polytechnic Institute" -> "coxs-bazar-polytechnic-institute"
 */
export function slugifyInstituteName(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

function buildPolytechnicFaqs(
  item: InstituteDirectoryItem,
  divisionBn: string,
): readonly ProgrammaticFaqItem[] {
  const sectorEn = item.type === 'govt' ? 'Government' : 'Private (BTEB-Affiliated)';
  const sectorBn = item.type === 'govt' ? 'সরকারি' : 'বেসরকারি (বিটিইবি অনুমোদিত)';
  const codePhraseEn = item.btebCode ? ` (BTEB Institute Code: ${item.btebCode})` : '';
  const codePhraseBn = item.btebCode ? ` (বিটিইবি কোড: ${item.btebCode})` : '';

  return [
    {
      questionEn: `How can I check ${item.name}${codePhraseEn} BTEB Diploma results?`,
      questionBn: `${item.name}${codePhraseBn}-এর বিটিইবি ডিপ্লোমা রেজাল্ট কীভাবে দেখবো?`,
      answerEn: `Tap "Check Institute Results" above to browse ${item.name}${codePhraseEn}'s pass rate and roll list, or enter your 6-digit BTEB roll in our <10ms Auto-Detect Result Finder with automatic referred subject code decoding.`,
      answerBn: `উপরের "Check Institute Results" বাটনে ট্যাপ করে ${item.name}${codePhraseBn}-এর পাশের হার ও রোল তালিকা দেখো, অথবা আমাদের Auto-Detect Result Finder-এ ৬-ডিজিট রোল দিয়ে ১০ মিলিসেকেন্ডে রেজাল্ট চেক করো।`,
    },
    {
      questionEn: `Is ${item.name} a Government or Private Polytechnic under BTEB?`,
      questionBn: `${item.name} কি সরকারি নাকি বেসরকারি পলিটেকনিক?`,
      answerEn: `${item.name}${codePhraseEn} is listed as a ${sectorEn} Polytechnic Institute located in ${item.division}, Bangladesh, following the Bangladesh Technical Education Board (BTEB) Diploma-in-Engineering Probidhan 2022 curriculum.`,
      answerBn: `${item.name}${codePhraseBn} বাংলাদেশের ${divisionBn}-এর একটি ${sectorBn} পলিটেকনিক ইনস্টিটিউট, যা বাংলাদেশ কারিগরি শিক্ষা বোর্ডের (BTEB) প্রবিধান ২০২২ অনুযায়ী ডিপ্লোমা-ইন-ইঞ্জিনিয়ারিং পরিচালনা করে।`,
    },
    {
      questionEn: `Can I chat anonymously with ${item.name} students without signing up?`,
      questionBn: `কোনো অ্যাকাউন্ট ছাড়াই কি ${item.name}-এর ছাত্র-ছাত্রীদের সাথে চ্যাট করা যাবে?`,
      answerEn: `Yes. Tap "Chat with Campus Peers" to connect in 1-on-1 ECDH P-256 + AES-256-GCM encrypted campus chat or Study/DUET mode with zero phone number, email, or server-stored chat history.`,
      answerBn: `হ্যাঁ। "Chat with Campus Peers" বাটনে ট্যাপ করে কোনো ফোন নম্বর বা সাইনআপ ছাড়াই সম্পূর্ণ এন্ড-টু-এন্ড এনক্রিপ্টেড ক্যাম্পাস আড্ডা বা স্টাডি মোডে যুক্ত হতে পারবে।`,
    },
  ];
}

function buildPolytechnicSeoPages(): readonly PolytechnicSeoPage[] {
  const usedSlugs = new Set<string>();
  const prelim = ALL_DIRECTORY_ITEMS.map((item) => {
    const base = slugifyInstituteName(item.name);
    let slug = base;
    let suffix = 2;
    while (usedSlugs.has(slug)) {
      slug = `${base}-${suffix}`;
      suffix += 1;
    }
    usedSlugs.add(slug);
    return { item, slug };
  });

  const byDivision = new Map<string, string[]>();
  for (const entry of prelim) {
    const arr = byDivision.get(entry.item.division) ?? [];
    arr.push(entry.slug);
    byDivision.set(entry.item.division, arr);
  }

  return prelim.map(({ item, slug }) => {
    const divisionBn = DIVISION_BN_MAP[item.division] ?? item.division;
    const peersInDivision = (byDivision.get(item.division) ?? []).filter(
      (s) => s !== slug,
    );
    return {
      slug,
      path: `/polytechnic/${slug}`,
      name: item.name,
      btebCode: item.btebCode,
      division: item.division,
      divisionBn,
      type: item.type,
      typeLabelEn: item.type === 'govt' ? 'Govt Polytechnic' : 'Private Polytechnic',
      typeLabelBn: item.type === 'govt' ? 'সরকারি পলিটেকনিক' : 'বেসরকারি পলিটেকনিক',
      nearbySlugs: peersInDivision.slice(0, 6),
      faqs: buildPolytechnicFaqs(item, divisionBn),
    };
  });
}

export const POLYTECHNIC_SEO_PAGES: readonly PolytechnicSeoPage[] =
  buildPolytechnicSeoPages();

const POLYTECHNIC_BY_SLUG = new Map<string, PolytechnicSeoPage>(
  POLYTECHNIC_SEO_PAGES.map((p) => [p.slug, p]),
);

const POLYTECHNIC_BY_NAME_LOWER = new Map<string, PolytechnicSeoPage>(
  POLYTECHNIC_SEO_PAGES.map((p) => [p.name.toLowerCase(), p]),
);

const POLYTECHNIC_BY_BTEB_CODE = new Map<string, PolytechnicSeoPage>(
  POLYTECHNIC_SEO_PAGES.filter((p) => Boolean(p.btebCode)).map((p) => [
    p.btebCode as string,
    p,
  ]),
);

export function getPolytechnicSeoPageBySlug(
  rawSlug: string,
): PolytechnicSeoPage | null {
  const clean = rawSlug.trim().toLowerCase();
  return POLYTECHNIC_BY_SLUG.get(clean) ?? null;
}

export function getPolytechnicSeoPageByName(
  rawName: string,
): PolytechnicSeoPage | null {
  const clean = rawName.trim().toLowerCase();
  return POLYTECHNIC_BY_NAME_LOWER.get(clean) ?? null;
}

export function getPolytechnicSeoPageByCode(
  rawCode: string,
): PolytechnicSeoPage | null {
  const digits = rawCode.trim().replace(/\D/g, '');
  if (!/^\d{5}$/.test(digits)) return null;
  return POLYTECHNIC_BY_BTEB_CODE.get(digits) ?? null;
}

export function searchPolytechnicSeoPages(
  rawQuery: string,
  limit = 6,
): readonly PolytechnicSeoPage[] {
  const q = rawQuery.trim().toLowerCase();
  if (q.length < 2) return [];

  const exactCode = POLYTECHNIC_BY_BTEB_CODE.get(q);
  if (exactCode) return [exactCode];

  const scored: Array<{ page: PolytechnicSeoPage; score: number }> = [];
  for (const page of POLYTECHNIC_SEO_PAGES) {
    let score = 0;
    if (page.btebCode) {
      if (page.btebCode === q) score = 100;
      else if (page.btebCode.startsWith(q)) score = 90;
      else if (page.btebCode.includes(q)) score = 65;
    }
    const lowerName = page.name.toLowerCase();
    if (lowerName === q) score = Math.max(score, 95);
    else if (lowerName.startsWith(q)) score = Math.max(score, 75);
    else if (lowerName.includes(q)) score = Math.max(score, 50);
    else if (page.division.toLowerCase().includes(q)) score = Math.max(score, 20);

    if (score > 0) {
      scored.push({ page, score });
    }
  }
  scored.sort(
    (a, b) => b.score - a.score || a.page.name.localeCompare(b.page.name),
  );
  return scored.slice(0, Math.max(1, limit)).map((s) => s.page);
}

interface DeptExtraContent {
  chatDepartment: Department;
  summaryEn: string;
  summaryBn: string;
  duetTipsEn: readonly string[];
  duetTipsBn: readonly string[];
  careerPathsEn: readonly string[];
  careerPathsBn: readonly string[];
}

const DEPT_EXTRA_CONTENT: Readonly<Record<BooklistDeptId, DeptExtraContent>> = {
  cst: {
    chatDepartment: 'CST / Computer',
    summaryEn:
      'Complete BTEB Probidhan 2022 Computer Science & Technology (CST) booklist, 5-digit subject codes (285xx), DUET CSE prep roadmap, and live coding study partners across Bangladesh Polytechnics.',
    summaryBn:
      'কম্পিউটার সায়েন্স অ্যান্ড টেকনোলজি (CST) ডিপার্টমেন্টের সম্পূর্ণ প্রবিধান ২০২২ বুকলিস্ট, ৫-ডিজিট বিষয় কোড (285xx), ডুয়েট CSE প্রস্তুতি ও কোডিং স্টাডি পার্টনার।',
    duetTipsEn: [
      'Master Data Structures (28542), DBMS (28565), Operating Systems (28555) & Digital Logic (26831) — they form 65%+ of DUET CSE department questions.',
      'Build 2–3 real portfolio projects in Python/Java/Web before 7th semester Industrial Attachment.',
      'Practice dry-run tracing for C/Python loops and SQL joins daily using our Codepad & Pass Rescue flashcards.',
    ],
    duetTipsBn: [
      'ডেটা স্ট্রাকচার (28542), ডেটাবেস (28565), অপারেটিং সিস্টেম (28555) ও ডিজিটাল ইলেকট্রনিক্স (26831) ভালোভাবে আয়ত্ত করো — ডুয়েট CSE-এর ৬৫%+ প্রশ্ন এখান থেকে আসে।',
      '৭ম সেমিস্টারের ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্টের আগেই ২–৩টি রিয়েল প্রজেক্ট গিটহাবে সাজিয়ে রাখো।',
      'নিয়মিত C/Python লুপ ড্রাই-রান ও SQL কুয়েরি অনুশীলন করো।',
    ],
    careerPathsEn: [
      'Junior Software / Web / Mobile Developer',
      'Assistant Programmer / IT Officer (Govt & Bank)',
      'Network & Systems Administrator',
      'B.Sc in CSE at DUET Gazipur',
    ],
    careerPathsBn: [
      'জুনিয়র সফটওয়্যার / ওয়েব / অ্যাপ ডেভেলপার',
      'সহকারী প্রোগ্রামার / আইটি অফিসার (সরকারি ও ব্যাংক)',
      'নেটওয়ার্ক ও সিস্টেম অ্যাডমিনিস্ট্রেটর',
      'ডুয়েট (DUET) গাজীপুরে বিএসসি ইন সিএসই',
    ],
  },
  civil: {
    chatDepartment: 'Civil',
    summaryEn:
      'Complete BTEB Probidhan 2022 Civil Engineering booklist, 5-digit subject codes (264xx), Structural Mechanics & Estimating guides, and DUET/Govt Sub-Assistant Engineer prep.',
    summaryBn:
      'সিভিল ইঞ্জিনিয়ারিং ডিপার্টমেন্টের প্রবিধান ২০২২ বুকলিস্ট, ৫-ডিজিট বিষয় কোড (264xx), স্ট্রাকচারাল মেকানিক্স, এস্টিমেটিং ও উপ-সহকারী প্রকৌশলী (SAE) প্রস্তুতি।',
    duetTipsEn: [
      'Focus heavily on Structural Mechanics (26431), Geotechnical, Surveying (26432/26442), Estimating & Costing (26441), and RCC Design.',
      'Practice SFD/BMD diagrams and concrete mix/estimating numericals every week for both BTEB boards and LGED/PWD/BWDB SAE exams.',
      'Learn AutoCAD 2D/3D and ETABS basics alongside 5th–7th semester coursework.',
    ],
    duetTipsBn: [
      'স্ট্রাকচারাল মেকানিক্স (26431), সার্ভেয়িং (26432/26442), এস্টিমেটিং ও কস্টিং (26441) এবং RCC ডিজাইনে সর্বোচ্চ গুরুত্ব দাও।',
      'প্রতি সপ্তাহে SFD/BMD চিত্র ও এস্টিমেটিং অঙ্ক প্র্যাকটিস করো — LGED/PWD/BWDB নিয়োগে খুব কাজে লাগে।',
      '৫ম–৭ম সেমিস্টারের সাথেই AutoCAD 2D/3D দক্ষতা গড়ে তোলো।',
    ],
    careerPathsEn: [
      'Sub-Assistant Engineer (PWD, LGED, RHD, BWDB, Railway)',
      'Site / Project Engineer in Real Estate & Construction',
      'AutoCAD & Structural Draftsman / Quantity Surveyor',
      'B.Sc in Civil Engineering at DUET',
    ],
    careerPathsBn: [
      'উপ-সহকারী প্রকৌশলী (PWD, LGED, RHD, BWDB, রেলওয়ে)',
      'সাইট ও প্রজেক্ট ইঞ্জিনিয়ার (রিয়েল এস্টেট ও কনস্ট্রাকশন)',
      'AutoCAD ড্রাফটসম্যান ও কোয়ান্টিটি সার্ভেয়ার',
      'ডুয়েটে বিএসসি ইন সিভিল ইঞ্জিনিয়ারিং',
    ],
  },
  eee: {
    chatDepartment: 'Electrical',
    summaryEn:
      'Complete BTEB Probidhan 2022 Electrical Engineering (EEE) booklist, subject codes (267xx), AC/DC Machines & Power System fundamentals, and BPDB/PGCB/DESCO SAE job prep.',
    summaryBn:
      'ইলেকট্রিক্যাল ইঞ্জিনিয়ারিং (EEE) ডিপার্টমেন্টের প্রবিধান ২০২২ বুকলিস্ট, ৫-ডিজিট কোড (267xx), মেশিনস, পাওয়ার সিস্টেম ও BPDB/PGCB/DESCO উপ-সহকারী প্রকৌশলী প্রস্তুতি।',
    duetTipsEn: [
      'Build rock-solid mastery in Basic Electricity (26711), Electrical Circuits, Transformers/AC Machines, and Power Transmission & Distribution.',
      'Solve KCL/KVL, Thevenin/Norton, and 3-phase power factor numericals for PGCB, DESCO, NESCO, BPDB & DUET EEE admission.',
      'Use our interactive Logic-Gate Sandbox & Pass Rescue SM-2 flashcards to lock in core circuit laws.',
    ],
    duetTipsBn: [
      'বেসিক ইলেকট্রিসিটি (26711), সার্কিট অ্যানালাইসিস, ট্রান্সফরমার ও এসি মেশিন এবং পাওয়ার সিস্টেমে শক্ত ভিত্তি তৈরি করো।',
      'PGCB, DESCO, BPDB এবং ডুয়েট EEE ভর্তির জন্য KCL/KVL, থেভেনিন ও থ্রি-ফেজ পাওয়ার ফ্যাক্টর অঙ্ক নিয়মিত চর্চা করো।',
      'ডিজিটাল লজিক ও সার্কিট সূত্রগুলো আমাদের SM-2 ফ্ল্যাশকার্ডে রিভিশন করো।',
    ],
    careerPathsEn: [
      'Sub-Assistant Engineer (BPDB, PGCB, DESCO, DPDC, BREB)',
      'Industrial Automation, PLC & Substation Engineer',
      'Electrical Maintenance Engineer in RMG & Manufacturing',
      'B.Sc in EEE at DUET',
    ],
    careerPathsBn: [
      'উপ-সহকারী প্রকৌশলী (BPDB, PGCB, DESCO, DPDC, পল্লী বিদ্যুৎ)',
      'ইন্ডাস্ট্রিয়াল অটোমেশন, PLC ও সাব-স্টেশন ইঞ্জিনিয়ার',
      'ফ্যাক্টরি ও পাওয়ার প্ল্যান্ট মেইনটেন্যান্স ইঞ্জিনিয়ার',
      'ডুয়েটে বিএসসি ইন ইইই (EEE)',
    ],
  },
  mechanical: {
    chatDepartment: 'Mechanical',
    summaryEn:
      'Complete BTEB Probidhan 2022 Mechanical Engineering booklist, subject codes (270xx), Thermodynamics, Strength of Materials, Fluid Mechanics & DUET/Govt SAE roadmap.',
    summaryBn:
      'মেকানিক্যাল ইঞ্জিনিয়ারিং ডিপার্টমেন্টের প্রবিধান ২০২২ বুকলিস্ট, বিষয় কোড (270xx), থার্মোডাইনামিক্স, স্ট্রেন্থ অব ম্যাটেরিয়ালস ও ডুয়েট/সরকারি চাকরির প্রস্তুতি।',
    duetTipsEn: [
      'Prioritize Engineering Mechanics, Thermodynamics (Carnot, Otto, Diesel cycles), Strength of Materials (Stress/Strain/BMD), and Fluid Mechanics.',
      'Practice SolidWorks / AutoCAD Mechanical drafting for high-paying industrial & export sector roles.',
      'Use the Pass Rescue strategist to secure 40%+ easily in tough math & thermo theory finals.',
    ],
    duetTipsBn: [
      'ইঞ্জিনিয়ারিং মেকানিক্স, থার্মোডাইনামিক্স (কার্নো/অটো/ডিজেল সাইকেল), স্ট্রেন্থ অব ম্যাটেরিয়ালস ও ফ্লুইড মেকানিক্সে ফোকাস করো।',
      'SolidWorks ও AutoCAD Mechanical শিখে রাখলে ইন্ডাস্ট্রিয়াল জবে দ্রুত এগিয়ে থাকবে।',
      'কঠিন থার্মো ও ম্যাথ পেপারে পাস রেসকিউ প্ল্যান অনুসরণ করো।',
    ],
    careerPathsEn: [
      'Sub-Assistant Engineer (Power Plants, Railway, PetroBangla, BCIC)',
      'HVAC, Maintenance & Production Engineer',
      'CAD/CAM & CNC Design Specialist',
      'B.Sc in Mechanical Engineering at DUET',
    ],
    careerPathsBn: [
      'উপ-সহকারী প্রকৌশলী (পাওয়ার প্ল্যান্ট, রেলওয়ে, পেট্রোবাংলা, BCIC)',
      'মেইনটেন্যান্স, প্রোডাকশন ও প্ল্যান্ট ইঞ্জিনিয়ার',
      'CAD/CAM ও CNC ডিজাইন স্পেশালিস্ট',
      'ডুয়েটে বিএসসি ইন মেকানিক্যাল ইঞ্জিনিয়ারিং',
    ],
  },
  electronics: {
    chatDepartment: 'Electronics',
    summaryEn:
      'Complete BTEB Probidhan 2022 Electronics Engineering booklist, subject codes (268xx), Digital Logic, Microcontrollers, Communication Engineering & DUET prep.',
    summaryBn:
      'ইলেকট্রনিক্স ইঞ্জিনিয়ারিং ডিপার্টমেন্টের প্রবিধান ২০২২ বুকলিস্ট, বিষয় কোড (268xx), ডিজিটাল লজিক, মাইক্রোকন্ট্রোলার ও কমিউনিকেশন ইঞ্জিনিয়ারিং গাইড।',
    duetTipsEn: [
      'Master Diode/Transistor biasing, Op-Amps, Digital Electronics (K-Map, Flip-Flops), and Microcontroller interfacing.',
      'Build hands-on Arduino/ESP32/PCB projects to stand out in Bangladesh IoT & telecom hiring.',
      'Practice truth tables & Boolean simplification inside our live Digital Logic-Gate Sandbox.',
    ],
    duetTipsBn: [
      'ডায়োড/ট্রানজিস্টর বায়াসিং, Op-Amp, ডিজিটাল ইলেকট্রনিক্স (K-Map, Flip-Flop) ও মাইক্রোকন্ট্রোলার ভালোভাবে শেখো।',
      'হাতে-কলমে Arduino/ESP32 ও PCB ডিজাইন প্রজেক্ট করলে IoT ও টেলিকম সেক্টরে ভালো সুযোগ পাবে।',
      'আমাদের লাইভ লজিক-গেট স্যান্ডবক্সে ট্রুথ টেবিল প্র্যাকটিস করো।',
    ],
    careerPathsEn: [
      'Telecom, Embedded Systems & IoT Engineer',
      'Biomedical & Industrial Instrumentation Technician',
      'Sub-Assistant Engineer (BTCL, Power & Electronics Sector)',
      'B.Sc in EEE / CSE at DUET',
    ],
    careerPathsBn: [
      'টেলিকম, এমবেডেড সিস্টেম ও IoT ইঞ্জিনিয়ার',
      'বায়োমেডিকেল ও ইন্ডাস্ট্রিয়াল ইন্সট্রুমেন্টেশন ইঞ্জিনিয়ার',
      'উপ-সহকারী প্রকৌশলী (BTCL ও পাওয়ার সেক্টর)',
      'ডুয়েটে বিএসসি ইন ইইই / সিএসই',
    ],
  },
  power: {
    chatDepartment: 'Power',
    summaryEn:
      'Complete BTEB Probidhan 2022 Power Technology booklist, subject codes (271xx), Power Plant, Automobile/IC Engine & Electrical Power generation study guide.',
    summaryBn:
      'পাওয়ার টেকনোলজি ডিপার্টমেন্টের প্রবিধান ২০২২ বুকলিস্ট, বিষয় কোড (271xx), পাওয়ার প্ল্যান্ট, আইসি ইঞ্জিন ও পাওয়ার জেনারেশন স্টাডি গাইড।',
    duetTipsEn: [
      'Combine Thermal/IC Engine fundamentals with Electrical Power Generation & Substation protection for wide govt job eligibility.',
      'Focus on Thermodynamics laws, Boiler/Turbine efficiencies, and Transmission line calculations.',
      'Pair with Mechanical & EEE peers in Study Mode to cross-check overlapping DUET syllabus topics.',
    ],
    duetTipsBn: [
      'থার্মাল/আইসি ইঞ্জিন এবং ইলেকট্রিক্যাল পাওয়ার জেনারেশন — দুদিকেই দক্ষ হলে সরকারি ও প্রাইভেট পাওয়ার প্ল্যান্টে প্রচুর সুযোগ পাবে।',
      'থার্মোডাইনামিক্স, বয়লার/টারবাইন দক্ষতা ও ট্রান্সমিশন অঙ্ক নিয়মিত চর্চা করো।',
      'স্টাডি মোডে মেকানিক্যাল ও EEE বন্ধুদের সাথে কমন সিলেবাস রিভিশন করো।',
    ],
    careerPathsEn: [
      'Power Plant Operation & Maintenance Engineer (BPDB, APSCL, NWPGCL)',
      'Sub-Assistant Engineer (Power & Energy Sector)',
      'Automobile & Heavy Machinery Service Engineer',
      'B.Sc in Mechanical / EEE at DUET',
    ],
    careerPathsBn: [
      'পাওয়ার প্ল্যান্ট অপারেশন ও মেইনটেন্যান্স ইঞ্জিনিয়ার (BPDB, APSCL)',
      'উপ-সহকারী প্রকৌশলী (পাওয়ার ও এনার্জি সেক্টর)',
      'অটোমোবাইল ও হেভি মেশিনারি ইঞ্জিনিয়ার',
      'ডুয়েটে বিএসসি ইন মেকানিক্যাল / ইইই',
    ],
  },
  rac: {
    chatDepartment: 'RAC',
    summaryEn:
      'Complete BTEB Probidhan 2022 Refrigeration & Air Conditioning (RAC) booklist, subject codes (272xx), HVAC load calculations, Psychrometrics & industry career guide.',
    summaryBn:
      'রেফ্রিজারেশন অ্যান্ড এয়ার কন্ডিশনিং (RAC) ডিপার্টমেন্টের প্রবিধান ২০২২ বুকলিস্ট, বিষয় কোড (272xx), HVAC লোড হিসাব ও ক্যারিয়ার গাইড।',
    duetTipsEn: [
      'Master Vapor Compression Refrigeration Cycle (COP calculations), Psychrometric Charts, and HVAC cooling load estimation.',
      'Gain practical familiarity with VRF/VRV chillers and industrial cold-storage maintenance for strong local & Middle East opportunities.',
      'Use Thermodynamics & Basic Electricity rescue cards to score high in core board theory papers.',
    ],
    duetTipsBn: [
      'ভ্যাপার কম্প্রেশন রেফ্রিজারেশন সাইকেল (COP অঙ্ক), সাইক্রোমেট্রিক চার্ট এবং HVAC কুলিং লোড ক্যালকুলেশন ভালোভাবে শেখো।',
      'VRF/VRV চিলার ও ইন্ডাস্ট্রিয়াল কোল্ড-স্টোরেজ মেইনটেন্যান্স জানলে দেশে ও বিদেশে দারুণ ক্যারিয়ার গড়া যায়।',
      'থার্মোডাইনামিক্স ও বেসিক ইলেকট্রিসিটি ফ্ল্যাশকার্ড নিয়মিত রিভিশন করো।',
    ],
    careerPathsEn: [
      'HVAC & Chiller Systems Engineer (Hospitals, Malls, Pharma, RMG)',
      'Cold-Chain & Industrial Refrigeration Specialist',
      'Sub-Assistant Engineer (PWD / Health Engineering HVAC Wing)',
      'B.Sc in Mechanical Engineering at DUET',
    ],
    careerPathsBn: [
      'HVAC ও চিলার সিস্টেম ইঞ্জিনিয়ার (হাসপাতাল, ফার্মা ও ইন্ডাস্ট্রি)',
      'কোল্ড-চেইন ও ইন্ডাস্ট্রিয়াল রেফ্রিজারেশন স্পেশালিস্ট',
      'উপ-সহকারী প্রকৌশলী (PWD / হেলথ ইঞ্জিনিয়ারিং HVAC)',
      'ডুয়েটে বিএসসি ইন মেকানিক্যাল ইঞ্জিনিয়ারিং',
    ],
  },
  architecture: {
    chatDepartment: 'Architecture',
    summaryEn:
      'Complete BTEB Probidhan 2022 Architecture Technology booklist, subject codes (261xx), Architectural Drafting, 3D Visualization, Interior Design & DUET Architecture prep.',
    summaryBn:
      'আর্কিটেকচার টেকনোলজি ডিপার্টমেন্টের প্রবিধান ২০২২ বুকলিস্ট, বিষয় কোড (261xx), আর্কিটেকচারাল ড্রাফটিং, ৩ডি ভিজ্যুয়ালাইজেশন ও ডুয়েট আর্কিটেকচার প্রস্তুতি।',
    duetTipsEn: [
      'Keep a clean architectural studio portfolio covering floor plans, elevations, sections, and BNBC setback/ventilation rules.',
      'Master AutoCAD, SketchUp/Revit, and Lumion/V-Ray rendering alongside your 3rd–7th semester design studios.',
      'Practice structural basics and estimating formulas for Govt Assistant Architect / Draftsman roles.',
    ],
    duetTipsBn: [
      'ফ্লোর প্ল্যান, এলিভেশন, সেকশন এবং BNBC নিয়ম মেনে একটি পরিপাটি ডিজাইন পোর্টফোলিও তৈরি রাখো।',
      'AutoCAD, SketchUp/Revit এবং Lumion/V-Ray রেন্ডারিং দক্ষতা গড়ে তোলো।',
      'সরকারি ড্রাফটসম্যান ও ডুয়েট আর্কিটেকচার ভর্তির জন্য ড্রয়িং ও বেসিক স্ট্রাকচার চর্চা করো।',
    ],
    careerPathsEn: [
      'Architectural Visualizer & Interior Designer',
      'CAD / BIM (Revit) Architectural Technologist',
      'Sub-Assistant Architect / Draftsman (Govt & Consulting Firms)',
      'B.Arch at DUET Gazipur',
    ],
    careerPathsBn: [
      'আর্কিটেকচারাল ভিজ্যুয়ালাইজার ও ইন্টেরিয়র ডিজাইনার',
      'CAD / BIM (Revit) আর্কিটেকচারাল টেকনোলজিস্ট',
      'উপ-সহকারী স্থপতি / ড্রাফটসম্যান (সরকারি ও কনসালটিং ফার্ম)',
      'ডুয়েটে বি.আর্ক (B.Arch)',
    ],
  },
};

export const DEPARTMENT_SEO_PAGES: readonly DepartmentSeoPage[] =
  BOOKLIST_DEPARTMENTS.map((meta) => {
    const extra = DEPT_EXTRA_CONTENT[meta.id];
    return {
      slug: meta.id,
      path: `/department/${meta.id}`,
      deptId: meta.id,
      chatDepartment: extra.chatDepartment,
      techCode: meta.techCode,
      shortLabel: meta.shortLabel,
      titleEn: meta.labelEn,
      titleBn: meta.labelBn,
      summaryEn: extra.summaryEn,
      summaryBn: extra.summaryBn,
      duetTipsEn: extra.duetTipsEn,
      duetTipsBn: extra.duetTipsBn,
      careerPathsEn: extra.careerPathsEn,
      careerPathsBn: extra.careerPathsBn,
      faqs: [
        {
          questionEn: `Where can I find the full BTEB Probidhan 2022 ${meta.labelEn} booklist and subject codes?`,
          questionBn: `প্রবিধান ২০২২ অনুযায়ী ${meta.labelBn} ডিপার্টমেন্টের সম্পূর্ণ বুকলিস্ট ও বিষয় কোড কোথায় পাবো?`,
          answerEn: `All 1st–8th semester Probidhan 2022 books, 5-digit subject codes (Tech Code ${meta.techCode}), credit hours, and Theory/Practical tags for ${meta.labelEn} are searchable right on this page and offline inside our BTEB Toolkit.`,
          answerBn: `${meta.labelBn} (টেক কোড ${meta.techCode})-এর ১ম থেকে ৮ম সেমিস্টারের সব প্রবিধান ২০২২ বই, ৫-ডিজিট কোড ও ক্রেডিট এই পেজেই এবং অফলাইনে BTEB টুলকিটে সার্চ করতে পারবে।`,
        },
        {
          questionEn: `How is BTEB Probidhan 2022 CGPA calculated for ${meta.shortLabel} students?`,
          questionBn: `${meta.shortLabel} ডিপার্টমেন্টের প্রবিধান ২০২২ সিজিপিএ কীভাবে হিসাব করা হয়?`,
          answerEn: `BTEB Probidhan 2022 uses official weighted semester percentages across all departments: 1st 5%, 2nd 5%, 3rd 10%, 4th 10%, 5th 20%, 6th 20%, 7th 20%, and 8th 10%. Use our free CGPA Calculator to compute your exact score and target GPA.`,
          answerBn: `প্রবিধান ২০২২-এ সব ডিপার্টমেন্টের ওয়েটেজ সমান: ১ম ৫%, ২য় ৫%, ৩য় ১০%, ৪র্থ ১০%, ৫ম ২০%, ৬ষ্ঠ ২০%, ৭ম ২০% ও ৮ম ১০%। আমাদের ফ্রি CGPA ক্যালকুলেটরে নির্ভুলভাবে হিসাব করতে পারবে।`,
        },
        {
          questionEn: `Can I find a ${meta.shortLabel} study partner for board exams or DUET preparation?`,
          questionBn: `বোর্ড পরীক্ষা বা ডুয়েট প্রস্তুতির জন্য কি ${meta.shortLabel} স্টাডি পার্টনার পাওয়া যাবে?`,
          answerEn: `Yes. Tap "Find Dept Study Partner" above to enter Study Mode pre-filtered for ${extra.chatDepartment} peers across Bangladesh Polytechnics with live Codepad, Logic Lab, and Blueprint Chalkboard.`,
          answerBn: `হ্যাঁ। উপরের "Find Dept Study Partner" বাটনে ট্যাপ করলে ${meta.labelBn} স্টাডি মোডে সারা বাংলাদেশের পলিটেকনিক শিক্ষার্থীদের সাথে কানেক্ট হতে পারবে।`,
        },
      ],
    };
  });

const DEPARTMENT_BY_SLUG = new Map<string, DepartmentSeoPage>(
  DEPARTMENT_SEO_PAGES.map((d) => [d.slug, d]),
);

export function getDepartmentSeoPageBySlug(
  rawSlug: string,
): DepartmentSeoPage | null {
  const clean = rawSlug.trim().toLowerCase();
  return DEPARTMENT_BY_SLUG.get(clean) ?? null;
}

export type ParsedProgrammaticRoute =
  | { kind: 'polytechnic'; page: PolytechnicSeoPage }
  | { kind: 'department'; page: DepartmentSeoPage }
  | { kind: 'not_found'; requestedPath: string };

/**
 * Parses `/polytechnic/:slug` and `/department/:slug` routes.
 * Returns `{ kind: 'not_found' }` for unknown slugs under those prefixes
 * so Express sends a genuine HTTP 404 (never soft-404!).
 * Returns `null` for routes outside `/polytechnic/*` and `/department/*`.
 */
export function parseProgrammaticRoute(
  rawPathname: string,
): ParsedProgrammaticRoute | null {
  const clean = (rawPathname || '/')
    .split('?')[0]
    .split('#')[0]
    .trim()
    .toLowerCase()
    .replace(/\/+$/, '');

  if (clean === '/polytechnic' || clean.startsWith('/polytechnic/')) {
    const rest = clean.slice('/polytechnic'.length).replace(/^\/+/, '');
    if (!rest || rest.includes('/')) {
      return { kind: 'not_found', requestedPath: clean || '/polytechnic' };
    }
    const page = getPolytechnicSeoPageBySlug(rest);
    if (!page) {
      return { kind: 'not_found', requestedPath: clean };
    }
    return { kind: 'polytechnic', page };
  }

  if (clean === '/department' || clean.startsWith('/department/')) {
    const rest = clean.slice('/department'.length).replace(/^\/+/, '');
    if (!rest || rest.includes('/')) {
      return { kind: 'not_found', requestedPath: clean || '/department' };
    }
    const page = getDepartmentSeoPageBySlug(rest);
    if (!page) {
      return { kind: 'not_found', requestedPath: clean };
    }
    return { kind: 'department', page };
  }

  return null;
}
