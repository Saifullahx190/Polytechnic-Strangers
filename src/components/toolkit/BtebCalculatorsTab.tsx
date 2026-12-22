import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Cake,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
} from 'lucide-react';
import {
  BTEB_REQUIRED_ATTENDANCE_PCT,
  calculateBtebAttendance,
  calculateExactAge,
  getTodayIsoDate,
} from '../../shared/btebUtilities';
import type { UiLanguage } from '../../shared/i18n';

interface BtebCalculatorsTabProps {
  lang: UiLanguage;
}

export function BtebCalculatorsTab({ lang }: BtebCalculatorsTabProps) {
  // 1. BTEB 75% Attendance Calculator state
  const [totalClassesInput, setTotalClassesInput] = useState('40');
  const [attendedClassesInput, setAttendedClassesInput] = useState('28');

  const attendanceResult = useMemo(() => {
    const total = Number.parseInt(totalClassesInput, 10);
    const attended = Number.parseInt(attendedClassesInput, 10);
    return calculateBtebAttendance(total, attended);
  }, [totalClassesInput, attendedClassesInput]);

  // 2. Smart Age Calculator state (DUET & BD Govt job forms)
  const todayIso = useMemo(() => getTodayIsoDate(), []);
  const [dobInput, setDobInput] = useState('2004-08-15');
  const [targetDateInput, setTargetDateInput] = useState(todayIso);

  const ageResult = useMemo(
    () => calculateExactAge(dobInput, targetDateInput),
    [dobInput, targetDateInput],
  );

  return (
    <div
      data-testid="toolkit-calculators-panel"
      className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"
    >
      {/* ================================================================ */}
      {/* CARD 1: BTEB 75% ATTENDANCE CALCULATOR                           */}
      {/* ================================================================ */}
      <section
        data-testid="attendance-calculator-card"
        className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-4"
      >
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base sm:text-lg font-semibold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'বিটিইবি ৭৫% উপস্থিতি ক্যালকুলেটর'
                  : 'BTEB 75% Attendance Calculator'}
              </span>
            </h2>
            <span className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
              Min {BTEB_REQUIRED_ATTENDANCE_PCT}%
            </span>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            {lang === 'bn'
              ? 'ফাইনাল পরীক্ষার ফর্ম ফিলাপের জন্য ৭৫% উপস্থিতি বজায় রাখতে টানা কয়টি ক্লাস করতে হবে বা কয়টি মিস করা যাবে তা হিসাব করো।'
              : 'Check live attendance % and exact consecutive classes needed to reach 75% (or safe to skip).'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              {lang === 'bn' ? 'মোট ক্লাস হয়েছে' : 'Total Classes Held'}
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={10000}
              value={totalClassesInput}
              onChange={(e) => setTotalClassesInput(e.target.value.slice(0, 5))}
              data-testid="attendance-total-input"
              className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 font-mono text-base font-semibold tabular-nums text-zinc-900 dark:text-zinc-50 focus:outline-none focus:border-emerald-500"
            />
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              {lang === 'bn' ? 'উপস্থিত ছিলে' : 'Classes Attended'}
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={10000}
              value={attendedClassesInput}
              onChange={(e) =>
                setAttendedClassesInput(e.target.value.slice(0, 5))
              }
              data-testid="attendance-attended-input"
              className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 font-mono text-base font-semibold tabular-nums text-zinc-900 dark:text-zinc-50 focus:outline-none focus:border-emerald-500"
            />
          </label>
        </div>

        {attendanceResult.ok ? (
          <div className="space-y-3.5 pt-1">
            <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {lang === 'bn' ? 'বর্তমান উপস্থিতি' : 'Current Attendance'}
                  </p>
                  <p
                    data-testid="attendance-pct-value"
                    className={`font-mono text-3xl sm:text-4xl font-extrabold tabular-nums mt-0.5 ${
                      attendanceResult.status === 'safe'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {attendanceResult.percentage.toFixed(1)}%
                  </p>
                </div>

                <span
                  data-testid="attendance-status-badge"
                  className={`px-2.5 py-1 rounded-lg border font-mono text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                    attendanceResult.status === 'safe'
                      ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {attendanceResult.status === 'safe' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {attendanceResult.status === 'safe'
                      ? lang === 'bn'
                        ? 'নিরাপদ (Safe)'
                        : 'Safe'
                      : lang === 'bn'
                        ? 'শর্টেজ সতর্কতা'
                        : 'Shortage Warning'}
                  </span>
                </span>
              </div>

              {/* 75% benchmark progress track */}
              <div className="relative h-2 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    attendanceResult.status === 'safe'
                      ? 'bg-emerald-500'
                      : 'bg-amber-500'
                  }`}
                  style={{
                    width: `${Math.min(100, attendanceResult.percentage)}%`,
                  }}
                />
                <div
                  aria-hidden="true"
                  title="75% BTEB minimum"
                  className="absolute top-0 bottom-0 left-[75%] w-0.5 bg-zinc-900/50 dark:bg-white/60"
                />
              </div>

              <p
                data-testid="attendance-action-summary"
                className="text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-200 leading-relaxed"
              >
                {attendanceResult.status === 'warning' ? (
                  lang === 'bn' ? (
                    <>
                      ৭৫% পূরণ করতে তোমাকে টানা আরও{' '}
                      <strong className="font-mono text-amber-600 dark:text-amber-400 tabular-nums">
                        {attendanceResult.neededConsecutive}টি
                      </strong>{' '}
                      ক্লাস করতে হবে।
                    </>
                  ) : (
                    <>
                      Attend the next{' '}
                      <strong className="font-mono text-amber-600 dark:text-amber-400 tabular-nums">
                        {attendanceResult.neededConsecutive}
                      </strong>{' '}
                      consecutive{' '}
                      {attendanceResult.neededConsecutive === 1
                        ? 'class'
                        : 'classes'}{' '}
                      to reach 75%.
                    </>
                  )
                ) : attendanceResult.safeToSkip > 0 ? (
                  lang === 'bn' ? (
                    <>
                      ৭৫% এর উপরে থেকে তুমি নিরাপদে{' '}
                      <strong className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {attendanceResult.safeToSkip}টি
                      </strong>{' '}
                      ক্লাস মিস করতে পারবে।
                    </>
                  ) : (
                    <>
                      You can safely skip up to{' '}
                      <strong className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {attendanceResult.safeToSkip}
                      </strong>{' '}
                      {attendanceResult.safeToSkip === 1 ? 'class' : 'classes'}{' '}
                      and stay at or above 75%.
                    </>
                  )
                ) : lang === 'bn' ? (
                  'তুমি ঠিক ৭৫% সীমায় আছো — পরের ক্লাসটি মিস করলে শর্টেজে পড়ে যাবে।'
                ) : (
                  'Right on the 75% line — skipping the next class will trigger a shortage.'
                )}
              </p>
            </div>
          </div>
        ) : (
          <p
            role="alert"
            className="rounded-xl border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/35 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300"
          >
            {attendanceResult.errorCode === 'attended_exceeds_total'
              ? lang === 'bn'
                ? 'উপস্থিত ক্লাসের সংখ্যা মোট ক্লাসের চেয়ে বেশি হতে পারবে না।'
                : 'Attended classes cannot exceed total classes held.'
              : lang === 'bn'
                ? 'সঠিক পূর্ণসংখ্যা দাও (মোট ক্লাস কমপক্ষে ১)।'
                : 'Enter valid whole numbers (total classes at least 1).'}
          </p>
        )}
      </section>

      {/* ================================================================ */}
      {/* CARD 2: SMART AGE CALCULATOR (DUET & BD GOVT JOB FORMS)          */}
      {/* ================================================================ */}
      <section
        data-testid="age-calculator-card"
        className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-4"
      >
        <div className="space-y-1">
          <h2 className="font-display text-base sm:text-lg font-semibold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {lang === 'bn'
                ? 'স্মার্ট বয়স ক্যালকুলেটর (DUET / চাকরির ফর্ম)'
                : 'Smart Age Calculator'}
            </span>
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            {lang === 'bn'
              ? 'ডুয়েট ভর্তি ও সরকারি চাকরির ফর্মের জন্য সঠিক বছর, মাস, দিন ও পরবর্তী জন্মদিনের কাউন্টডাউন।'
              : 'Exact Years, Months, Days for DUET admission & BD Govt job forms, plus next birthday countdown.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              {lang === 'bn' ? 'জন্ম তারিখ (Date of Birth)' : 'Date of Birth'}
            </span>
            <input
              type="date"
              value={dobInput}
              onChange={(e) => setDobInput(e.target.value)}
              data-testid="age-dob-input"
              className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 font-mono text-sm text-zinc-900 dark:text-zinc-50 focus:outline-none focus:border-emerald-500"
            />
          </label>

          <label className="space-y-1.5">
            <span className="flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-300">
              <span>
                {lang === 'bn'
                  ? 'ফর্ম / টার্গেট তারিখ'
                  : 'Target / Form Date'}
              </span>
              {targetDateInput !== todayIso && (
                <button
                  type="button"
                  onClick={() => setTargetDateInput(todayIso)}
                  className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  {lang === 'bn' ? 'আজ' : 'Today'}
                </button>
              )}
            </span>
            <input
              type="date"
              value={targetDateInput}
              onChange={(e) => setTargetDateInput(e.target.value)}
              data-testid="age-target-input"
              className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 font-mono text-sm text-zinc-900 dark:text-zinc-50 focus:outline-none focus:border-emerald-500"
            />
          </label>
        </div>

        {ageResult.ok ? (
          <div className="space-y-3 pt-1">
            {/* Primary Years / Months / Days readout */}
            <div
              data-testid="age-exact-readout"
              className="grid grid-cols-3 gap-2.5"
            >
              <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-3 text-center">
                <p
                  data-testid="age-years-val"
                  className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400"
                >
                  {ageResult.years}
                </p>
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {lang === 'bn' ? 'বছর' : 'Years'}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-3 text-center">
                <p
                  data-testid="age-months-val"
                  className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-zinc-900 dark:text-zinc-50"
                >
                  {ageResult.months}
                </p>
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {lang === 'bn' ? 'মাস' : 'Months'}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-3 text-center">
                <p
                  data-testid="age-days-val"
                  className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-zinc-900 dark:text-zinc-50"
                >
                  {ageResult.days}
                </p>
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {lang === 'bn' ? 'দিন' : 'Days'}
                </p>
              </div>
            </div>

            {/* Secondary Metrics: Total Days Lived & Next Birthday */}
            <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-zinc-600 dark:text-zinc-400">
                {lang === 'bn' ? 'মোট দিন:' : 'Total Days:'}{' '}
                <strong
                  data-testid="age-total-days-val"
                  className="font-mono text-zinc-900 dark:text-zinc-100 tabular-nums"
                >
                  {ageResult.totalDays.toLocaleString()}
                </strong>
              </div>

              <div className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-200 font-medium">
                <Cake className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                {ageResult.isBirthdayToday ? (
                  <span>
                    {lang === 'bn'
                      ? 'আজ তোমার জন্মদিন! শুভ জন্মদিন!'
                      : 'Happy Birthday today!'}
                  </span>
                ) : (
                  <span data-testid="age-next-bday-val">
                    {lang === 'bn'
                      ? `পরবর্তী জন্মদিন: ${ageResult.nextBirthdayDays} দিন বাকি`
                      : `Next birthday in ${ageResult.nextBirthdayDays}d`}
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          <p
            role="alert"
            className="rounded-xl border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/35 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300"
          >
            {ageResult.errorCode === 'dob_after_target'
              ? lang === 'bn'
                ? 'জন্ম তারিখ টার্গেট তারিখের পরে হতে পারবে না।'
                : 'Date of Birth cannot be after the target date.'
              : lang === 'bn'
                ? 'সঠিক জন্ম তারিখ নির্বাচন করো।'
                : 'Please choose valid dates.'}
          </p>
        )}
      </section>
    </div>
  );
}
