import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Download,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  BOOKLIST_DEPARTMENTS,
  type BooklistDeptId,
} from '../../shared/btebBooklist';
import {
  BTEB_GRADE_SCALE,
  MAX_SUBJECT_GPA_ROWS,
  buildSubjectRowsFromBooklist,
  calculateSubjectWiseSemesterGpa,
  type BtebLetterGrade,
  type SubjectGpaRowInput,
  type SubjectScoreInputMode,
} from '../../shared/btebSubjectGpa';
import {
  SEMESTER_NUMBERS,
  SEMESTER_ORDINALS_BN,
  SEMESTER_ORDINALS_EN,
  type SemesterNumber,
} from '../../shared/btebToolkit';
import type { UiLanguage } from '../../shared/i18n';

interface BtebSubjectGpaTabProps {
  lang: UiLanguage;
  onSendToCgpa: (semester: SemesterNumber, gpa: number) => void;
  onCardExported: (message: string) => void;
}

export function BtebSubjectGpaTab({
  lang,
  onSendToCgpa,
  onCardExported,
}: BtebSubjectGpaTabProps) {
  const [department, setDepartment] = useState<BooklistDeptId>('cst');
  const [semester, setSemester] = useState<SemesterNumber>(4);
  const [globalMode, setGlobalMode] = useState<SubjectScoreInputMode>('marks');
  const [rows, setRows] = useState<SubjectGpaRowInput[]>(() =>
    buildSubjectRowsFromBooklist('cst', 4, 'marks').map((row, idx) => ({
      ...row,
      marksInput: idx === 0 ? '82' : idx === 1 ? '76' : idx === 2 ? '72' : '68',
    })),
  );
  const [exporting, setExporting] = useState(false);

  const summary = useMemo(
    () => calculateSubjectWiseSemesterGpa(rows),
    [rows],
  );

  const deptMeta = BOOKLIST_DEPARTMENTS.find((d) => d.id === department);
  const deptLabel = deptMeta?.shortLabel ?? department.toUpperCase();

  const handleAutoFillBooklist = (
    nextDept = department,
    nextSem = semester,
  ) => {
    const preset = buildSubjectRowsFromBooklist(nextDept, nextSem, globalMode);
    setRows(preset);
    onCardExported(
      lang === 'bn'
        ? `${nextSem}ম পর্বের ${preset.length}টি সাবজেক্ট বুকলিস্ট থেকে লোড হয়েছে!`
        : `Auto-filled ${preset.length} Probidhan 2022 subjects for Sem ${nextSem}!`,
    );
  };

  const handleToggleGlobalMode = (nextMode: SubjectScoreInputMode) => {
    setGlobalMode(nextMode);
    setRows((prev) => prev.map((r) => ({ ...r, inputMode: nextMode })));
  };

  const handleUpdateRow = (
    id: string,
    patch: Partial<SubjectGpaRowInput>,
  ) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  };

  const handleAddRow = () => {
    if (rows.length >= MAX_SUBJECT_GPA_ROWS) return;
    setRows((prev) => [
      ...prev,
      {
        id: `custom-sub-${Date.now()}-${prev.length}`,
        code: '',
        name: lang === 'bn' ? `নতুন বিষয় ${prev.length + 1}` : `Subject ${prev.length + 1}`,
        credits: 3,
        inputMode: globalMode,
        marksInput: '',
        letterGrade: 'A',
      },
    ]);
  };

  const handleRemoveRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleResetScores = () => {
    setRows((prev) =>
      prev.map((r) => ({
        ...r,
        marksInput: '',
        letterGrade: 'A',
      })),
    );
  };

  const handleExportCard = async (preferShare: boolean) => {
    if (summary.status === 'EMPTY') return;
    setExporting(true);
    try {
      const { exportSemesterGpaCardPng } = await import(
        '../../utils/btebCardExport'
      );
      const validRows = summary.rows
        .filter((r) => r.hasValidScore)
        .map((r) => ({
          code: r.code,
          name: r.name,
          credits: r.credits,
          letter: r.grade.letter,
          point: r.grade.point,
          isReferred: r.isReferred,
        }));
      const outcome = await exportSemesterGpaCardPng({
        departmentLabel: deptLabel,
        semester,
        gpa: summary.gpa,
        displayLetter: summary.displayLetter,
        status: summary.status,
        scoredCredits: summary.scoredCredits,
        passedCount: summary.passedCount,
        referredCount: summary.referredCount,
        rows: validRows,
        lang,
        preferShare,
      });
      if (outcome === 'shared') {
        onCardExported(
          lang === 'bn'
            ? 'জিপিএ প্রেডিকশন কার্ড শেয়ার হয়েছে!'
            : 'Semester GPA Prediction Card shared!',
        );
      } else if (outcome === 'downloaded') {
        onCardExported(
          lang === 'bn'
            ? '৯:১৬ সেমিস্টার জিপিএ কার্ড PNG সেভ হয়েছে!'
            : '9:16 Semester GPA Prediction Card PNG downloaded!',
        );
      }
    } finally {
      setExporting(false);
    }
  };

  const canShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <section
      data-testid="toolkit-subject-gpa-panel"
      className="space-y-5"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 8 cols: Department Auto-Fill + Subject Rows */}
        <div className="lg:col-span-8 rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
                <Calculator className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? 'সাবজেক্ট-ভিত্তিক বিটিইবি সেমিস্টার জিপিএ ক্যালকুলেটর'
                    : 'Subject-Wise BTEB Semester GPA Calculator'}
                </span>
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {lang === 'bn'
                  ? 'অফিশিয়াল ৪.০০ স্কেল: নম্বর (%) বা লেটার গ্রেড ও ক্রেডিট (১–৪) দাও — ক্রেডিট-ওয়েটেড জিপিএ ও <৪০% রেফার্ড সাথে সাথে হিসাব হবে।'
                  : 'Official BTEB 4.00 scale: enter Marks (%) or Letter Grade with Credits (1–4) for exact Σ(GP×Credit)/ΣCredit GPA & <40% Referred check.'}
              </p>
            </div>

            {/* Marks (%) vs Letter Grade Global Toggle */}
            <div
              role="group"
              aria-label="Score Input Mode"
              className="inline-flex rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-1 shrink-0"
            >
              <button
                type="button"
                data-testid="gpa-mode-marks-btn"
                aria-pressed={globalMode === 'marks'}
                onClick={() => handleToggleGlobalMode('marks')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  globalMode === 'marks'
                    ? 'bg-emerald-600 text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {lang === 'bn' ? 'নম্বর (%)' : 'Marks (%)'}
              </button>
              <button
                type="button"
                data-testid="gpa-mode-grade-btn"
                aria-pressed={globalMode === 'grade'}
                onClick={() => handleToggleGlobalMode('grade')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  globalMode === 'grade'
                    ? 'bg-emerald-600 text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {lang === 'bn' ? 'লেটার গ্রেড' : 'Letter Grade'}
              </button>
            </div>
          </div>

          {/* 1-Tap Auto-Fill from Probidhan 2022 Booklist */}
          <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/80 dark:bg-[#0b0e14] p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
            <select
              aria-label={lang === 'bn' ? 'ডিপার্টমেন্ট' : 'Department'}
              data-testid="gpa-dept-select"
              value={department}
              onChange={(e) => setDepartment(e.target.value as BooklistDeptId)}
              className="sm:col-span-5 min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
            >
              {BOOKLIST_DEPARTMENTS.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {lang === 'bn'
                    ? dept.labelBn
                    : `${dept.shortLabel} · ${dept.labelEn}`}
                </option>
              ))}
            </select>

            <select
              aria-label={lang === 'bn' ? 'সেমিস্টার' : 'Semester'}
              data-testid="gpa-semester-select"
              value={semester}
              onChange={(e) =>
                setSemester(Number(e.target.value) as SemesterNumber)
              }
              className="sm:col-span-3 min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
            >
              {SEMESTER_NUMBERS.map((sem) => (
                <option key={sem} value={sem}>
                  {lang === 'bn'
                    ? `${SEMESTER_ORDINALS_BN[sem - 1]} পর্ব`
                    : `${SEMESTER_ORDINALS_EN[sem - 1]} Semester`}
                </option>
              ))}
            </select>

            <button
              type="button"
              data-testid="gpa-autofill-booklist-btn"
              onClick={() => handleAutoFillBooklist(department, semester)}
              className="sm:col-span-4 min-h-[42px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'বুকলিস্ট অটো-ফিল'
                  : 'Auto-Fill from Booklist'}
              </span>
            </button>
          </div>

          {/* Friendly Empty State & Quick Guide when marks are cleared */}
          {summary.status === 'EMPTY' && (
            <div
              data-testid="gpa-empty-quick-guide"
              className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.05] dark:bg-[#0b0e14] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-0.5 text-xs">
                <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {lang === 'bn'
                    ? 'নম্বর বা গ্রেড বসিয়ে সেমিস্টার জিপিএ দেখো'
                    : 'Enter subject marks or grades to see your Semester GPA'}
                </p>
                <p className="text-zinc-600 dark:text-zinc-400">
                  {lang === 'bn'
                    ? 'কোনো বিষয়ে ৪০% এর কম পেলে সেটি অটো রেফার্ড হিসেবে দেখাবে।'
                    : 'Any subject below 40% is flagged as Referred automatically. Try a sample first if you want!'}
                </p>
              </div>
              <button
                type="button"
                data-testid="gpa-try-sample-btn"
                onClick={() => {
                  const preset = buildSubjectRowsFromBooklist(
                    department,
                    semester,
                    'marks',
                  );
                  const demoMarks = ['82', '76', '71', '68', '85', '74'];
                  setGlobalMode('marks');
                  setRows(
                    preset.map((row, idx) => ({
                      ...row,
                      marksInput: demoMarks[idx % demoMarks.length],
                    })),
                  );
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'স্যাম্পল দেখো' : 'Try Sample'}</span>
              </button>
            </div>
          )}

          {/* Subject Rows */}
          <div className="space-y-2">
            {rows.map((row, idx) => {
              const evalRow = summary.rows[idx];
              const isReferred = Boolean(evalRow?.hasValidScore && evalRow.isReferred);
              return (
                <div
                  key={row.id}
                  className={`rounded-xl border p-2.5 sm:p-3 grid grid-cols-12 gap-2 items-center transition-colors ${
                    isReferred
                      ? 'border-amber-500/45 bg-amber-500/[0.06]'
                      : 'border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/60 dark:bg-[#0b0e14]'
                  }`}
                >
                  {/* Subject Code + Name */}
                  <div className="col-span-12 sm:col-span-5 flex items-center gap-2 min-w-0">
                    {row.code && (
                      <span className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums">
                        {row.code}
                      </span>
                    )}
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) =>
                        handleUpdateRow(row.id, {
                          name: e.target.value.slice(0, 60),
                        })
                      }
                      aria-label={`Subject name ${idx + 1}`}
                      className="w-full min-h-[38px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* Credits (1–4) */}
                  <div className="col-span-4 sm:col-span-2">
                    <select
                      aria-label={`Credits for ${row.name}`}
                      value={row.credits}
                      onChange={(e) =>
                        handleUpdateRow(row.id, {
                          credits: Number(e.target.value),
                        })
                      }
                      className="w-full min-h-[38px] px-2 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] font-mono text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
                    >
                      {[1, 2, 3, 4].map((cr) => (
                        <option key={cr} value={cr}>
                          {cr} {lang === 'bn' ? 'ক্রে.' : 'Cr'}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Marks % or Letter Grade Input */}
                  <div className="col-span-5 sm:col-span-3">
                    {row.inputMode === 'marks' ? (
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={1}
                        inputMode="numeric"
                        value={row.marksInput}
                        onChange={(e) =>
                          handleUpdateRow(row.id, {
                            marksInput: e.target.value.slice(0, 5),
                          })
                        }
                        placeholder="0–100%"
                        aria-label={`Marks % for ${row.name}`}
                        className="w-full min-h-[38px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] font-mono text-xs tabular-nums text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
                      />
                    ) : (
                      <select
                        aria-label={`Letter grade for ${row.name}`}
                        value={row.letterGrade}
                        onChange={(e) =>
                          handleUpdateRow(row.id, {
                            letterGrade: e.target.value as BtebLetterGrade,
                          })
                        }
                        className="w-full min-h-[38px] px-2 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] font-mono text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
                      >
                        {BTEB_GRADE_SCALE.map((g) => (
                          <option key={g.letter} value={g.letter}>
                            {g.letter} ({g.point.toFixed(2)})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Computed Grade Badge + Remove */}
                  <div className="col-span-3 sm:col-span-2 flex items-center justify-end gap-1.5">
                    <span
                      className={`px-2 py-1 rounded-md font-mono text-[11px] font-bold tabular-nums ${
                        !evalRow?.hasValidScore
                          ? 'bg-zinc-200/70 dark:bg-white/[0.06] text-zinc-500'
                          : evalRow.isReferred
                            ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {evalRow?.hasValidScore
                        ? `${evalRow.grade.letter} ${evalRow.grade.point.toFixed(2)}`
                        : '—'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(row.id)}
                      aria-label={`Remove ${row.name}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={rows.length >= MAX_SUBJECT_GPA_ROWS}
                onClick={handleAddRow}
                data-testid="gpa-add-subject-btn"
                className="min-h-[40px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] hover:border-emerald-500/40 text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'বিষয় যোগ করো' : 'Add Subject'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const preset = buildSubjectRowsFromBooklist(
                    department,
                    semester,
                    'marks',
                  );
                  const demoMarks = ['82', '76', '71', '68', '85', '74'];
                  setGlobalMode('marks');
                  setRows(
                    preset.map((row, idx) => ({
                      ...row,
                      marksInput: demoMarks[idx % demoMarks.length],
                    })),
                  );
                }}
                className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] hover:border-emerald-500/40 text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                <span>{lang === 'bn' ? 'স্যাম্পল দেখো' : 'Try Sample'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetScores}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'রিসেট' : 'Clear Marks'}</span>
            </button>
          </div>
        </div>

        {/* Right 4 cols: Live Semester GPA Output, Referred Warning, CGPA Bridge & 9:16 PNG */}
        <div className="lg:col-span-4 space-y-4">
          <div
            data-testid="subject-gpa-summary-card"
            className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-[#0b0e14] text-zinc-100 p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold text-emerald-400">
                {deptLabel} ·{' '}
                {lang === 'bn'
                  ? `${SEMESTER_ORDINALS_BN[semester - 1]} পর্ব`
                  : `${SEMESTER_ORDINALS_EN[semester - 1]} Sem`}
              </span>
              {summary.status !== 'EMPTY' && (
                <span
                  data-testid="subject-gpa-status-badge"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-bold ${
                    summary.status === 'PASSED'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/35'
                      : 'bg-amber-500/15 text-amber-400 border border-amber-500/35'
                  }`}
                >
                  {summary.status === 'PASSED' ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <AlertTriangle className="w-3 h-3" />
                  )}
                  <span>
                    {summary.status === 'PASSED' ? 'PASSED' : 'REFERRED'}
                  </span>
                </span>
              )}
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#12161f] p-4 text-center space-y-1">
              <p className="font-mono text-[11px] text-zinc-400">
                {lang === 'bn' ? 'সেমিস্টার জিপিএ (৪.০০)' : 'Semester GPA (4.00 Scale)'}
              </p>
              <p
                data-testid="subject-gpa-value"
                className={`font-mono text-4xl font-extrabold tabular-nums ${
                  summary.status === 'REFERRED'
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                {summary.gpa !== null ? summary.gpa.toFixed(2) : '—'}
              </p>
              <p className="font-mono text-xs text-zinc-300 tabular-nums">
                {summary.displayLetter
                  ? `${lang === 'bn' ? 'গ্রেড' : 'Grade'}: ${summary.displayLetter} · ${summary.scoredCredits} ${lang === 'bn' ? 'ক্রেডিট' : 'credits'}`
                  : lang === 'bn'
                    ? 'হিসাব দেখতে নম্বর বা গ্রেড দাও'
                    : 'Enter marks or grades to calculate'}
              </p>
            </div>

            {summary.status === 'REFERRED' && (
              <div
                data-testid="subject-gpa-referred-warning"
                className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200 space-y-1"
              >
                <p className="font-semibold flex items-center gap-1.5 text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? `${summary.referredCount}টি বিষয়ে <৪০% (F) থাকায় রেফার্ড হবে`
                      : `Referred Status: ${summary.referredCount} subject${summary.referredCount === 1 ? '' : 's'} below 40% (F)`}
                  </span>
                </p>
                <p className="text-[11px] text-amber-100/80">
                  {summary.referredSubjects
                    .map((s) => (s.code ? `${s.code} ${s.name}` : s.name))
                    .join(', ')}
                </p>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={summary.gpa === null}
                data-testid="send-to-cgpa-btn"
                onClick={() => {
                  if (summary.gpa !== null) {
                    onSendToCgpa(semester, summary.gpa);
                  }
                }}
                className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <span>
                  {lang === 'bn'
                    ? `সিজিপিএ ক্যালকুলেটরে পাঠাও (${SEMESTER_ORDINALS_BN[semester - 1]} পর্ব)`
                    : `Send to CGPA Calculator (Sem ${semester})`}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={summary.status === 'EMPTY' || exporting}
                  data-testid="export-semester-gpa-png-btn"
                  onClick={() => void handleExportCard(false)}
                  className="flex-1 min-h-[42px] px-3 rounded-xl border border-white/[0.12] bg-[#191e2a] hover:bg-zinc-800 disabled:opacity-40 text-zinc-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {lang === 'bn' ? 'জিপিএ কার্ড PNG (9:16)' : 'Prediction Card PNG'}
                  </span>
                </button>
                {canShare && (
                  <button
                    type="button"
                    disabled={summary.status === 'EMPTY' || exporting}
                    onClick={() => void handleExportCard(true)}
                    aria-label="Share GPA Card"
                    className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-white/[0.12] bg-[#191e2a] hover:bg-zinc-800 disabled:opacity-40 text-zinc-100 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Official BTEB 4.00 Grading Scale Reference */}
          <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f] p-4 space-y-2.5">
            <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
              {lang === 'bn'
                ? 'অফিশিয়াল বিটিইবি ৪.০০ গ্রেডিং স্কেল'
                : 'Official BTEB 4.00 Grading Scale'}
            </p>
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
              {BTEB_GRADE_SCALE.map((g) => (
                <div
                  key={g.letter}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border ${
                    g.isFail
                      ? 'border-amber-500/30 bg-amber-500/[0.06] text-amber-700 dark:text-amber-300'
                      : 'border-zinc-200/70 dark:border-white/[0.06] bg-stone-50 dark:bg-[#0b0e14] text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <span className="font-bold">{g.letter}</span>
                  <span className="text-zinc-500 dark:text-zinc-400">{g.rangeLabel}</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {g.point.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default BtebSubjectGpaTab;
