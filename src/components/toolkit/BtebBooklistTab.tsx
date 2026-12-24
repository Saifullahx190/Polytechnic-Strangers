import { Suspense, lazy, useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Layers, Search } from 'lucide-react';
import {
  BOOKLIST_DEPARTMENTS,
  filterBtebBooklist,
  type BooklistDeptId,
} from '../../shared/btebBooklist';
import {
  SEMESTER_ORDINALS_BN,
  SEMESTER_ORDINALS_EN,
} from '../../shared/btebToolkit';
import type { UiLanguage } from '../../shared/i18n';

const LazyBtebTechnologiesDirectory = lazy(
  () => import('./BtebTechnologiesDirectory'),
);

interface BtebBooklistTabProps {
  lang: UiLanguage;
}

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export function BtebBooklistTab({ lang }: BtebBooklistTabProps) {
  const [subView, setSubView] = useState<'booklist' | 'technologies'>('booklist');
  const [department, setDepartment] = useState<BooklistDeptId | 'all'>('cst');
  const [semester, setSemester] = useState<
    1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 'all'
  >('all');
  const [query, setQuery] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const items = useMemo(
    () => filterBtebBooklist({ department, semester, query }),
    [department, semester, query],
  );

  const handleCopyCode = async (code: string, title: string) => {
    const text = `${code} — ${title}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback ignored silently
    }
    setCopiedCode(code);
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 1800);
  };

  return (
    <section
      data-testid="toolkit-booklist-panel"
      className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {lang === 'bn'
                ? 'বিটিইবি প্রবিধান ২০২২ বুকলিস্ট ও টেকনোলজি কোড'
                : 'BTEB Probidhan 2022 Booklist & Technology Codes'}
            </span>
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {lang === 'bn'
              ? '৮টি মূল ডিপার্টমেন্টের বুকলিস্ট অথবা ৪১টি (২০২২) + ৩৩টি (২০১৬) অফিসিয়াল টেকনোলজি কোড খুঁজো।'
              : 'Browse 8 core department booklists or search all 41 Probidhan-2022 & 33 Probidhan-2016 technology codes.'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Booklist Subview"
          className="inline-flex rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-1 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'booklist'}
            data-testid="booklist-subtab-subjects"
            onClick={() => setSubView('booklist')}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              subView === 'booklist'
                ? 'bg-emerald-600 text-white'
                : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'সাবজেক্ট বুকলিস্ট' : 'Subject Booklist'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'technologies'}
            data-testid="booklist-subtab-technologies"
            onClick={() => setSubView('technologies')}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              subView === 'technologies'
                ? 'bg-emerald-600 text-white'
                : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>
              {lang === 'bn'
                ? 'সব টেকনোলজি (৪১/৩৩)'
                : 'All Technologies (41 / 33)'}
            </span>
          </button>
        </div>
      </div>

      {subView === 'technologies' ? (
        <Suspense
          fallback={
            <div className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {lang === 'bn'
                ? 'টেকনোলজি ডিরেক্টরি লোড হচ্ছে...'
                : 'Loading BTEB Technologies Directory…'}
            </div>
          }
        >
          <LazyBtebTechnologiesDirectory lang={lang} />
        </Suspense>
      ) : (
        <>

      {/* Instant Search + Semester Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="sm:col-span-8 relative">
          <Search
            className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            data-testid="booklist-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value.slice(0, 64))}
            placeholder={
              lang === 'bn'
                ? 'কোড বা বিষয়ের নাম লিখো (যেমন: 25911, Python, Mathematics)…'
                : 'Search subject code or name (e.g. 25911, Python, Circuits)…'
            }
            className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] pl-10 pr-3.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="sm:col-span-4">
          <select
            aria-label={lang === 'bn' ? 'সেমিস্টার ফিল্টার' : 'Filter by Semester'}
            data-testid="booklist-semester-select"
            value={semester}
            onChange={(e) =>
              setSemester(
                e.target.value === 'all'
                  ? 'all'
                  : (Number(e.target.value) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8),
              )
            }
            className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
          >
            <option value="all">
              {lang === 'bn' ? 'সব সেমিস্টার (১ম–৮ম)' : 'All Semesters (1st–8th)'}
            </option>
            {SEMESTERS.map((s) => (
              <option key={s} value={s}>
                {lang === 'bn'
                  ? `${SEMESTER_ORDINALS_BN[s - 1]} সেমিস্টার`
                  : `${SEMESTER_ORDINALS_EN[s - 1]} Semester`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Department Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setDepartment('all')}
          className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
            department === 'all'
              ? 'border-emerald-500 bg-emerald-600 text-white'
              : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40'
          }`}
        >
          {lang === 'bn' ? 'সব ডিপার্টমেন্ট' : 'All Depts'}
        </button>
        {BOOKLIST_DEPARTMENTS.map((d) => {
          const active = department === d.id;
          return (
            <button
              key={d.id}
              type="button"
              data-testid={`booklist-dept-${d.id}`}
              onClick={() => setDepartment(d.id)}
              className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                active
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40'
              }`}
            >
              {d.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Results Count */}
      <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
        {lang === 'bn'
          ? `${items.length}টি বিষয় পাওয়া গেছে · প্রবিধান ২০২২`
          : `${items.length} subjects matched · Probidhan 2022`}
      </p>

      {/* Scannable Subject Directory List */}
      {items.length === 0 ? (
        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
          {lang === 'bn'
            ? 'কোনো বিষয় পাওয়া যায়নি। অন্য কোড বা নাম দিয়ে চেষ্টা করো।'
            : 'No subjects matched your filter. Try a different code or keyword.'}
        </div>
      ) : (
        <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.06] rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/50 dark:bg-[#0b0e14] overflow-hidden">
          {items.map((entry) => {
            const isCopied = copiedCode === entry.code;
            const semText =
              lang === 'bn'
                ? `${SEMESTER_ORDINALS_BN[entry.semester - 1]} সেম`
                : `${SEMESTER_ORDINALS_EN[entry.semester - 1]} Sem`;
            return (
              <div
                key={`${entry.department}-${entry.semester}-${entry.code}`}
                className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-white/80 dark:hover:bg-[#12161f] transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs sm:text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {entry.code}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {lang === 'bn'
                        ? `${entry.titleEn} (${entry.titleBn})`
                        : entry.titleEn}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                    <span>{semText}</span>
                    <span>·</span>
                    <span>{entry.credits} Cr</span>
                    <span>·</span>
                    <span
                      className={
                        entry.type === 'Practical'
                          ? 'text-sky-600 dark:text-sky-400'
                          : entry.type === 'Theory'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                      }
                    >
                      {entry.type}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopyCode(entry.code, entry.titleEn)}
                  aria-label={`Copy subject code ${entry.code}`}
                  className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#191e2a] hover:border-emerald-500/40 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="hidden sm:inline text-emerald-600 dark:text-emerald-400">
                        {lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">
                        {lang === 'bn' ? 'কপি' : 'Copy'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}
    </section>
  );
}

export default BtebBooklistTab;
