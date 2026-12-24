/**
 * Zero-PII Latest Published BTEB Results Feed helper & bilingual SEO FAQ content.
 *
 * Pure, zero-DOM, Node.js ESM-safe module with explicit `.ts` imports.
 */

import {
  formatBtebSheetVariantLabel,
  type BtebDatasetSummary,
  type BtebExam,
  type BtebRegulation,
  type BtebSemester,
  type BtebSheetVariant,
} from './btebResults.ts';

export interface LatestResultFeedItem {
  id: string;
  title: string;
  exam: BtebExam;
  semester: BtebSemester;
  regulation: BtebRegulation;
  sheetVariant: BtebSheetVariant;
  variantLabel: string;
  examYear?: string;
  publishedDate?: string;
  uploadedAt: number;
  totalRolls: number;
  passedCount: number;
  referredCount: number;
  passRatePct: number;
  instituteCount: number;
}

function parsePublishedDateTimestamp(raw?: string): number {
  if (!raw || typeof raw !== 'string') return 0;
  const trimmed = raw.trim();
  if (!trimmed) return 0;

  // ISO YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    const t = Date.UTC(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3]),
    );
    return Number.isFinite(t) ? t : 0;
  }

  // DD/MM/YYYY or DD-MM-YYYY (common in BTEB official PDFs)
  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const t = Date.UTC(
      Number(dmyMatch[3]),
      Number(dmyMatch[2]) - 1,
      Number(dmyMatch[1]),
    );
    return Number.isFinite(t) ? t : 0;
  }

  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Builds a strictly zero-PII, newest-first list of published BTEB result sheets.
 * Only allows public aggregate metadata (never roll numbers, student names, or PII).
 */
export function buildLatestResultsFeed(
  datasets: readonly BtebDatasetSummary[],
): LatestResultFeedItem[] {
  const mapped: Array<LatestResultFeedItem & { _pubTs: number }> = datasets.map(
    (ds) => {
      const totalRolls = Math.max(0, Math.floor(ds.totalRolls || 0));
      const passedCount = Math.max(0, Math.floor(ds.passedCount || 0));
      const referredCount = Math.max(0, Math.floor(ds.referredCount || 0));
      const passRatePct =
        totalRolls > 0
          ? Number(((passedCount / totalRolls) * 100).toFixed(1))
          : 0;
      const variant: BtebSheetVariant = ds.sheetVariant ?? 'regular';

      return {
        id: String(ds.id),
        title: String(ds.title || `${ds.exam} — Semester ${ds.semester}`),
        exam: ds.exam,
        semester: ds.semester,
        regulation: ds.regulation,
        sheetVariant: variant,
        variantLabel: formatBtebSheetVariantLabel(variant),
        ...(ds.examYear ? { examYear: String(ds.examYear) } : {}),
        ...(ds.publishedDate ? { publishedDate: String(ds.publishedDate) } : {}),
        uploadedAt: Number.isFinite(ds.uploadedAt) ? ds.uploadedAt : 0,
        totalRolls,
        passedCount,
        referredCount,
        passRatePct,
        instituteCount: Math.max(0, Math.floor(ds.instituteCount || 0)),
        _pubTs: parsePublishedDateTimestamp(ds.publishedDate),
      };
    },
  );

  mapped.sort((a, b) => {
    if (b._pubTs !== a._pubTs) return b._pubTs - a._pubTs;
    if (b.uploadedAt !== a.uploadedAt) return b.uploadedAt - a.uploadedAt;
    if (b.semester !== a.semester) return b.semester - a.semester;
    return a.title.localeCompare(b.title);
  });

  return mapped.map(({ _pubTs: _ignore, ...clean }) => clean);
}

export interface LatestResultsFaqItem {
  questionEn: string;
  questionBn: string;
  answerEn: string;
  answerBn: string;
}

export const LATEST_RESULTS_PUBLISH_GUIDE_STEPS: ReadonlyArray<{
  titleEn: string;
  titleBn: string;
  bodyEn: string;
  bodyBn: string;
}> = [
  {
    titleEn: '1. Official BTEB Board PDF Release',
    titleBn: '১. বিটিইবি বোর্ডের অফিসিয়াল পিডিএফ প্রকাশ',
    bodyEn:
      'Bangladesh Technical Education Board (bteb.gov.bd) publishes Diploma-in-Engineering, Textile, Agriculture, and Tourism results as multi-megabyte semester-wise PDF gazettes grouped by 5-digit institute codes.',
    bodyBn:
      'বাংলাদেশ কারিগরি শিক্ষা বোর্ড (bteb.gov.bd) ডিপ্লোমা-ইন-ইঞ্জিনিয়ারিং, টেক্সটাইল, অ্যাগ্রিকালচার ও ট্যুরিজম রেজাল্টগুলো ৫-ডিজিট ইনস্টিটিউট কোড অনুযায়ী সেমিস্টার-ভিত্তিক পিডিএফ গেজেট আকারে প্রকাশ করে।',
  },
  {
    titleEn: '2. Instant O(1) Roll & Institute Indexing',
    titleBn: '২. তাৎক্ষণিক O(1) রোল ও ইনস্টিটিউট ইনডেক্সিং',
    bodyEn:
      'As soon as a PDF sheet is published, Polytechnic Strangers indexes every roll number, GPA, referred subject code ((T)/(P)), and anonymized institute pass rate so students never have to download 50MB PDFs on slow mobile data.',
    bodyBn:
      'অফিসিয়াল পিডিএফ প্রকাশের সাথে সাথেই পলিটেকনিক স্ট্রেঞ্জার্স প্রতিটি রোল, জিপিএ, রেফার্ড বিষয় কোড ((T)/(P)) এবং ইনস্টিটিউট পাশের হার ইনডেক্স করে, যাতে ৫০ এমবি পিডিএফ না নামিয়েই ১০ মিলিসেকেন্ডে রেজাল্ট দেখা যায়।',
  },
  {
    titleEn: '3. Regular, Irregular, Re-Result & Scrutiny Tracking',
    titleBn: '৩. রেগুলার, ইরেগুলার, রি-রেজাল্ট ও বোর্ড চ্যালেঞ্জ ট্র্যাকিং',
    bodyEn:
      'Every published gazette keeps its own distinct variant badge (Regular, Irregular, Re-Result, or Scrutiny) so supplementary or board-challenge updates never overwrite earlier semester results.',
    bodyBn:
      'প্রতিটি প্রকাশিত গেজেট আলাদা ভ্যারিয়েন্ট ব্যাজ (Regular, Irregular, Re-Result বা Scrutiny) নিয়ে সংরক্ষিত থাকে, ফলে সাপ্লিমেন্টারি বা বোর্ড চ্যালেঞ্জের রেজাল্ট আগের রেজাল্ট মুছে ফেলে না।',
  },
] as const;

export const LATEST_RESULTS_FAQS: readonly LatestResultsFaqItem[] = [
  {
    questionEn: 'How quickly do newly published BTEB Diploma results appear here?',
    questionBn: 'নতুন প্রকাশিত বিটিইবি ডিপ্লোমা রেজাল্ট কত দ্রুত এখানে দেখা যায়?',
    answerEn:
      'New sheets appear in the Latest Results Feed immediately once indexed from the official BTEB PDF gazette, sorted newest-first with live pass-rate bars and 1-tap Roll, Institute, and GPA Merit shortcuts.',
    answerBn:
      'অফিসিয়াল বিটিইবি পিডিএফ গেজেট ইনডেক্স হওয়ার সাথে সাথেই নতুন শিটগুলো লেটেস্ট রেজাল্ট ফিডে সবার উপরে দেখা যায়—রোল চেক, ইনস্টিটিউট স্ট্যাটস ও জিপিএ মেরিট লিংকসহ।',
  },
  {
    questionEn: 'What is the difference between Regular, Irregular, and Re-Result sheets?',
    questionBn: 'রেগুলার, ইরেগুলার এবং রি-রেজাল্ট শিটের পার্থক্য কী?',
    answerEn:
      'Regular sheets cover current-semester students, Irregular sheets cover students retaking pending referred subjects from earlier regulations (2016/2010 or earlier semesters), and Re-Result/Scrutiny sheets publish updated board-challenge outcomes.',
    answerBn:
      'রেগুলার শিটে নিয়মিত পর্বের শিক্ষার্থী, ইরেগুলার শিটে পূর্ববর্তী প্রবিধান বা রেফার্ড পরীক্ষা দেওয়া শিক্ষার্থী এবং রি-রেজাল্ট/স্ক্রুটিনি শিটে বোর্ড চ্যালেঞ্জের আপডেটেড ফলাফল প্রকাশিত হয়।',
  },
  {
    questionEn: 'Does this feed expose any personal student names or phone numbers?',
    questionBn: 'এই রেজাল্ট ফিডে কি কোনো শিক্ষার্থীর ব্যক্তিগত নাম বা ফোন নম্বর থাকে?',
    answerEn:
      'Never. The Latest Published Results Feed strictly displays anonymized board-level counts (total rolls, passed count, referred count, and pass percentage) with zero personal student identifiers.',
    answerBn:
      'কখনোই না। এই ফিডে কেবল বোর্ড-ভিত্তিক মোট পরিসংখ্যান (মোট পরীক্ষার্থী, পাস, রেফার্ড ও পাশের হার) দেখানো হয়—কোনো ব্যক্তিগত নাম বা ফোন নম্বর সংরক্ষণ করা হয় না।',
  },
] as const;
