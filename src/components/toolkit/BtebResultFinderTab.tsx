import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSearch,
  PenLine,
  Search,
  Share2,
} from 'lucide-react';
import {
  BTEB_EXAMS,
  BTEB_OFFICIAL_RESULT_URL,
  BTEB_REGULATIONS,
  BTEB_SEMESTERS,
  isValidBtebRoll,
  normalizeBtebRollInput,
  normalizeReferredSubjects,
  parseReferredSubjectBadge,
  type BtebDatasetSummary,
  type BtebExam,
  type BtebLookupOutcome,
  type BtebRegulation,
  type BtebResultStatus,
  type BtebSemester,
} from '../../shared/btebResults';
import {
  SEMESTER_ORDINALS_BN,
  SEMESTER_ORDINALS_EN,
} from '../../shared/btebToolkit';
import type { UiLanguage } from '../../shared/i18n';
import {
  localVault,
  type ToolkitResultLookupEntry,
} from '../../utils/localVault';

interface BtebResultFinderTabProps {
  lang: UiLanguage;
  defaultInstitute: string;
  onCardExported: (message: string) => void;
}

export function BtebResultFinderTab({
  lang,
  defaultInstitute,
  onCardExported,
}: BtebResultFinderTabProps) {
  const [rollInput, setRollInput] = useState('');
  const [exam, setExam] = useState<BtebExam>('Diploma in Engineering');
  const [semester, setSemester] = useState<BtebSemester>(4);
  const [regulation, setRegulation] = useState<BtebRegulation>('2022');

  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<BtebLookupOutcome | null>(null);
  const [queriedRoll, setQueriedRoll] = useState<string>('');
  const [availableSheets, setAvailableSheets] = useState<BtebDatasetSummary[]>(
    [],
  );

  // Instant Manual Result Card PNG mode (works offline / before official sheet upload)
  const [manualMode, setManualMode] = useState(false);
  const [manualStatus, setManualStatus] = useState<BtebResultStatus>('PASSED');
  const [manualGpa, setManualGpa] = useState('3.75');
  const [manualReferred, setManualReferred] = useState('66651(T), 65921(T)');
  const [exporting, setExporting] = useState(false);
  const [recentLookups, setRecentLookups] = useState<ToolkitResultLookupEntry[]>([]);

  useEffect(() => {
    let active = true;
    void localVault.loadToolkitHistory().then((history) => {
      if (active && history.recentResults.length > 0) {
        setRecentLookups(history.recentResults);
      }
    });
    fetch('/api/bteb-results/datasets', { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { datasets?: BtebDatasetSummary[] } | null) => {
        if (active && data && Array.isArray(data.datasets)) {
          setAvailableSheets(data.datasets);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const canShareFiles =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const normalizedRoll = normalizeBtebRollInput(rollInput);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidBtebRoll(normalizedRoll)) {
      setErrorMsg(
        lang === 'bn'
          ? 'সঠিক ৬-ডিজিটের বিটিইবি রোল নম্বর লিখো (যেমন: 654321)।'
          : 'Enter a valid 6-digit BTEB roll number (e.g. 654321).',
      );
      return;
    }

    setSearching(true);
    setErrorMsg(null);
    setManualMode(false);
    try {
      const qs = new URLSearchParams({
        roll: normalizedRoll,
        exam,
        semester: String(semester),
        regulation,
      });
      const res = await fetch(`/api/bteb-results?${qs.toString()}`, {
        cache: 'no-store',
      });
      const body = (await res.json().catch(() => ({}))) as BtebLookupOutcome & {
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(
          body.error ??
            (lang === 'bn'
              ? 'রেজাল্ট লোড করা যায়নি। একটু পরে আবার চেষ্টা করো।'
              : 'Could not look up result right now. Please try again.'),
        );
        return;
      }
      setQueriedRoll(normalizedRoll);
      setOutcome(body);
      const historyStatus =
        body.status === 'found'
          ? body.entry.status
          : body.status === 'not_in_sheet'
            ? 'NOT_FOUND'
            : 'UNKNOWN';
      const historyGpa =
        body.status === 'found' && typeof body.entry.gpa === 'number'
          ? body.entry.gpa.toFixed(2)
          : null;
      void localVault
        .appendToolkitResultHistory({
          roll: normalizedRoll,
          exam,
          semester,
          regulation,
          status: historyStatus,
          gpa: historyGpa,
          checkedAt: Date.now(),
        })
        .then((updated) => setRecentLookups(updated.recentResults));
    } catch {
      setErrorMsg(
        lang === 'bn'
          ? 'নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করো।'
          : 'Network error while checking BTEB result.',
      );
    } finally {
      setSearching(false);
    }
  };

  const parsedManualGpa = Number.parseFloat(manualGpa);
  const manualGpaValid =
    Number.isFinite(parsedManualGpa) &&
    parsedManualGpa >= 0 &&
    parsedManualGpa <= 4;
  const manualRefList = normalizeReferredSubjects(manualReferred);

  const activeCardData =
    manualMode
      ? {
          roll: isValidBtebRoll(normalizedRoll) ? normalizedRoll : '654321',
          status: manualStatus,
          gpa:
            manualStatus === 'PASSED' && manualGpaValid
              ? Math.round(parsedManualGpa * 100) / 100
              : null,
          semesterGpas: undefined as Record<string, number> | undefined,
          referredSubjects: manualStatus === 'REFERRED' ? manualRefList : [],
          instituteName: undefined as string | undefined,
          instituteCode: undefined as string | undefined,
          examYear: undefined as string | undefined,
          publishedDate: undefined as string | undefined,
          isManual: true,
        }
      : outcome?.status === 'found'
        ? {
            roll: outcome.entry.roll,
            status: outcome.entry.status,
            gpa: outcome.entry.gpa,
            semesterGpas: outcome.entry.semesterGpas,
            referredSubjects: outcome.entry.referredSubjects,
            instituteName: outcome.entry.instituteName,
            instituteCode: outcome.entry.instituteCode,
            examYear: outcome.dataset.examYear,
            publishedDate: outcome.dataset.publishedDate,
            isManual: false,
          }
        : null;

  const handleExportResultCard = async (preferShare: boolean) => {
    if (!activeCardData) return;
    if (
      activeCardData.status === 'PASSED' &&
      activeCardData.gpa === null
    ) {
      return;
    }
    setExporting(true);
    try {
      const { exportBtebResultCardPng } = await import(
        '../../utils/btebCardExport'
      );
      const res = await exportBtebResultCardPng({
        roll: activeCardData.roll,
        exam,
        semester,
        regulation,
        status: activeCardData.status,
        gpa: activeCardData.gpa,
        semesterGpas: activeCardData.semesterGpas,
        referredSubjects: activeCardData.referredSubjects,
        institute: activeCardData.instituteName || defaultInstitute,
        instituteCode: activeCardData.instituteCode,
        examYear: activeCardData.examYear,
        publishedDate: activeCardData.publishedDate,
        isManualCard: activeCardData.isManual,
        lang,
        preferShare,
      });
      if (res === 'shared') {
        onCardExported(
          lang === 'bn'
            ? 'বিটিইবি রেজাল্ট কার্ড শেয়ার করা হয়েছে!'
            : 'BTEB Result Card shared!',
        );
      } else if (res === 'downloaded') {
        onCardExported(
          lang === 'bn'
            ? 'বিটিইবি রেজাল্ট কার্ড (PNG) ডাউনলোড হয়েছে!'
            : 'BTEB Result Card PNG downloaded!',
        );
      }
    } finally {
      setExporting(false);
    }
  };

  const semLabel =
    lang === 'bn'
      ? `${SEMESTER_ORDINALS_BN[semester - 1]} সেমিস্টার`
      : `${SEMESTER_ORDINALS_EN[semester - 1]} Semester`;

  return (
    <div
      data-testid="toolkit-results-panel"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
    >
      {/* Left 6 cols: Roll Lookup Form */}
      <section className="lg:col-span-6 rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-4">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base sm:text-lg font-semibold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
              <FileSearch className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'বিটিইবি রোল-ভিত্তিক রেজাল্ট ফাইন্ডার'
                  : 'BTEB Roll Result Finder'}
              </span>
            </h2>
            <button
              type="button"
              data-testid="toggle-manual-result-btn"
              onClick={() => setManualMode((prev) => !prev)}
              className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                manualMode
                  ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a] text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40'
              }`}
            >
              <PenLine className="w-3.5 h-3.5 shrink-0" />
              <span>
                {lang === 'bn' ? 'ম্যানুয়াল কার্ড' : 'Manual Card'}
              </span>
            </button>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            {lang === 'bn'
              ? '৬-ডিজিটের বোর্ড রোল দিয়ে পাস বা রেফার্ড বিষয় দেখো এবং ১-ট্যাপে শেয়ারযোগ্য PNG কার্ড বানাও।'
              : 'Look up your 6-digit BTEB roll for GPA or referred codes and export a clean shareable PNG card.'}
          </p>
        </div>

        {recentLookups.length > 0 && (
          <div className="space-y-1.5" data-testid="bteb-recent-lookups">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {lang === 'bn' ? 'সাম্প্রতিক সার্চ (অফলাইন ভল্ট)' : 'Recent checks (offline vault)'}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {recentLookups.slice(0, 5).map((item) => (
                <button
                  key={`${item.roll}-${item.semester}-${item.regulation}`}
                  type="button"
                  onClick={() => {
                    setRollInput(item.roll);
                    setExam(item.exam);
                    setSemester(item.semester);
                    setRegulation(item.regulation);
                  }}
                  className="min-h-[34px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 hover:border-emerald-500/40 dark:bg-[#191e2a] text-xs font-mono tabular-nums text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{item.roll}</span>
                  <span className="text-[10px] text-zinc-400">
                    {item.semester}S{item.gpa ? ` · ${item.gpa}` : ''}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleLookup} className="space-y-3.5">
          {/* 6-Digit Roll Input */}
          <div className="space-y-1.5">
            <label
              htmlFor="bteb-roll-input"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              {lang === 'bn'
                ? '৬-ডিজিট বোর্ড রোল নম্বর'
                : '6-Digit Board Roll Number'}
            </label>
            <input
              id="bteb-roll-input"
              data-testid="bteb-roll-input"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={normalizedRoll}
              onChange={(e) => {
                setRollInput(normalizeBtebRollInput(e.target.value));
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="e.g. 654321"
              className="w-full min-h-[46px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3.5 font-mono text-base font-semibold tracking-wider tabular-nums text-zinc-900 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          {/* Exam Selector */}
          <div className="space-y-1.5">
            <label
              htmlFor="bteb-exam-select"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              {lang === 'bn' ? 'পরীক্ষা (Exam)' : 'Examination'}
            </label>
            <select
              id="bteb-exam-select"
              data-testid="bteb-exam-select"
              value={exam}
              onChange={(e) => setExam(e.target.value as BtebExam)}
              className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
            >
              {BTEB_EXAMS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          {/* Semester + Regulation */}
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
            <div className="space-y-1.5">
              <label
                htmlFor="bteb-semester-select"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                {lang === 'bn' ? 'সেমিস্টার' : 'Semester'}
              </label>
              <select
                id="bteb-semester-select"
                data-testid="bteb-semester-select"
                value={semester}
                onChange={(e) =>
                  setSemester(Number(e.target.value) as BtebSemester)
                }
                className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
              >
                {BTEB_SEMESTERS.map((sem) => (
                  <option key={sem} value={sem}>
                    {lang === 'bn'
                      ? `${SEMESTER_ORDINALS_BN[sem - 1]} সেমিস্টার`
                      : `${SEMESTER_ORDINALS_EN[sem - 1]} Semester`}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="bteb-regulation-select"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                {lang === 'bn' ? 'প্রবিধান (Regulation)' : 'Regulation'}
              </label>
              <select
                id="bteb-regulation-select"
                data-testid="bteb-regulation-select"
                value={regulation}
                onChange={(e) =>
                  setRegulation(e.target.value as BtebRegulation)
                }
                className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
              >
                {BTEB_REGULATIONS.map((reg) => (
                  <option key={reg} value={reg}>
                    {lang === 'bn' ? `প্রবিধান ${reg}` : `Probidhan ${reg}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="rounded-xl border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/35 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
            >
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={searching}
            data-testid="bteb-result-search-btn"
            className="w-full min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Search className="w-4 h-4" />
            <span>
              {searching
                ? lang === 'bn'
                  ? 'খোঁজা হচ্ছে…'
                  : 'Searching…'
                : lang === 'bn'
                  ? 'রেজাল্ট দেখো'
                  : 'Check BTEB Result'}
            </span>
          </button>
        </form>

        {/* Manual Result Card Controls (when active) */}
        {manualMode && (
          <div
            data-testid="manual-result-builder"
            className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 space-y-3"
          >
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {lang === 'bn'
                ? 'ম্যানুয়াল রেজাল্ট কার্ড বিল্ডার (তাৎক্ষণিক PNG)'
                : 'Manual Result Card Builder (Instant PNG)'}
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setManualStatus('PASSED')}
                className={`min-h-[40px] rounded-lg border text-xs font-semibold cursor-pointer ${
                  manualStatus === 'PASSED'
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#0b0e14] text-zinc-700 dark:text-zinc-300'
                }`}
              >
                PASSED
              </button>
              <button
                type="button"
                onClick={() => setManualStatus('REFERRED')}
                className={`min-h-[40px] rounded-lg border text-xs font-semibold cursor-pointer ${
                  manualStatus === 'REFERRED'
                    ? 'border-amber-500 bg-amber-600 text-white'
                    : 'border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#0b0e14] text-zinc-700 dark:text-zinc-300'
                }`}
              >
                REFERRED
              </button>
            </div>

            {manualStatus === 'PASSED' ? (
              <label className="block space-y-1 text-xs">
                <span className="text-zinc-600 dark:text-zinc-400">
                  {lang === 'bn' ? 'জিপিএ (০.০০ – ৪.০০)' : 'GPA (0.00 – 4.00)'}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={manualGpa}
                  onChange={(e) => setManualGpa(e.target.value.slice(0, 5))}
                  data-testid="manual-result-gpa-input"
                  placeholder="3.75"
                  className="w-full min-h-[42px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#0b0e14] px-3 font-mono text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100"
                />
              </label>
            ) : (
              <label className="block space-y-1 text-xs">
                <span className="text-zinc-600 dark:text-zinc-400">
                  {lang === 'bn'
                    ? 'রেফার্ড বিষয় কোড (কমা দিয়ে আলাদা)'
                    : 'Referred Subject Codes (comma-separated)'}
                </span>
                <input
                  type="text"
                  value={manualReferred}
                  onChange={(e) =>
                    setManualReferred(e.target.value.slice(0, 120))
                  }
                  placeholder="66651(T), 65921(T)"
                  className="w-full min-h-[42px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#0b0e14] px-3 font-mono text-xs text-zinc-900 dark:text-zinc-100"
                />
              </label>
            )}
          </div>
        )}

        {/* Indexed sheets footnote (unboxed, clean) */}
        {availableSheets.length > 0 && (
          <div className="pt-2 border-t border-zinc-200/80 dark:border-white/[0.06] space-y-1">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {lang === 'bn'
                ? `আপলোড করা অফিশিয়াল রেজাল্ট শিট (${availableSheets.length}টি):`
                : `Indexed Official Sheets (${availableSheets.length}):`}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {availableSheets.slice(0, 6).map((ds) => (
                <button
                  key={ds.id}
                  type="button"
                  onClick={() => {
                    setExam(ds.exam);
                    setSemester(ds.semester);
                    setRegulation(ds.regulation);
                  }}
                  className="text-[11px] font-mono px-2 py-0.5 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a] text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40 cursor-pointer"
                >
                  Sem {ds.semester} ({ds.regulation}) · {ds.totalRolls}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Right 6 cols: Live Result Blueprint Card OR Graceful Empty State */}
      <aside className="lg:col-span-6 space-y-4">
        {activeCardData ? (
          <div
            data-testid="bteb-result-card-preview"
            className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-[#0b0e14] text-zinc-100 p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="font-mono text-[11px] font-semibold tracking-wider text-emerald-400">
                  BTEB · Probidhan {regulation}
                  {activeCardData.examYear ? ` · ${activeCardData.examYear}` : ''}
                  {activeCardData.isManual ? ' · Manual' : ''}
                </p>
                <p className="text-xs text-zinc-400 truncate">
                  {exam} · {semLabel}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold shrink-0 inline-flex items-center gap-1.5 ${
                  activeCardData.status === 'PASSED'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/35'
                    : 'bg-amber-500/15 text-amber-400 border border-amber-500/35'
                }`}
              >
                {activeCardData.status === 'PASSED' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                <span>{activeCardData.status === 'PASSED' ? 'Passed' : 'Referred'}</span>
              </span>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#12161f] p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] text-zinc-400 tracking-wider">
                  {lang === 'bn' ? 'বোর্ড রোল' : 'Board Roll'}
                </p>
                <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-white mt-0.5">
                  {activeCardData.roll}
                </p>
              </div>

              {activeCardData.status === 'PASSED' ? (
                <div className="text-right">
                  <p className="font-mono text-[10px] text-zinc-400 tracking-wider">
                    GPA
                  </p>
                  <p
                    data-testid="bteb-result-gpa-value"
                    className="font-mono text-3xl sm:text-4xl font-extrabold tabular-nums text-emerald-400 mt-0.5"
                  >
                    {activeCardData.gpa !== null
                      ? activeCardData.gpa.toFixed(2)
                      : '—'}
                  </p>
                </div>
              ) : (
                <div className="text-right">
                  <p className="font-mono text-[10px] text-amber-400 tracking-wider">
                    {lang === 'bn' ? 'রেফার্ড' : 'Referred'}
                  </p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-zinc-200 mt-1">
                    {activeCardData.referredSubjects.length || 0}{' '}
                    {lang === 'bn' ? 'বিষয়' : 'subjects'}
                  </p>
                </div>
              )}
            </div>

            {/* Multi-Semester GPA Breakdown (when present in official BTEB PDF) */}
            {activeCardData.status === 'PASSED' &&
              activeCardData.semesterGpas &&
              Object.keys(activeCardData.semesterGpas).length > 0 && (
                <div
                  data-testid="bteb-result-multi-gpa"
                  className="rounded-xl border border-white/[0.08] bg-[#12161f] p-3.5 space-y-2"
                >
                  <p className="text-[11px] font-medium text-zinc-400">
                    {lang === 'bn'
                      ? 'সেমিস্টার-ভিত্তিক জিপিএ'
                      : 'Semester-wise GPA'}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Object.entries(activeCardData.semesterGpas).map(
                      ([key, val]) => (
                        <div
                          key={key}
                          className="rounded-lg border border-white/[0.06] bg-[#0b0e14] px-2.5 py-2 flex items-center justify-between gap-2"
                        >
                          <span className="font-mono text-[11px] text-zinc-400 uppercase">
                            {key}
                          </span>
                          <span className="font-mono text-xs font-bold tabular-nums text-emerald-400">
                            {val.toFixed(2)}
                          </span>
                        </div>
                      ),
                    )}
                  </div>
                </div>
              )}

            {/* Referred Subject Codes with Theory (T) / Practical (P) tags */}
            {activeCardData.status === 'REFERRED' && (
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5 space-y-2.5">
                <p className="text-[11px] font-medium text-amber-300">
                  {lang === 'bn'
                    ? 'রেফার্ড বিষয় কোডসমূহ (T = তত্ত্বীয় · P = ব্যবহারিক)'
                    : 'Referred Subject Codes (T = Theory · P = Practical)'}
                </p>
                <div
                  data-testid="bteb-result-referred-codes"
                  className="flex flex-wrap gap-2"
                >
                  {activeCardData.referredSubjects.length > 0 ? (
                    activeCardData.referredSubjects.map((rawCode) => {
                      const badge = parseReferredSubjectBadge(rawCode);
                      return (
                        <span
                          key={rawCode}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-[#0b0e14] px-2.5 py-1.5 font-mono text-xs font-semibold tabular-nums text-zinc-100"
                        >
                          <span>{badge.code}</span>
                          {badge.tags.map((t) => (
                            <span
                              key={t}
                              title={t === 'T' ? 'Theory' : 'Practical'}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                t === 'T'
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-sky-500/20 text-sky-300'
                              }`}
                            >
                              {t === 'T' ? 'T · Theory' : 'P · Practical'}
                            </span>
                          ))}
                        </span>
                      );
                    })
                  ) : (
                    <span className="font-mono text-sm text-zinc-300">—</span>
                  )}
                </div>
              </div>
            )}

            {/* Clean Unboxed Metadata Footnote (Institute, Exam Year, Published Date) */}
            {(activeCardData.instituteName ||
              activeCardData.examYear ||
              activeCardData.publishedDate) && (
              <div className="pt-1 border-t border-white/[0.08] space-y-1 text-xs text-zinc-400">
                {activeCardData.instituteName && (
                  <p className="text-zinc-200 font-medium">
                    {activeCardData.instituteCode
                      ? `${activeCardData.instituteCode} · ${activeCardData.instituteName}`
                      : activeCardData.instituteName}
                  </p>
                )}
                <p className="font-mono text-[11px] text-zinc-400 tabular-nums">
                  {[
                    `Probidhan ${regulation}`,
                    semLabel,
                    activeCardData.examYear,
                    activeCardData.publishedDate
                      ? `Published ${activeCardData.publishedDate}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={exporting}
                data-testid="export-result-card-png-btn"
                onClick={() => handleExportResultCard(false)}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>
                  {lang === 'bn'
                    ? 'রেজাল্ট কার্ড PNG ডাউনলোড (9:16)'
                    : 'Download Result Card PNG (9:16)'}
                </span>
              </button>

              {canShareFiles && (
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => handleExportResultCard(true)}
                  className="min-h-[44px] px-4 rounded-xl border border-white/[0.12] bg-[#191e2a] hover:bg-zinc-800 text-zinc-100 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'শেয়ার' : 'Share'}</span>
                </button>
              )}
            </div>
          </div>
        ) : outcome?.status === 'sheet_not_uploaded' ? (
          <div
            data-testid="bteb-sheet-not-uploaded"
            className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 space-y-4"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="font-display text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {lang === 'bn'
                    ? 'এই সেমিস্টারের অফিশিয়াল BTEB PDF এখনো আপলোড হয়নি'
                    : 'Official BTEB PDF not uploaded yet'}
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {lang === 'bn'
                    ? `${exam} · ${semLabel} (প্রবিধান ${regulation}) এর শিট এখনো ইনডেক্স হয়নি। তুমি অফিশিয়াল বিটিইবি ওয়েবসাইটে দেখতে পারো অথবা নিচ থেকে সাথে সাথে ম্যানুয়াল PNG রেজাল্ট কার্ড বানাতে পারো।`
                    : `The official sheet for ${exam} · ${semLabel} (Probidhan ${regulation}) has not been indexed yet. Check bteb.gov.bd directly or create your shareable Result Card PNG manually right now.`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <a
                href={BTEB_OFFICIAL_RESULT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-stone-50 dark:bg-[#191e2a] hover:border-emerald-500/40 text-xs font-semibold text-zinc-800 dark:text-zinc-100 inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5 text-emerald-500" />
                <span>
                  {lang === 'bn' ? 'অফিশিয়াল bteb.gov.bd' : 'Open Official BTEB'}
                </span>
              </a>

              <button
                type="button"
                data-testid="empty-create-manual-card-btn"
                onClick={() => setManualMode(true)}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <PenLine className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn'
                    ? 'ম্যানুয়াল রেজাল্ট কার্ড বানাও (PNG)'
                    : 'Create Manual Result Card (PNG)'}
                </span>
              </button>
            </div>
          </div>
        ) : outcome?.status === 'not_in_sheet' ? (
          <div
            data-testid="bteb-roll-not-found"
            className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 space-y-3"
          >
            <h3 className="font-display text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {lang === 'bn'
                ? `রোল ${queriedRoll} এই শিটে পাওয়া যায়নি`
                : `Roll ${queriedRoll} not found in this sheet`}
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {lang === 'bn'
                ? 'সঠিক পরীক্ষা, সেমিস্টার ও প্রবিধান (2022/2016/2010) বেছে নিয়ে আবার চেষ্টা করো, অথবা ম্যানুয়াল কার্ড মোড ব্যবহার করো।'
                : 'Double-check your Exam, Semester, and Regulation (2022 / 2016 / 2010), or switch to Manual Result Card mode.'}
            </p>
            <button
              type="button"
              onClick={() => setManualMode(true)}
              className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn'
                  ? 'ম্যানুয়াল কার্ড বানাও'
                  : 'Create Manual Result Card'}
              </span>
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {lang === 'bn'
                  ? 'দ্রুত ও প্রাইভেসি-ফার্স্ট রেজাল্ট লুকআপ'
                  : 'Fast & Privacy-First Result Lookup'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {lang === 'bn'
                ? 'বাম পাশে তোমার ৬-ডিজিটের রোল নম্বর দিয়ে রেজাল্ট চেক করো। শিট আপলোড না থাকলেও তুমি "ম্যানুয়াল কার্ড" বাটন চেপে ১-ট্যাপে ডার্ক ব্লুপ্রিন্ট PNG রেজাল্ট কার্ড তৈরি করতে পারবে।'
                : 'Enter your 6-digit BTEB roll on the left to search indexed official sheets. Even before a sheet is uploaded, tap "Manual Card" to generate a crisp Dark Blueprint Result Card PNG immediately.'}
            </p>
            <a
              href={BTEB_OFFICIAL_RESULT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>bteb.gov.bd</span>
            </a>
          </div>
        )}
      </aside>
    </div>
  );
}
