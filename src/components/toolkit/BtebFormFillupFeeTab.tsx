import { useMemo, useState } from 'react';
import { Banknote, Info, Minus, Plus, Receipt } from 'lucide-react';
import {
  calculateBtebFormFillupFee,
  type FormFillupMode,
  type FormFillupSemesterTier,
} from '../../shared/btebAcademicTools';
import type { UiLanguage } from '../../shared/i18n';

interface BtebFormFillupFeeTabProps {
  lang: UiLanguage;
}

export function BtebFormFillupFeeTab({ lang }: BtebFormFillupFeeTabProps) {
  const [mode, setMode] = useState<FormFillupMode>('regular');
  const [semesterTier, setSemesterTier] =
    useState<FormFillupSemesterTier>('sem_4_7');
  const [referredCount, setReferredCount] = useState<number>(2);
  const [includeCenterFee, setIncludeCenterFee] = useState<boolean>(true);
  const [customCenterFee, setCustomCenterFee] = useState<string>('');
  const [includeLateFee, setIncludeLateFee] = useState<boolean>(false);

  const parsedCustomCenter = useMemo(() => {
    const trimmed = customCenterFee.trim();
    if (!trimmed) return undefined;
    const n = Number.parseInt(trimmed, 10);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  }, [customCenterFee]);

  const breakdown = useMemo(
    () =>
      calculateBtebFormFillupFee({
        mode,
        semesterTier,
        referredSubjectCount: referredCount,
        includeCenterFee,
        customCenterFeeBdt: parsedCustomCenter,
        includeLateFee,
      }),
    [
      mode,
      semesterTier,
      referredCount,
      includeCenterFee,
      parsedCustomCenter,
      includeLateFee,
    ],
  );

  return (
    <section
      data-testid="toolkit-fee-panel"
      className="space-y-4"
    >
      <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f] p-4 sm:p-5 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
            <Banknote className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {lang === 'bn'
                ? 'বিটিইবি ফর্ম ফিলাপ ফি ক্যালকুলেটর'
                : 'BTEB Form Fill-up Fee Estimator'}
            </span>
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {lang === 'bn'
              ? 'নিয়মিত (Regular) এবং অনিয়মিত / রেফার্ড (১–৮ বিষয়) পরীক্ষার্থীদের বোর্ড পরীক্ষা, কেন্দ্র ও বিলম্ব ফির স্বচ্ছ হিসাব (BDT)।'
              : 'Transparent BDT estimate for Regular and Irregular / Referred (1–8 subjects) BTEB Diploma board form fill-up, center, and late fees.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Controls */}
          <div className="lg:col-span-7 space-y-4">
            {/* Regular vs Referred Mode */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                {lang === 'bn' ? 'পরীক্ষার্থীর ধরন' : 'Candidate Category'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode('regular')}
                  data-testid="fee-mode-regular"
                  className={`min-h-[44px] px-3 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    mode === 'regular'
                      ? 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {lang === 'bn' ? 'নিয়মিত (Regular)' : 'Regular Student'}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('referred')}
                  data-testid="fee-mode-referred"
                  className={`min-h-[44px] px-3 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    mode === 'referred'
                      ? 'border-amber-500 bg-amber-500/12 text-amber-700 dark:text-amber-300'
                      : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {lang === 'bn'
                    ? 'অনিয়মিত / রেফার্ড'
                    : 'Irregular / Referred'}
                </button>
              </div>
            </div>

            {/* Semester Tier (for Regular) OR Referred Subject Count (for Referred) */}
            {mode === 'regular' ? (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  {lang === 'bn' ? 'পর্ব / সেমিস্টার স্তর' : 'Semester Exam Tier'}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      [
                        'sem_1_3',
                        lang === 'bn' ? '১ম – ৩য় পর্ব' : '1st – 3rd Sem',
                      ],
                      [
                        'sem_4_7',
                        lang === 'bn' ? '৪র্থ – ৭ম পর্ব' : '4th – 7th Sem',
                      ],
                      [
                        'sem_8',
                        lang === 'bn'
                          ? '৮ম পর্ব (ফাইনাল)'
                          : '8th Sem (Final)',
                      ],
                    ] as const
                  ).map(([tier, label]) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setSemesterTier(tier)}
                      className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        semesterTier === tier
                          ? 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  {lang === 'bn'
                    ? 'রেফার্ড বিষয়ের সংখ্যা (১ – ৮টি)'
                    : 'Number of Referred Subjects (1 – 8)'}
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={referredCount <= 1}
                    onClick={() => setReferredCount((c) => Math.max(1, c - 1))}
                    aria-label="Decrease referred subjects"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-800 dark:text-zinc-200 disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <div className="flex-1 text-center rounded-xl border border-amber-500/35 bg-amber-500/10 py-2.5">
                    <span className="font-mono text-xl font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                      {referredCount}
                    </span>
                    <span className="text-xs text-zinc-600 dark:text-zinc-400 ml-2">
                      {lang === 'bn' ? 'টি বিষয়' : referredCount === 1 ? 'subject' : 'subjects'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={referredCount >= 8}
                    onClick={() => setReferredCount((c) => Math.min(8, c + 1))}
                    aria-label="Increase referred subjects"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-800 dark:text-zinc-200 disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Optional Center & Late Fee Toggles */}
            <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/75 dark:bg-[#0b0e14] p-3.5 space-y-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {lang === 'bn'
                      ? 'কেন্দ্র ও ইনস্টিটিউট চার্জ যোগ করো'
                      : 'Include Exam Center & Institute Fee'}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {lang === 'bn'
                      ? 'প্রতিটি সরকারি/বেসরকারি পলিটেকনিক অনুযায়ী কেন্দ্র ফি ভিন্ন হতে পারে।'
                      : 'Center & institutional charges vary by Govt/Private institute.'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={includeCenterFee}
                  onChange={(e) => setIncludeCenterFee(e.target.checked)}
                  className="w-5 h-5 accent-emerald-600 shrink-0 cursor-pointer"
                />
              </label>

              {includeCenterFee && (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="custom-center-fee"
                    className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400 shrink-0"
                  >
                    {lang === 'bn'
                      ? 'নিজস্ব কেন্দ্র ফি (ঐচ্ছিক ৳):'
                      : 'Custom center fee (optional ৳):'}
                  </label>
                  <input
                    id="custom-center-fee"
                    type="number"
                    min={0}
                    max={5000}
                    inputMode="numeric"
                    value={customCenterFee}
                    onChange={(e) => setCustomCenterFee(e.target.value.slice(0, 4))}
                    placeholder={mode === 'regular' ? '300' : '200'}
                    className="w-28 min-h-[38px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] font-mono text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              <div className="border-t border-zinc-200/70 dark:border-white/[0.06] pt-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {lang === 'bn'
                        ? 'বিলম্ব ফি (Late Fee ৳৩০০) যোগ করো'
                        : 'Include Late Fee (+৳300)'}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {lang === 'bn'
                        ? 'নির্ধারিত শেষ তারিখের পর ফর্ম ফিলাপ করলে প্রযোজ্য।'
                        : 'Applies when submitting after the regular board deadline.'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={includeLateFee}
                    onChange={(e) => setIncludeLateFee(e.target.checked)}
                    className="w-5 h-5 accent-amber-500 shrink-0 cursor-pointer"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Right Itemized Breakdown Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-emerald-500/30 bg-stone-50/90 dark:bg-[#0b0e14] p-4 sm:p-5 space-y-4 h-full flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'bn'
                        ? 'আনুমানিক ফি বিবরণী'
                        : 'Estimated Fee Breakdown'}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                    BDT (৳)
                  </span>
                </div>

                <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07]">
                  {breakdown.items.map((item) => (
                    <div
                      key={item.id}
                      className="py-2.5 flex items-start justify-between gap-3 text-xs"
                    >
                      <span className="text-zinc-700 dark:text-zinc-300 leading-snug">
                        {lang === 'bn' ? item.labelBn : item.labelEn}
                      </span>
                      <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums shrink-0">
                        ৳{item.amountBdt.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-200 dark:border-white/[0.1] space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-zinc-600 dark:text-zinc-300">
                    {lang === 'bn' ? 'মোট সম্ভাব্য ফি' : 'Total Estimated'}
                  </span>
                  <span
                    data-testid="fee-total-bdt"
                    className="font-mono text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums"
                  >
                    ৳{breakdown.totalEstimatedBdt.toLocaleString()}
                  </span>
                </div>

                <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-3 flex items-start gap-2 text-[11px] text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  <Info className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <p>
                    {lang === 'bn'
                      ? 'বিঃদ্রঃ এটি শিক্ষার্থীদের পরিকল্পনার জন্য একটি আনুমানিক হিসাব। চূড়ান্ত প্রদেয় ফি সর্বদা তোমার ইনস্টিটিউটের নোটিশ বোর্ড ও bteb.gov.bd-এর অফিসিয়াল বিজ্ঞপ্তি অনুযায়ী প্রযোজ্য হবে।'
                      : 'Disclaimer: This is an informational estimate for student budgeting. Official fees published by BTEB (bteb.gov.bd) and your Polytechnic Institute notice board always apply.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default BtebFormFillupFeeTab;
