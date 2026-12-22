import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  RefreshCw,
  Share2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  SEMESTER_NUMBERS,
  SEMESTER_ORDINALS_BN,
  SEMESTER_ORDINALS_EN,
  type SemesterNumber,
} from '../../shared/btebToolkit';
import {
  LATE_CLASS_EXCUSES,
  generateSemesterFortune,
  pickRandomExcuse,
} from '../../shared/btebUtilities';
import { DEPARTMENTS, type Department } from '../../shared/constants';
import { getShortDepartmentName } from '../../shared/departmentTheme';
import type { UiLanguage } from '../../shared/i18n';

interface BtebFunToolsTabProps {
  lang: UiLanguage;
  defaultDepartment: Department;
  onCardExported: (message: string) => void;
}

export function BtebFunToolsTab({
  lang,
  defaultDepartment,
  onCardExported,
}: BtebFunToolsTabProps) {
  // 1. Semester Vibe Fortune state
  const [department, setDepartment] = useState<Department>(
    defaultDepartment && defaultDepartment !== 'Any Department'
      ? defaultDepartment
      : 'CST / Computer',
  );
  const [semester, setSemester] = useState<SemesterNumber>(4);
  const [fortuneSeed, setFortuneSeed] = useState<number>(0);
  const [exporting, setExporting] = useState(false);

  const fortune = useMemo(
    () => generateSemesterFortune(department, semester, fortuneSeed),
    [department, semester, fortuneSeed],
  );

  // 2. Late-Class / Lab Excuse Generator state
  const [currentExcuse, setCurrentExcuse] = useState(LATE_CLASS_EXCUSES[0]);
  const [copiedExcuse, setCopiedExcuse] = useState(false);

  const canShareFiles =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleExportFortune = async (preferShare: boolean) => {
    setExporting(true);
    try {
      const { exportSemesterFortuneCardPng } = await import(
        '../../utils/btebCardExport'
      );
      const result = await exportSemesterFortuneCardPng({
        department,
        semester,
        titleEn: fortune.titleEn,
        titleBn: fortune.titleBn,
        badgeCode: fortune.badgeCode,
        fortuneEn: fortune.fortuneEn,
        fortuneBn: fortune.fortuneBn,
        chaTolerance: fortune.chaTolerance,
        lastNightPower: fortune.lastNightPower,
        vivaLuck: fortune.vivaLuck,
        lang,
        preferShare,
      });
      if (result === 'shared') {
        onCardExported(
          lang === 'bn'
            ? 'সেমিস্টার ভাইব স্টোরি কার্ড শেয়ার হয়েছে!'
            : 'Semester Vibe Story Card shared!',
        );
      } else if (result === 'downloaded') {
        onCardExported(
          lang === 'bn'
            ? '৯:১৬ ভাইব স্টোরি কার্ড (PNG) ডাউনলোড হয়েছে!'
            : '9:16 Vibe Story Card PNG downloaded!',
        );
      }
    } finally {
      setExporting(false);
    }
  };

  const handleCopyExcuse = async () => {
    const text = lang === 'bn' ? currentExcuse.textBn : currentExcuse.textEn;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedExcuse(true);
      window.setTimeout(() => setCopiedExcuse(false), 1800);
    } catch {
      // Clipboard fallback unavailable in restricted iframes
    }
  };

  const deptShort =
    department === 'Any Department'
      ? lang === 'bn'
        ? 'ডিপ্লোমা'
        : 'Diploma'
      : getShortDepartmentName(department);
  const semLabel =
    lang === 'bn'
      ? `${SEMESTER_ORDINALS_BN[semester - 1]} সেমিস্টার`
      : `${SEMESTER_ORDINALS_EN[semester - 1]} Semester`;

  return (
    <div
      data-testid="toolkit-fun-panel"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
    >
      {/* ================================================================ */}
      {/* LEFT 7 COLS: SEMESTER VIBE FORTUNE 9:16 STORY CARD               */}
      {/* ================================================================ */}
      <section
        data-testid="semester-fortune-card"
        className="lg:col-span-7 rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base sm:text-lg font-semibold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'সেমিস্টার ভাইব ফরচুন (৯:১৬ স্টোরি কার্ড)'
                  : 'Semester Vibe Fortune (9:16 Story Card)'}
              </span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {lang === 'bn'
                ? 'ডিপার্টমেন্ট ও সেমিস্টার বেছে তোমার ইঞ্জিনিয়ারিং ভাইব মিটার দেখো এবং PNG এক্সপোর্ট করো।'
                : 'Pick your department & semester for a Polytechnic vibe forecast and export a 9:16 Story PNG.'}
            </p>
          </div>

          <button
            type="button"
            data-testid="reroll-fortune-btn"
            onClick={() => setFortuneSeed((prev) => prev + 1)}
            className="min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a] hover:border-emerald-500/40 text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'আরেকটা দেখো' : 'Re-roll'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-zinc-600 dark:text-zinc-400">
              {lang === 'bn' ? 'ডিপার্টমেন্ট' : 'Department'}
            </span>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value as Department)}
              data-testid="fortune-dept-select"
              className="w-full min-h-[42px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 text-sm text-zinc-900 dark:text-zinc-100"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-zinc-600 dark:text-zinc-400">
              {lang === 'bn' ? 'সেমিস্টার' : 'Semester'}
            </span>
            <select
              value={semester}
              onChange={(e) =>
                setSemester(Number(e.target.value) as SemesterNumber)
              }
              data-testid="fortune-semester-select"
              className="w-full min-h-[42px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 text-sm text-zinc-900 dark:text-zinc-100"
            >
              {SEMESTER_NUMBERS.map((sem) => (
                <option key={sem} value={sem}>
                  {lang === 'bn'
                    ? `${SEMESTER_ORDINALS_BN[sem - 1]} সেমিস্টার`
                    : `${SEMESTER_ORDINALS_EN[sem - 1]} Semester`}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Live Studio Dark Blueprint Preview */}
        <div
          data-testid="fortune-preview-box"
          className="rounded-2xl border border-white/[0.08] bg-[#0b0e14] text-zinc-100 p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
            <span className="text-emerald-400 font-semibold">
              {fortune.badgeCode} · {deptShort}
            </span>
            <span className="text-zinc-400">{semLabel}</span>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-display text-lg sm:text-xl font-bold text-white">
              {lang === 'bn' ? fortune.titleBn : fortune.titleEn}
            </h3>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              “{lang === 'bn' ? fortune.fortuneBn : fortune.fortuneEn}”
            </p>
          </div>

          {/* 3 Engineering Vibe Meters */}
          <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
            {[
              {
                label: lang === 'bn' ? 'চা টলারেন্স' : 'Cha Tolerance',
                value: fortune.chaTolerance,
              },
              {
                label:
                  lang === 'bn'
                    ? 'লাস্ট-নাইট স্টাডি পাওয়ার'
                    : 'Last-Night Study Power',
                value: fortune.lastNightPower,
              },
              {
                label: lang === 'bn' ? 'বোর্ড ভাইভা লাক' : 'Board Viva Luck',
                value: fortune.vivaLuck,
              },
            ].map((meter) => (
              <div key={meter.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300 font-medium">
                    {meter.label}
                  </span>
                  <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                    {meter.value}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-200"
                    style={{ width: `${meter.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={exporting}
            data-testid="export-fortune-png-btn"
            onClick={() => handleExportFortune(false)}
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>
              {lang === 'bn'
                ? '৯:১৬ স্টোরি কার্ড PNG সেভ করো'
                : 'Save 9:16 Story Card (PNG)'}
            </span>
          </button>

          {canShareFiles && (
            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExportFortune(true)}
              className="min-h-[44px] px-4 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-stone-50 dark:bg-[#191e2a] text-zinc-800 dark:text-zinc-100 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>{lang === 'bn' ? 'শেয়ার' : 'Share'}</span>
            </button>
          )}
        </div>
      </section>

      {/* ================================================================ */}
      {/* RIGHT 5 COLS: LATE-CLASS / LAB EXCUSE GENERATOR                  */}
      {/* ================================================================ */}
      <section
        data-testid="excuse-generator-card"
        className="lg:col-span-5 rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-4"
      >
        <div className="space-y-1">
          <h2 className="font-display text-base sm:text-lg font-semibold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {lang === 'bn'
                ? 'লেট-ক্লাস ও ল্যাব এক্সকিউজ জেনারেটর'
                : 'Late-Class / Lab Excuse Generator'}
            </span>
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            {lang === 'bn'
              ? 'ক্যাম্পাস আড্ডার মজার ও ভদ্র পলিটেকনিক অজুহাত — ১-ট্যাপে কপি করো।'
              : 'Lighthearted Bangla/Banglish Polytechnic excuses — 1-tap copy for campus banter.'}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-4 space-y-2.5">
          <span className="inline-block font-mono text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
            {currentExcuse.tag}
          </span>
          <p
            data-testid="excuse-output-text"
            className="text-sm sm:text-[15px] font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed"
          >
            “{lang === 'bn' ? currentExcuse.textBn : currentExcuse.textEn}”
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="excuse-next-btn"
            onClick={() => {
              setCopiedExcuse(false);
              setCurrentExcuse((prev) => pickRandomExcuse(prev.id));
            }}
            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'নতুন এক্সকিউজ' : 'Next Excuse'}</span>
          </button>

          <button
            type="button"
            data-testid="excuse-copy-btn"
            onClick={handleCopyExcuse}
            className="min-h-[44px] px-4 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-stone-50 dark:bg-[#191e2a] hover:border-emerald-500/40 text-zinc-800 dark:text-zinc-100 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copiedExcuse ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>{lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
              </>
            )}
          </button>
        </div>
      </section>
    </div>
  );
}
