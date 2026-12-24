import { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  formatBtebSheetVariantLabel,
  type BtebDatasetSummary,
} from '../../shared/btebResults';
import {
  GPA_POINT_TIERS,
  type BtebPointResultsResponse,
  type GpaPointTierFilter,
} from '../../shared/btebPointResults';
import type { UiLanguage } from '../../shared/i18n';

interface BtebPointResultsTabProps {
  lang: UiLanguage;
}

export function BtebPointResultsTab({ lang }: BtebPointResultsTabProps) {
  const [datasets, setDatasets] = useState<BtebDatasetSummary[]>([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>('');
  const [selectedInstIdx, setSelectedInstIdx] = useState<string>('national');
  const [tierFilter, setTierFilter] = useState<GpaPointTierFilter>('all');
  const [rollSearch, setRollSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<50 | 100>(50);

  const [data, setData] = useState<BtebPointResultsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    const params = new URLSearchParams();
    if (selectedDatasetId) params.set('datasetId', selectedDatasetId);
    if (selectedInstIdx !== 'national') params.set('instIdx', selectedInstIdx);
    if (tierFilter !== 'all') params.set('tier', tierFilter);
    params.set('page', String(page));
    params.set('pageSize', String(pageSize));
    if (rollSearch.trim()) params.set('q', rollSearch.trim());

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/bteb-results/point-results?${params.toString()}`,
          { cache: 'no-cache' },
        );
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          if (!cancelled) {
            setErrorMsg(
              body.error ??
                (lang === 'bn'
                  ? 'পয়েন্ট রেজাল্ট ডেটা লোড করা যায়নি।'
                  : 'Could not load GPA point distribution right now.'),
            );
          }
          return;
        }
        const payload = (await res.json()) as {
          datasets?: BtebDatasetSummary[];
          pointResults?: BtebPointResultsResponse | null;
          result?: BtebPointResultsResponse | null;
        };
        if (cancelled) return;
        const list = Array.isArray(payload.datasets) ? payload.datasets : [];
        const resolved = payload.pointResults ?? payload.result ?? null;
        setDatasets(list);
        setData(resolved);
        if (!selectedDatasetId && resolved?.dataset.id) {
          setSelectedDatasetId(resolved.dataset.id);
        }
      } catch {
        if (!cancelled) {
          setErrorMsg(
            lang === 'bn'
              ? 'নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করো।'
              : 'Network error while loading GPA point results.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    selectedDatasetId,
    selectedInstIdx,
    tierFilter,
    rollSearch,
    page,
    pageSize,
    reloadTick,
    lang,
  ]);

  const perfect400Count =
    data?.distribution.find((b) => b.id === 'perfect_400')?.count ?? 0;

  const maxBucketPct = Math.max(
    1,
    ...(data?.distribution.map((b) => b.percentageOfPassed) ?? [1]),
  );

  return (
    <section data-testid="toolkit-point-results-panel" className="space-y-4">
      <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f] p-4 sm:p-5 space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'বিটিইবি পয়েন্ট রেজাল্ট ও জিপিএ মেরিট এক্সপ্লোরার'
                  : 'BTEB Point Results & GPA Merit Explorer'}
              </span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {lang === 'bn'
                ? 'যেকোনো প্রকাশিত সেমিস্টার শিটে ৪.০০ পারফেক্ট থেকে শুরু করে সব জিপিএ গ্রেড টিয়ারের ডিস্ট্রিবিউশন ও মেরিট রোল তালিকা দেখো (১০০% প্রাইভেট)।'
                : 'Filter published BTEB result sheets nationally or by Polytechnic institute across all 5 GPA merit tiers (4.00 Perfect to < 3.00 · 100% Private).'}
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => setReloadTick((t) => t + 1)}
            className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>

        {/* Sheet + Scope Selectors */}
        {datasets.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="point-dataset-select"
                className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block"
              >
                {lang === 'bn'
                  ? 'প্রকাশিত বিটিইবি শিট'
                  : 'Published BTEB Result Sheet'}
              </label>
              <select
                id="point-dataset-select"
                value={selectedDatasetId}
                onChange={(e) => {
                  setSelectedDatasetId(e.target.value);
                  setSelectedInstIdx('national');
                  setTierFilter('all');
                  setPage(1);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
              >
                {datasets.map((ds) => (
                  <option key={ds.id} value={ds.id}>
                    {ds.title}
                    {ds.sheetVariant && ds.sheetVariant !== 'regular'
                      ? ` [${formatBtebSheetVariantLabel(ds.sheetVariant)}]`
                      : ''}{' '}
                    · {ds.passedCount.toLocaleString()}{' '}
                    {lang === 'bn' ? 'পাস' : 'passed'}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="point-institute-select"
                className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block"
              >
                {lang === 'bn'
                  ? 'স্কোপ (জাতীয় বা নির্দিষ্ট ইনস্টিটিউট)'
                  : 'Scope (National or Specific Institute)'}
              </label>
              <select
                id="point-institute-select"
                value={selectedInstIdx}
                onChange={(e) => {
                  setSelectedInstIdx(e.target.value);
                  setPage(1);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="national">
                  {lang === 'bn'
                    ? 'জাতীয় পর্যায়ে (সব পলিটেকনিক)'
                    : 'National — All Polytechnics'}
                </option>
                {(data?.institutes ?? []).map((inst) => (
                  <option
                    key={inst.instituteIndex}
                    value={String(inst.instituteIndex)}
                  >
                    {inst.instituteCode ? `${inst.instituteCode} · ` : ''}
                    {inst.instituteName} ({inst.passedCount.toLocaleString()})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {loading && !data ? (
          <div className="rounded-xl border border-zinc-200/70 dark:border-white/[0.06] bg-stone-50 dark:bg-[#0b0e14] p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {lang === 'bn'
              ? 'জিপিএ পয়েন্ট ডিস্ট্রিবিউশন লোড হচ্ছে…'
              : 'Loading GPA point distribution…'}
          </div>
        ) : !data ? (
          <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-6 text-center space-y-2">
            <BarChart3 className="w-6 h-6 text-emerald-500 mx-auto" />
            <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
              {lang === 'bn'
                ? 'এখনো কোনো বিটিইবি রেজাল্ট শিট আপলোড করা হয়নি'
                : 'No BTEB Result Sheets Indexed Yet'}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              {lang === 'bn'
                ? 'অ্যাডমিন প্যানেল থেকে অফিশিয়াল বিটিইবি রেজাল্ট পিডিএফ আপলোড হলেই এখানে ৪.০০ পারফেক্ট ও সব জিপিএ গ্রেড টিয়ারের মেরিট চার্ট দেখা যাবে।'
                : 'Once an official BTEB Result PDF is uploaded via Admin, GPA merit distribution charts and paginated point-tier roll explorers appear automatically.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* 4 Clean KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.06] bg-stone-50 dark:bg-[#0b0e14] p-3">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {lang === 'bn' ? 'মোট পাস (স্কোপ)' : 'Total Passed'}
                </p>
                <p className="font-mono text-lg font-bold text-zinc-900 dark:text-zinc-50 tabular-nums mt-0.5">
                  {data.totalPassedInScope.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-500/25 bg-stone-50 dark:bg-[#0b0e14] p-3">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {lang === 'bn' ? '৪.০০ পারফেক্ট (A+)' : '4.00 Perfect (A+)'}
                </p>
                <p
                  data-testid="point-perfect-400-count"
                  className="font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5"
                >
                  {perfect400Count.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.06] bg-stone-50 dark:bg-[#0b0e14] p-3">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {lang === 'bn' ? 'গড় জিপিএ' : 'Average GPA'}
                </p>
                <p className="font-mono text-lg font-bold text-zinc-900 dark:text-zinc-50 tabular-nums mt-0.5">
                  {data.averageGpa !== null ? data.averageGpa.toFixed(2) : '—'}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.06] bg-stone-50 dark:bg-[#0b0e14] p-3">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {lang === 'bn' ? 'সর্বোচ্চ জিপিএ' : 'Top GPA'}
                </p>
                <p className="font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                  {data.topGpa !== null ? data.topGpa.toFixed(2) : '—'}
                </p>
              </div>
            </div>

            {/* Zero-Library Interactive SVG GPA Distribution Bar Chart */}
            <div
              data-testid="gpa-distribution-svg-chart"
              className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/80 dark:bg-[#0b0e14] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {lang === 'bn'
                      ? 'জিপিএ গ্রেড টিয়ার ডিস্ট্রিবিউশন (ফিল্টার করতে বারে ক্লিক করো)'
                      : 'GPA Point Tier Distribution (Click any tier to filter rolls)'}
                  </h3>
                  <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {data.scope === 'institute' && data.institute
                      ? `${data.institute.instituteName} · ${data.totalPassedInScope.toLocaleString()} passed`
                      : `National · ${data.totalPassedInScope.toLocaleString()} passed`}
                  </p>
                </div>

                {tierFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => {
                      setTierFilter('all');
                      setPage(1);
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-xs font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                  >
                    {lang === 'bn' ? 'সব পাস দেখো' : 'Show All Passed'}
                  </button>
                )}
              </div>

              {/* Clean Responsive SVG Horizontal Bar Chart */}
              <div className="space-y-2">
                {data.distribution.map((bucket) => {
                  const selected = tierFilter === bucket.id;
                  const barWidthPct = Math.max(
                    bucket.count > 0 ? 2.5 : 0,
                    Math.min(100, (bucket.percentageOfPassed / maxBucketPct) * 100),
                  );
                  return (
                    <button
                      key={bucket.id}
                      type="button"
                      data-testid={`point-tier-bar-${bucket.id}`}
                      aria-pressed={selected}
                      onClick={() => {
                        setTierFilter((prev) =>
                          prev === bucket.id ? 'all' : bucket.id,
                        );
                        setPage(1);
                      }}
                      className={`w-full text-left rounded-xl border p-2.5 transition-colors cursor-pointer ${
                        selected
                          ? 'border-emerald-500 bg-emerald-500/10'
                          : 'border-zinc-200/75 dark:border-white/[0.06] bg-white dark:bg-[#12161f] hover:border-emerald-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {lang === 'bn' ? bucket.labelBn : bucket.labelEn}
                        </span>
                        <span className="font-mono font-bold tabular-nums text-zinc-700 dark:text-zinc-200">
                          {bucket.count.toLocaleString()}{' '}
                          <span className="text-zinc-400 font-normal">
                            ({bucket.percentageOfPassed.toFixed(1)}%)
                          </span>
                        </span>
                      </div>
                      <svg
                        viewBox="0 0 400 10"
                        preserveAspectRatio="none"
                        className="w-full h-2.5 rounded-full overflow-hidden block"
                        role="img"
                        aria-label={`${bucket.labelEn}: ${bucket.count} students (${bucket.percentageOfPassed}%)`}
                      >
                        <rect
                          x="0"
                          y="0"
                          width="400"
                          height="10"
                          rx="5"
                          className="fill-zinc-200/80 dark:fill-white/[0.08]"
                        />
                        <rect
                          x="0"
                          y="0"
                          width={Math.round((barWidthPct / 100) * 400)}
                          height="10"
                          rx="5"
                          fill={bucket.barColor}
                        />
                      </svg>
                    </button>
                  );
                })}
              </div>

              {/* Compact Quick Tier Filter Strip */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setTierFilter('all');
                    setPage(1);
                  }}
                  className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    tierFilter === 'all'
                      ? 'border-emerald-500 bg-emerald-600 text-white'
                      : 'border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {lang === 'bn' ? 'সব পাস' : 'All Tiers'}
                </button>
                {GPA_POINT_TIERS.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      setTierFilter(tier.id);
                      setPage(1);
                    }}
                    className={`min-h-[34px] px-2.5 rounded-lg border font-mono text-xs font-semibold tabular-nums cursor-pointer ${
                      tierFilter === tier.id
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {tier.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Search & Page Size Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  inputMode="numeric"
                  value={rollSearch}
                  onChange={(e) => {
                    setRollSearch(e.target.value.slice(0, 6));
                    setPage(1);
                  }}
                  placeholder={
                    lang === 'bn'
                      ? 'এই টিয়ারে রোল খুঁজো (যেমন ৬৫৪…)'
                      : 'Filter roll inside this tier (e.g. 654…)'
                  }
                  className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] font-mono text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <select
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(e.target.value === '100' ? 100 : 50);
                  setPage(1);
                }}
                className="min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] font-mono text-xs text-zinc-700 dark:text-zinc-200"
              >
                <option value="50">50 / pg</option>
                <option value="100">100 / pg (Max)</option>
              </select>
            </div>

            {/* Merit-Sorted Paginated Roll Table (Max 100/page) */}
            <div className="overflow-x-auto rounded-xl border border-zinc-200/80 dark:border-white/[0.07] bg-white dark:bg-[#0b0e14]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200/80 dark:border-white/[0.08] text-[11px] font-mono uppercase text-zinc-500 dark:text-zinc-400">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">
                      {lang === 'bn' ? 'বোর্ড রোল' : 'Board Roll'}
                    </th>
                    <th className="py-2.5 px-3">GPA</th>
                    <th className="py-2.5 px-3">
                      {lang === 'bn' ? 'ইনস্টিটিউট' : 'Institute'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/60 dark:divide-white/[0.05]">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-6 px-3 text-center text-zinc-500 dark:text-zinc-400"
                      >
                        {lang === 'bn' ? 'লোড হচ্ছে…' : 'Loading merit list…'}
                      </td>
                    </tr>
                  ) : data.entries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-6 px-3 text-center text-zinc-500 dark:text-zinc-400"
                      >
                        {lang === 'bn'
                          ? 'এই জিপিএ টিয়ারে কোনো রোল পাওয়া যায়নি।'
                          : 'No rolls found in this GPA point tier.'}
                      </td>
                    </tr>
                  ) : (
                    data.entries.map((entry, idx) => {
                      const rank = (data.page - 1) * data.pageSize + idx + 1;
                      return (
                        <tr
                          key={entry.roll}
                          className="hover:bg-stone-50/80 dark:hover:bg-white/[0.02]"
                        >
                          <td className="py-2.5 px-3 font-mono text-zinc-400 tabular-nums whitespace-nowrap">
                            {rank}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-zinc-900 dark:text-zinc-100 tabular-nums whitespace-nowrap">
                            {entry.roll}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                            {typeof entry.gpa === 'number'
                              ? entry.gpa.toFixed(2)
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-300 max-w-[260px] truncate">
                            {entry.instituteCode
                              ? `${entry.instituteCode} · ${entry.instituteName ?? ''}`
                              : entry.instituteName ?? '—'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            {data.totalMatchingRolls > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                <span className="font-mono tabular-nums">
                  {lang === 'bn'
                    ? `পৃষ্ঠা ${data.page} / ${data.totalPages} · মোট ${data.totalMatchingRolls.toLocaleString()} রোল`
                    : `Page ${data.page} of ${data.totalPages} · ${data.totalMatchingRolls.toLocaleString()} matching rolls`}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={data.page <= 1 || loading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="min-h-[38px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] inline-flex items-center gap-1 font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'আগে' : 'Prev'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={data.page >= data.totalPages || loading}
                    onClick={() =>
                      setPage((p) => Math.min(data.totalPages, p + 1))
                    }
                    className="min-h-[38px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] inline-flex items-center gap-1 font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <span>{lang === 'bn' ? 'পরে' : 'Next'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export default BtebPointResultsTab;
