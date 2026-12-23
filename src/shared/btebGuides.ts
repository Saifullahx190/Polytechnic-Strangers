export type BtebGuideRelatedToolTab =
  | 'results'
  | 'point-results'
  | 'institutes'
  | 'cgpa'
  | 'booklist'
  | 'rescue'
  | 'fee'
  | 'notices';

export interface BtebGuideSection {
  headingEn: string;
  headingBn: string;
  bodyEn: string;
  bodyBn: string;
  bulletsEn?: readonly string[];
  bulletsBn?: readonly string[];
}

export interface BtebGuideFaq {
  questionEn: string;
  questionBn: string;
  answerEn: string;
  answerBn: string;
}

export interface BtebGuideArticle {
  slug: string;
  path: string;
  categoryEn: string;
  categoryBn: string;
  readMinutes: number;
  publishedDate: string;
  updatedDate: string;
  titleEn: string;
  titleBn: string;
  summaryEn: string;
  summaryBn: string;
  keywords: string;
  relatedToolTab: BtebGuideRelatedToolTab;
  relatedToolLabelEn: string;
  relatedToolLabelBn: string;
  sections: readonly BtebGuideSection[];
  faqs: readonly BtebGuideFaq[];
}

export const BTEB_GUIDES: readonly BtebGuideArticle[] = [
  {
    slug: 'bteb-probidhan-2022-cgpa-rules',
    path: '/guides/bteb-probidhan-2022-cgpa-rules',
    categoryEn: 'CGPA & Grading',
    categoryBn: 'সিজিপিএ ও গ্রেডিং',
    readMinutes: 5,
    publishedDate: '2026-01-15',
    updatedDate: '2026-04-12',
    titleEn: 'BTEB Probidhan 2022 & 2016 CGPA Calculation & Semester Weight Guide',
    titleBn: 'বিটিইবি প্রবিধান ২০২২ ও ২০১৬ সিজিপিএ হিসাব ও সেমিস্টার ওয়েট গাইড',
    summaryEn:
      'Exact official semester weightages (5%, 5%, 10%, 10%, 20%, 20%, 20%, 10% for Probidhan 2022 vs. 2016), GPA-to-letter grade conversion, and how to recover a weak early semester.',
    summaryBn:
      'প্রবিধান ২০২২ (৫%, ৫%, ১০%, ১০%, ২০%, ২০%, ২০%, ১০%) এবং প্রবিধান ২০১৬-এর অফিশিয়াল সেমিস্টার ওয়েটেজ, গ্রেড কনভার্শন ও দুর্বল সেমিস্টার রিকভার করার কৌশল।',
    keywords:
      'BTEB Probidhan 2022 CGPA formula, BTEB Probidhan 2016 semester weightage, Diploma in Engineering CGPA calculation Bangladesh, বিটিইবি সিজিপিএ হিসাব',
    relatedToolTab: 'cgpa',
    relatedToolLabelEn: 'Open Probidhan 2022 CGPA Calculator',
    relatedToolLabelBn: 'প্রবিধান ২০২২ সিজিপিএ ক্যালকুলেটর খুলুন',
    sections: [
      {
        headingEn: 'Official Semester Weight Distribution (2022 vs. 2016)',
        headingBn: 'অফিশিয়াল সেমিস্টার ওয়েটেজ (প্রবিধান ২০২২ বনাম ২০১৬)',
        bodyEn:
          'Under Bangladesh Technical Education Board (BTEB) Diploma in Engineering regulations, all 8 semesters do not carry equal weight. Later core-engineering semesters (5th, 6th, and 7th) account for 60% of your final transcript CGPA in Probidhan 2022.',
        bodyBn:
          'বাংলাদেশ কারিগরি শিক্ষা বোর্ডের (BTEB) ডিপ্লোমা-ইন-ইঞ্জিনিয়ারিং প্রবিধানে ৮টি সেমিস্টারের গুরুত্ব সমান নয়। প্রবিধান ২০২২ অনুযায়ী ৫ম, ৬ষ্ঠ ও ৭ম সেমিস্টার মিলে চূড়ান্ত সিজিপিএ-এর ৬০% নির্ধারণ করে।',
        bulletsEn: [
          'Probidhan 2022 weights: 1st (5%), 2nd (5%), 3rd (10%), 4th (10%), 5th (20%), 6th (20%), 7th (20%), 8th Industrial Attachment (10%).',
          'Probidhan 2016 weights: 1st (5%), 2nd (5%), 3rd (5%), 4th (10%), 5th (15%), 6th (20%), 7th (25%), 8th (15%).',
          'Running CGPA formula: Sum(Semester GPA × Semester Weight) ÷ Sum(Completed Weights).',
        ],
        bulletsBn: [
          'প্রবিধান ২০২২ ওয়েট: ১ম (৫%), ২য় (৫%), ৩য় (১০%), ৪র্থ (১০%), ৫ম (২০%), ৬ষ্ঠ (২০%), ৭ম (২০%), ৮ম ইন্ডাস্ট্রিয়াল এটাচমেন্ট (১০%)।',
          'প্রবিধান ২০১৬ ওয়েট: ১ম (৫%), ২য় (৫%), ৩য় (৫%), ৪র্থ (১০%), ৫ম (১৫%), ৬ষ্ঠ (২০%), ৭ম (২৫%), ৮ম (১৫%)।',
          'চলমান সিজিপিএ সূত্র: (প্রতি সেমিস্টারের GPA × ওয়েট)-এর যোগফল ÷ সম্পন্ন সেমিস্টারের মোট ওয়েট।',
        ],
      },
      {
        headingEn: 'Why Early Low GPA Is Easy to Recover',
        headingBn: 'শুরুর সেমিস্টারে কম জিপিএ হলেও ভয়ের কিছু নেই',
        bodyEn:
          'Because 1st and 2nd semester together contribute only 10% of your final Diploma CGPA, scoring 3.65+ in 5th–7th semesters easily lifts a 2.80 start above 3.50 overall. Focus maximum effort on high-credit core technology courses from 5th semester onward.',
        bodyBn:
          '১ম ও ২য় সেমিস্টার মিলে মোট সিজিপিএ-এর মাত্র ১০%। তাই শুরুতে ২.৮০ বা ৩.০০ থাকলেও ৫ম, ৬ষ্ঠ ও ৭ম সেমিস্টারে ৩.৬৫+ তুলতে পারলে চূড়ান্ত সিজিপিএ সহজেই ৩.৫০+ করা সম্ভব।',
      },
    ],
    faqs: [
      {
        questionEn: 'What is the maximum CGPA in BTEB Diploma in Engineering?',
        questionBn: 'বিটিইবি ডিপ্লোমা-ইন-ইঞ্জিনিয়ারিং-এ সর্বোচ্চ সিজিপিএ কত?',
        answerEn:
          'BTEB uses a 4.00 scale where 80% marks and above earn A+ (4.00 GPA), and 40% marks earn the minimum passing grade D (2.00 GPA).',
        answerBn:
          'বিটিইবি-তে সর্বোচ্চ সিজিপিএ ৪.০০ (৮০%+ নম্বরে A+) এবং পাস গ্রেড D (৪০% নম্বরে ২.০০ GPA)।',
      },
      {
        questionEn: 'Does 8th semester industrial attachment count toward CGPA?',
        questionBn: '৮ম সেমিস্টারের ইন্ডাস্ট্রিয়াল এটাচমেন্ট কি সিজিপিএ-তে যোগ হয়?',
        answerEn:
          'Yes. 8th semester carries 10% weight in Probidhan 2022 and 15% weight in Probidhan 2016.',
        answerBn:
          'হ্যাঁ। প্রবিধান ২০২২-এ ৮ম সেমিস্টারের ওয়েট ১০% এবং প্রবিধান ২০১৬-এ ১৫%।',
      },
    ],
  },
  {
    slug: 'bteb-referred-subject-rules',
    path: '/guides/bteb-referred-subject-rules',
    categoryEn: 'Referred & Retake',
    categoryBn: 'রেফার্ড ও রিটেক নিয়ম',
    readMinutes: 5,
    publishedDate: '2026-01-20',
    updatedDate: '2026-04-12',
    titleEn: 'What Happens If You Get Referred in BTEB? (T/P Codes, Retake & GPA Rules)',
    titleBn: 'বিটিইবি পরীক্ষায় রেফার্ড পেলে কী হয়? (T/P কোড, রিটেক ও জিপিএ নিয়ম)',
    summaryEn:
      'Decode (T), (P), and (T,P) codes inside curly braces on BTEB result PDFs, understand the 3-subject promotion threshold, and learn how clearing a referred subject updates your GPA.',
    summaryBn:
      'বিটিইবি রেজাল্ট পিডিএফে সেকেন্ড ব্র্যাকেটের ভেতর (T), (P), (T,P) কোডের অর্থ, ৩ বিষয়ের প্রমোশন নিয়ম এবং রেফার্ড ক্লিয়ার করলে জিপিএ কীভাবে আপডেট হয়।',
    keywords:
      'BTEB referred subject rules, what is T and P in BTEB result, BTEB irregular retake exam rules, বিটিইবি রেফার্ড নিয়ম',
    relatedToolTab: 'rescue',
    relatedToolLabelEn: 'Build 14-Day Pass Rescue Plan',
    relatedToolLabelBn: '১৪ দিনের পাস রেসকিউ প্ল্যান তৈরি করুন',
    sections: [
      {
        headingEn: 'Decoding (T), (P), and (T,P) Next to Your Subject Code',
        headingBn: 'সাবজেক্ট কোডের পাশে (T), (P) এবং (T,P)-এর মানে কী?',
        bodyEn:
          'When a roll number appears inside curly braces like 654321 { 25911(T), 28521(T,P) }, BTEB is telling you exactly which exam component failed the 40% pass bar so you do not have to retake parts you already passed.',
        bodyBn:
          'রেজাল্ট শীতে রোলের পাশে { 25911(T), 28521(T,P) } থাকলে বোঝায় কোন অংশে ৪০%-এর নিচে নম্বর এসেছে। যে অংশে পাস করেছ তা আবার দিতে হয় না।',
        bulletsEn: [
          '(T) = Theory Final failed. You only sit for the written board final exam for this subject.',
          '(P) = Practical Final failed. You only retake the practical/viva board exam.',
          '(T,P) = Both Theory and Practical finals must be retaken in the next eligible board cycle.',
        ],
        bulletsBn: [
          '(T) = শুধু থিওরি ফাইনাল পরীক্ষায় ফেল। পরবর্তীতে শুধু লিখিত পরীক্ষা দিলেই হবে।',
          '(P) = শুধু প্র্যাকটিক্যাল ফাইনালে ফেল। শুধু প্র্যাকটিক্যাল/ভাইভা দিতে হবে।',
          '(T,P) = থিওরি ও প্র্যাকটিক্যাল দুই অংশেই পুনরায় পরীক্ষা দিতে হবে।',
        ],
      },
      {
        headingEn: 'Promotion Threshold & Irregular Status',
        headingBn: 'পরবর্তী সেমিস্টারে প্রমোশন ও ইরেগুলার নিয়ম',
        bodyEn:
          'Students referred in up to 3 subjects are promoted conditionally to the next semester and clear the referred codes alongside upcoming exams. Failing 4 or more subjects (or failing to pass all referred codes within allowed attempts) places a student in irregular status until cleared.',
        bodyBn:
          'সর্বোচ্চ ৩টি বিষয়ে রেফার্ড থাকলে পরবর্তী সেমিস্টারে প্রমোশন পাওয়া যায় এবং পরবর্তী বোর্ড পরীক্ষায় রেফার্ড সাবজেক্ট দিয়ে পাস করতে হয়। ৪ বা ততোধিক বিষয়ে ফেল করলে নিয়ম অনুযায়ী ইরেগুলার হিসেবে পরীক্ষা দিতে হয়।',
      },
    ],
    faqs: [
      {
        questionEn: 'Will my GPA appear once I pass my referred subject?',
        questionBn: 'রেফার্ড সাবজেক্ট পাস করলে কি আমার সেমিস্টার GPA চলে আসবে?',
        answerEn:
          'Yes. As soon as you clear all pending referred codes for a semester, BTEB publishes your full semester GPA in the next result sheet.',
        answerBn:
          'হ্যাঁ, ওই সেমিস্টারের সব রেফার্ড সাবজেক্ট পাস করলেই পরবর্তী রেজাল্টে তোমার পূর্ণাঙ্গ সেমিস্টার GPA প্রকাশিত হবে।',
      },
      {
        questionEn: 'Can I check which subject belongs to a 5-digit code like 25911?',
        questionBn: '২৫৯১১-এর মতো ৫-ডিজিটের কোড কোন সাবজেক্টের তা কীভাবে জানব?',
        answerEn:
          'Enter your roll in our BTEB Result Finder or Pass Rescue Engine — every referred code is automatically decoded to its official Probidhan 2022/2016 subject title.',
        answerBn:
          'আমাদের BTEB Result Finder বা Pass Rescue-এ রোল বা কোড দিলে সাথে সাথেই অফিশিয়াল সাবজেক্টের নাম দেখা যাবে।',
      },
    ],
  },
  {
    slug: 'bteb-tc-tf-pc-pf-marks-guide',
    path: '/guides/bteb-tc-tf-pc-pf-marks-guide',
    categoryEn: 'Exam Marks & Pass Bar',
    categoryBn: 'নম্বর বণ্টন ও পাস মার্ক',
    readMinutes: 4,
    publishedDate: '2026-01-25',
    updatedDate: '2026-04-12',
    titleEn: 'Understanding BTEB TC, TF, PC, PF Continuous & Final 40% Pass Marks',
    titleBn: 'বিটিইবি TC, TF, PC ও PF কন্টিনিউয়াস এবং ফাইনাল ৪০% পাস মার্কস গাইড',
    summaryEn:
      'Complete breakdown of Theory Continuous (TC), Theory Final (TF), Practical Continuous (PC), and Practical Final (PF) — and why you must score at least 40% in each component separately.',
    summaryBn:
      'TC, TF, PC ও PF নম্বরের পূর্ণাঙ্গ হিসাব এবং কেন প্রতিটি অংশে আলাদাভাবে ন্যূনতম ৪০% নম্বর পাওয়া বাধ্যতামূলক।',
    keywords:
      'BTEB TC TF PC PF meaning, BTEB 40 percent pass mark rule, Diploma in Engineering marks distribution, বিটিইবি পাস মার্ক কত',
    relatedToolTab: 'rescue',
    relatedToolLabelEn: 'Open 40% Pass-Mark Strategist',
    relatedToolLabelBn: '৪০% পাস-মার্ক স্ট্র্যাটেজিস্ট খুলুন',
    sections: [
      {
        headingEn: 'The Four Mark Columns on Every BTEB Syllabus',
        headingBn: 'বিটিইবি সিলেবাসের চারটি মার্কস কলাম (TC, TF, PC, PF)',
        bodyEn:
          'Every Diploma in Engineering subject divides total marks across internal institute assessments and external BTEB board exams. Each non-zero column has an independent 40% minimum pass requirement.',
        bodyBn:
          'ডিপ্লোমা-ইন-ইঞ্জিনিয়ারিং-এর প্রতিটি বিষয়ের নম্বর অভ্যন্তরীণ (কন্টিনিউয়াস) ও বোর্ড ফাইনাল অংশে ভাগ করা থাকে। প্রতিটি অংশে আলাদাভাবে ৪০% নম্বর পেতে হয়।',
        bulletsEn: [
          'TC (Theory Continuous): Class tests, attendance, quizzes, and mid-term evaluated by your institute teacher.',
          'TF (Theory Final): Written BTEB board final exam (e.g., 24/60 or 36/90 minimum to pass).',
          'PC (Practical Continuous): Lab job sheets, workshop reports, and lab attendance.',
          'PF (Practical Final): External board practical demonstration and viva voce.',
        ],
        bulletsBn: [
          'TC (থিওরি কন্টিনিউয়াস): ক্লাস টেস্ট, হাজিরা, কুইজ ও মিড-টার্ম (কলেজের শিক্ষকের হাতে)।',
          'TF (থিওরি ফাইনাল): বোর্ডের লিখিত ফাইনাল পরীক্ষা (যেমন ৬০-এ ২৪ বা ৯০-এ ৩৬ পেলে পাস)।',
          'PC (প্র্যাকটিক্যাল কন্টিনিউয়াস): ল্যাব জব শিট, ওয়ার্কশপ রিপোর্ট ও ল্যাব হাজিরা।',
          'PF (প্র্যাকটিক্যাল ফাইনাল): বোর্ড এক্সটার্নাল প্র্যাকটিক্যাল পরীক্ষা ও ভাইভা।',
        ],
      },
      {
        headingEn: 'Smart Exam Strategy for Weak Subjects',
        headingBn: 'কঠিন সাবজেক্টে সহজে পাস করার কৌশল',
        bodyEn:
          'In a 90-mark Theory Final (TF), securing 36 marks (40%) guarantees a pass. Focus first on high-frequency Short Questions (2–3 marks each) and 2–3 guaranteed Broad Questions from the last 5 BTEB board papers before attempting rare derivations.',
        bodyBn:
          '৯০ নম্বরের থিওরি ফাইনালে মাত্র ৩৬ নম্বর পেলেই পাস। তাই কঠিন সাবজেক্টে বিগত ৫ বছরের বোর্ড প্রশ্ন থেকে বারবার আসা অতি-সংক্ষিপ্ত ও সংক্ষিপ্ত প্রশ্ন আগে নিশ্চিত করলে পাস করা অনেক সহজ হয়ে যায়।',
      },
    ],
    faqs: [
      {
        questionEn: 'If I get 100% in TC, can I still fail if my TF is below 40%?',
        questionBn: 'TC-তে ফুল মার্কস পেলেও কি TF-এ ৪০%-এর কম পেলে রেফার্ড আসবে?',
        answerEn:
          'Yes. BTEB requires at least 40% in Theory Final (TF) independently, regardless of how high your continuous (TC) score is.',
        answerBn:
          'হ্যাঁ। TC-তে যত ভালো নম্বরই থাকুক না কেন, বোর্ডের লিখিত পরীক্ষা (TF)-এ আলাদাভাবে কমপক্ষে ৪০% না পেলে রেফার্ড আসবে।',
      },
    ],
  },
  {
    slug: 'duet-admission-guide-polytechnic',
    path: '/guides/duet-admission-guide-polytechnic',
    categoryEn: 'DUET & Higher Study',
    categoryBn: 'ডুয়েট ও উচ্চশিক্ষা',
    readMinutes: 6,
    publishedDate: '2026-02-01',
    updatedDate: '2026-04-12',
    titleEn: 'Complete DUET Admission Preparation & Eligibility Guide for Diploma Students',
    titleBn: 'ডিপ্লোমা শিক্ষার্থীদের জন্য সম্পূর্ণ ডুয়েট (DUET) ভর্তি প্রস্তুতি ও যোগ্যতা গাইড',
    summaryEn:
      'Minimum CGPA requirements, Non-Dept (Math, Physics, Chemistry, English) vs. Dept syllabus split, ideal preparation timeline from 6th–8th semester, and how to connect with DUET study partners.',
    summaryBn:
      'ডুয়েট ভর্তি পরীক্ষার ন্যূনতম সিজিপিএ যোগ্যতা, নন-ডিপার্টমেন্ট বনাম ডিপার্টমেন্ট সিলেবাস, ৬ষ্ঠ–৮ম সেমিস্টার থেকে প্রস্তুতির রোডম্যাপ এবং স্টাডি পার্টনার খোঁজার উপায়।',
    keywords:
      'DUET admission guide polytechnic, DUET eligibility CGPA Bangladesh, DUET non-dept syllabus math physics chemistry, ডুয়েট ভর্তি প্রস্তুতি গাইড',
    relatedToolTab: 'booklist',
    relatedToolLabelEn: 'Browse Probidhan 2022 Dept Booklists',
    relatedToolLabelBn: 'প্রবিধান ২০২২ ডিপার্টমেন্ট বুকলিস্ট দেখুন',
    sections: [
      {
        headingEn: 'DUET Eligibility & Exam Structure Overview',
        headingBn: 'ডুয়েট ভর্তি যোগ্যতা ও পরীক্ষার কাঠামো',
        bodyEn:
          'Dhaka University of Engineering & Technology (DUET), Gazipur is the premier public engineering university for Bangladesh Polytechnic graduates. Admission tests evaluate both fundamental science (Non-Dept) and core Diploma technology mastery (Dept).',
        bodyBn:
          'ঢাকা প্রকৌশল ও প্রযুক্তি বিশ্ববিদ্যালয় (DUET), গাজীপুর বাংলাদেশের পলিটেকনিক শিক্ষার্থীদের উচ্চশিক্ষার সেরা সরকারি বিশ্ববিদ্যালয়। ভর্তি পরীক্ষায় নন-ডিপার্টমেন্ট (ম্যাথ, ফিজিক্স, কেমিস্ট্রি, ইংরেজি) এবং নিজস্ব ডিপার্টমেন্ট — দুই অংশেই ভালো করতে হয়।',
        bulletsEn: [
          'Minimum CGPA: Typically 3.00 out of 4.00 in Diploma in Engineering (check latest DUET circular for exact year rules).',
          'Non-Dept Section (50% weight): Mathematics, Physics, Chemistry, and English — largely aligned with HSC-level problem solving.',
          'Dept Section (50% weight): Core engineering subjects from your 4th–7th semester technology curriculum.',
        ],
        bulletsBn: [
          'ন্যূনতম সিজিপিএ: সাধারণত ডিপ্লোমা-ইন-ইঞ্জিনিয়ারিং-এ কমপক্ষে ৩.০০ (সর্বশেষ ডুয়েট সার্কুলার যাচাই করুন)।',
          'নন-ডিপার্টমেন্ট অংশ (৫০%): গণিত, পদার্থবিজ্ঞান, রসায়ন ও ইংরেজি — উচ্চমাধ্যমিক মানের সমস্যা সমাধান।',
          'ডিপার্টমেন্ট অংশ (৫০%): ৪র্থ থেকে ৭ম সেমিস্টারের নিজস্ব টেকনোলজির মূল বিষয়সমূহ।',
        ],
      },
      {
        headingEn: '6th to 8th Semester Preparation Timeline',
        headingBn: '৬ষ্ঠ থেকে ৮ম সেমিস্টার প্রস্তুতির সময়সূচি',
        bodyEn:
          'Start building Non-Dept Math & Physics fundamentals during 6th semester (1 hour daily), complete core Dept conceptual notes during 7th semester, and transition to full timed model tests during 8th semester industrial attachment.',
        bodyBn:
          '৬ষ্ঠ সেমিস্টার থেকেই প্রতিদিন ১ ঘণ্টা করে নন-ডিপার্টমেন্ট ম্যাথ ও ফিজিক্স চর্চা শুরু করো, ৭ম সেমিস্টারে ডিপার্টমেন্টাল কোর কনসেপ্ট শক্ত করো এবং ৮ম সেমিস্টার এটাচমেন্টের সময় নিয়মিত মডেল টেস্ট দাও।',
      },
    ],
    faqs: [
      {
        questionEn: 'Can Private Polytechnic students apply for DUET admission?',
        questionBn: 'বেসরকারি পলিটেকনিক শিক্ষার্থীরা কি ডুয়েটে আবেদন করতে পারে?',
        answerEn:
          'Yes! Any student graduating with a BTEB-approved Diploma in Engineering from a Govt or Private Polytechnic meeting the minimum GPA criteria can sit for the DUET admission test.',
        answerBn:
          'হ্যাঁ! বিটিইবি অনুমোদিত যেকোনো সরকারি বা বেসরকারি পলিটেকনিক থেকে নির্ধারিত সিজিপিএসহ ডিপ্লোমা সম্পন্ন করলে ডুয়েটে আবেদন করা যায়।',
      },
    ],
  },
  {
    slug: 'bteb-form-fillup-and-admit-card-guide',
    path: '/guides/bteb-form-fillup-and-admit-card-guide',
    categoryEn: 'Form Fill-up & Exams',
    categoryBn: 'ফর্ম ফিলাপ ও পরীক্ষা',
    readMinutes: 4,
    publishedDate: '2026-02-10',
    updatedDate: '2026-04-12',
    titleEn: 'BTEB Board Final Exam Form Fill-up, Late Fee & Admit Card Checklist',
    titleBn: 'বিটিইবি বোর্ড ফাইনাল ফর্ম ফিলাপ, লেট ফি ও অ্যাডমিট কার্ড চেকলিস্ট',
    summaryEn:
      'Step-by-step checklist for Regular and Referred board exam form fill-up, understanding board fee vs. center fee vs. late fine, and verifying your admit card before exam day.',
    summaryBn:
      'রেগুলার ও রেফার্ড পরীক্ষার ফর্ম ফিলাপ ফি, বোর্ড ফি বনাম সেন্টার ফি ও লেট ফাইন এবং পরীক্ষার আগে অ্যাডমিট কার্ড যাচাইয়ের চেকলিস্ট।',
    keywords:
      'BTEB form fillup fee 2026, BTEB admit card checklist, Polytechnic board exam late fee, বিটিইবি ফর্ম ফিলাপ ফি',
    relatedToolTab: 'fee',
    relatedToolLabelEn: 'Estimate Your Form Fill-up Fee',
    relatedToolLabelBn: 'ফর্ম ফিলাপ ফি হিসাব করুন',
    sections: [
      {
        headingEn: 'What Makes Up Your BTEB Form Fill-up Fee?',
        headingBn: 'বিটিইবি ফর্ম ফিলাপ ফি কীভাবে হিসাব হয়?',
        bodyEn:
          'Your total form fill-up payment combines official BTEB examination fees, exam center fees, referred subject fees (if applicable), and any late fine if submitted after the primary deadline.',
        bodyBn:
          'মোট ফর্ম ফিলাপ ফি-এর মধ্যে বোর্ডের নির্ধারিত পরীক্ষার ফি, কেন্দ্র ফি, প্রযোজ্য ক্ষেত্রে রেফার্ড সাবজেক্ট ফি এবং নির্ধারিত তারিখের পর জমা দিলে লেট ফাইন যুক্ত হয়।',
        bulletsEn: [
          'Regular Candidates: Pay standard semester board exam fee + center fee (7th/8th semesters may include transcript/certificate charges).',
          'Referred Candidates: Pay per-subject referred fee (typically per 1–3 subjects) plus applicable center fee.',
          'Always collect your official institute money receipt and confirm your roll appears on the verified candidate list.',
        ],
        bulletsBn: [
          'রেগুলার পরীক্ষার্থী: নির্ধারিত সেমিস্টার বোর্ড ফি + কেন্দ্র ফি (৭ম/৮ম সেমিস্টারে সনদ/ট্রান্সক্রিপ্ট ফি যুক্ত হতে পারে)।',
          'রেফার্ড পরীক্ষার্থী: প্রতি রেফার্ড সাবজেক্ট অনুযায়ী নির্ধারিত ফি + কেন্দ্র ফি।',
          'টাকা জমা দেওয়ার পর অবশ্যই কলেজের অফিশিয়াল রশিদ সংরক্ষণ করো এবং চূড়ান্ত তালিকায় রোল যাচাই করো।',
        ],
      },
      {
        headingEn: 'Admit Card Verification Checklist (48 Hours Before Exam)',
        headingBn: 'পরীক্ষার ৪৮ ঘণ্টা আগে অ্যাডমিট কার্ড যাচাই চেকলিস্ট',
        bodyEn:
          'Never wait until exam morning to inspect your BTEB Admit Card. Immediately verify your 6-digit Roll, Registration Number, Regulation (2022/2016), and every subject code listed for Theory and Practical.',
        bodyBn:
          'পরীক্ষার দিন সকালের জন্য অপেক্ষা না করে অ্যাডমিট কার্ড হাতে পাওয়ার সাথে সাথেই ৬-ডিজিটের রোল, রেজিস্ট্রেশন নম্বর, প্রবিধান (২০২২/২০১৬) এবং সব সাবজেক্ট কোড ঠিক আছে কি না মিলিয়ে নাও।',
      },
    ],
    faqs: [
      {
        questionEn: 'What should I do if a referred subject code is missing from my admit card?',
        questionBn: 'অ্যাডমিট কার্ডে রেফার্ড সাবজেক্টের কোড না থাকলে কী করব?',
        answerEn:
          'Report immediately to your institute academic/exam controller office with your form fill-up receipt so they can submit a correction request to BTEB before the exam date.',
        answerBn:
          'ফর্ম ফিলাপের রশিদসহ সাথে সাথেই তোমার পলিটেকনিকের পরীক্ষা নিয়ন্ত্রক বা একাডেমিক শাখায় যোগাযোগ করো যাতে পরীক্ষার আগেই বিটিইবি-তে সংশোধন আবেদন পাঠানো যায়।',
      },
    ],
  },
] as const;

export const BTEB_GUIDE_BY_SLUG: ReadonlyMap<string, BtebGuideArticle> = new Map(
  BTEB_GUIDES.map((g) => [g.slug, g]),
);

export function getBtebGuideBySlug(slug: string): BtebGuideArticle | null {
  const clean = slug.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  return BTEB_GUIDE_BY_SLUG.get(clean) ?? null;
}

export type ParsedGuidesRoute =
  | { kind: 'hub' }
  | { kind: 'article'; guide: BtebGuideArticle }
  | { kind: 'not_found'; slug: string };

export function parseGuidesRoute(rawPathname: string): ParsedGuidesRoute | null {
  const withoutQuery = (rawPathname || '/').split('?')[0].split('#')[0];
  const normalized = withoutQuery.trim().toLowerCase().replace(/\/+$/, '');
  if (normalized === '/guides') {
    return { kind: 'hub' };
  }
  if (normalized.startsWith('/guides/')) {
    const slug = normalized.slice('/guides/'.length);
    if (!slug || slug.includes('/')) {
      return { kind: 'not_found', slug };
    }
    const found = BTEB_GUIDE_BY_SLUG.get(slug);
    if (found) {
      return { kind: 'article', guide: found };
    }
    return { kind: 'not_found', slug };
  }
  return null;
}

export interface ToolSeoGuideContent {
  toolKey:
    | 'results'
    | 'institutes'
    | 'cgpa'
    | 'booklist'
    | 'point-results'
    | 'fee';
  headingEn: string;
  headingBn: string;
  overviewEn: string;
  overviewBn: string;
  stepsEn: readonly string[];
  stepsBn: readonly string[];
  faqs: readonly BtebGuideFaq[];
  relatedGuideSlug: string;
}

export const TOOL_SEO_GUIDES: Record<
  ToolSeoGuideContent['toolKey'],
  ToolSeoGuideContent
> = {
  results: {
    toolKey: 'results',
    headingEn: 'How BTEB Roll Timeline & Result Finder Works',
    headingBn: 'বিটিইবি রোল টাইমলাইন ও রেজাল্ট ফাইন্ডার কীভাবে কাজ করে',
    overviewEn:
      'Enter any 6-digit BTEB Diploma roll number to search every uploaded semester sheet simultaneously in under 10ms, assemble a chronological 1st–8th semester timeline, calculate your live weighted CGPA, and decode referred (T)/(P) subject codes automatically.',
    overviewBn:
      'যেকোনো ৬-ডিজিটের বিটিইবি ডিপ্লোমা রোল দিলেই একসাথে সব প্রকাশিত সেমিস্টার শিট থেকে ১ম–৮ম সেমিস্টারের টাইমলাইন, চলমান সিজিপিএ এবং রেফার্ড (T)/(P) সাবজেক্টের নাম সাথে সাথে দেখা যায়।',
    stepsEn: [
      'Type your 6-digit roll (English or বাংলা digits supported) with Auto-Find enabled.',
      'Review your 1st–8th semester progress timeline, running Probidhan 2022/2016 CGPA, and pending vs. cleared referred tracker.',
      'Tap "Pin to Favorites" to save your roll on-device in IndexedDB for 1-tap re-checks without creating an account.',
    ],
    stepsBn: [
      'অটো-ফাইন্ড চালু রেখে ৬-ডিজিটের রোল নম্বর (ইংরেজি বা বাংলা) লিখো।',
      '১ম–৮ম সেমিস্টার টাইমলাইন, চলমান প্রবিধান ২০২২/২০১৬ সিজিপিএ এবং পেন্ডিং বনাম ক্লিয়ার্ড রেফার্ড তালিকা দেখো।',
      'কোনো অ্যাকাউন্ট ছাড়াই ১-ট্যাপে আবার চেক করতে "Pin to Favorites"-এ ক্লিক করো।',
    ],
    faqs: [
      {
        questionEn: 'Does pinning my roll send personal data to the server?',
        questionBn: 'রোল ফেভারিটে পিন করলে কি কোনো ব্যক্তিগত তথ্য সার্ভারে যায়?',
        answerEn:
          'Never. Pinned rolls, squads, and institutes stay 100% on your own device inside browser IndexedDB and sync locally across your open tabs.',
        answerBn:
          'কখনোই না। ফেভারিট রোল বা ইনস্টিটিউট শতভাগ তোমার নিজের ডিভাইসের IndexedDB-তে সংরক্ষিত থাকে।',
      },
      {
        questionEn: 'How does the Pending Referred Tracker know if a subject is cleared?',
        questionBn: 'পেন্ডিং রেফার্ড ট্র্যাকার কীভাবে বোঝে কোন সাবজেক্ট ক্লিয়ার হয়েছে?',
        answerEn:
          'When a newer published result sheet (or multi-semester GPA update) shows a PASSED GPA for that semester, earlier referred codes for that semester are automatically marked Cleared.',
        answerBn:
          'একই সেমিস্টারের পরবর্তী কোনো প্রকাশিত রেজাল্টে পাস জিপিএ পাওয়া গেলে আগের রেফার্ড কোডগুলো স্বয়ংক্রিয়ভাবে Cleared হিসেবে দেখানো হয়।',
      },
    ],
    relatedGuideSlug: 'bteb-referred-subject-rules',
  },
  'point-results': {
    toolKey: 'point-results',
    headingEn: 'How BTEB Point Results & GPA Merit Explorer Works',
    headingBn: 'বিটিইবি পয়েন্ট রেজাল্ট ও জিপিএ মেরিট এক্সপ্লোরার কীভাবে কাজ করে',
    overviewEn:
      'Analyze GPA merit tiers (4.00 Perfect A+, 3.75–3.99 A, 3.50–3.74 A-, 3.00–3.49 B/B+, and below 3.00) across any published BTEB result sheet nationally or narrowed down to a single Polytechnic institute.',
    overviewBn:
      'যেকোনো প্রকাশিত বিটিইবি সেমিস্টার শিটে জাতীয় পর্যায়ে বা নির্দিষ্ট পলিটেকনিক ইনস্টিটিউট অনুযায়ী ৪.০০ পারফেক্ট থেকে শুরু করে সব জিপিএ গ্রেড টিয়ারের পরিসংখ্যান ও মেরিট তালিকা দেখো।',
    stepsEn: [
      'Choose a published BTEB semester sheet and keep National scope or pick your Polytechnic Institute.',
      'Click any bar in the GPA Distribution chart (e.g. 4.00 Perfect or 3.75–3.99) to filter matching rolls instantly.',
      'Browse merit-sorted rolls (highest GPA first, max 100 rolls/page) or filter by partial roll digits.',
    ],
    stepsBn: [
      'প্রকাশিত সেমিস্টার শিট নির্বাচন করে জাতীয় বা নির্দিষ্ট ইনস্টিটিউট বেছে নাও।',
      'জিপিএ ডিস্ট্রিবিউশন চার্টের যেকোনো টিয়ারে (যেমন ৪.০০ বা ৩.৭৫–৩.৯৯) ক্লিক করে ফিল্টার করো।',
      'সর্বোচ্চ জিপিএ অনুযায়ী সাজানো রোল তালিকা (প্রতি পেজে সর্বোচ্চ ১০০টি) দেখো।',
    ],
    faqs: [
      {
        questionEn: 'Are student names or personal details exposed in Point Results?',
        questionBn: 'পয়েন্ট রেজাল্টে কি কোনো শিক্ষার্থীর নাম বা ব্যক্তিগত তথ্য থাকে?',
        answerEn:
          'No. Official BTEB result sheets contain strictly public 6-digit rolls, GPAs, and institute codes — zero names, phone numbers, or PII.',
        answerBn:
          'না। বিটিইবি অফিশিয়াল শিটে শুধু ৬-ডিজিটের রোল, জিপিএ ও ইনস্টিটিউট কোড থাকে—কোনো ব্যক্তিগত তথ্য নেই।',
      },
    ],
    relatedGuideSlug: 'bteb-probidhan-2022-cgpa-rules',
  },
  institutes: {
    toolKey: 'institutes',
    headingEn: 'How Institute-Wise BTEB Result Analytics Works',
    headingBn: 'ইনস্টিটিউট-ভিত্তিক বিটিইবি রেজাল্ট অ্যানালিটিক্স কীভাবে কাজ করে',
    overviewEn:
      'Compare overall pass rates, referred counts, and paginated roll tables for every Govt and Private Polytechnic institute detected in a published BTEB result sheet.',
    overviewBn:
      'প্রকাশিত বিটিইবি রেজাল্ট শিট থেকে বাংলাদেশের প্রতিটি সরকারি ও বেসরকারি পলিটেকনিকের পাসের হার, রেফার্ড সংখ্যা এবং রোল তালিকা যাচাই করো।',
    stepsEn: [
      'Select any published semester sheet and search by Polytechnic name or 5-digit BTEB institute code.',
      'Pin your campus to Favorites for 1-tap access whenever new results publish.',
      'Filter rolls by Passed / Referred status and export a clean campus analytics card.',
    ],
    stepsBn: [
      'সেমিস্টার শিট বেছে নিয়ে পলিটেকনিকের নাম বা ৫-ডিজিট ইনস্টিটিউট কোড দিয়ে সার্চ করো।',
      'পরবর্তী রেজাল্ট দ্রুত দেখতে তোমার ক্যাম্পাস ফেভারিটে পিন করে রাখো।',
      'Passed বা Referred অনুযায়ী ফিল্টার করো এবং অ্যানালিটিক্স কার্ড শেয়ার করো।',
    ],
    faqs: [
      {
        questionEn: 'How are institute pass rates calculated?',
        questionBn: 'ইনস্টিটিউট পাসের হার কীভাবে হিসাব করা হয়?',
        answerEn:
          'Pass rate equals (Passed Rolls ÷ Total Rolls detected under that institute header) × 100 in the selected BTEB sheet.',
        answerBn:
          'নির্বাচিত শিটে ওই ইনস্টিটিউটের অধীনে মোট পাস করা রোলকে মোট পরীক্ষার্থীর রোল দিয়ে ভাগ করে শতাংশ বের করা হয়।',
      },
    ],
    relatedGuideSlug: 'bteb-probidhan-2022-cgpa-rules',
  },
  cgpa: {
    toolKey: 'cgpa',
    headingEn: 'Official BTEB Probidhan 2022 & 2016 CGPA Rules',
    headingBn: 'অফিশিয়াল বিটিইবি প্রবিধান ২০২২ ও ২০১৬ সিজিপিএ নিয়মাবলি',
    overviewEn:
      'Calculate exact Diploma in Engineering CGPA using official BTEB semester weights, simulate the average GPA required in remaining semesters to reach your dream CGPA, and export a crisp PNG scorecard.',
    overviewBn:
      'বিটিইবি-এর অফিশিয়াল সেমিস্টার ওয়েটেজ অনুযায়ী নির্ভুল সিজিপিএ বের করো এবং বাকি সেমিস্টারে কত জিপিএ তুললে কাঙ্ক্ষিত টার্গেট পূরণ হবে তা সিমুলেট করো।',
    stepsEn: [
      'Pick your regulation: Probidhan 2022 (5/5/10/10/20/20/20/10%) or Probidhan 2016 (5/5/5/10/15/20/25/15%).',
      'Enter completed semester GPAs (0.00–4.00); drafts auto-save privately on your device.',
      'Use Target CGPA Simulator to check feasibility for DUET eligibility (3.00+) or scholarship bands (3.75+).',
    ],
    stepsBn: [
      'তোমার প্রবিধান বেছে নাও: প্রবিধান ২০২২ বা প্রবিধান ২০১৬।',
      'সম্পন্ন সেমিস্টারগুলোর জিপিএ বসাও; ড্রাফট তোমার ডিভাইসেই সেভ হয়ে থাকবে।',
      'ডুয়েট যোগ্যতা (৩.০০+) বা বৃত্তির জন্য বাকি সেমিস্টারে কত জিপিএ লাগবে তা টার্গেট সিমুলেটরে দেখে নাও।',
    ],
    faqs: [
      {
        questionEn: 'Why is 5th, 6th, and 7th semester weight 20% each in Probidhan 2022?',
        questionBn: 'প্রবিধান ২০২২-এ ৫ম, ৬ষ্ঠ ও ৭ম সেমিস্টারের ওয়েট ২০% করে কেন?',
        answerEn:
          'BTEB gives higher credit weight to upper semesters because they focus on advanced core engineering technology courses rather than general foundation subjects.',
        answerBn:
          'উপরের সেমিস্টারগুলোতে নিজস্ব ডিপার্টমেন্টের মূল ইঞ্জিনিয়ারিং সাবজেক্ট বেশি থাকে, তাই বিটিইবি এগুলোতে বেশি ওয়েট দিয়েছে।',
      },
    ],
    relatedGuideSlug: 'bteb-probidhan-2022-cgpa-rules',
  },
  booklist: {
    toolKey: 'booklist',
    headingEn: 'How to Use Probidhan 2022 Booklist & Subject Code Decoder',
    headingBn: 'প্রবিধান ২০২২ বুকলিস্ট ও সাবজেক্ট কোড ডিকোডার ব্যবহারের নিয়ম',
    overviewEn:
      'Browse all 8 core BTEB Diploma departments (CST, Civil, EEE, Mechanical, Electronics, Power, RAC, Architecture), check credit & T-P-C breakdown, and decode any 5-digit referred code instantly.',
    overviewBn:
      '৮টি প্রধান পলিটেকনিক ডিপার্টমেন্টের প্রবিধান ২০২২ বুকলিস্ট, ক্রেডিট বণ্টন এবং যেকোনো ৫-ডিজিট রেফার্ড সাবজেক্ট কোডের নাম মুহূর্তেই খুঁজে বের করো।',
    stepsEn: [
      'Filter by department and semester (1st–8th) or type a 5-digit subject code like 25911 or 28521.',
      'Check T-P-C (Theory, Practical, Credit) hours to identify heavy-credit subjects early in the semester.',
      'Tap any subject code to plan your study schedule or verify referred exam details.',
    ],
    stepsBn: [
      'ডিপার্টমেন্ট ও সেমিস্টার বেছে নাও অথবা ২৫৯১১ বা ২৮৫২১-এর মতো ৫-ডিজিট কোড লিখে সার্চ করো।',
      'কোন সাবজেক্টের ক্রেডিট বেশি তা T-P-C কলাম দেখে সেমিস্টারের শুরুতেই বুঝে নাও।',
      'রেফার্ড বা বোর্ড ফাইনাল প্রস্তুতির জন্য কোড মিলিয়ে স্টাডি প্ল্যান সাজাও।',
    ],
    faqs: [
      {
        questionEn: 'What does T-P-C stand for in the BTEB booklist?',
        questionBn: 'বিটিইবি বুকলিস্টে T-P-C বলতে কী বোঝায়?',
        answerEn:
          'T = weekly Theory hours, P = weekly Practical lab hours, and C = subject Credit value used in GPA calculation.',
        answerBn:
          'T = সাপ্তাহিক থিওরি ক্লাস ঘণ্টা, P = সাপ্তাহিক প্র্যাকটিক্যাল ঘণ্টা এবং C = জিপিএ-এর জন্য সাবজেক্ট ক্রেডিট।',
      },
    ],
    relatedGuideSlug: 'bteb-tc-tf-pc-pf-marks-guide',
  },
  fee: {
    toolKey: 'fee',
    headingEn: 'BTEB Form Fill-up Fee Breakdown & Late Fine Rules',
    headingBn: 'বিটিইবি ফর্ম ফিলাপ ফি ও লেট ফাইন নিয়মাবলি',
    overviewEn:
      'Estimate your Diploma board final examination form fill-up fee across Regular, Referred (1–3 subjects), Irregular, and Late Fine scenarios before visiting your Polytechnic accounts desk.',
    overviewBn:
      'কলেজের হিসাব শাখায় যাওয়ার আগেই রেগুলার, রেফার্ড (১–৩ বিষয়), ইরেগুলার ও লেট ফাইনসহ সম্ভাব্য ফর্ম ফিলাপ ফি হিসাব করে নাও।',
    stepsEn: [
      'Select your semester, candidate type (Regular / Referred / Irregular), and whether late fee applies.',
      'Review itemized Board Exam Fee, Center Fee, and Referred Subject charges.',
      'Confirm final institute-specific notices on your college notice board before payment.',
    ],
    stepsBn: [
      'তোমার সেমিস্টার, পরীক্ষার্থীর ধরন (রেগুলার / রেফার্ড / ইরেগুলার) এবং লেট ফি প্রযোজ্য কি না বেছে নাও।',
      'বোর্ড ফি, কেন্দ্র ফি ও রেফার্ড ফি-এর আলাদা হিসাব দেখো।',
      'চূড়ান্ত জমার আগে নিজ প্রতিষ্ঠানের অফিশিয়াল নোটিশ মিলিয়ে নাও।',
    ],
    faqs: [
      {
        questionEn: 'Why can total institute payment differ slightly from base BTEB board fee?',
        questionBn: 'কলেজের মোট ফি কেন বোর্ডের মূল ফি থেকে কিছুটা ভিন্ন হতে পারে?',
        answerEn:
          'Institutes collect BTEB board exam fees alongside center fees, semester dues, or lab charges as announced in each semester notice.',
        answerBn:
          'বোর্ড ফির পাশাপাশি কেন্দ্র ফি, সেমিস্টার বেতন বা ল্যাব ফি যুক্ত হওয়ায় প্রতিষ্ঠানভেদে মোট অঙ্ক কিছুটা ভিন্ন হতে পারে।',
      },
    ],
    relatedGuideSlug: 'bteb-form-fillup-and-admit-card-guide',
  },
};
