/**
 * Canonical Technical SEO Route Registry, Programmatic SEO Meta/JSON-LD Resolver,
 * Zero-Wait Crawlable SSR Fallback Injector, and Dynamic `/sitemap.xml` Generator
 * for Polytechnic Strangers.
 *
 * Pure, zero-DOM, Node ESM-safe module shared between Express (`server.ts`)
 * and React (`App.tsx`, `BtebToolkitScreen.tsx`, `PolytechnicLandingScreen.tsx`,
 * `DepartmentLandingScreen.tsx`, `AdminDashboard.tsx`).
 */

import {
  BTEB_GUIDES,
  parseGuidesRoute,
  type BtebGuideArticle,
} from './btebGuides.ts';
import {
  DEPARTMENT_SEO_PAGES,
  POLYTECHNIC_SEO_PAGES,
  parseProgrammaticRoute,
  type DepartmentSeoPage,
  type PolytechnicSeoPage,
} from './programmaticSeo.ts';

export const DEFAULT_SITE_ORIGIN = 'https://polytechnicstrangers.bd';

export type ToolkitRouteTabId =
  | 'results'
  | 'latest-results'
  | 'point-results'
  | 'rescue'
  | 'institutes'
  | 'gpa'
  | 'cgpa'
  | 'booklist'
  | 'notices'
  | 'fee'
  | 'calculators'
  | 'flex'
  | 'fun';

export interface SeoFaqItem {
  question: string;
  answer: string;
}

export interface SeoBreadcrumbItem {
  name: string;
  path: string;
}

export interface SeoRouteDefinition {
  path: string;
  toolkitTab?: ToolkitRouteTabId;
  title: string;
  description: string;
  keywords: string;
  ogTitle: string;
  ogDescription: string;
  priority: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  appCategory: 'SocialNetworkingApplication' | 'EducationalApplication';
  faqs: readonly SeoFaqItem[];
  headingEn?: string;
  headingBn?: string;
  overviewBn?: string;
}

export const DEDICATED_TOOLKIT_ROUTE_PATHS: Readonly<
  Record<
    | '/bteb-result'
    | '/latest-results'
    | '/point-results'
    | '/institute-results'
    | '/gpa-calculator'
    | '/cgpa-calculator'
    | '/bteb-booklist'
    | '/exam-routine'
    | '/form-fillup-fee',
    ToolkitRouteTabId
  >
> = {
  '/bteb-result': 'results',
  '/latest-results': 'latest-results',
  '/point-results': 'point-results',
  '/institute-results': 'institutes',
  '/gpa-calculator': 'gpa',
  '/cgpa-calculator': 'cgpa',
  '/bteb-booklist': 'booklist',
  '/exam-routine': 'notices',
  '/form-fillup-fee': 'fee',
} as const;

export const TOOLKIT_TAB_TO_SEO_PATH: Readonly<Record<ToolkitRouteTabId, string>> = {
  results: '/bteb-result',
  'latest-results': '/latest-results',
  'point-results': '/point-results',
  rescue: '/toolkit',
  institutes: '/institute-results',
  gpa: '/gpa-calculator',
  cgpa: '/cgpa-calculator',
  booklist: '/bteb-booklist',
  notices: '/exam-routine',
  fee: '/form-fillup-fee',
  calculators: '/toolkit',
  flex: '/toolkit',
  fun: '/toolkit',
} as const;

export const SEO_ROUTES: readonly SeoRouteDefinition[] = [
  {
    path: '/',
    title:
      'Polytechnic Strangers — Anonymous Campus Chat, BTEB Result Finder & Academic Super-Hub',
    description:
      'Anonymous 1-on-1 chat & 4-seat Tong Adda for 127+ Polytechnic Institutes in Bangladesh, plus BTEB Result Finder, Institute Analytics, CGPA Calculator & Booklist.',
    keywords:
      'Polytechnic Strangers Bangladesh, BTEB Result Finder, Institute Result Analytics, BTEB CGPA Calculator, Probidhan 2022 Booklist, Exam Routine, Form Fill-up Fee, Anonymous Campus Chat BD',
    ogTitle: 'Polytechnic Strangers — Campus Chat & BTEB Academic Super-Hub',
    ogDescription:
      'Instant anonymous Polytechnic chat plus Auto-Detect BTEB Result Finder, Institute Pass Rate Analytics, Probidhan 2022 Booklist, CGPA Simulator & Exam Routine Builder.',
    priority: '1.0',
    changefreq: 'daily',
    appCategory: 'SocialNetworkingApplication',
    headingEn: 'Polytechnic Strangers — Bangladesh Polytechnic Network & BTEB Super-Hub',
    headingBn: 'পলিটেকনিক স্ট্রেঞ্জার্স — অ্যানোনিমাস ক্যাম্পাস চ্যাট ও বিটিইবি একাডেমিক সুপার-হাব',
    overviewBn:
      'বাংলাদেশের ১২৭+ সরকারি ও বেসরকারি পলিটেকনিক শিক্ষার্থীর জন্য সম্পূর্ণ ফ্রি, সাইনআপ-মুক্ত এনক্রিপ্টেড চ্যাট, টং আড্ডা এবং বিটিইবি রেজাল্ট, সিজিপিএ ও বুকলিস্ট হাব।',
    faqs: [
      {
        question: 'Is Polytechnic Strangers free and anonymous for Bangladesh Polytechnic students?',
        answer:
          'Yes. Polytechnic Strangers requires zero signup, phone numbers, or email. 1-on-1 chats use browser-native ECDH P-256 + AES-256-GCM encryption and all BTEB academic tools are 100% free.',
      },
      {
        question: 'Which Bangladesh Polytechnic Institutes are supported?',
        answer:
          'All 50+ Government Polytechnics and 75+ BTEB-affiliated Private Polytechnics across all 8 divisions of Bangladesh (Dhaka, Chattogram, Rajshahi, Khulna, Sylhet, Barishal, Rangpur, and Mymensingh) are supported.',
      },
    ],
  },
  {
    path: '/toolkit',
    toolkitTab: 'results',
    title:
      'BTEB Student Academic Super-Hub — Result Finder, CGPA, Booklist, Routine & Fee | Polytechnic Strangers',
    description:
      'All-in-one BTEB Diploma in Engineering Academic Hub: <10ms Auto-Detect Roll Result Finder, Institute Analytics, Probidhan 2022/2016 CGPA Simulator, Booklist, Pass Rescue & Form Fill-up Fee.',
    keywords:
      'BTEB Toolkit Bangladesh, BTEB Result Zone alternative, Diploma in Engineering tools, BTEB CGPA, Probidhan 2022 booklist, BTEB exam routine, BTEB form fillup fee',
    ogTitle: 'BTEB Academic Super-Hub — Faster Result Finder, CGPA & Booklist',
    ogDescription:
      'Check BTEB Diploma results in <10ms, browse institute pass rates, decode referred subject codes, build custom exam routines, and calculate Probidhan 2022 CGPA.',
    priority: '0.95',
    changefreq: 'daily',
    appCategory: 'EducationalApplication',
    headingEn: 'BTEB Student Academic Super-Hub',
    headingBn: 'বিটিইবি স্টুডেন্ট একাডেমিক সুপার-হাব',
    overviewBn:
      'এক জায়গায় বিটিইবি রোল রেজাল্ট ফাইন্ডার, পাস রেসকিউ SM-2 ফ্ল্যাশকার্ড, ইনস্টিটিউট অ্যানালিটিক্স, প্রবিধান ২০২২ সিজিপিএ ক্যালকুলেটর ও বুকলিস্ট।',
    faqs: [
      {
        question: 'Does the BTEB Toolkit work offline on mobile data?',
        answer:
          'Yes. The Probidhan 2022/2016 CGPA Calculator, Booklist, Pass Rescue SM-2 Flashcards, Custom Exam Routine Builder, and Form Fill-up Fee Estimator work offline on your device and save drafts locally in IndexedDB.',
      },
      {
        question: 'How fast is the BTEB Result Finder compared to official PDF downloads?',
        answer:
          'Instead of downloading 50MB PDF files, our O(1) roll index returns your individual or 10-friend squad result in under 10 milliseconds with automatic referred subject name decoding.',
      },
    ],
  },
  {
    path: '/bteb-result',
    toolkitTab: 'results',
    title:
      'BTEB Result Finder 2026 — Instant Auto-Detect Roll & Squad Result Check | Polytechnic Strangers',
    description:
      'Check Diploma in Engineering BTEB Results in <10ms by 6-digit roll number. Auto-Detect across all published sheets, 10-Friend Squad Check, and instant Referred Subject Code decoder.',
    keywords:
      'BTEB Result 2026, BTEB Diploma Result by Roll, Polytechnic Result BD, BTEB Referred Subject Code, BTEB Result Finder, Probidhan 2022 Result, বিটিইবি রেজাল্ট',
    ogTitle: 'BTEB Result Finder — Instant Auto-Detect Roll & 10-Friend Squad Check',
    ogDescription:
      'Type your 6-digit BTEB roll to auto-detect results across all published semesters in <10ms, check up to 10 friends at once, and export a 9:16 Result Card PNG.',
    priority: '0.95',
    changefreq: 'daily',
    appCategory: 'EducationalApplication',
    headingEn: 'BTEB Result Finder 2026 (Auto-Detect Roll & 10-Friend Squad)',
    headingBn: 'বিটিইবি রেজাল্ট ফাইন্ডার ২০২৬ — দ্রুত রোল ও স্কোয়াড রেজাল্ট চেক',
    faqs: [
      {
        question: 'How do I check my BTEB Diploma in Engineering result by roll number?',
        answer:
          'Enter your 6-digit BTEB roll number (English or Bangla digits) with Auto-Find Across All Sheets enabled. The finder searches every published semester sheet in under 10ms and displays your GPA or decoded referred subjects.',
      },
      {
        question: 'Can I check multiple friends BTEB results at the same time?',
        answer:
          'Yes. Switch to Squad Check mode and paste up to 10 comma- or space-separated 6-digit roll numbers to view everyone’s pass/referred status and GPA in a single clean table.',
      },
      {
        question: 'What do (T) and (P) mean next to a referred subject code?',
        answer:
          '(T) means Theory exam referred and (P) means Practical exam referred. Our finder automatically maps Probidhan 2022 subject codes (like 25911) to their full subject name.',
      },
    ],
  },
  {
    path: '/institute-results',
    toolkitTab: 'institutes',
    title:
      'BTEB Institute-Wise Result Browser & National Pass Rate Analytics | Polytechnic Strangers',
    description:
      'Browse BTEB Diploma results by Polytechnic Institute code or name. View national pass vs. referred analytics, per-institute pass rate %, paginated roll lists, and export 9:16 summary PNGs.',
    keywords:
      'BTEB Institute Wise Result, Polytechnic Institute Pass Rate Bangladesh, Dhaka Polytechnic Result, BTEB Sheet Analytics, 50116 Result, পলিটেকনিক ইনস্টিটিউট রেজাল্ট',
    ogTitle: 'BTEB Institute-Wise Result Browser & National Pass Rate Analytics',
    ogDescription:
      'Filter 397+ Bangladesh Polytechnic Institutes by code or name, compare pass vs. referred stats, search institute roll tables, and share a 9:16 Institute Summary Card.',
    priority: '0.90',
    changefreq: 'daily',
    appCategory: 'EducationalApplication',
    headingEn: 'BTEB Institute-Wise Result Browser & Pass Rate Analytics',
    headingBn: 'পলিটেকনিক ইনস্টিটিউট-ভিত্তিক বিটিইবি রেজাল্ট ও পাশের হার',
    faqs: [
      {
        question: 'How can I see my Polytechnic Institute pass rate for a BTEB result sheet?',
        answer:
          'Select a published BTEB semester sheet, then search by your 5-digit institute code (e.g., 50116) or institute name. You will immediately see Total Students, Passed, Referred, Pass Rate %, and a searchable roll list.',
      },
      {
        question: 'Does the Institute Result Browser store any personal student information?',
        answer:
          'No. Only public anonymized roll numbers, GPA/referred codes, and institute aggregate totals parsed from published BTEB result sheets are displayed with zero personal names or phone numbers.',
      },
      {
        question: 'Can I share my institute pass rate summary on Facebook or Messenger?',
        answer:
          'Yes. Tap Export Institute Summary PNG to generate a crisp 9:16 dark-blueprint graphic showing your institute’s pass count, referred count, and pass percentage.',
      },
    ],
  },
  {
    path: '/point-results',
    toolkitTab: 'point-results',
    title:
      'BTEB Point Results & GPA Merit Distribution Explorer (4.00, 3.75+, 3.50+) | Polytechnic Strangers',
    description:
      'Explore BTEB Diploma GPA merit tiers (4.00 Perfect A+, 3.75–3.99 A, 3.50–3.74 A-, 3.00–3.49 B) nationally or by Polytechnic institute with live distribution charts and paginated merit roll lists.',
    keywords:
      'BTEB Point Result, BTEB GPA 4.00 List, Polytechnic Merit Distribution, BTEB Result Point Finder Bangladesh, বিটিইবি পয়েন্ট রেজাল্ট',
    ogTitle: 'BTEB Point Results & GPA Merit Distribution Explorer',
    ogDescription:
      'Filter any published BTEB Diploma sheet by GPA point tier (4.00 Perfect to <3.00) nationally or by Polytechnic campus with instant zero-PII merit tables.',
    priority: '0.92',
    changefreq: 'daily',
    appCategory: 'EducationalApplication',
    headingEn: 'BTEB Point Results & GPA Merit Distribution',
    headingBn: 'বিটিইবি পয়েন্ট রেজাল্ট ও জিপিএ মেরিট ডিস্ট্রিবিউশন',
    overviewBn:
      'যেকোনো প্রকাশিত বিটিইবি রেজাল্ট শিটে জাতীয় বা নির্দিষ্ট পলিটেকনিক অনুযায়ী ৪.০০ পারফেক্ট থেকে শুরু করে সব জিপিএ গ্রেড টিয়ারের পরিসংখ্যান ও রোল তালিকা দেখুন।',
    faqs: [
      {
        question: 'How does BTEB Point Results filter GPA tiers?',
        answer:
          'Select any published semester sheet (nationally or by Polytechnic institute) and filter rolls across 5 tiers: 4.00 Perfect, 3.75–3.99, 3.50–3.74, 3.00–3.49, and below 3.00.',
      },
      {
        question: 'Are Point Result tables sorted by merit GPA?',
        answer:
          'Yes. Matching passed rolls are ordered by highest GPA first (then roll ascending) in fast paginated views capped at 100 rolls per page.',
      },
    ],
  },
  {
    path: '/guides',
    title:
      'BTEB Polytechnic Student Guides Hub — Probidhan 2022, Referred Rules & DUET Prep | Polytechnic Strangers',
    description:
      'Authoritative bilingual (English & বাংলা) BTEB Diploma guides covering Probidhan 2022/2016 CGPA weights, Referred (T)/(P) retake rules, TC/TF/PC/PF 40% pass marks, DUET admission & form fill-up checklists.',
    keywords:
      'BTEB Student Guides, Probidhan 2022 CGPA Rules, BTEB Referred Rules, TC TF PC PF Pass Marks, DUET Admission Guide Polytechnic, বিটিইবি গাইড বাংলা',
    ogTitle: 'BTEB Polytechnic Student Guides Hub (EN / বাংলা)',
    ogDescription:
      'Read clear, accurate bilingual guides on BTEB CGPA formulas, Referred subject rules, 40% pass-mark breakdowns, DUET admission, and board exam form fill-up.',
    priority: '0.90',
    changefreq: 'weekly',
    appCategory: 'EducationalApplication',
    headingEn: 'BTEB Student Guides Hub (English & বাংলা)',
    headingBn: 'বিটিইবি পলিটেকনিক শিক্ষার্থী গাইড হাব',
    overviewBn:
      'প্রবিধান ২০২২ সিজিপিএ সূত্র, রেফার্ড সাবজেক্ট নিয়ম, TC/TF/PC/PF ৪০% পাস মার্ক, ডুয়েট ভর্তি প্রস্তুতি ও বোর্ড ফর্ম ফিলাপের নির্ভরযোগ্য বাংলা-ইংরেজি গাইড।',
    faqs: [
      {
        question: 'What topics are covered in the BTEB Student Guides Hub?',
        answer:
          'Our bilingual guides explain Probidhan 2022/2016 CGPA weights, Referred (T)/(P) retake policies, TC/TF/PC/PF 40% pass rules, DUET admission preparation, and board exam form fill-up checklists.',
      },
    ],
  },
  {
    path: '/cgpa-calculator',
    toolkitTab: 'cgpa',
    title:
      'BTEB CGPA Calculator (Probidhan 2022 & 2016) + Target CGPA Simulator | Polytechnic Strangers',
    description:
      'Official weighted BTEB Diploma in Engineering CGPA Calculator for Probidhan 2022 (5/5/10/10/20/20/20/10%) and Probidhan 2016. Includes Target CGPA Goal Simulator & 4:5 PNG Card.',
    keywords:
      'BTEB CGPA Calculator, Probidhan 2022 CGPA Weightage, Probidhan 2016 CGPA Calculator, Diploma CGPA Calculator BD, Target CGPA Simulator, বিটিইবি সিজিপিএ ক্যালকুলেটর',
    ogTitle: 'BTEB Weighted CGPA Calculator (Probidhan 2022 & 2016) + Goal Simulator',
    ogDescription:
      'Calculate your exact BTEB cumulative CGPA using official 8-semester weights, simulate what GPA you need in remaining semesters, and download a 4:5 CGPA Report Card.',
    priority: '0.95',
    changefreq: 'weekly',
    appCategory: 'EducationalApplication',
    headingEn: 'BTEB CGPA Calculator (Probidhan 2022 & 2016)',
    headingBn: 'বিটিইবি সিজিপিএ ক্যালকুলেটর (প্রবিধান ২০২২ ও ২০১৬)',
    faqs: [
      {
        question: 'What is the official BTEB Probidhan 2022 semester weightage?',
        answer:
          'Under BTEB Probidhan 2022, semester weights are: 1st 5%, 2nd 5%, 3rd 10%, 4th 10%, 5th 20%, 6th 20%, 7th 20%, and 8th 10% (total 100%).',
      },
      {
        question: 'How is Probidhan 2016 CGPA weightage different from Probidhan 2022?',
        answer:
          'Probidhan 2016 uses: 1st 5%, 2nd 5%, 3rd 5%, 4th 10%, 5th 15%, 6th 20%, 7th 25%, and 8th 15%. You can toggle between 2022 and 2016 with one tap.',
      },
      {
        question: 'How does the Target CGPA Simulator work?',
        answer:
          'Enter your completed semester GPAs and your dream final CGPA (e.g., 3.75 for DUET). The simulator computes the exact average GPA needed across your remaining semester weightage.',
      },
    ],
  },
  {
    path: '/gpa-calculator',
    toolkitTab: 'gpa',
    title:
      'BTEB Subject-Wise Semester GPA Calculator (Official 4.00 Scale) | Polytechnic Strangers',
    description:
      'Calculate exact credit-weighted BTEB Diploma Semester GPA using official 4.00 grading scale (80–100 A+ 4.00 to <40 F 0.00). Auto-fill Probidhan 2022 subjects, detect referred subjects, and export a 9:16 PNG card.',
    keywords:
      'BTEB GPA Calculator, Polytechnic Semester GPA Calculator, BTEB 4.00 Grading Scale, Subject Wise GPA Calculator BD, Diploma GPA Marks to Grade, পলিটেকনিক জিপিএ ক্যালকুলেটর',
    ogTitle: 'BTEB Subject-Wise Semester GPA Calculator — Official 4.00 Scale',
    ogDescription:
      'Enter subject Marks (%) or Letter Grades with 1–4 credits, auto-fill your Probidhan 2022 semester booklist, send directly to the CGPA Calculator, or export a 9:16 prediction card.',
    priority: '0.95',
    changefreq: 'weekly',
    appCategory: 'EducationalApplication',
    headingEn: 'BTEB Subject-Wise Semester GPA Calculator (4.00 Scale)',
    headingBn: 'বিটিইবি বিষয়ভিত্তিক সেমিস্টার জিপিএ ক্যালকুলেটর (৪.০০ স্কেল)',
    overviewBn:
      'অফিসিয়াল বিটিইবি ৪.০০ গ্রেডিং স্কেলে প্রতিটি বিষয়ের নম্বর (%) বা লেটার গ্রেড ও ক্রেডিট দিয়ে নিখুঁত সেমিস্টার জিপিএ হিসাব করো, বুকলিস্ট অটো-ফিল করো এবং এক ক্লিকে সিজিপিএ ক্যালকুলেটরে পাঠাও।',
    faqs: [
      {
        question: 'What is the official BTEB 4.00 grading scale for Diploma Engineering?',
        answer:
          'BTEB uses: 80–100% = A+ (4.00), 75–79% = A (3.75), 70–74% = A- (3.50), 65–69% = B+ (3.25), 60–64% = B (3.00), 55–59% = B- (2.75), 50–54% = C+ (2.50), 45–49% = C (2.25), 40–44% = D (2.00), and below 40% = F (0.00 Referred).',
      },
      {
        question: 'How is credit-weighted BTEB Semester GPA calculated?',
        answer:
          'Multiply each subject’s Grade Point (GP) by its credit hours (1–4), sum those weighted points across all subjects, and divide by the total credits: GPA = Σ(GP × Credit) / ΣCredit.',
      },
      {
        question: 'What happens if I score below 40% in one subject?',
        answer:
          'Scoring below 40% in any subject gives an F (0.00) grade and flags your semester status as Referred until that subject is cleared in the board exam.',
      },
    ],
  },
  {
    path: '/latest-results',
    toolkitTab: 'latest-results',
    title:
      'Latest Published BTEB Results Feed 2026 (Regular, Irregular & Re-Result) | Polytechnic Strangers',
    description:
      'Live newest-first feed of all published BTEB Diploma results across Regular, Irregular, Re-Result, and Scrutiny sheets with total students, pass rate percentages, and 1-tap Roll, Institute & Merit links.',
    keywords:
      'Latest BTEB Result 2026, BTEB Result Published Today, Diploma Engineering Latest Result, BTEB Regular Irregular Result Feed, বিটিইবি সর্বশেষ রেজাল্ট ২০২৬',
    ogTitle: 'Latest Published BTEB Results Feed — Live Pass Rates & 1-Tap Roll Check',
    ogDescription:
      'Track every newly published BTEB Diploma sheet sorted newest-first with curriculum, semester, regulation, Regular/Irregular badge, pass rate %, and instant roll lookup.',
    priority: '0.95',
    changefreq: 'daily',
    appCategory: 'EducationalApplication',
    headingEn: 'Latest Published BTEB Results Feed',
    headingBn: 'সর্বশেষ প্রকাশিত বিটিইবি রেজাল্ট ফিড',
    overviewBn:
      'বাংলাদেশ কারিগরি শিক্ষা বোর্ডের (BTEB) সর্বশেষ প্রকাশিত রেগুলার, ইরেগুলার ও রি-রেজাল্ট শিট, পাসের হার এবং এক-ট্যাপে রোল, ইনস্টিটিউট ও মেরিট যাচাইয়ের সম্পূর্ণ ফিড।',
    faqs: [
      {
        question: 'How are BTEB Diploma results officially published?',
        answer:
          'The Bangladesh Technical Education Board (bteb.gov.bd) publishes official semester-wise and curriculum-wise PDF result sheets containing 6-digit rolls, semester GPAs, and referred subject codes.',
      },
      {
        question: 'What is the difference between Regular, Irregular, Re-Result, and Scrutiny sheets?',
        answer:
          'Regular sheets cover on-track semester examinees, Irregular sheets cover students sitting pending referred exams, Re-Result sheets include supplementary updates, and Scrutiny sheets list board re-check outcomes.',
      },
      {
        question: 'Does the Latest Results Feed expose any student personal data?',
        answer:
          'No. The feed displays only anonymized aggregate metadata such as sheet title, semester, regulation, published date, total student count, and overall pass rate percentage.',
      },
    ],
  },
  {
    path: '/bteb-booklist',
    toolkitTab: 'booklist',
    title:
      'BTEB Probidhan 2022 Booklist & Subject Code Directory (All 8 Departments) | Polytechnic Strangers',
    description:
      'Complete searchable BTEB Probidhan 2022 Booklist & 5-digit Subject Codes for CST, Civil, EEE, Mechanical, Electronics, Power, RAC, and Architecture across 1st–8th semesters.',
    keywords:
      'BTEB Booklist 2022, Probidhan 2022 Subject Code, CST Booklist Polytechnic, Civil EEE Mechanical Booklist BTEB, 25911 Subject Name, পলিটেকনিক বুকলিস্ট ২০২২',
    ogTitle: 'BTEB Probidhan 2022 Booklist & Subject Code Directory (8 Departments)',
    ogDescription:
      'Instantly filter Probidhan 2022 books by Department, Semester (1st–8th), or 5-digit subject code with Theory/Practical badges and credit hours.',
    priority: '0.90',
    changefreq: 'weekly',
    appCategory: 'EducationalApplication',
    headingEn: 'BTEB Probidhan 2022 Booklist & Subject Codes',
    headingBn: 'প্রবিধান ২০২২ পলিটেকনিক বুকলিস্ট ও বিষয় কোড',
    faqs: [
      {
        question: 'Which departments are included in the Probidhan 2022 Booklist?',
        answer:
          'All 8 core Diploma-in-Engineering technologies: CST (Computer), Civil, EEE (Electrical), Mechanical, Electronics, Power, RAC (Refrigeration & Air Conditioning), and Architecture.',
      },
      {
        question: 'Can I search by a 5-digit BTEB subject code from my referred result?',
        answer:
          'Yes. Type any 5-digit subject code like 25911, 28542, or 26431 in the search box to instantly see its English & Bangla title, credit hours, and Theory/Practical classification.',
      },
    ],
  },
  {
    path: '/exam-routine',
    toolkitTab: 'notices',
    title:
      'BTEB Exam Routine 2026, Live Countdowns & Custom Routine Builder | Polytechnic Strangers',
    description:
      'Track upcoming BTEB Diploma Exam dates with live countdowns, read verified bteb.gov.bd notices, and build your personal Custom Exam Routine Card PNG (9:16) saved offline.',
    keywords:
      'BTEB Exam Routine 2026, Diploma Exam Routine Bangladesh, Custom Exam Routine Builder, BTEB Notice Board, Polytechnic Exam Countdown, বিটিইবি পরীক্ষার রুটিন',
    ogTitle: 'BTEB Exam Routine, Verified Notices & Custom Routine Card Builder',
    ogDescription:
      'Auto-fill your department subjects or referred codes, set exam dates & morning/afternoon shifts, save offline, and export a 9:16 Custom Exam Routine Card PNG.',
    priority: '0.90',
    changefreq: 'daily',
    appCategory: 'EducationalApplication',
    headingEn: 'BTEB Exam Routine 2026 & Custom Routine Builder',
    headingBn: 'বিটিইবি পরীক্ষার রুটিন ২০২৬ ও কাস্টম রুটিন বিল্ডার',
    faqs: [
      {
        question: 'How do I create my own personalized BTEB Exam Routine?',
        answer:
          'Open Customize My Exam Routine, pick your Department & Semester to auto-load Probidhan 2022 subjects (or add only your referred subjects), set each exam date and shift (10:00 AM or 2:00 PM), and export a 9:16 PNG card.',
      },
      {
        question: 'Is my custom exam routine saved if I close the browser?',
        answer:
          'Yes. Your custom exam routine is saved automatically on your device using IndexedDB (with localStorage fallback), so it stays ready offline anytime without an account.',
      },
    ],
  },
  {
    path: '/form-fillup-fee',
    toolkitTab: 'fee',
    title:
      'BTEB Form Fill-up Fee Calculator 2026 (Regular & Referred Estimator) | Polytechnic Strangers',
    description:
      'Transparent BTEB Diploma Form Fill-up Fee Estimator for Regular and Irregular/Referred students (1–8 referred subjects), semester tiers, center fees, and late fees in BDT.',
    keywords:
      'BTEB Form Fillup Fee 2026, Polytechnic Form Fill-up Fee Calculator, BTEB Referred Subject Fee, Diploma Board Exam Fee BD, ফর্ম ফিলাপ ফি ক্যালকুলেটর',
    ogTitle: 'BTEB Form Fill-up Fee Calculator — Regular & Referred Breakdown (BDT)',
    ogDescription:
      'Estimate your BTEB semester board exam form fill-up fee with Regular vs. Referred subject breakdown, center charges, and optional late fee in Bangladeshi Taka.',
    priority: '0.85',
    changefreq: 'weekly',
    appCategory: 'EducationalApplication',
    headingEn: 'BTEB Form Fill-up Fee Calculator 2026',
    headingBn: 'বিটিইবি ফর্ম ফিলাপ ফি ক্যালকুলেটর ২০২৬',
    faqs: [
      {
        question: 'How is the BTEB Irregular / Referred Form Fill-up Fee calculated?',
        answer:
          'Referred students typically pay a per-subject examination fee (multiplied by the number of referred subjects, 1–8) plus applicable center/practical charges and any late fee after the regular deadline.',
      },
      {
        question: 'Are the calculated fees official BTEB invoices?',
        answer:
          'No. The calculator provides a transparent student estimate based on standard BTEB Diploma fee structures. Always confirm the final payable amount from your institute notice board and official bteb.gov.bd form fill-up circular.',
      },
    ],
  },
  {
    path: '/about',
    title: 'About Polytechnic Strangers — Privacy-First Bangladesh Polytechnic Network',
    description:
      'Learn how Polytechnic Strangers connects 127+ Government and Private Polytechnic Institutes in Bangladesh with zero-signup encrypted chat and free BTEB academic tools.',
    keywords:
      'About Polytechnic Strangers, Bangladesh Polytechnic Community, BTEB Student Network, Privacy First Chat BD',
    ogTitle: 'About Polytechnic Strangers — Bangladesh Polytechnic Community',
    ogDescription:
      'Free, privacy-first anonymous campus adda, 4-seat Tong tables, and BTEB Academic Super-Hub for Diploma-in-Engineering students across Bangladesh.',
    priority: '0.50',
    changefreq: 'monthly',
    appCategory: 'SocialNetworkingApplication',
    headingEn: 'About Polytechnic Strangers Bangladesh',
    faqs: [],
  },
  {
    path: '/privacy',
    title: 'Privacy Policy — Zero-History E2E Architecture | Polytechnic Strangers',
    description:
      'Polytechnic Strangers Privacy Policy: zero accounts, zero server-stored chat history, browser-native ECDH P-256 + AES-256-GCM encryption, and local-only storage.',
    keywords: 'Polytechnic Strangers Privacy Policy, Zero History Chat, E2E Encrypted Campus Chat',
    ogTitle: 'Privacy Policy — Polytechnic Strangers',
    ogDescription:
      'Read our zero-history privacy commitment, local browser vault policy, anti-abuse safeguards, and Google AdSense cookie disclosure.',
    priority: '0.50',
    changefreq: 'monthly',
    appCategory: 'SocialNetworkingApplication',
    headingEn: 'Privacy Policy — Zero-History Architecture',
    faqs: [],
  },
  {
    path: '/terms',
    title: 'Terms of Service & Campus Community Guidelines | Polytechnic Strangers',
    description:
      'Terms of Service, 18+ eligibility, respectful campus conduct across Govt and Private Polytechnics, progressive anti-abuse enforcement, and BTEB toolkit disclaimer.',
    keywords: 'Polytechnic Strangers Terms of Service, Campus Community Rules, BTEB Disclaimer',
    ogTitle: 'Terms of Service — Polytechnic Strangers',
    ogDescription:
      'Community standards, safety enforcement policies, and educational utility disclaimers for Polytechnic Strangers.',
    priority: '0.50',
    changefreq: 'monthly',
    appCategory: 'SocialNetworkingApplication',
    headingEn: 'Terms of Service & Campus Guidelines',
    faqs: [],
  },
  {
    path: '/contact',
    title: 'Contact Support, Safety Escalation & Campus Sponsorships | Polytechnic Strangers',
    description:
      'Contact Polytechnic Strangers for campus directory additions, safety & abuse reports, BTEB toolkit feedback, or ethical Bangladesh EdTech sponsorships.',
    keywords: 'Contact Polytechnic Strangers, Safety Report, Bangladesh EdTech Sponsor',
    ogTitle: 'Contact Us — Polytechnic Strangers',
    ogDescription:
      'Reach our Dhaka support desk for campus directory updates, urgent safety escalation, or student sponsorship inquiries.',
    priority: '0.50',
    changefreq: 'monthly',
    appCategory: 'SocialNetworkingApplication',
    headingEn: 'Contact Polytechnic Strangers Support',
    faqs: [],
  },
] as const;

const SEO_ROUTE_BY_PATH = new Map<string, SeoRouteDefinition>(
  SEO_ROUTES.map((route) => [route.path, route]),
);

const NOT_FOUND_ROUTE_DEF: SeoRouteDefinition = {
  path: '/404',
  title: 'Page Not Found (404) | Polytechnic Strangers',
  description:
    'The requested Bangladesh Polytechnic or BTEB page could not be found. Browse all 127+ Polytechnic Institutes, BTEB Result Finder, CGPA Calculator, and Probidhan 2022 Booklist.',
  keywords: '404, Polytechnic Strangers, BTEB Result Finder',
  ogTitle: 'Page Not Found — Polytechnic Strangers',
  ogDescription:
    'Return to Polytechnic Strangers home or open the BTEB Student Academic Super-Hub.',
  priority: '0.0',
  changefreq: 'monthly',
  appCategory: 'EducationalApplication',
  headingEn: '404 — Page Not Found',
  headingBn: '৪০৪ — পেজটি পাওয়া যায়নি',
  faqs: [],
};

export function normalizeRoutePath(rawPathname: string): string {
  const withoutQuery = (rawPathname || '/').split('?')[0].split('#')[0];
  const trimmed = withoutQuery.trim().toLowerCase().replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

export function isDedicatedToolkitPath(rawPathname: string): boolean {
  const path = normalizeRoutePath(rawPathname);
  return Object.prototype.hasOwnProperty.call(DEDICATED_TOOLKIT_ROUTE_PATHS, path);
}

export function resolveToolkitTabFromPath(rawPathname: string): ToolkitRouteTabId | null {
  const path = normalizeRoutePath(rawPathname);
  if (Object.prototype.hasOwnProperty.call(DEDICATED_TOOLKIT_ROUTE_PATHS, path)) {
    return DEDICATED_TOOLKIT_ROUTE_PATHS[
      path as keyof typeof DEDICATED_TOOLKIT_ROUTE_PATHS
    ];
  }
  if (path === '/cgpa') return 'cgpa';
  return null;
}

export function getSeoPathForToolkitTab(tab: ToolkitRouteTabId): string {
  return TOOLKIT_TAB_TO_SEO_PATH[tab] ?? '/toolkit';
}

export function isKnownAppRoute(rawPathname: string): boolean {
  const normalized = normalizeRoutePath(rawPathname);
  if (
    SEO_ROUTE_BY_PATH.has(normalized) ||
    normalized === '/cgpa' ||
    normalized === '/admin'
  ) {
    return true;
  }
  const guidesRoute = parseGuidesRoute(normalized);
  if (guidesRoute) {
    return guidesRoute.kind === 'hub' || guidesRoute.kind === 'article';
  }
  const prog = parseProgrammaticRoute(normalized);
  if (prog) {
    return prog.kind === 'polytechnic' || prog.kind === 'department';
  }
  return false;
}

export function normalizeSiteOrigin(rawOrigin?: string): string {
  const candidate = (rawOrigin ?? '').trim();
  if (!candidate) return DEFAULT_SITE_ORIGIN;
  try {
    const parsed = new URL(candidate);
    if (
      parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'))
    ) {
      return `${parsed.protocol}//${parsed.host}`;
    }
  } catch {
    // Fallback cleanly to canonical production domain
  }
  return DEFAULT_SITE_ORIGIN;
}

export function escapeHtmlText(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Safely serializes a JSON-LD object for embedding inside `<script type="application/ld+json">`,
 * neutralizing `<`, `>`, `&`, U+2028, and U+2029 so `</script>` breakout is impossible.
 */
export function serializeSafeJsonLd(payload: unknown): string {
  return JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export interface ResolvedSeoMeta {
  route: SeoRouteDefinition;
  canonicalUrl: string;
  httpStatus: 200 | 404;
  robotsContent: string;
  breadcrumbs: readonly SeoBreadcrumbItem[];
  jsonLdObject: Record<string, unknown>;
  fallbackLinks: readonly { label: string; href: string }[];
}

function buildBreadcrumbListNode(
  breadcrumbs: readonly SeoBreadcrumbItem[],
  origin: string,
): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((crumb, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: crumb.name,
      item: crumb.path === '/' ? `${origin}/` : `${origin}${crumb.path}`,
    })),
  };
}

function buildPolytechnicRouteDef(page: PolytechnicSeoPage): SeoRouteDefinition {
  const sectorWord = page.type === 'govt' ? 'Government' : 'Private';
  const codeTag = page.btebCode ? ` (${page.btebCode})` : '';
  const codeDesc = page.btebCode ? ` · BTEB Code ${page.btebCode}` : '';
  const codeKeywords = page.btebCode
    ? `, ${page.btebCode}, ${page.btebCode} result, ${page.btebCode} polytechnic result, BTEB code ${page.btebCode}`
    : '';
  return {
    path: page.path,
    title: `${page.name}${codeTag} — BTEB Results, Campus Chat & CGPA | Polytechnic Strangers`,
    description: `${page.name} (${page.division}, ${sectorWord} Polytechnic${codeDesc}): check BTEB Diploma results & pass rate, connect with campus peers anonymously, calculate Probidhan 2022 CGPA & browse booklists.`,
    keywords: `${page.name}, ${page.name} BTEB Result${codeKeywords}, ${page.division} Polytechnic, Bangladesh Polytechnic Chat, BTEB Probidhan 2022, ${page.typeLabelBn}`,
    ogTitle: `${page.name}${codeTag} — BTEB Results & Anonymous Campus Hub`,
    ogDescription: `Browse ${page.name}${codeTag} BTEB institute pass rates, chat anonymously with campus peers, and use Probidhan 2022 CGPA & Booklist tools.`,
    priority: '0.80',
    changefreq: 'weekly',
    appCategory: 'EducationalApplication',
    headingEn: `${page.name}${codeTag} (${page.typeLabelEn})`,
    headingBn: `${page.name}${codeTag} — ${page.divisionBn} (${page.typeLabelBn})`,
    overviewBn: `${page.divisionBn}-এর ${page.typeLabelBn} ${page.name}${codeTag}-এর শিক্ষার্থীদের জন্য বিটিইবি ইনস্টিটিউট রেজাল্ট, সিজিপিএ ক্যালকুলেটর, বুকলিস্ট এবং সাইনআপ-মুক্ত ক্যাম্পাস চ্যাট।`,
    faqs: page.faqs.map((f) => ({
      question: f.questionEn,
      answer: f.answerEn,
    })),
  };
}

function buildDepartmentRouteDef(page: DepartmentSeoPage): SeoRouteDefinition {
  return {
    path: page.path,
    title: `BTEB ${page.titleEn} (${page.shortLabel}) — Probidhan 2022 Booklist, Codes & DUET Guide | Polytechnic Strangers`,
    description: `${page.summaryEn}`,
    keywords: `BTEB ${page.shortLabel} Booklist 2022, ${page.titleEn} Subject Codes, Tech Code ${page.techCode}, DUET ${page.shortLabel} Preparation, ${page.titleBn} বুকলিস্ট`,
    ogTitle: `${page.titleEn} (${page.shortLabel}) — Probidhan 2022 Booklist & DUET Guide`,
    ogDescription: page.summaryEn,
    priority: '0.85',
    changefreq: 'weekly',
    appCategory: 'EducationalApplication',
    headingEn: `${page.titleEn} (${page.shortLabel} · Code ${page.techCode})`,
    headingBn: `${page.titleBn} — প্রবিধান ২০২২ বুকলিস্ট ও ডুয়েট গাইড`,
    overviewBn: page.summaryBn,
    faqs: page.faqs.map((f) => ({
      question: f.questionEn,
      answer: f.answerEn,
    })),
  };
}

function buildGuideArticleRouteDef(guide: BtebGuideArticle): SeoRouteDefinition {
  return {
    path: guide.path,
    title: `${guide.titleEn} | Polytechnic Strangers`,
    description: guide.summaryEn,
    keywords: guide.keywords,
    ogTitle: guide.titleEn,
    ogDescription: guide.summaryEn,
    priority: '0.88',
    changefreq: 'monthly',
    appCategory: 'EducationalApplication',
    headingEn: guide.titleEn,
    headingBn: guide.titleBn,
    overviewBn: guide.summaryBn,
    faqs: guide.faqs.map((f) => ({
      question: f.questionEn,
      answer: f.answerEn,
    })),
  };
}

export function resolveSeoRouteMeta(
  rawPathname: string,
  siteOrigin?: string,
): ResolvedSeoMeta {
  const origin = normalizeSiteOrigin(siteOrigin);
  const normalized = normalizeRoutePath(rawPathname);

  // 0. Guides article routes: /guides/:slug (Article + BreadcrumbList + FAQPage JSON-LD; real 404 on unknown slug)
  const guidesRoute = parseGuidesRoute(normalized);
  if (guidesRoute && guidesRoute.kind === 'article') {
    const guide = guidesRoute.guide;
    const route = buildGuideArticleRouteDef(guide);
    const canonicalUrl = `${origin}${guide.path}`;
    const breadcrumbs: SeoBreadcrumbItem[] = [
      { name: 'Home', path: '/' },
      { name: 'BTEB Guides', path: '/guides' },
      { name: guide.titleEn, path: guide.path },
    ];

    const articleNode: Record<string, unknown> = {
      '@type': 'Article',
      headline: guide.titleEn,
      alternativeHeadline: guide.titleBn,
      description: guide.summaryEn,
      url: canonicalUrl,
      inLanguage: ['en', 'bn'],
      datePublished: guide.publishedDate,
      dateModified: guide.updatedDate,
      author: {
        '@type': 'Organization',
        name: 'Polytechnic Strangers',
        url: `${origin}/`,
      },
      publisher: {
        '@type': 'Organization',
        name: 'Polytechnic Strangers',
        url: `${origin}/`,
      },
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl,
      },
    };

    const graphNodes: Array<Record<string, unknown>> = [
      articleNode,
      buildBreadcrumbListNode(breadcrumbs, origin),
    ];
    if (route.faqs.length > 0) {
      graphNodes.push({
        '@type': 'FAQPage',
        mainEntity: route.faqs.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      });
    }

    return {
      route,
      canonicalUrl,
      httpStatus: 200,
      robotsContent: 'index, follow',
      breadcrumbs,
      jsonLdObject: {
        '@context': 'https://schema.org',
        '@graph': graphNodes,
      },
      fallbackLinks: [
        { label: 'All BTEB Guides', href: '/guides' },
        { label: 'BTEB Result Finder', href: '/bteb-result' },
        { label: 'BTEB Point Results', href: '/point-results' },
        { label: 'BTEB CGPA Calculator', href: '/cgpa-calculator' },
      ],
    };
  }

  if (guidesRoute && guidesRoute.kind === 'not_found') {
    const notFoundCanonical = `${origin}${normalized}`;
    const breadcrumbs: SeoBreadcrumbItem[] = [
      { name: 'Home', path: '/' },
      { name: 'BTEB Guides', path: '/guides' },
      { name: 'Not Found', path: normalized },
    ];
    return {
      route: NOT_FOUND_ROUTE_DEF,
      canonicalUrl: notFoundCanonical,
      httpStatus: 404,
      robotsContent: 'noindex, nofollow',
      breadcrumbs,
      jsonLdObject: {
        '@context': 'https://schema.org',
        '@graph': [buildBreadcrumbListNode(breadcrumbs, origin)],
      },
      fallbackLinks: [
        { label: 'BTEB Guides Hub', href: '/guides' },
        { label: 'Home', href: '/' },
        { label: 'BTEB Result Finder', href: '/bteb-result' },
      ],
    };
  }

  // 1. Programmatic routes: /polytechnic/:slug and /department/:slug
  const prog = parseProgrammaticRoute(normalized);
  if (prog) {
    if (prog.kind === 'polytechnic') {
      const page = prog.page;
      const route = buildPolytechnicRouteDef(page);
      const canonicalUrl = `${origin}${page.path}`;
      const breadcrumbs: SeoBreadcrumbItem[] = [
        { name: 'Home', path: '/' },
        { name: 'Institute Results', path: '/institute-results' },
        { name: page.name, path: page.path },
      ];

      const orgNode: Record<string, unknown> = {
        '@type': 'EducationalOrganization',
        name: page.name,
        ...(page.btebCode
          ? {
              alternateName: [
                `${page.name} (${page.btebCode})`,
                `BTEB Institute ${page.btebCode}`,
              ],
              identifier: {
                '@type': 'PropertyValue',
                propertyID: 'BTEB Institute Code',
                value: page.btebCode,
              },
            }
          : {}),
        url: canonicalUrl,
        description: route.description,
        address: {
          '@type': 'PostalAddress',
          addressRegion: page.division,
          addressCountry: 'BD',
        },
        areaServed: {
          '@type': 'Country',
          name: 'Bangladesh',
        },
      };

      const graphNodes: Array<Record<string, unknown>> = [
        orgNode,
        buildBreadcrumbListNode(breadcrumbs, origin),
        {
          '@type': 'FAQPage',
          mainEntity: route.faqs.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.answer },
          })),
        },
      ];

      return {
        route,
        canonicalUrl,
        httpStatus: 200,
        robotsContent: 'index, follow',
        breadcrumbs,
        jsonLdObject: {
          '@context': 'https://schema.org',
          '@graph': graphNodes,
        },
        fallbackLinks: [
          {
            label: `Check ${page.name} Results`,
            href: page.btebCode
              ? `/institute-results?code=${encodeURIComponent(page.btebCode)}`
              : `/institute-results?q=${encodeURIComponent(page.name)}`,
          },
          { label: 'BTEB Result Finder', href: '/bteb-result' },
          { label: 'BTEB CGPA Calculator', href: '/cgpa-calculator' },
          { label: 'Probidhan 2022 Booklist', href: '/bteb-booklist' },
        ],
      };
    }

    if (prog.kind === 'department') {
      const page = prog.page;
      const route = buildDepartmentRouteDef(page);
      const canonicalUrl = `${origin}${page.path}`;
      const breadcrumbs: SeoBreadcrumbItem[] = [
        { name: 'Home', path: '/' },
        { name: 'BTEB Booklist', path: '/bteb-booklist' },
        { name: `${page.titleEn} (${page.shortLabel})`, path: page.path },
      ];

      const webAppNode: Record<string, unknown> = {
        '@type': 'WebApplication',
        name: route.ogTitle,
        url: canonicalUrl,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'All',
        inLanguage: ['en', 'bn'],
        description: route.description,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'BDT' },
      };

      const graphNodes: Array<Record<string, unknown>> = [
        webAppNode,
        buildBreadcrumbListNode(breadcrumbs, origin),
        {
          '@type': 'FAQPage',
          mainEntity: route.faqs.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.answer },
          })),
        },
      ];

      return {
        route,
        canonicalUrl,
        httpStatus: 200,
        robotsContent: 'index, follow',
        breadcrumbs,
        jsonLdObject: {
          '@context': 'https://schema.org',
          '@graph': graphNodes,
        },
        fallbackLinks: [
          { label: 'All BTEB Booklists', href: '/bteb-booklist' },
          { label: 'BTEB CGPA Calculator', href: '/cgpa-calculator' },
          { label: 'BTEB Result Finder', href: '/bteb-result' },
          { label: 'Institute Results', href: '/institute-results' },
        ],
      };
    }

    // Unknown /polytechnic/:bad or /department/:bad -> genuine HTTP 404 (no soft-404!)
    const notFoundCanonical = `${origin}${normalized}`;
    const breadcrumbs: SeoBreadcrumbItem[] = [
      { name: 'Home', path: '/' },
      { name: 'Not Found', path: normalized },
    ];
    return {
      route: NOT_FOUND_ROUTE_DEF,
      canonicalUrl: notFoundCanonical,
      httpStatus: 404,
      robotsContent: 'noindex, nofollow',
      breadcrumbs,
      jsonLdObject: {
        '@context': 'https://schema.org',
        '@graph': [buildBreadcrumbListNode(breadcrumbs, origin)],
      },
      fallbackLinks: [
        { label: 'Home', href: '/' },
        { label: 'BTEB Result Finder', href: '/bteb-result' },
        { label: 'Institute Results', href: '/institute-results' },
        { label: 'Probidhan 2022 Booklist', href: '/bteb-booklist' },
      ],
    };
  }

  // 2. Known static, toolkit, alias (/cgpa), or /admin routes
  const effectivePath = normalized === '/cgpa' ? '/cgpa-calculator' : normalized;
  const knownRoute = SEO_ROUTE_BY_PATH.get(effectivePath);

  if (!knownRoute && normalized !== '/admin') {
    const notFoundCanonical = `${origin}${normalized}`;
    const breadcrumbs: SeoBreadcrumbItem[] = [
      { name: 'Home', path: '/' },
      { name: 'Not Found', path: normalized },
    ];
    return {
      route: NOT_FOUND_ROUTE_DEF,
      canonicalUrl: notFoundCanonical,
      httpStatus: 404,
      robotsContent: 'noindex, nofollow',
      breadcrumbs,
      jsonLdObject: {
        '@context': 'https://schema.org',
        '@graph': [buildBreadcrumbListNode(breadcrumbs, origin)],
      },
      fallbackLinks: [
        { label: 'Home', href: '/' },
        { label: 'BTEB Toolkit', href: '/toolkit' },
        { label: 'BTEB Result Finder', href: '/bteb-result' },
      ],
    };
  }

  const route = knownRoute ?? SEO_ROUTES[0];
  const canonicalUrl =
    route.path === '/' ? `${origin}/` : `${origin}${route.path}`;

  const breadcrumbs: SeoBreadcrumbItem[] =
    route.path === '/'
      ? [{ name: 'Home', path: '/' }]
      : [
          { name: 'Home', path: '/' },
          { name: route.headingEn ?? route.ogTitle, path: route.path },
        ];

  const webAppNode: Record<string, unknown> = {
    '@type': 'WebApplication',
    name: route.ogTitle,
    alternateName: 'Polytechnic Strangers Bangladesh',
    url: canonicalUrl,
    applicationCategory: route.appCategory,
    operatingSystem: 'All',
    inLanguage: ['en', 'bn'],
    areaServed: {
      '@type': 'Country',
      name: 'Bangladesh',
    },
    description: route.description,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'BDT',
    },
  };

  const graphNodes: Array<Record<string, unknown>> = [
    webAppNode,
    buildBreadcrumbListNode(breadcrumbs, origin),
  ];
  if (route.faqs.length > 0) {
    graphNodes.push({
      '@type': 'FAQPage',
      mainEntity: route.faqs.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    });
  }

  return {
    route,
    canonicalUrl,
    httpStatus: 200,
    robotsContent: normalized === '/admin' ? 'noindex, nofollow' : 'index, follow',
    breadcrumbs,
    jsonLdObject: {
      '@context': 'https://schema.org',
      '@graph': graphNodes,
    },
    fallbackLinks: [
      { label: 'BTEB Result Finder', href: '/bteb-result' },
      { label: 'Latest BTEB Results', href: '/latest-results' },
      { label: 'Institute Results', href: '/institute-results' },
      { label: 'Subject GPA Calculator', href: '/gpa-calculator' },
      { label: 'CGPA Calculator', href: '/cgpa-calculator' },
      { label: 'Probidhan 2022 Booklist', href: '/bteb-booklist' },
      { label: 'Exam Routine', href: '/exam-routine' },
      { label: 'Dhaka Polytechnic Institute', href: '/polytechnic/dhaka-polytechnic-institute' },
      { label: 'CST Department', href: '/department/cst' },
    ],
  };
}

function replaceOrInjectTag(
  html: string,
  pattern: RegExp,
  replacement: string,
): string {
  if (pattern.test(html)) {
    return html.replace(pattern, () => replacement);
  }
  return html.replace(/<\/head>/i, () => `    ${replacement}\n  </head>`);
}

/**
 * Builds a lightweight, semantic crawlable HTML fallback block rendered inside
 * `#root` so Googlebot immediately receives real `<h1>`, bilingual copy, and
 * internal links in 0ms—cleanly replaced when React mounts with zero CLS jump.
 */
export function buildSsrSeoFallbackHtml(resolved: ResolvedSeoMeta): string {
  const h1Text = escapeHtmlText(resolved.route.headingEn ?? resolved.route.ogTitle);
  const subtitleBn = resolved.route.headingBn
    ? `<p lang="bn">${escapeHtmlText(resolved.route.headingBn)}</p>`
    : '';
  const descEn = escapeHtmlText(resolved.route.description);
  const descBn = resolved.route.overviewBn
    ? `<p lang="bn">${escapeHtmlText(resolved.route.overviewBn)}</p>`
    : '';
  const linksHtml = resolved.fallbackLinks
    .map(
      (link) =>
        `<a href="${escapeHtmlText(link.href)}">${escapeHtmlText(link.label)}</a>`,
    )
    .join(' · ');

  return `<div id="ssr-seo-fallback" style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0"><h1>${h1Text}</h1>${subtitleBn}<p>${descEn}</p>${descBn}<nav aria-label="Polytechnic Strangers Navigation">${linksHtml}</nav></div>`;
}

export interface RenderedRouteHtmlResult {
  html: string;
  status: 200 | 404;
  canonicalUrl: string;
  isNotFound: boolean;
}

/**
 * Dynamically injects route-specific `<title>`, `<meta name="description">`,
 * `<meta name="keywords">`, `<meta name="robots">`, `<link rel="canonical">`,
 * Open Graph, Twitter Card, escaped JSON-LD (`WebApplication` /
 * `EducationalOrganization` + `BreadcrumbList` + `FAQPage`), and semantic
 * `<div id="ssr-seo-fallback">` directly into `index.html`.
 */
export function renderRouteHtmlWithStatus(
  baseHtml: string,
  rawPathname: string,
  siteOrigin?: string,
): RenderedRouteHtmlResult {
  const resolved = resolveSeoRouteMeta(rawPathname, siteOrigin);
  const { route, canonicalUrl, jsonLdObject, robotsContent, httpStatus } = resolved;

  const safeTitle = escapeHtmlText(route.title);
  const safeDesc = escapeHtmlText(route.description);
  const safeKeywords = escapeHtmlText(route.keywords);
  const safeRobots = escapeHtmlText(robotsContent);
  const safeOgTitle = escapeHtmlText(route.ogTitle);
  const safeOgDesc = escapeHtmlText(route.ogDescription);
  const safeCanonical = escapeHtmlText(canonicalUrl);
  const safeJsonLd = serializeSafeJsonLd(jsonLdObject);

  let out = baseHtml;

  out = replaceOrInjectTag(
    out,
    /<title>[\s\S]*?<\/title>/i,
    `<title>${safeTitle}</title>`,
  );
  out = replaceOrInjectTag(
    out,
    /<meta\s+name="description"[\s\S]*?\/>/i,
    `<meta name="description" content="${safeDesc}" />`,
  );
  out = replaceOrInjectTag(
    out,
    /<meta\s+name="keywords"[\s\S]*?\/>/i,
    `<meta name="keywords" content="${safeKeywords}" />`,
  );
  out = replaceOrInjectTag(
    out,
    /<meta\s+name="robots"[\s\S]*?\/>/i,
    `<meta name="robots" content="${safeRobots}" />`,
  );
  out = replaceOrInjectTag(
    out,
    /<link\s+rel="canonical"[\s\S]*?\/>/i,
    `<link rel="canonical" href="${safeCanonical}" />`,
  );
  out = replaceOrInjectTag(
    out,
    /<meta\s+property="og:title"[\s\S]*?\/>/i,
    `<meta property="og:title" content="${safeOgTitle}" />`,
  );
  out = replaceOrInjectTag(
    out,
    /<meta\s+property="og:description"[\s\S]*?\/>/i,
    `<meta property="og:description" content="${safeOgDesc}" />`,
  );
  out = replaceOrInjectTag(
    out,
    /<meta\s+property="og:url"[\s\S]*?\/>/i,
    `<meta property="og:url" content="${safeCanonical}" />`,
  );
  out = replaceOrInjectTag(
    out,
    /<meta\s+name="twitter:url"[\s\S]*?\/>/i,
    `<meta name="twitter:url" content="${safeCanonical}" />`,
  );
  out = replaceOrInjectTag(
    out,
    /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
    `<meta name="twitter:title" content="${safeOgTitle}" />`,
  );
  out = replaceOrInjectTag(
    out,
    /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
    `<meta name="twitter:description" content="${safeOgDesc}" />`,
  );
  out = replaceOrInjectTag(
    out,
    /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
    `<script type="application/ld+json">${safeJsonLd}</script>`,
  );

  // Inject zero-CLS semantic crawlable fallback inside #root (replaced cleanly when React mounts)
  const ssrFallback = buildSsrSeoFallbackHtml(resolved);
  out = out.replace(
    /<div\s+id="root"\s*>[\s\S]*?<\/div>/i,
    () => `<div id="root">${ssrFallback}</div>`,
  );

  return {
    html: out,
    status: httpStatus,
    canonicalUrl,
    isNotFound: httpStatus === 404,
  };
}

export function injectRouteSeoIntoHtml(
  baseHtml: string,
  rawPathname: string,
  siteOrigin?: string,
): string {
  return renderRouteHtmlWithStatus(baseHtml, rawPathname, siteOrigin).html;
}

export interface SeoSitemapHealthSummary {
  totalUrls: number;
  coreRoutesCount: number;
  polytechnicCount: number;
  departmentCount: number;
  guidesCount: number;
  sitemapUrl: string;
  canonicalOrigin: string;
  schemasEnabled: readonly string[];
}

export function getSeoSitemapHealthSummary(
  siteOrigin?: string,
): SeoSitemapHealthSummary {
  const origin = normalizeSiteOrigin(siteOrigin);
  const coreRoutesCount = SEO_ROUTES.length;
  const polytechnicCount = POLYTECHNIC_SEO_PAGES.length;
  const departmentCount = DEPARTMENT_SEO_PAGES.length;
  const guidesCount = BTEB_GUIDES.length;
  return {
    totalUrls: coreRoutesCount + polytechnicCount + departmentCount + guidesCount,
    coreRoutesCount,
    polytechnicCount,
    departmentCount,
    guidesCount,
    sitemapUrl: `${origin}/sitemap.xml`,
    canonicalOrigin: origin,
    schemasEnabled: [
      'WebApplication',
      'EducationalOrganization',
      'Article',
      'BreadcrumbList',
      'FAQPage',
    ],
  };
}

/**
 * Generates a valid, dynamic UTF-8 XML sitemap covering `/`, `/toolkit`,
 * all dedicated BTEB SEO routes (including `/point-results` & `/guides`),
 * all `/guides/:slug` articles, all 4 legal pages, all 127+ `/polytechnic/:slug`
 * pages, and all 8 `/department/:slug` pages.
 */
export function buildSitemapXml(
  siteOrigin?: string,
  lastModIsoDate?: string,
): string {
  const origin = normalizeSiteOrigin(siteOrigin);
  const rawDate = (lastModIsoDate ?? new Date().toISOString().slice(0, 10)).trim();
  const safeLastMod = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? rawDate
    : new Date().toISOString().slice(0, 10);

  const urlSpecs: Array<{
    path: string;
    changefreq: 'daily' | 'weekly' | 'monthly';
    priority: string;
  }> = [
    ...SEO_ROUTES.map((r) => ({
      path: r.path,
      changefreq: r.changefreq,
      priority: r.priority,
    })),
    ...BTEB_GUIDES.map((g) => ({
      path: g.path,
      changefreq: 'monthly' as const,
      priority: '0.88',
    })),
    ...DEPARTMENT_SEO_PAGES.map((d) => ({
      path: d.path,
      changefreq: 'weekly' as const,
      priority: '0.85',
    })),
    ...POLYTECHNIC_SEO_PAGES.map((p) => ({
      path: p.path,
      changefreq: 'weekly' as const,
      priority: p.type === 'govt' ? '0.82' : '0.78',
    })),
  ];

  const entries = urlSpecs
    .map((route) => {
      const loc = route.path === '/' ? `${origin}/` : `${origin}${route.path}`;
      return [
        '  <url>',
        `    <loc>${escapeHtmlText(loc)}</loc>`,
        `    <lastmod>${safeLastMod}</lastmod>`,
        `    <changefreq>${route.changefreq}</changefreq>`,
        `    <priority>${route.priority}</priority>`,
        '  </url>',
      ].join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries,
    '</urlset>',
    '',
  ].join('\n');
}
