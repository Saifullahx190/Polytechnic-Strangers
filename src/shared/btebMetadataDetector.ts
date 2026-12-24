/**
 * Smart BTEB Official PDF Filename & Page-1 Header Metadata Auto-Detector
 *
 * Pure, zero-dependency, Node ESM-safe utility that extracts Exam/Curriculum,
 * Semester (1–8), Regulation (2022/2016/2010), Exam Year, and Sheet Variant
 * (`regular` | `irregular` | `re-result` | `scrutiny`) from official BTEB PDF
 * filenames and Page-1 header text.
 *
 * Never silently guesses a semester when ambiguous — sets `needsReview: true`
 * and `semester: null` so admins never accidentally overwrite the wrong sheet.
 */

import { stripControlAndBidi } from './validation.ts';
import type {
  BtebExam,
  BtebRegulation,
  BtebSemester,
  BtebSheetVariant,
} from './btebResults.ts';

export interface DetectedBtebMetadata {
  exam: BtebExam;
  examDetected: boolean;
  semester: BtebSemester | null;
  semesterDetected: boolean;
  regulation: BtebRegulation;
  regulationDetected: boolean;
  sheetVariant: BtebSheetVariant;
  variantDetected: boolean;
  examYear?: string;
  examYearDetected: boolean;
  publishedDate?: string;
  publishedDateDetected: boolean;
  suggestedTitle: string;
  needsReview: boolean;
  reviewReasons: string[];
}

const MONTH_NAMES_RE =
  /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|floor|edition|copy|page|part|phase|shift)\b/i;

const WORD_ORDINALS: ReadonlyArray<{ pattern: RegExp; sem: BtebSemester }> = [
  { pattern: /\bfirst\b/i, sem: 1 },
  { pattern: /\bsecond\b/i, sem: 2 },
  { pattern: /\bthird\b/i, sem: 3 },
  { pattern: /\bfourth\b/i, sem: 4 },
  { pattern: /\bfifth\b/i, sem: 5 },
  { pattern: /\bsixth\b/i, sem: 6 },
  { pattern: /\bseventh\b/i, sem: 7 },
  { pattern: /\beighth\b/i, sem: 8 },
];

const BENGALI_ORDINALS: ReadonlyArray<{ pattern: RegExp; sem: BtebSemester }> = [
  { pattern: /১ম|প্রথম\s*(?:পর্ব|সেমিস্টার)|(?:পর্ব|সেমিস্টার)[\s:-]*১\b/, sem: 1 },
  { pattern: /২[য়য়]|দ্বিতীয়|দ্বিতীয়|(?:পর্ব|সেমিস্টার)[\s:-]*২\b/, sem: 2 },
  { pattern: /৩[য়য়]|তৃতীয়|তৃতীয়|(?:পর্ব|সেমিস্টার)[\s:-]*৩\b/, sem: 3 },
  { pattern: /৪র্থ|চতুর্থ|(?:পর্ব|সেমিস্টার)[\s:-]*৪\b/, sem: 4 },
  { pattern: /৫ম|পঞ্চম|(?:পর্ব|সেমিস্টার)[\s:-]*৫\b/, sem: 5 },
  { pattern: /৬ষ্ঠ|ষষ্ঠ|(?:পর্ব|সেমিস্টার)[\s:-]*৬\b/, sem: 6 },
  { pattern: /৭ম|সপ্তম|(?:পর্ব|সেমিস্টার)[\s:-]*৭\b/, sem: 7 },
  { pattern: /৮ম|অষ্টম|(?:পর্ব|সেমিস্টার)[\s:-]*৮\b/, sem: 8 },
];

function cleanText(raw: string | undefined, maxLen: number): string {
  if (!raw || typeof raw !== 'string') return '';
  return stripControlAndBidi(raw, false).slice(0, maxLen);
}

function detectSemesterInText(
  text: string,
  allowBareWordOrdinal: boolean,
): BtebSemester | null {
  if (!text) return null;

  // 1) Explicit "Sem 5", "Semester 8", "Sem-4", "Semester_7"
  const prefixMatch = text.match(/\b(?:sem(?:ester)?)[.\s_-]*([1-8])\b/i);
  if (prefixMatch) {
    return Number.parseInt(prefixMatch[1], 10) as BtebSemester;
  }

  // 2) Explicit "5th Semester", "8th Sem", "4th Term", "3rd পর্ব"
  const ordinalWithSem = text.match(
    /\b([1-8])(?:st|nd|rd|th)[\s._-]*(?:sem(?:ester)?|term|parba|p[ao]rbo)\b/i,
  );
  if (ordinalWithSem) {
    return Number.parseInt(ordinalWithSem[1], 10) as BtebSemester;
  }

  // 3) Explicit "5 Sem", "8 Semester"
  const digitBeforeSem = text.match(/\b([1-8])[\s._-]+(?:sem(?:ester)?)\b/i);
  if (digitBeforeSem) {
    return Number.parseInt(digitBeforeSem[1], 10) as BtebSemester;
  }

  // 4) Bengali ordinals (১ম–৮ম)
  for (const item of BENGALI_ORDINALS) {
    if (item.pattern.test(text)) {
      return item.sem;
    }
  }

  // 5) Standalone English ordinal (1st–8th) — guard against calendar dates like "5th May" or "1st January"
  const ordinalRe = /\b([1-8])(?:st|nd|rd|th)\b/gi;
  let match: RegExpExecArray | null;
  while ((match = ordinalRe.exec(text)) !== null) {
    const after = text.slice(match.index + match[0].length).replace(/^[\s,._-]+/, '');
    if (MONTH_NAMES_RE.test(after)) {
      continue;
    }
    return Number.parseInt(match[1], 10) as BtebSemester;
  }

  // 6) Word ordinals ("Fifth Semester", or bare "Fifth" in filenames)
  for (const item of WORD_ORDINALS) {
    const withSem = new RegExp(
      `${item.pattern.source}[\\s._-]*(?:sem(?:ester)?|term)`,
      'i',
    );
    if (withSem.test(text)) {
      return item.sem;
    }
    if (allowBareWordOrdinal && item.pattern.test(text)) {
      return item.sem;
    }
  }

  return null;
}

function detectRegulationInText(text: string): BtebRegulation | null {
  if (!text) return null;

  // Prefer explicit regulation / probidhan phrasing
  const explicitBefore = text.match(
    /\b(2022|2016|2010|2011)[\s._-]*(?:regulation|reg\.?|probidhan|প্রবিধান)\b/i,
  );
  if (explicitBefore) {
    const yr = explicitBefore[1];
    return yr === '2011' ? '2010' : (yr as BtebRegulation);
  }

  const explicitAfter = text.match(
    /(?:regulation|probidhan|reg\.?|প্রবিধান)[\s:._-]*(2022|2016|2010|2011)\b/i,
  );
  if (explicitAfter) {
    const yr = explicitAfter[1];
    return yr === '2011' ? '2010' : (yr as BtebRegulation);
  }

  // Fallback: standalone 2022 / 2016 / 2010 in filename (avoid picking exam year if 2025/2026)
  const standalone = text.match(/\b(2022|2016|2010)\b/);
  if (standalone) {
    return standalone[1] as BtebRegulation;
  }

  return null;
}

function detectVariantInText(text: string): {
  variant: BtebSheetVariant;
  detected: boolean;
} {
  if (!text) return { variant: 'regular', detected: false };

  // 1) Re-Scrutiny / Scrutiny
  if (
    /\b(?:re[\s._-]*scrutiny|rescrutiny|scrutiny)\b/i.test(text) ||
    /পুন[ঃ:]?\s*নিরীক্ষণ/.test(text)
  ) {
    return { variant: 'scrutiny', detected: true };
  }

  // 2) Re-Result / Revised / Correction (takes precedence over combined "re RESULT 8th Irr" so Regular, Irregular, and Re-Result never collide)
  if (
    /\b(?:re[\s._-]*result|reresult|revised[\s._-]*result|re[\s._-]*published|corrigendum|correction)\b/i.test(
      text,
    ) ||
    /(?:^|[\s._-])re[\s._-]+result\b/i.test(text) ||
    /সংশোধিত|পুন[ঃ:]?\s*ফলাফল/.test(text)
  ) {
    return { variant: 're-result', detected: true };
  }

  // 3) Irregular / Irr
  if (
    /\b(?:irr(?:egular)?)\b/i.test(text) ||
    /অনি[য়য়]মিত/.test(text)
  ) {
    return { variant: 'irregular', detected: true };
  }

  // 4) Explicit Regular
  if (/\b(?:reg(?:ular)?)\b/i.test(text) && !/\breg(?:ulation)?[\s:._-]*20\d{2}\b/i.test(text)) {
    if (/\bregular\b/i.test(text) || /নি[য়য়]মিত/.test(text)) {
      return { variant: 'regular', detected: true };
    }
  }

  return { variant: 'regular', detected: false };
}

function detectExamInText(text: string): BtebExam | null {
  if (!text) return null;
  if (/\btextile\b/i.test(text)) return 'Diploma in Textile Engineering';
  if (/\b(?:agriculture|agri)\b/i.test(text)) return 'Diploma in Agriculture';
  if (/\bfisheries\b/i.test(text)) return 'Diploma in Fisheries';
  if (/\bforestry\b/i.test(text)) return 'Diploma in Forestry';
  if (/\blivestock\b/i.test(text)) return 'Diploma in Livestock';
  if (/\b(?:tourism|hospitality)\b/i.test(text)) {
    return 'Diploma in Tourism & Hospitality';
  }
  if (/\b(?:diploma\s+in\s+engineering|engineering|polytechnic)\b/i.test(text)) {
    return 'Diploma in Engineering';
  }
  return null;
}

function detectExamYearInText(
  text: string,
  detectedRegulation: BtebRegulation | null,
): string | undefined {
  if (!text) return undefined;

  // 1) Academic session range like "2025-2026" or "2024-25"
  const rangeMatch = text.match(/\b(202[0-9])\s*[-/]\s*(202[0-9]|[2-3][0-9])\b/);
  if (rangeMatch) {
    const startYear = rangeMatch[1];
    const endRaw = rangeMatch[2];
    const endYear = endRaw.length === 2 ? `20${endRaw}` : endRaw;
    const startNum = Number.parseInt(startYear, 10);
    const endNum = Number.parseInt(endYear, 10);
    if (endNum >= startNum && endNum <= startNum + 2) {
      return `${startYear}-${endYear}`;
    }
  }

  // 2) Strip regulation phrases so "2022 Regulation" isn't mistaken for Exam Year
  const withoutReg = text
    .replace(/\b(?:2022|2016|2010|2011)[\s._-]*(?:regulation|reg\.?|probidhan|প্রবিধান)\b/gi, ' ')
    .replace(/(?:regulation|probidhan|reg\.?|প্রবিধান)[\s:._-]*(?:2022|2016|2010|2011)\b/gi, ' ');

  // 3) Explicit exam/held/result year
  const explicitYear = withoutReg.match(
    /(?:exam(?:ination)?|held|result|published|session|year)[^0-9]{0,24}\b(202[3-9]|203[0-5])\b/i,
  );
  if (explicitYear) {
    return explicitYear[1];
  }

  // 4) Standalone recent year (2023–2035) distinct from regulation year
  const recentYears = withoutReg.match(/\b(202[3-9]|203[0-5])\b/g);
  if (recentYears && recentYears.length > 0) {
    const preferred = recentYears.find((y) => y !== detectedRegulation) ?? recentYears[0];
    return preferred;
  }

  return undefined;
}

const BENGALI_TO_ASCII_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const MONTH_NAME_TO_NUM: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function toAsciiDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => BENGALI_TO_ASCII_DIGITS[ch] ?? ch);
}

function formatValidatedIsoDate(
  year: number,
  month: number,
  day: number,
): string | undefined {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < 2010 ||
    year > 2040 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return undefined;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return undefined;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Extracts official BTEB Page-1 publication date and normalizes it to ISO `YYYY-MM-DD`.
 * Supports `Date : 15-12-2026`, `Date: 15/12/2026`, `Date: 2026-12-15`,
 * `Date: 15 December 2026`, `Date: Dec 15, 2026`, and Bengali `তারিখ : ১৫-১২-২০২৬`.
 */
export function detectPublishedDateInText(text: string): string | undefined {
  if (!text) return undefined;
  const ascii = toAsciiDigits(text);

  // 1) Explicit labeled DD-MM-YYYY / DD/MM/YYYY / DD.MM.YYYY (e.g., `Date : 15-12-2026`)
  const labeledDmy = ascii.match(
    /(?:\b(?:published\s+)?date|তারিখ)\s*[:=\-–—]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(20\d{2})\b/i,
  );
  if (labeledDmy) {
    const iso = formatValidatedIsoDate(
      Number.parseInt(labeledDmy[3], 10),
      Number.parseInt(labeledDmy[2], 10),
      Number.parseInt(labeledDmy[1], 10),
    );
    if (iso) return iso;
  }

  // 2) Explicit labeled ISO YYYY-MM-DD / YYYY/MM/DD (e.g., `Date: 2026-12-15`)
  const labeledIso = ascii.match(
    /(?:\b(?:published\s+)?date|তারিখ)\s*[:=\-–—]\s*(20\d{2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})\b/i,
  );
  if (labeledIso) {
    const iso = formatValidatedIsoDate(
      Number.parseInt(labeledIso[1], 10),
      Number.parseInt(labeledIso[2], 10),
      Number.parseInt(labeledIso[3], 10),
    );
    if (iso) return iso;
  }

  // 3) Explicit labeled "15 December 2026" or "15 Dec, 2026"
  const labeledDayMonthYear = ascii.match(
    /(?:\b(?:published\s+)?date|তারিখ)\s*[:=\-–—]\s*(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9}),?\s+(20\d{2})\b/i,
  );
  if (labeledDayMonthYear) {
    const monthNum = MONTH_NAME_TO_NUM[labeledDayMonthYear[2].toLowerCase()];
    if (monthNum) {
      const iso = formatValidatedIsoDate(
        Number.parseInt(labeledDayMonthYear[3], 10),
        monthNum,
        Number.parseInt(labeledDayMonthYear[1], 10),
      );
      if (iso) return iso;
    }
  }

  // 4) Explicit labeled "Dec 15, 2026" or "December 15 2026"
  const labeledMonthDayYear = ascii.match(
    /(?:\b(?:published\s+)?date|তারিখ)\s*[:=\-–—]\s*([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})\b/i,
  );
  if (labeledMonthDayYear) {
    const monthNum = MONTH_NAME_TO_NUM[labeledMonthDayYear[1].toLowerCase()];
    if (monthNum) {
      const iso = formatValidatedIsoDate(
        Number.parseInt(labeledMonthDayYear[3], 10),
        monthNum,
        Number.parseInt(labeledMonthDayYear[2], 10),
      );
      if (iso) return iso;
    }
  }

  return undefined;
}

function buildSuggestedTitle(
  filename: string,
  exam: BtebExam,
  semester: BtebSemester | null,
  regulation: BtebRegulation,
  sheetVariant: BtebSheetVariant,
  examYear?: string,
): string {
  const cleanedFile = filename
    .replace(/\.pdf$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleanedFile.length >= 6 && cleanedFile.length <= 88) {
    return cleanedFile;
  }

  const variantSuffix =
    sheetVariant === 'irregular'
      ? ' · Irregular'
      : sheetVariant === 're-result'
        ? ' · Re-Result'
        : sheetVariant === 'scrutiny'
          ? ' · Scrutiny'
          : '';
  const semText = semester ? `Sem ${semester}` : 'Review Sem';
  const yrText = examYear ? ` · ${examYear}` : '';
  return `${exam} · ${semText} (${regulation}${variantSuffix}${yrText})`.slice(0, 96);
}

/**
 * Auto-detects official BTEB result sheet metadata from the PDF filename and
 * optional Page-1 header text.
 *
 * Filename signals are checked first (normalized separators -> spaces), with
 * Page-1 text filling in missing fields or overriding generic filenames.
 */
export function detectBtebSheetMetadata(
  filename: string,
  page1Text?: string,
): DetectedBtebMetadata {
  const rawName = cleanText(filename, 200);
  const nameWithoutExt = rawName.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
  const headerSlice = cleanText(page1Text, 2400);

  // Semester detection: check filename first, then Page-1 header
  const semFromName = detectSemesterInText(nameWithoutExt, true);
  const semFromPage1 = detectSemesterInText(headerSlice, false);
  const semester = semFromName ?? semFromPage1;
  const semesterDetected = semester !== null;

  // Regulation detection: check filename first, then Page-1 header
  const regFromName = detectRegulationInText(nameWithoutExt);
  const regFromPage1 = detectRegulationInText(headerSlice);
  const regulation: BtebRegulation = regFromName ?? regFromPage1 ?? '2022';
  const regulationDetected = regFromName !== null || regFromPage1 !== null;

  // Variant detection: check filename first, then Page-1 header
  const varFromName = detectVariantInText(nameWithoutExt);
  const varFromPage1 = detectVariantInText(headerSlice);
  const sheetVariant: BtebSheetVariant = varFromName.detected
    ? varFromName.variant
    : varFromPage1.detected
      ? varFromPage1.variant
      : 'regular';
  const variantDetected = varFromName.detected || varFromPage1.detected;

  // Exam detection: Page-1 official header is very reliable for curriculum, fallback to filename
  const examFromName = detectExamInText(nameWithoutExt);
  const examFromPage1 = detectExamInText(headerSlice);
  const exam: BtebExam = examFromPage1 ?? examFromName ?? 'Diploma in Engineering';
  const examDetected = examFromPage1 !== null || examFromName !== null;

  // Exam year detection: check filename then Page-1 header
  const yearFromName = detectExamYearInText(nameWithoutExt, regulation);
  const yearFromPage1 = detectExamYearInText(headerSlice, regulation);
  const examYear = yearFromName ?? yearFromPage1;
  const examYearDetected = Boolean(examYear);

  // Published date detection: prefer Page-1 official header (`Date : 15-12-2026`), fallback to filename
  const pubDateFromPage1 = detectPublishedDateInText(headerSlice);
  const pubDateFromName = detectPublishedDateInText(rawName);
  const publishedDate = pubDateFromPage1 ?? pubDateFromName;
  const publishedDateDetected = Boolean(publishedDate);

  const reviewReasons: string[] = [];
  if (!semesterDetected) {
    reviewReasons.push('Semester not detected — please select 1st–8th before publishing.');
  }

  const suggestedTitle = buildSuggestedTitle(
    rawName,
    exam,
    semester,
    regulation,
    sheetVariant,
    examYear,
  );

  return {
    exam,
    examDetected,
    semester,
    semesterDetected,
    regulation,
    regulationDetected,
    sheetVariant,
    variantDetected,
    examYear,
    examYearDetected,
    publishedDate,
    publishedDateDetected,
    suggestedTitle,
    needsReview: reviewReasons.length > 0,
    reviewReasons,
  };
}
