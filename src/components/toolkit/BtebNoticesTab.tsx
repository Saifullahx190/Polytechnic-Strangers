import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  CalendarPlus,
  Clock,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_OFFICIAL_BTEB_LINKS,
  getExamCountdownDays,
  type BtebNoticeCategory,
  type BtebNoticeItem,
} from '../../shared/btebNotices';
import {
  BOOKLIST_DEPARTMENTS,
  type BooklistDeptId,
} from '../../shared/btebBooklist';
import {
  DEFAULT_CUSTOM_EXAM_ROUTINE,
  EXAM_SHIFT_META,
  MAX_CUSTOM_ROUTINE_ENTRIES,
  buildPresetRoutineFromBooklist,
  sortRoutineEntriesChronologically,
  type CustomExamRoutineData,
  type CustomRoutineEntry,
  type ExamShiftId,
} from '../../shared/btebAcademicTools';
import { SEMESTER_NUMBERS } from '../../shared/btebToolkit';
import { buildExamRoutineDeepLinkUrl } from '../../shared/btebDeepLinks';
import { generateExamRoutineIcs } from '../../shared/icsCalendar';
import type { UiLanguage } from '../../shared/i18n';
import { localVault } from '../../utils/localVault';
import { shareLinkOrCopy } from '../../utils/webShare';

interface BtebNoticesTabProps {
  lang: UiLanguage;
}

function getCategoryLabel(cat: BtebNoticeCategory, lang: UiLanguage): string {
  if (cat === 'exam_routine') {
    return lang === 'bn' ? 'পরীক্ষার রুটিন' : 'Exam Routine';
  }
  if (cat === 'result_alert') {
    return lang === 'bn' ? 'রেজাল্ট আপডেট' : 'Result Alert';
  }
  return lang === 'bn' ? 'অফিশিয়াল নোটিশ' : 'Official Notice';
}

export function BtebNoticesTab({ lang }: BtebNoticesTabProps) {
  const [notices, setNotices] = useState<BtebNoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Custom Exam Routine Builder state (persisted offline in IndexedDB via localVault)
  const [routine, setRoutine] = useState<CustomExamRoutineData>(
    DEFAULT_CUSTOM_EXAM_ROUTINE,
  );
  const [routineHydrated, setRoutineHydrated] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newShift, setNewShift] = useState<ExamShiftId>('morning');
  const [newIsReferred, setNewIsReferred] = useState(false);
  const [exportingCard, setExportingCard] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  const loadNotices = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch('/api/bteb-notices', { cache: 'no-cache' });
      if (res.ok) {
        const data = (await res.json()) as { notices?: BtebNoticeItem[] };
        if (Array.isArray(data.notices)) {
          setNotices(data.notices);
        }
      }
    } catch {
      // Keep graceful fallback links visible
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadNotices(false);
  }, []);

  useEffect(() => {
    let mounted = true;
    void localVault.loadCustomExamRoutine().then((saved) => {
      if (!mounted) return;
      setRoutine(saved);
      setRoutineHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!routineHydrated) return;
    const timer = window.setTimeout(() => {
      void localVault.saveCustomExamRoutine(routine);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [routine, routineHydrated]);

  useEffect(() => {
    if (!exportFeedback) return;
    const t = window.setTimeout(() => setExportFeedback(null), 3000);
    return () => window.clearTimeout(t);
  }, [exportFeedback]);

  const sortedEntries = useMemo(
    () => sortRoutineEntriesChronologically(routine.entries),
    [routine.entries],
  );

  const deptMeta = useMemo(
    () =>
      BOOKLIST_DEPARTMENTS.find((d) => d.id === routine.department) ??
      BOOKLIST_DEPARTMENTS[0],
    [routine.department],
  );

  const handleLoadProbidhanPreset = () => {
    const preset = buildPresetRoutineFromBooklist(
      routine.department,
      routine.semester,
      'morning',
    );
    setRoutine((prev) => ({
      ...prev,
      entries: preset,
      updatedAt: Date.now(),
    }));
  };

  const handleAddCustomEntry = () => {
    const code = newCode.trim().slice(0, 16);
    const subject = newSubject.trim().slice(0, 72);
    if (!code && !subject) return;
    if (routine.entries.length >= MAX_CUSTOM_ROUTINE_ENTRIES) return;

    const item: CustomRoutineEntry = {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      code: code || '—',
      subject: subject || `Subject ${code}`,
      examDate: newDate,
      shift: newShift,
      isReferred: newIsReferred,
    };

    setRoutine((prev) => ({
      ...prev,
      entries: [...prev.entries, item],
      updatedAt: Date.now(),
    }));
    setNewCode('');
    setNewSubject('');
    setNewDate('');
    setNewIsReferred(false);
  };

  const handleUpdateEntry = (
    id: string,
    patch: Partial<Pick<CustomRoutineEntry, 'examDate' | 'shift' | 'isReferred'>>,
  ) => {
    setRoutine((prev) => ({
      ...prev,
      entries: prev.entries.map((entry) =>
        entry.id === id ? { ...entry, ...patch } : entry,
      ),
      updatedAt: Date.now(),
    }));
  };

  const handleDeleteEntry = (id: string) => {
    setRoutine((prev) => ({
      ...prev,
      entries: prev.entries.filter((entry) => entry.id !== id),
      updatedAt: Date.now(),
    }));
  };

  const handleExportRoutineCard = async (preferShare: boolean) => {
    if (routine.entries.length === 0) return;
    setExportingCard(true);
    try {
      const { exportCustomExamRoutineCardPng } = await import(
        '../../utils/btebCardExport'
      );
      const outcome = await exportCustomExamRoutineCardPng({
        title: routine.title,
        departmentLabel: lang === 'bn' ? deptMeta.labelBn : deptMeta.labelEn,
        semester: routine.semester,
        entries: sortedEntries,
        lang,
        preferShare,
      });
      if (outcome === 'shared') {
        setExportFeedback(
          lang === 'bn' ? 'রুটিন কার্ড শেয়ার হয়েছে!' : 'Exam routine card shared!',
        );
      } else if (outcome === 'downloaded') {
        setExportFeedback(
          lang === 'bn'
            ? '৯:১৬ রুটিন কার্ড PNG সেভ হয়েছে!'
            : '9:16 Exam Routine Card PNG downloaded!',
        );
      }
    } finally {
      setExportingCard(false);
    }
  };

  const examRoutines = notices.filter((n) => n.category === 'exam_routine');
  const generalNotices = notices.filter((n) => n.category !== 'exam_routine');

  return (
    <section
      data-testid="toolkit-notices-panel"
      className="space-y-4"
    >
      {/* 1. Customize My Exam Routine Builder (Saved Offline in IndexedDB + 9:16 PNG Export) */}
      <div
        data-testid="custom-exam-routine-builder"
        className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
              <CalendarPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'নিজের পরীক্ষার রুটিন বানাও (Custom Routine)'
                  : 'Customize My Exam Routine'}
              </span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {lang === 'bn'
                ? 'ডিপার্টমেন্ট ও পর্ব দিয়ে প্রবিধান ২০২২-এর বিষয় অটো-লোড করো অথবা নিজের রেফার্ড বিষয় যোগ করে তারিখ ও শিফট সেট করো। অফলাইনে অটো-সেভ থাকবে।'
                : 'Auto-load Probidhan 2022 subjects by Department & Semester or add specific referred subjects, pick dates & shifts, and export a 9:16 Routine Card PNG.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={routine.entries.length === 0}
              onClick={() => {
                const deptMeta = BOOKLIST_DEPARTMENTS.find(
                  (d) => d.id === routine.department,
                );
                const result = generateExamRoutineIcs(routine, {
                  departmentLabel: deptMeta?.shortLabel ?? routine.department.toUpperCase(),
                });
                if (result.eventCount === 0) {
                  setExportFeedback(
                    lang === 'bn'
                      ? 'ক্যালেন্ডারে যোগ করতে অন্তত একটি বিষয়ে পরীক্ষার তারিখ সেট করো।'
                      : 'Set an exam date on at least one subject before exporting to calendar.',
                  );
                  return;
                }
                const blob = new Blob([result.icsContent], {
                  type: 'text/calendar;charset=utf-8',
                });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = result.filename;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                setExportFeedback(
                  lang === 'bn'
                    ? `${result.eventCount}টি পরীক্ষার রিমাইন্ডারসহ (.ics) ফাইল ডাউনলোড হয়েছে!`
                    : `Downloaded ${result.eventCount} exam${result.eventCount === 1 ? '' : 's'} (.ics) with 1-day reminders!`,
                );
              }}
              data-testid="export-routine-ics-btn"
              className="min-h-[40px] px-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn'
                  ? 'ফোন ক্যালেন্ডারে যোগ (.ics)'
                  : 'Add to Phone Calendar (.ics)'}
              </span>
            </button>
            <button
              type="button"
              disabled={routine.entries.length === 0 || exportingCard}
              onClick={() => void handleExportRoutineCard(false)}
              data-testid="export-custom-routine-btn"
              className="min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn' ? 'রুটিন PNG সেভ' : 'Export PNG'}
              </span>
            </button>
            <button
              type="button"
              data-testid="share-routine-link-btn"
              onClick={async () => {
                const origin =
                  typeof window !== 'undefined' ? window.location.origin : '';
                const url = buildExamRoutineDeepLinkUrl(origin);
                const res = await shareLinkOrCopy({
                  title: routine.title || 'BTEB Custom Exam Routine',
                  text:
                    lang === 'bn'
                      ? 'পলিটেকনিক স্ট্রেঞ্জার্স-এ নিজের বিটিইবি পরীক্ষার রুটিন বানাও ও ফোন ক্যালেন্ডারে সেভ করো:'
                      : 'Build your BTEB Custom Exam Routine & export to phone calendar (.ics):',
                  url,
                });
                if (res === 'shared' || res === 'copied') {
                  setExportFeedback(
                    res === 'shared'
                      ? lang === 'bn'
                        ? 'রুটিন লিংক শেয়ার হয়েছে!'
                        : 'Exam Routine link shared!'
                      : lang === 'bn'
                        ? 'রুটিন লিংক কপি হয়েছে!'
                        : 'Exam Routine link copied!',
                  );
                }
              }}
              className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'শেয়ার লিংক' : 'Share Link'}</span>
            </button>
          </div>
        </div>

        {exportFeedback && (
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {exportFeedback}
          </p>
        )}

        {/* Routine Header + Auto-Fill Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={routine.title}
            onChange={(e) =>
              setRoutine((prev) => ({
                ...prev,
                title: e.target.value.slice(0, 70),
              }))
            }
            placeholder={
              lang === 'bn'
                ? 'রুটিনের শিরোনাম (যেমন: ৫ম পর্ব ফাইনাল ২০২৬)'
                : 'Routine title (e.g. 5th Sem Final 2026)'
            }
            aria-label="Routine title"
            className="sm:col-span-5 min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
          />

          <select
            aria-label="Department"
            value={routine.department}
            onChange={(e) =>
              setRoutine((prev) => ({
                ...prev,
                department: e.target.value as BooklistDeptId,
              }))
            }
            className="sm:col-span-3 min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
          >
            {BOOKLIST_DEPARTMENTS.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {lang === 'bn' ? dept.labelBn : `${dept.shortLabel} · ${dept.labelEn}`}
              </option>
            ))}
          </select>

          <select
            aria-label="Semester"
            value={routine.semester}
            onChange={(e) =>
              setRoutine((prev) => ({
                ...prev,
                semester: Number(e.target.value) as CustomExamRoutineData['semester'],
              }))
            }
            className="sm:col-span-2 min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
          >
            {SEMESTER_NUMBERS.map((sem) => (
              <option key={sem} value={sem}>
                {lang === 'bn' ? `${sem}ম পর্ব` : `Sem ${sem}`}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleLoadProbidhanPreset}
            data-testid="load-probidhan-routine-btn"
            className="sm:col-span-2 min-h-[42px] px-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'bn' ? 'অটো-লোড' : 'Auto-Fill'}</span>
          </button>
        </div>

        {/* Add Referred / Custom Subject Row */}
        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.07] bg-stone-50/75 dark:bg-[#0b0e14] p-3 space-y-2.5">
          <p className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
            {lang === 'bn'
              ? 'কাস্টম বা রেফার্ড বিষয় যোগ করো:'
              : 'Add a Custom or Referred Subject:'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value.slice(0, 14))}
              placeholder={lang === 'bn' ? 'কোড (২৫৯১১)' : 'Code (25911)'}
              className="sm:col-span-2 min-h-[40px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] font-mono text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value.slice(0, 72))}
              placeholder={
                lang === 'bn'
                  ? 'বিষয়ের নাম (যেমন: Mathematics-I)'
                  : 'Subject name (e.g. Mathematics-I)'
              }
              className="sm:col-span-4 min-h-[40px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
            />
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              aria-label="Exam date"
              className="sm:col-span-2 min-h-[40px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] font-mono text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
            />
            <select
              aria-label="Exam shift"
              value={newShift}
              onChange={(e) => setNewShift(e.target.value as ExamShiftId)}
              className="sm:col-span-2 min-h-[40px] px-2 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] text-xs text-zinc-900 dark:text-zinc-100"
            >
              <option value="morning">
                {lang === 'bn' ? EXAM_SHIFT_META.morning.labelBn : EXAM_SHIFT_META.morning.labelEn}
              </option>
              <option value="afternoon">
                {lang === 'bn' ? EXAM_SHIFT_META.afternoon.labelBn : EXAM_SHIFT_META.afternoon.labelEn}
              </option>
            </select>
            <button
              type="button"
              onClick={handleAddCustomEntry}
              disabled={
                (!newCode.trim() && !newSubject.trim()) ||
                routine.entries.length >= MAX_CUSTOM_ROUTINE_ENTRIES
              }
              className="sm:col-span-2 min-h-[40px] px-3 rounded-lg bg-zinc-900 dark:bg-emerald-600 hover:bg-zinc-800 dark:hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'যোগ করো' : 'Add'}</span>
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-[11px] text-amber-700 dark:text-amber-300 cursor-pointer">
            <input
              type="checkbox"
              checked={newIsReferred}
              onChange={(e) => setNewIsReferred(e.target.checked)}
              className="accent-amber-500"
            />
            <span>
              {lang === 'bn'
                ? 'এটি আমার রেফার্ড বিষয় হিসেবে চিহ্নিত করো'
                : 'Mark as Referred Subject'}
            </span>
          </label>
        </div>

        {/* Editable Chronological Routine List */}
        {sortedEntries.length === 0 ? (
          <div
            data-testid="routine-empty-quick-guide"
            className="rounded-xl border border-dashed border-emerald-500/35 bg-emerald-500/[0.04] dark:bg-[#0b0e14] p-5 text-center space-y-3"
          >
            <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {lang === 'bn'
                ? 'নিজের পরীক্ষার রুটিন বানাও মাত্র ২ ক্লিকে'
                : 'Build your personal exam routine in 2 taps'}
            </p>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
              {lang === 'bn'
                ? 'তোমার ডিপার্টমেন্ট ও পর্ব বেছে স্যাম্পল রুটিন লোড করো, তারিখ বসাও এবং এই ফোনেই সেভ বা ৯:১৬ কার্ড ডাউনলোড করো।'
                : 'Load your department subjects, pick exam dates, and save on this phone or export a 9:16 card & calendar file.'}
            </p>
            <button
              type="button"
              data-testid="routine-try-sample-btn"
              onClick={handleLoadProbidhanPreset}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn'
                  ? 'স্যাম্পল রুটিন লোড করো'
                  : 'Try Sample Routine'}
              </span>
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {sortedEntries.map((entry) => {
              const countdown = getExamCountdownDays(entry.examDate || undefined);
              return (
                <div
                  key={entry.id}
                  className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                    entry.isReferred
                      ? 'border-amber-500/35 bg-amber-500/[0.05]'
                      : 'border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/75 dark:bg-[#0b0e14]'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        {entry.code}
                      </span>
                      {entry.isReferred && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          REFERRED
                        </span>
                      )}
                      {countdown !== null && countdown >= 0 && (
                        <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                          ·{' '}
                          {countdown === 0
                            ? lang === 'bn'
                              ? 'আজ!'
                              : 'Today!'
                            : lang === 'bn'
                              ? `${countdown} দিন বাকি`
                              : `${countdown}d left`}
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {entry.subject}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <input
                      type="date"
                      value={entry.examDate}
                      onChange={(e) =>
                        handleUpdateEntry(entry.id, { examDate: e.target.value })
                      }
                      aria-label={`Date for ${entry.subject}`}
                      className="min-h-[38px] px-2 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] font-mono text-xs text-zinc-800 dark:text-zinc-100"
                    />
                    <select
                      aria-label={`Shift for ${entry.subject}`}
                      value={entry.shift}
                      onChange={(e) =>
                        handleUpdateEntry(entry.id, {
                          shift: e.target.value as ExamShiftId,
                        })
                      }
                      className="min-h-[38px] px-2 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] text-xs text-zinc-800 dark:text-zinc-100"
                    >
                      <option value="morning">
                        {lang === 'bn' ? '১০:০০ AM' : '10:00 AM'}
                      </option>
                      <option value="afternoon">
                        {lang === 'bn' ? '২:০০ PM' : '2:00 PM'}
                      </option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDeleteEntry(entry.id)}
                      aria-label={`Remove ${entry.subject}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] text-zinc-500 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {lang === 'bn'
                ? `মোট ${sortedEntries.length}/${MAX_CUSTOM_ROUTINE_ENTRIES}টি বিষয় · এই ডিভাইসে অফলাইনে অটো-সেভড`
                : `${sortedEntries.length}/${MAX_CUSTOM_ROUTINE_ENTRIES} subjects · Auto-saved offline on this device`}
            </p>
          </div>
        )}
      </div>

      {/* 2. Official BTEB Exam Routine & Verified Notice Board */}
      <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'বিটিইবি পরীক্ষার রুটিন ও অফিশিয়াল নোটিশ বোর্ড'
                  : 'BTEB Exam Routine & Official Notice Board'}
              </span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {lang === 'bn'
                ? 'আসন্ন বিটিইবি সেমিস্টার পরীক্ষার লাইভ কাউন্টডাউন (বাংলাদেশ সময়) ও যাচাইকৃত HTTPS অফিশিয়াল লিংক।'
                : 'Live Bangladesh-time (BST) countdowns for upcoming BTEB exams and verified HTTPS official notices.'}
            </p>
          </div>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void loadNotices(true)}
            className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
            />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>

        {loading ? (
          <div className="rounded-xl border border-zinc-200/70 dark:border-white/[0.06] bg-stone-50 dark:bg-[#0b0e14] p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {lang === 'bn' ? 'নোটিশ লোড হচ্ছে…' : 'Loading BTEB notices…'}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Upcoming Exam Routine Cards with Live Countdown */}
            {examRoutines.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                  <span>
                    {lang === 'bn'
                      ? 'আসন্ন পরীক্ষার রুটিন ও কাউন্টডাউন'
                      : 'Upcoming Exam Routines & Countdowns'}
                  </span>
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {examRoutines.map((item) => {
                    const daysLeft = getExamCountdownDays(item.examDate);
                    return (
                      <article
                        key={item.id}
                        className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/75 dark:bg-[#0b0e14] p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                              {getCategoryLabel(item.category, lang)}
                            </span>
                            {daysLeft !== null && (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-bold tabular-nums ${
                                  daysLeft < 0
                                    ? 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                                    : daysLeft === 0
                                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                }`}
                              >
                                <Clock className="w-3 h-3" />
                                <span>
                                  {daysLeft < 0
                                    ? lang === 'bn'
                                      ? 'সম্পন্ন'
                                      : 'Completed'
                                    : daysLeft === 0
                                      ? lang === 'bn'
                                        ? 'আজ পরীক্ষা!'
                                        : 'Exam Today'
                                      : lang === 'bn'
                                        ? `${daysLeft} দিন বাকি`
                                        : `${daysLeft} days left`}
                                </span>
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">
                            {item.title}
                          </h3>
                          {(item.examDate || item.meta) && (
                            <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                              {[item.examDate, item.meta]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                        </div>

                        {item.officialUrl &&
                          item.officialUrl.startsWith('https://') && (
                            <a
                              href={item.officialUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>
                                {lang === 'bn'
                                  ? 'অফিশিয়াল রুটিন দেখো'
                                  : 'View Official Routine'}
                              </span>
                            </a>
                          )}
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Admin-Published Official Notices & Result Alerts */}
            {generalNotices.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {lang === 'bn'
                    ? 'সর্বশেষ বিটিইবি নোটিশ ও রেজাল্ট অ্যালার্ট'
                    : 'Latest BTEB Notices & Result Alerts'}
                </p>
                <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.06] rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/75 dark:bg-[#0b0e14]">
                  {generalNotices.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            {getCategoryLabel(item.category, lang)}
                          </span>
                          {item.meta && (
                            <span className="text-zinc-500 dark:text-zinc-400">
                              · {item.meta}
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {item.title}
                        </p>
                      </div>
                      {item.officialUrl &&
                        item.officialUrl.startsWith('https://') && (
                          <a
                            href={item.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[38px] px-3 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#191e2a] text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5 shrink-0"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>{lang === 'bn' ? 'লিংক' : 'Open'}</span>
                          </a>
                        )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Verified Permanent Official BTEB Links */}
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {lang === 'bn'
                  ? 'যাচাইকৃত অফিশিয়াল বিটিইবি পোর্টাল লিংক:'
                  : 'Verified Official BTEB Portal Links:'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEFAULT_OFFICIAL_BTEB_LINKS.map((link) => (
                  <a
                    key={link.id}
                    href={link.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/75 dark:bg-[#0b0e14] hover:border-emerald-500/40 p-3.5 flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {link.title}
                      </p>
                      <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {link.meta}
                      </p>
                    </div>
                    <ExternalLink className="w-4 h-4 text-emerald-500 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default BtebNoticesTab;
