import { BookOpen, CheckCircle2, GraduationCap, Scale } from 'lucide-react';
import {
  PROBIDHAN_WEIGHTS,
  SEMESTER_NUMBERS,
  SEMESTER_ORDINALS_BN,
  SEMESTER_ORDINALS_EN,
} from '../../shared/btebToolkit';
import type { UiLanguage } from '../../shared/i18n';

interface BtebEducationalGuideProps {
  lang: UiLanguage;
}

const BTEB_GRADING_SCALE = [
  { marks: '80% – 100%', letter: 'A+', gpa: '4.00', remarkEn: 'Outstanding', remarkBn: 'অসাধারণ' },
  { marks: '75% – 79%', letter: 'A', gpa: '3.75', remarkEn: 'Excellent', remarkBn: 'চমৎকার' },
  { marks: '70% – 74%', letter: 'A-', gpa: '3.50', remarkEn: 'Very Good', remarkBn: 'খুব ভালো' },
  { marks: '65% – 69%', letter: 'B+', gpa: '3.25', remarkEn: 'Good', remarkBn: 'ভালো' },
  { marks: '60% – 64%', letter: 'B', gpa: '3.00', remarkEn: 'Satisfactory', remarkBn: 'সন্তোষজনক' },
  { marks: '55% – 59%', letter: 'B-', gpa: '2.75', remarkEn: 'Above Average', remarkBn: 'গড়ের উপরে' },
  { marks: '50% – 54%', letter: 'C+', gpa: '2.50', remarkEn: 'Average', remarkBn: 'গড় মান' },
  { marks: '45% – 49%', letter: 'C', gpa: '2.25', remarkEn: 'Below Average', remarkBn: 'গড়ের নিচে' },
  { marks: '40% – 44%', letter: 'D', gpa: '2.00', remarkEn: 'Pass (Minimum)', remarkBn: 'ন্যূনতম পাস' },
  { marks: 'Below 40%', letter: 'F', gpa: '0.00', remarkEn: 'Referred / Fail', remarkBn: 'রেফার্ড / ফেল' },
] as const;

export function BtebEducationalGuide({ lang }: BtebEducationalGuideProps) {
  return (
    <section
      data-testid="bteb-educational-guide"
      aria-labelledby="bteb-guide-heading"
      className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-6 space-y-6"
    >
      {/* Header */}
      <div className="space-y-1.5">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {lang === 'bn'
              ? 'BTEB একাডেমিক রেফারেন্স গাইড'
              : 'BTEB Academic Reference Guide'}
          </span>
        </p>
        <h2
          id="bteb-guide-heading"
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50"
        >
          {lang === 'bn'
            ? 'ডিপ্লোমা-ইন-ইঞ্জিনিয়ারিং প্রবিধান ২০২২ বনাম ২০১৬, গ্রেডিং স্কেল ও সিজিপিএ গাইড'
            : 'Diploma in Engineering: Probidhan 2022 vs. 2016, Grading Scale & CGPA Tips'}
        </h2>
        <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-3xl">
          {lang === 'bn'
            ? 'বাংলাদেশ কারিগরি শিক্ষা বোর্ড (BTEB)-এর ৮ সেমিস্টারের ফাইনাল CGPA সাধারণ গড় নয়—প্রতিটি সেমিস্টারের নির্ধারিত ওয়েট (%) অনুযায়ী হিসাব করা হয়। নিচে অফিসিয়াল প্রবিধান ২০২২ ও ২০১৬-এর তুলনা এবং গ্রেডিং স্কেল দেওয়া হলো।'
            : 'Final CGPA under the Bangladesh Technical Education Board (BTEB) is a weighted average across all 8 semesters rather than a simple arithmetic mean. Use this reference to compare Probidhan 2022 and 2016 weights, inspect the official A+ to F grading scale, and plan your target CGPA.'}
        </p>
      </div>

      {/* Two-column Reference Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Probidhan 2022 vs 2016 Weights */}
        <div className="lg:col-span-6 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-stone-50/70 dark:bg-[#0b0e14]/70 overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'প্রবিধান ২০২২ বনাম ২০১৬ সেমিস্টার ওয়েট'
                  : 'Probidhan 2022 vs. 2016 Semester Weights'}
              </span>
            </h3>
            <span className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              100% Total
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-zinc-200/80 dark:border-white/[0.08] text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <th className="py-2.5 px-4 font-semibold">
                    {lang === 'bn' ? 'সেমিস্টার' : 'Semester'}
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-right">
                    {lang === 'bn' ? 'প্রবিধান ২০২২' : 'Probidhan 2022'}
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right">
                    {lang === 'bn' ? 'প্রবিধান ২০১৬' : 'Probidhan 2016'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/60 dark:divide-white/[0.06]">
                {SEMESTER_NUMBERS.map((sem, idx) => {
                  const w22 = PROBIDHAN_WEIGHTS['2022'][idx];
                  const w16 = PROBIDHAN_WEIGHTS['2016'][idx];
                  const diff = w22 !== w16;
                  return (
                    <tr key={sem} className="hover:bg-zinc-100/60 dark:hover:bg-white/[0.02]">
                      <td className="py-2 px-4 font-medium text-zinc-800 dark:text-zinc-200">
                        {lang === 'bn'
                          ? `${SEMESTER_ORDINALS_BN[idx]} সেমিস্টার`
                          : `${SEMESTER_ORDINALS_EN[idx]} Semester`}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-mono tabular-nums font-semibold ${
                          diff
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {w22}%
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-400">
                        {w16}%
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-zinc-100/80 dark:bg-[#191e2a]/80 font-semibold">
                  <td className="py-2.5 px-4 text-zinc-900 dark:text-zinc-100">
                    {lang === 'bn' ? 'মোট ওয়েট' : 'Total Weight'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    100%
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-zinc-800 dark:text-zinc-200">
                    100%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Official BTEB Grading Scale */}
        <div className="lg:col-span-6 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-stone-50/70 dark:bg-[#0b0e14]/70 overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'অফিসিয়াল BTEB গ্রেডিং স্কেল (A+ থেকে F)'
                  : 'Official BTEB Grading Scale (A+ to F)'}
              </span>
            </h3>
            <span className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              4.00 Scale
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-zinc-200/80 dark:border-white/[0.08] text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <th className="py-2.5 px-4 font-semibold">
                    {lang === 'bn' ? 'নম্বর (%)' : 'Marks (%)'}
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-center">
                    {lang === 'bn' ? 'গ্রেড' : 'Grade'}
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-right">
                    {lang === 'bn' ? 'পয়েন্ট' : 'GPA'}
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right">
                    {lang === 'bn' ? 'মান' : 'Standing'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/60 dark:divide-white/[0.06]">
                {BTEB_GRADING_SCALE.map((row) => (
                  <tr key={row.letter} className="hover:bg-zinc-100/60 dark:hover:bg-white/[0.02]">
                    <td className="py-2 px-4 font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                      {row.marks}
                    </td>
                    <td
                      className={`py-2 px-3 text-center font-mono font-bold ${
                        row.letter === 'F'
                          ? 'text-rose-600 dark:text-rose-400'
                          : row.letter.startsWith('A')
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-zinc-800 dark:text-zinc-200'
                      }`}
                    >
                      {row.letter}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
                      {row.gpa}
                    </td>
                    <td className="py-2 px-4 text-right text-zinc-600 dark:text-zinc-400">
                      {lang === 'bn' ? row.remarkBn : row.remarkEn}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Practical CGPA & Exam Tips */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/70 dark:bg-[#191e2a]/50 p-4 space-y-1.5">
          <h3 className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {lang === 'bn'
                ? '৫ম–৭ম সেমিস্টার = ৬০% ওয়েট'
                : '5th–7th Semesters = 60% Weight'}
            </span>
          </h3>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {lang === 'bn'
              ? 'প্রবিধান ২০২২-এ ৫ম (২০%), ৬ষ্ঠ (২০%) এবং ৭ম (২০%) সেমিস্টার মিলে মোট সিজিপিএ-র ৬০% নির্ধারণ করে। প্রথম দিকের জিপিএ কম হলেও এই তিন সেমিস্টারে ভালো করে ৩.৫০+ তোলা সম্ভব।'
              : 'Under Probidhan 2022, semesters 5, 6, and 7 each contribute 20% (60% combined). Even after a slower 1st or 2nd semester, strong 5th–7th results can still lift your final Diploma CGPA above 3.50.'}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/70 dark:bg-[#191e2a]/50 p-4 space-y-1.5">
          <h3 className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {lang === 'bn'
                ? 'সিজিপিএ হিসাবের সূত্র'
                : 'Weighted CGPA Formula'}
            </span>
          </h3>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {lang === 'bn'
              ? 'প্রতিটি সেমিস্টারের GPA × সেই সেমিস্টারের ওয়েট (%) যোগ করে ১০০ দিয়ে ভাগ করলে চূড়ান্ত CGPA পাওয়া যায়। যেমন: প্রবিধান ২০২২-এ ৪র্থ সেমিস্টারে GPA 3.80 হলে অবদান 3.80 × 0.10 = 0.38।'
              : 'Multiply each semester GPA by its percentage weight and divide the total by 100. For example, a 3.80 GPA in 4th semester (10% weight) contributes 0.380 points toward your final CGPA.'}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/70 dark:bg-[#191e2a]/50 p-4 space-y-1.5">
          <h3 className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {lang === 'bn'
                ? '৭৫% উপস্থিতি ও রেফার্ড নিয়ম'
                : '75% Attendance & Referred Clearance'}
            </span>
          </h3>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {lang === 'bn'
              ? 'বোর্ড ফর্ম ফিলাপের জন্য ন্যূনতম ৭৫% ক্লাস উপস্থিতি প্রয়োজন। কোনো বিষয়ে রেফার্ড (F) থাকলে সেই বিষয়ের পরীক্ষা ক্লিয়ার না করা পর্যন্ত চূড়ান্ত CGPA প্রকাশ হয় না।'
              : 'BTEB requires at least 75% attendance to sit smoothly for board finals. Any Referred (F) subject must be cleared in subsequent exams before your final cumulative Diploma CGPA is awarded.'}
          </p>
        </div>
      </div>
    </section>
  );
}
