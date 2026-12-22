import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Flag,
  PenLine,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CONFESSION_CATEGORIES,
  CONFESSION_CATEGORY_META,
  CONFESSION_MAX_LENGTH,
  CONFESSION_MIN_LENGTH,
  CONFESSION_REACTIONS,
  CONFESSION_REACTION_EMOJI,
  filterAndSortConfessions,
  formatConfessionExpiresIn,
  type CampusConfessionPublic,
  type ConfessionCategory,
  type ConfessionReactionKey,
  type ConfessionSortMode,
} from '../shared/confessions';
import { DEPARTMENTS, type Department } from '../shared/constants';
import { ALL_INSTITUTES, ANY_INSTITUTE } from '../shared/institutes';
import { getShortDepartmentName } from '../shared/departmentTheme';
import { getUiStrings, type UiLanguage } from '../shared/i18n';
import type { ThemeMode } from '../hooks/useTheme';
import { TurnstileWidget } from './TurnstileWidget';
import { InstituteSelector } from './InstituteSelector';
import { AdSlot } from './AdSlot';

const REACTIONS_STORAGE_KEY = 'ps_confession_reactions_v1';
const REPORTED_STORAGE_KEY = 'ps_confession_reported_v1';

function readLocalMap(key: string): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
}

function writeLocalMap(key: string, map: Record<string, string>) {
  try {
    // Keep localStorage bounded to most recent 300 IDs
    const entries = Object.entries(map);
    const trimmed =
      entries.length > 300
        ? Object.fromEntries(entries.slice(entries.length - 300))
        : map;
    window.localStorage.setItem(key, JSON.stringify(trimmed));
  } catch {
    // Ignore storage write errors
  }
}

export interface PostConfessionPayload {
  text: string;
  institute: string;
  department: Department | null;
  category: ConfessionCategory;
}

interface ConfessionsDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: UiLanguage;
  defaultInstitute: string;
  defaultDepartment: Department;
  confessions: CampusConfessionPublic[];
  isSocketConnected: boolean;
  error: string | null;
  successNotice: string | null;
  cooldownUntil: number | null;
  onClearFeedback: () => void;
  onPostConfession: (payload: PostConfessionPayload) => void;
  onReactConfession: (
    confessionId: string,
    reaction: ConfessionReactionKey,
  ) => void;
  onReportConfession: (confessionId: string) => void;
  theme?: ThemeMode;
  turnstileSiteKey?: string;
  turnstileToken?: string | null;
  turnstileResetKey?: number;
  onTurnstileToken?: (token: string) => void;
  onTurnstileExpire?: () => void;
  onTurnstileError?: () => void;
}

export function ConfessionsDrawer({
  open,
  onClose,
  lang,
  defaultInstitute,
  defaultDepartment,
  confessions,
  isSocketConnected,
  error,
  successNotice,
  cooldownUntil,
  onClearFeedback,
  onPostConfession,
  onReactConfession,
  onReportConfession,
  theme = 'dark',
  turnstileSiteKey = '',
  turnstileToken = null,
  turnstileResetKey = 0,
  onTurnstileToken,
  onTurnstileExpire,
  onTurnstileError,
}: ConfessionsDrawerProps) {
  const s = getUiStrings(lang);

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [text, setText] = useState('');
  const [institute, setInstitute] = useState<string>(
    defaultInstitute || ANY_INSTITUTE,
  );
  const [department, setDepartment] = useState<Department>(
    defaultDepartment || 'Any Department',
  );
  const [category, setCategory] = useState<ConfessionCategory>('funny');
  const [submitting, setSubmitting] = useState(false);

  // Filter & Sort state
  const [filterInstitute, setFilterInstitute] = useState<string>(ANY_INSTITUTE);
  const [filterCategory, setFilterCategory] = useState<
    ConfessionCategory | 'all'
  >('all');
  const [sortMode, setSortMode] = useState<ConfessionSortMode>('newest');

  // Local reaction & report persistence (1 reaction per browser per card)
  const [reactedMap, setReactedMap] = useState<Record<string, string>>(() =>
    readLocalMap(REACTIONS_STORAGE_KEY),
  );
  const [reportedMap, setReportedMap] = useState<Record<string, string>>(() =>
    readLocalMap(REPORTED_STORAGE_KEY),
  );
  const [exportToastId, setExportToastId] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const exportToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (exportToastTimerRef.current !== null) {
        window.clearTimeout(exportToastTimerRef.current);
        exportToastTimerRef.current = null;
      }
    };
  }, []);

  // Sync default institute/department when drawer opens
  useEffect(() => {
    if (!open) return;
    setInstitute(defaultInstitute || ANY_INSTITUTE);
    setDepartment(defaultDepartment || 'Any Department');
    setNowTick(Date.now());
  }, [open, defaultInstitute, defaultDepartment]);

  // Reset submitting spinner & clear text when server confirms post or returns error
  useEffect(() => {
    if (successNotice) {
      setSubmitting(false);
      setText('');
      setComposerOpen(false);
    }
  }, [successNotice]);

  useEffect(() => {
    if (error) {
      setSubmitting(false);
    }
  }, [error]);

  // Live cooldown countdown tick while open
  useEffect(() => {
    if (!open) return;
    const interval = window.setInterval(() => {
      setNowTick(Date.now());
    }, 5_000);
    return () => window.clearInterval(interval);
  }, [open]);

  // Escape key closes drawer
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filteredConfessions = useMemo(
    () =>
      filterAndSortConfessions(confessions, {
        institute: filterInstitute,
        category: filterCategory,
        sort: sortMode,
      }),
    [confessions, filterInstitute, filterCategory, sortMode],
  );

  if (!open) return null;

  const trimmedLen = text.trim().length;
  const cooldownRemainingMs =
    cooldownUntil && cooldownUntil > nowTick ? cooldownUntil - nowTick : 0;
  const isFormValid =
    trimmedLen >= CONFESSION_MIN_LENGTH &&
    trimmedLen <= CONFESSION_MAX_LENGTH &&
    cooldownRemainingMs === 0 &&
    isSocketConnected &&
    !submitting;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;
    onClearFeedback();
    setSubmitting(true);
    onPostConfession({
      text: text.trim(),
      institute,
      department: department === 'Any Department' ? null : department,
      category,
    });
  };

  const handleReact = (
    confessionId: string,
    reaction: ConfessionReactionKey,
  ) => {
    if (reactedMap[confessionId]) return;
    const next = { ...reactedMap, [confessionId]: reaction };
    setReactedMap(next);
    writeLocalMap(REACTIONS_STORAGE_KEY, next);
    onReactConfession(confessionId, reaction);
  };

  const handleReport = (confessionId: string) => {
    if (reportedMap[confessionId]) return;
    const next = { ...reportedMap, [confessionId]: '1' };
    setReportedMap(next);
    writeLocalMap(REPORTED_STORAGE_KEY, next);
    onReportConfession(confessionId);
  };

  const handleExportPng = async (confession: CampusConfessionPublic) => {
    try {
      const { exportConfessionCardPng } = await import(
        '../utils/confessionCardExport'
      );
      const result = await exportConfessionCardPng(confession, lang);
      if (result !== 'failed') {
        setExportToastId(confession.id);
        if (exportToastTimerRef.current !== null) {
          window.clearTimeout(exportToastTimerRef.current);
        }
        exportToastTimerRef.current = window.setTimeout(() => {
          exportToastTimerRef.current = null;
          setExportToastId((curr) => (curr === confession.id ? null : curr));
        }, 2800);
      }
    } catch {
      // Ignore transient module load failure gracefully
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confessions-wall-title"
      data-testid="confessions-drawer"
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="animate-drawer-in w-full max-w-2xl h-full bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border-l border-zinc-200 dark:border-zinc-800 flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Sticky Header */}
        <header className="px-3.5 sm:px-6 py-3 border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2
                id="confessions-wall-title"
                className="font-display text-base sm:text-lg font-bold truncate"
              >
                {s.confessionsTitle}
              </h2>
              <span
                data-testid="confessions-active-count"
                className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 tabular-nums shrink-0"
              >
                {confessions.length}
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
              {s.confessionsEphemeralBadge}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={s.closeLabel}
            className="order-2 sm:order-3 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="confessions-toggle-composer"
            onClick={() => {
              onClearFeedback();
              setComposerOpen((prev) => !prev);
            }}
            className="order-3 sm:order-2 w-full sm:w-auto min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <PenLine className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {composerOpen ? s.confessionsHideFormBtn : s.confessionsWriteBtn}
            </span>
          </button>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 space-y-4">
          {/* Status Feedback Banners */}
          {error && (
            <div
              role="alert"
              data-testid="confessions-error-banner"
              className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span className="flex-1 break-words">{error}</span>
            </div>
          )}

          {successNotice && (
            <div
              role="status"
              data-testid="confessions-success-banner"
              className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span className="flex-1 break-words">{successNotice}</span>
            </div>
          )}

          {/* Collapsible Confession Composer */}
          {composerOpen && (
            <form
              onSubmit={handleSubmit}
              data-testid="confessions-composer-form"
              className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3.5"
            >
              {/* Category Selector */}
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {s.confessionsCategoryLabel}
                </span>
                <div
                  role="group"
                  aria-label={s.confessionsCategoryLabel}
                  className="flex flex-wrap gap-1.5"
                >
                  {CONFESSION_CATEGORIES.map((catId) => {
                    const meta = CONFESSION_CATEGORY_META[catId];
                    const active = category === catId;
                    return (
                      <button
                        key={catId}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setCategory(catId)}
                        className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-transform active:scale-[0.98] ${
                          active
                            ? 'border-teal-600 dark:border-teal-500 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200'
                            : 'border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <span aria-hidden="true">{meta.emoji}</span>
                        <span>{lang === 'bn' ? meta.labelBn : meta.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Institute + Optional Department Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <InstituteSelector
                  value={institute}
                  onChange={setInstitute}
                  lang={lang}
                  compact
                  label={lang === 'bn' ? 'ইনস্টিটিউট' : 'Institute'}
                  triggerTestId="confession-institute-select"
                />

                <label className="space-y-1 block min-w-0">
                  <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    {s.department} {s.optional}
                  </span>
                  <select
                    aria-label="Confession Department"
                    data-testid="confession-department-select"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value as Department)}
                    className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 px-3 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-teal-600"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Confession Textarea + Live Counter */}
              <div className="space-y-1.5">
                <textarea
                  data-testid="confession-textarea"
                  aria-label="Confession text"
                  rows={4}
                  maxLength={CONFESSION_MAX_LENGTH}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={s.confessionsPlaceholder}
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 p-3 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 resize-y"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                    <ShieldCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                    <span>{s.confessionsSafetyRuleNote}</span>
                  </span>
                  <span
                    data-testid="confession-char-count"
                    className={`font-mono tabular-nums font-semibold shrink-0 ${
                      trimmedLen > 0 && trimmedLen < CONFESSION_MIN_LENGTH
                        ? 'text-amber-600 dark:text-amber-400'
                        : trimmedLen >= CONFESSION_MAX_LENGTH
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {trimmedLen}/{CONFESSION_MAX_LENGTH}
                  </span>
                </div>
              </div>

              {turnstileSiteKey &&
                onTurnstileToken &&
                onTurnstileExpire &&
                onTurnstileError && (
                  <TurnstileWidget
                    siteKey={turnstileSiteKey}
                    theme={theme}
                    resetKey={turnstileResetKey}
                    onToken={onTurnstileToken}
                    onExpire={onTurnstileExpire}
                    onError={onTurnstileError}
                  />
                )}

              {/* Submit Button */}
              <button
                type="submit"
                data-testid="confession-submit-btn"
                disabled={
                  !isFormValid || (Boolean(turnstileSiteKey) && !turnstileToken)
                }
                className="w-full min-h-[46px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:bg-zinc-200 dark:disabled:bg-zinc-800 disabled:text-zinc-500 dark:disabled:text-zinc-400 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.99] cursor-pointer disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>
                  {cooldownRemainingMs > 0
                    ? `${Math.ceil(cooldownRemainingMs / 60_000)}m cooldown`
                    : submitting
                      ? s.confessionsPostingBtn
                      : s.confessionsPostBtn}
                </span>
              </button>
            </form>
          )}

          {/* Filter & Sort Controls */}
          <div className="space-y-2.5 pb-1">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <select
                aria-label="Filter confessions by institute"
                data-testid="confessions-filter-institute"
                value={filterInstitute}
                onChange={(e) => setFilterInstitute(e.target.value)}
                className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-teal-600"
              >
                <option value={ANY_INSTITUTE}>{s.allCampuses}</option>
                {Array.from(
                  new Set(
                    confessions
                      .map((item) => item.institute)
                      .filter(
                        (inst) =>
                          inst !== ANY_INSTITUTE &&
                          !ALL_INSTITUTES.includes(inst),
                      ),
                  ),
                ).map((customInst) => (
                  <option key={`custom-${customInst}`} value={customInst}>
                    {customInst} (Private)
                  </option>
                ))}
                {ALL_INSTITUTES.filter((inst) => inst !== ANY_INSTITUTE).map(
                  (inst) => (
                    <option key={inst} value={inst}>
                      {inst}
                    </option>
                  ),
                )}
              </select>

              <div
                role="group"
                aria-label="Sort confessions"
                className="grid grid-cols-2 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shrink-0"
              >
                <button
                  type="button"
                  aria-pressed={sortMode === 'newest'}
                  onClick={() => setSortMode('newest')}
                  className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    sortMode === 'newest'
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {s.confessionsSortNewest}
                </button>
                <button
                  type="button"
                  aria-pressed={sortMode === 'relatable'}
                  onClick={() => setSortMode('relatable')}
                  className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    sortMode === 'relatable'
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {s.confessionsSortRelatable}
                </button>
              </div>
            </div>

            {/* Interactive Category Filter Buttons */}
            <div
              role="group"
              aria-label="Filter by category"
              className="flex flex-wrap gap-1.5"
            >
              <button
                type="button"
                aria-pressed={filterCategory === 'all'}
                onClick={() => setFilterCategory('all')}
                className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  filterCategory === 'all'
                    ? 'border-teal-600 dark:border-teal-500 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200'
                    : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {s.confessionsAllCategories}
              </button>
              {CONFESSION_CATEGORIES.map((catId) => {
                const meta = CONFESSION_CATEGORY_META[catId];
                const active = filterCategory === catId;
                return (
                  <button
                    key={catId}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilterCategory(catId)}
                    className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-teal-600 dark:border-teal-500 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200'
                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <span aria-hidden="true">{meta.emoji}</span>
                    <span>{lang === 'bn' ? meta.labelBn : meta.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Confessions Feed */}
          {filteredConfessions.length === 0 ? (
            <div
              data-testid="confessions-empty-state"
              className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center space-y-3"
            >
              <p className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {s.confessionsEmptyTitle}
              </p>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                {s.confessionsEmptySub}
              </p>
              {!composerOpen && (
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PenLine className="w-4 h-4" aria-hidden="true" />
                  <span>{s.confessionsWriteBtn}</span>
                </button>
              )}
            </div>
          ) : (
            <div data-testid="confessions-feed" className="space-y-3 pb-4">
              {filteredConfessions.map((item) => {
                const catMeta = CONFESSION_CATEGORY_META[item.category];
                const userReaction = reactedMap[item.id];
                const userReported = Boolean(reportedMap[item.id]);
                const deptShort = item.department
                  ? getShortDepartmentName(item.department)
                  : null;
                const instituteText =
                  item.institute === ANY_INSTITUTE
                    ? s.anyPolytechnic
                    : item.institute;

                return (
                  <article
                    key={item.id}
                    data-testid={`confession-card-${item.id}`}
                    className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3"
                  >
                    {/* Clean Unboxed Metadata Row (Zero-Pill Discipline) */}
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {catMeta.emoji}{' '}
                          {lang === 'bn' ? catMeta.labelBn : catMeta.labelEn}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[190px] sm:max-w-[260px]">
                          {instituteText}
                        </span>
                        {deptShort && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                              {deptShort}
                            </span>
                          </>
                        )}
                      </div>

                      <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums shrink-0">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        <span>
                          {formatConfessionExpiresIn(
                            item.expiresAt,
                            nowTick,
                            lang,
                          )}
                        </span>
                      </span>
                    </div>

                    {/* Confession Text — strictly plain text (zero HTML injection) */}
                    <p className="text-sm sm:text-[15px] leading-[1.65] text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap break-words">
                      {item.text}
                    </p>

                    {/* Export Saved Toast */}
                    {exportToastId === item.id && (
                      <p
                        role="status"
                        className="text-xs font-medium text-emerald-700 dark:text-emerald-400"
                      >
                        {s.confessionsCardSaved}
                      </p>
                    )}

                    {/* Reactions & Actions Row (44px mobile touch targets, 320px safe wrap) */}
                    <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {CONFESSION_REACTIONS.map((rxKey) => {
                          const selected = userReaction === rxKey;
                          const locked = Boolean(userReaction);
                          const count = item.reactions[rxKey];
                          return (
                            <button
                              key={rxKey}
                              type="button"
                              disabled={locked}
                              aria-label={`React ${rxKey} (${count})`}
                              aria-pressed={selected}
                              onClick={() => handleReact(item.id, rxKey)}
                              className={`min-h-[44px] sm:min-h-[36px] min-w-[48px] px-2.5 rounded-xl border text-xs font-mono tabular-nums inline-flex items-center justify-center gap-1 transition-transform active:scale-[0.96] ${
                                selected
                                  ? 'border-teal-600 dark:border-teal-500 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 font-semibold'
                                  : locked
                                    ? 'border-zinc-200/70 dark:border-zinc-800/70 bg-stone-50/70 dark:bg-zinc-950/50 text-zinc-500 dark:text-zinc-500 cursor-default'
                                    : 'border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700 cursor-pointer'
                              }`}
                            >
                              <span aria-hidden="true">
                                {CONFESSION_REACTION_EMOJI[rxKey]}
                              </span>
                              <span>{count}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleExportPng(item)}
                          data-testid={`confession-share-png-${item.id}`}
                          className="min-h-[44px] sm:min-h-[36px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                          <span>{s.confessionsSharePng}</span>
                        </button>

                        <button
                          type="button"
                          disabled={userReported}
                          onClick={() => handleReport(item.id)}
                          aria-label={
                            userReported
                              ? s.confessionsReportedTag
                              : s.confessionsReportBtn
                          }
                          data-testid={`confession-report-${item.id}`}
                          className={`min-h-[44px] sm:min-h-[36px] px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap ${
                            userReported
                              ? 'border-amber-300/70 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 cursor-default'
                              : 'border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-800 cursor-pointer'
                          }`}
                        >
                          <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {userReported
                              ? s.confessionsReportedTag
                              : s.confessionsReportBtn}
                          </span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Optional Policy-Safe Zero-CLS Confessions Feed AdSlot (renders null when unset) */}
          <AdSlot placement="confessions" lang={lang} className="mt-3" />
        </div>
      </div>
    </div>
  );
}
