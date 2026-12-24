import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  BookmarkCheck,
  Building2,
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  Search,
  Share2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  formatBtebSheetVariantLabel,
  parseReferredSubjectBadge,
  type BtebDatasetSummary,
  type BtebInstituteRollsPage,
  type BtebInstituteSummaryItem,
  type BtebSheetAnalyticsSummary,
} from '../../shared/btebResults';
import {
  buildInstituteDeepLinkUrl,
  parseDeepLinkInstituteCode,
} from '../../shared/btebDeepLinks';
import { BTEB_SUBJECT_CODE_MAP } from '../../shared/btebSubjectCodes';
import type { UiLanguage } from '../../shared/i18n';
import { findInstituteByBtebCode } from '../../shared/institutes';
import { localVault, type BtebFavoriteItem } from '../../utils/localVault';
import { TabSyncClient } from '../../utils/tabSync';
import { shareLinkOrCopy } from '../../utils/webShare';

interface BtebInstituteResultsTabProps {
  lang: UiLanguage;
  initialInstituteQuery?: string;
}

function resolveInitialInstituteQuery(propQuery?: string): string {
  if (propQuery && propQuery.trim().length > 0) {
    return propQuery.trim();
  }
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const strictCode = parseDeepLinkInstituteCode(params.get('code'));
    if (strictCode) {
      return strictCode;
    }
    const fromUrl = params.get('q') || params.get('institute') || '';
    if (fromUrl.trim().length > 0) {
      return fromUrl.trim();
    }
  }
  return '';
}

function matchesInstituteQuery(
  item: BtebInstituteSummaryItem,
  rawQuery: string,
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  if (
    item.label.toLowerCase().includes(q) ||
    (item.instituteCode && item.instituteCode.includes(q)) ||
    item.instituteName.toLowerCase().includes(q)
  ) {
    return true;
  }
  // If the user typed an official 5-digit BTEB code (e.g. 64024), also match its canonical name
  const knownByCode = findInstituteByBtebCode(q);
  if (knownByCode) {
    const knownLower = knownByCode.name.toLowerCase();
    const itemLower = item.instituteName.toLowerCase();
    return itemLower.includes(knownLower) || knownLower.includes(itemLower);
  }
  return false;
}

export function BtebInstituteResultsTab({
  lang,
  initialInstituteQuery,
}: BtebInstituteResultsTabProps) {
  const [datasets, setDatasets] = useState<BtebDatasetSummary[]>([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>('');
  const [analytics, setAnalytics] = useState<BtebSheetAnalyticsSummary | null>(null);
  const [loadingSheet, setLoadingSheet] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [instituteSearch, setInstituteSearch] = useState<string>(() =>
    resolveInitialInstituteQuery(initialInstituteQuery),
  );
  const [selectedInstitute, setSelectedInstitute] =
    useState<BtebInstituteSummaryItem | null>(null);

  const [rollsPage, setRollsPage] = useState<BtebInstituteRollsPage | null>(null);
  const [loadingRolls, setLoadingRolls] = useState(false);
  const [rollStatusFilter, setRollStatusFilter] = useState<
    'all' | 'PASSED' | 'REFERRED'
  >('all');
  const [rollSearch, setRollSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<50 | 100>(50);

  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);
  const [offlineCachedAt, setOfflineCachedAt] = useState<number | null>(null);
  const [pinnedInstitutes, setPinnedInstitutes] = useState<BtebFavoriteItem[]>([]);
  const tabSyncRef = useRef<TabSyncClient | null>(null);

  useEffect(() => {
    let active = true;
    const refreshPinned = () =>
      localVault.loadBtebFavorites().then((list) => {
        if (active) {
          setPinnedInstitutes(list.filter((item) => item.kind === 'institute'));
        }
      });
    void refreshPinned();
    const sync = new TabSyncClient();
    tabSyncRef.current = sync;
    const unsub = sync.subscribe((msg) => {
      if (msg.type === 'bteb_favorites_updated') {
        void refreshPinned();
      }
    });
    return () => {
      active = false;
      unsub();
      sync.dispose();
      tabSyncRef.current = null;
    };
  }, []);

  useEffect(() => {
    const resolved = resolveInitialInstituteQuery(initialInstituteQuery);
    if (resolved) {
      setInstituteSearch(resolved);
    }
  }, [initialInstituteQuery]);

  const applyAnalyticsPayload = (
    list: BtebDatasetSummary[],
    nextAnalytics: BtebSheetAnalyticsSummary | null,
  ) => {
    setDatasets(list);
    setAnalytics(nextAnalytics);
    const activeId = nextAnalytics?.dataset.id ?? list[0]?.id ?? '';
    setSelectedDatasetId(activeId);
    const allInstitutes = nextAnalytics?.institutes ?? [];
    const activeQuery = (
      instituteSearch || resolveInitialInstituteQuery(initialInstituteQuery)
    ).trim();
    const matched = activeQuery
      ? allInstitutes.find((item) => matchesInstituteQuery(item, activeQuery))
      : undefined;
    setSelectedInstitute(matched ?? allInstitutes[0] ?? null);
    setPage(1);
  };

  const fetchSheetAnalytics = async (datasetId?: string) => {
    setLoadingSheet(true);
    setErrorMsg(null);
    const cacheKey = datasetId || 'latest';
    let cachedHit: Awaited<
      ReturnType<typeof localVault.loadOfflineInstituteSnapshot>
    > = null;
    try {
      cachedHit = await localVault.loadOfflineInstituteSnapshot(cacheKey);
      if (cachedHit) {
        applyAnalyticsPayload(cachedHit.datasets, cachedHit.analytics);
        setOfflineCachedAt(cachedHit.cachedAt);
      }

      const params = new URLSearchParams();
      if (datasetId) params.set('datasetId', datasetId);
      const res = await fetch(
        `/api/bteb-results/institutes${params.toString() ? `?${params.toString()}` : ''}`,
        { cache: 'no-cache' },
      );
      if (!res.ok) {
        if (cachedHit) return;
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(
          body.error ??
            (lang === 'bn'
              ? 'ইনস্টিটিউট ডেটা লোড করা যায়নি।'
              : 'Could not load institute analytics.'),
        );
        return;
      }
      const data = (await res.json()) as {
        datasets?: BtebDatasetSummary[];
        analytics?: BtebSheetAnalyticsSummary | null;
      };
      const list = Array.isArray(data.datasets) ? data.datasets : [];
      const nextAnalytics = data.analytics ?? null;
      applyAnalyticsPayload(list, nextAnalytics);
      setOfflineCachedAt(null);
      if (nextAnalytics) {
        void localVault.saveOfflineInstituteSnapshot(cacheKey, {
          datasets: list,
          analytics: nextAnalytics,
        });
        if (cacheKey !== nextAnalytics.dataset.id) {
          void localVault.saveOfflineInstituteSnapshot(nextAnalytics.dataset.id, {
            datasets: list,
            analytics: nextAnalytics,
          });
        }
      }
    } catch {
      if (cachedHit) {
        setOfflineCachedAt(cachedHit.cachedAt);
        return;
      }
      setErrorMsg(
        lang === 'bn'
          ? 'নেটওয়ার্ক ত্রুটি — আবার চেষ্টা করো।'
          : 'Network error while loading institute analytics.',
      );
    } finally {
      setLoadingSheet(false);
    }
  };

  useEffect(() => {
    void fetchSheetAnalytics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load paginated rolls whenever selected institute, filters, or page changes
  useEffect(() => {
    if (!selectedDatasetId || !selectedInstitute) {
      setRollsPage(null);
      return;
    }
    let cancelled = false;
    setLoadingRolls(true);
    const params = new URLSearchParams({
      datasetId: selectedDatasetId,
      instIdx: String(selectedInstitute.instituteIndex),
      page: String(page),
      pageSize: String(pageSize),
      status: rollStatusFilter,
    });
    if (rollSearch.trim()) {
      params.set('q', rollSearch.trim());
    }

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/bteb-results/institutes/rolls?${params.toString()}`,
          { cache: 'no-cache' },
        );
        if (!cancelled && res.ok) {
          const data = (await res.json()) as BtebInstituteRollsPage;
          setRollsPage(data);
        }
      } catch {
        // Retain prior table smoothly
      } finally {
        if (!cancelled) setLoadingRolls(false);
      }
    }, 140);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    selectedDatasetId,
    selectedInstitute,
    page,
    pageSize,
    rollStatusFilter,
    rollSearch,
  ]);

  useEffect(() => {
    if (!exportNote) return;
    const t = window.setTimeout(() => setExportNote(null), 3000);
    return () => window.clearTimeout(t);
  }, [exportNote]);

  const filteredInstitutes = useMemo(() => {
    if (!analytics) return [];
    const q = instituteSearch.trim();
    if (!q) return analytics.institutes;
    return analytics.institutes.filter((item) => matchesInstituteQuery(item, q));
  }, [analytics, instituteSearch]);

  const handleExportInstituteCard = async (preferShare: boolean) => {
    if (!analytics || !selectedInstitute) return;
    setExporting(true);
    try {
      const { exportInstituteSummaryCardPng } = await import(
        '../../utils/btebCardExport'
      );
      const outcome = await exportInstituteSummaryCardPng({
        dataset: analytics.dataset,
        institute: selectedInstitute,
        nationalPassRatePct: analytics.nationalPassRatePct,
        lang,
        preferShare,
      });
      if (outcome === 'shared') {
        setExportNote(
          lang === 'bn' ? 'ইনস্টিটিউট কার্ড শেয়ার হয়েছে!' : 'Institute card shared!',
        );
      } else if (outcome === 'downloaded') {
        setExportNote(
          lang === 'bn'
            ? '৯:১৬ ইনস্টিটিউট সামারি PNG সেভ হয়েছে!'
            : '9:16 Institute Summary PNG downloaded!',
        );
      }
    } finally {
      setExporting(false);
    }
  };

  const selectedInstituteFavId = selectedInstitute
    ? `institute:${selectedInstitute.instituteCode || selectedInstitute.instituteName.toLowerCase()}`
    : null;
  const isSelectedInstitutePinned = Boolean(
    selectedInstituteFavId &&
      pinnedInstitutes.some((item) => item.id === selectedInstituteFavId),
  );

  const handleTogglePinInstitute = async () => {
    if (!selectedInstitute || !selectedInstituteFavId) return;
    const { favorites: next, pinned } = await localVault.toggleBtebFavorite({
      id: selectedInstituteFavId,
      kind: 'institute',
      label: selectedInstitute.instituteCode
        ? `${selectedInstitute.instituteCode} · ${selectedInstitute.instituteName}`
        : selectedInstitute.instituteName,
      value: selectedInstitute.instituteCode || selectedInstitute.instituteName,
      subtitle: selectedInstitute.instituteName,
    });
    setPinnedInstitutes(next.filter((item) => item.kind === 'institute'));
    tabSyncRef.current?.broadcastBtebFavoritesUpdated();
    setExportNote(
      pinned
        ? lang === 'bn'
          ? 'ইনস্টিটিউট ফেভারিটে পিন করা হয়েছে।'
          : 'Institute pinned to Favorites on this device.'
        : lang === 'bn'
          ? 'ইনস্টিটিউট ফেভারিট থেকে সরানো হয়েছে।'
          : 'Institute removed from Favorites.',
    );
  };

  const handleRemovePinnedInstitute = async (id: string) => {
    const next = await localVault.removeBtebFavorite(id);
    setPinnedInstitutes(next.filter((item) => item.kind === 'institute'));
    tabSyncRef.current?.broadcastBtebFavoritesUpdated();
  };

  const handleJumpPinnedInstitute = (fav: BtebFavoriteItem) => {
    setInstituteSearch(fav.value);
    if (analytics) {
      const q = fav.value.toLowerCase();
      const match = analytics.institutes.find(
        (inst) =>
          (inst.instituteCode && inst.instituteCode.toLowerCase() === q) ||
          inst.instituteName.toLowerCase().includes(q) ||
          inst.label.toLowerCase().includes(q),
      );
      if (match) {
        setSelectedInstitute(match);
        setPage(1);
      }
    }
  };

  return (
    <section
      data-testid="toolkit-institutes-panel"
      className="space-y-4"
    >
      {/* Header & Sheet Selector */}
      <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'ইনস্টিটিউট-ভিত্তিক রেজাল্ট ও জাতীয় অ্যানালিটিক্স'
                  : 'Institute-Wise Result Browser & National Analytics'}
              </span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {lang === 'bn'
                ? 'প্রকাশিত বিটিইবি রেজাল্ট শিটের জাতীয় পাসের হার এবং যেকোনো পলিটেকনিক ইনস্টিটিউটের রোল তালিকা ও পরিসংখ্যান দেখো (জিরো পিআইআই)।'
                : 'Explore national pass vs. referred ratios and browse per-institute KPIs & paginated roll tables across all parsed Polytechnics (Zero-PII).'}
            </p>
          </div>
          <button
            type="button"
            disabled={loadingSheet}
            onClick={() => void fetchSheetAnalytics(selectedDatasetId || undefined)}
            className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loadingSheet ? 'animate-spin' : ''}`}
            />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>

        {datasets.length > 0 && (
          <div className="space-y-1.5">
            <label
              htmlFor="institute-dataset-select"
              className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block"
            >
              {lang === 'bn'
                ? 'প্রকাশিত বিটিইবি শিট নির্বাচন করো'
                : 'Select Published BTEB Result Sheet'}
            </label>
            <select
              id="institute-dataset-select"
              value={selectedDatasetId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedDatasetId(nextId);
                void fetchSheetAnalytics(nextId);
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
            >
              {datasets.map((ds) => (
                <option key={ds.id} value={ds.id}>
                  {ds.title}
                  {ds.sheetVariant && ds.sheetVariant !== 'regular'
                    ? ` [${formatBtebSheetVariantLabel(ds.sheetVariant)}]`
                    : ''}{' '}
                  · {ds.totalRolls.toLocaleString()}{' '}
                  {lang === 'bn' ? 'রোল' : 'rolls'}
                  {ds.instituteCount
                    ? ` · ${ds.instituteCount} ${lang === 'bn' ? 'ইনস্টিটিউট' : 'institutes'}`
                    : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {loadingSheet ? (
          <div className="rounded-xl border border-zinc-200/70 dark:border-white/[0.06] bg-stone-50 dark:bg-[#0b0e14] p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {lang === 'bn'
              ? 'জাতীয় ও ইনস্টিটিউট অ্যানালিটিক্স লোড হচ্ছে…'
              : 'Loading national & institute analytics…'}
          </div>
        ) : !analytics ? (
          <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-6 text-center space-y-2">
            <BarChart3 className="w-6 h-6 text-emerald-500 mx-auto" />
            <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
              {lang === 'bn'
                ? 'এখনো কোনো বিটিইবি রেজাল্ট শিট আপলোড করা হয়নি'
                : 'No BTEB Result Sheets Indexed Yet'}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              {lang === 'bn'
                ? 'অ্যাডমিন প্যানেল থেকে অফিসিয়াল বিটিইবি রেজাল্ট পিডিএফ আপলোড হলেই এখানে জাতীয় পাসের হার ও ৩৯৭+ পলিটেকনিকের রোল তালিকা দেখা যাবে।'
                : 'Once an official BTEB Result PDF is indexed via Admin, national pass rates and searchable institute-wise roll tables appear here automatically.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* National Sheet Analytics Card */}
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.04] dark:bg-[#0b0e14] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'bn'
                      ? 'জাতীয় রেজাল্ট শিট অ্যানালিটিক্স'
                      : 'National Sheet Analytics'}
                  </span>
                </p>
                <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {analytics.instituteCount.toLocaleString()}{' '}
                  {lang === 'bn' ? 'ইনস্টিটিউট পার্স করা হয়েছে' : 'Institutes Parsed'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-lg border border-zinc-200/80 dark:border-white/[0.06] bg-white/80 dark:bg-[#12161f] p-3">
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {lang === 'bn' ? 'মোট পরীক্ষার্থী' : 'Total Students'}
                  </p>
                  <p className="font-mono text-lg font-bold text-zinc-900 dark:text-zinc-50 tabular-nums">
                    {analytics.dataset.totalRolls.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-500/25 bg-white/80 dark:bg-[#12161f] p-3">
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {lang === 'bn' ? 'মোট পাস' : 'Total Passed'}
                  </p>
                  <p className="font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {analytics.dataset.passedCount.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-lg border border-rose-500/25 bg-white/80 dark:bg-[#12161f] p-3">
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {lang === 'bn' ? 'মোট রেফার্ড' : 'Total Referred'}
                  </p>
                  <p className="font-mono text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                    {analytics.dataset.referredCount.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-lg border border-zinc-200/80 dark:border-white/[0.06] bg-white/80 dark:bg-[#12161f] p-3">
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {lang === 'bn' ? 'জাতীয় পাসের হার' : 'National Pass Rate'}
                  </p>
                  <p className="font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {analytics.nationalPassRatePct.toFixed(1)}%
                  </p>
                </div>
              </div>

              {/* National Pass vs Referred Visual Ratio Bar */}
              <div className="space-y-1">
                <div className="h-2.5 w-full rounded-full bg-rose-500/25 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.max(0, analytics.nationalPassRatePct))}%`,
                    }}
                  />
                </div>
                <div className="flex justify-between font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                  <span>
                    {lang === 'bn' ? 'পাস' : 'Passed'}:{' '}
                    {analytics.nationalPassRatePct.toFixed(1)}%
                  </span>
                  <span>
                    {lang === 'bn' ? 'রেফার্ড' : 'Referred'}:{' '}
                    {analytics.nationalReferredRatePct.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>

            {/* Institute Search + Browser Grid */}
            {analytics.institutes.length === 0 ? (
              <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
                {lang === 'bn'
                  ? 'এই রেজাল্ট শিটে ইনস্টিটিউট হেডার পাওয়া যায়নি। অফিসিয়াল বিটিইবি পিডিএফ আপলোড করলে ইনস্টিটিউট তালিকা স্বয়ংক্রিয়ভাবে তৈরি হবে।'
                  : 'This sheet has no parsed institute headers. Uploading an official BTEB PDF automatically indexes every institute code and name.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Left Column: Searchable Institute Picker */}
                <div className="lg:col-span-5 space-y-2.5">
                  {pinnedInstitutes.length > 0 && (
                    <div
                      data-testid="pinned-institutes-strip"
                      className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.04] dark:bg-[#0b0e14] p-2.5 space-y-1.5"
                    >
                      <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                        <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {lang === 'bn'
                            ? 'পিন করা পলিটেকনিক'
                            : 'Pinned Polytechnics'}
                        </span>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {pinnedInstitutes.slice(0, 6).map((fav) => (
                          <div
                            key={fav.id}
                            className="inline-flex items-center rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] overflow-hidden max-w-full"
                          >
                            <button
                              type="button"
                              onClick={() => handleJumpPinnedInstitute(fav)}
                              className="min-h-[32px] px-2 text-[11px] font-medium text-zinc-800 dark:text-zinc-200 hover:text-emerald-600 dark:hover:text-emerald-400 truncate max-w-[180px] cursor-pointer"
                            >
                              {fav.subtitle || fav.label}
                            </button>
                            <button
                              type="button"
                              aria-label={`Unpin ${fav.label}`}
                              onClick={() => void handleRemovePinnedInstitute(fav.id)}
                              className="min-h-[32px] px-1.5 text-zinc-400 hover:text-rose-500 border-l border-zinc-200/80 dark:border-white/[0.06] cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="relative">
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={instituteSearch}
                      onChange={(e) => setInstituteSearch(e.target.value)}
                      placeholder={
                        lang === 'bn'
                          ? 'ইনস্টিটিউট কোড (৫০১১৬) বা নাম লিখো…'
                          : 'Search institute code (50116) or name…'
                      }
                      aria-label={
                        lang === 'bn'
                          ? 'ইনস্টিটিউট খুঁজো'
                          : 'Search institutes'
                      }
                      className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="max-h-[380px] overflow-y-auto space-y-1.5 pr-0.5">
                    {filteredInstitutes.slice(0, 120).map((inst) => {
                      const active =
                        selectedInstitute?.instituteIndex === inst.instituteIndex;
                      return (
                        <button
                          key={inst.instituteIndex}
                          type="button"
                          onClick={() => {
                            setSelectedInstitute(inst);
                            setPage(1);
                          }}
                          className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                            active
                              ? 'border-emerald-500/60 bg-emerald-500/10 text-zinc-900 dark:text-zinc-50'
                              : 'border-zinc-200/80 dark:border-white/[0.07] bg-stone-50/75 dark:bg-[#0b0e14] hover:border-emerald-500/35 text-zinc-800 dark:text-zinc-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              {inst.instituteCode && (
                                <span className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400 mr-1.5">
                                  {inst.instituteCode}
                                </span>
                              )}
                              <span className="text-xs font-semibold leading-snug break-words">
                                {inst.instituteName}
                              </span>
                            </div>
                            <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums">
                              {inst.passRatePct.toFixed(1)}%
                            </span>
                          </div>
                          <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 tabular-nums">
                            {inst.totalRolls}{' '}
                            {lang === 'bn' ? 'মোট' : 'total'} ·{' '}
                            <span className="text-emerald-600 dark:text-emerald-400">
                              {inst.passedCount}{' '}
                              {lang === 'bn' ? 'পাস' : 'passed'}
                            </span>{' '}
                            ·{' '}
                            <span className="text-rose-600 dark:text-rose-400">
                              {inst.referredCount}{' '}
                              {lang === 'bn' ? 'রেফার্ড' : 'ref'}
                            </span>
                          </p>
                        </button>
                      );
                    })}
                    {filteredInstitutes.length === 0 && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center py-6">
                        {lang === 'bn'
                          ? 'কোনো ইনস্টিটিউট পাওয়া যায়নি।'
                          : 'No matching institute found.'}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right Column: Selected Institute KPIs, PNG Export & Paginated Roll Table */}
                <div className="lg:col-span-7 space-y-3">
                  {selectedInstitute && (
                    <div className="rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-stone-50/75 dark:bg-[#0b0e14] p-4 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          {selectedInstitute.instituteCode && (
                            <p className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                              {lang === 'bn' ? 'ইনস্টিটিউট কোড' : 'INSTITUTE CODE'}{' '}
                              {selectedInstitute.instituteCode}
                            </p>
                          )}
                          <h3 className="font-display text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-50 leading-snug">
                            {selectedInstitute.instituteName}
                          </h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            data-testid="pin-institute-favorite-btn"
                            onClick={() => void handleTogglePinInstitute()}
                            className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                              isSelectedInstitutePinned
                                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/40'
                            }`}
                          >
                            {isSelectedInstitutePinned ? (
                              <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Bookmark className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>
                              {isSelectedInstitutePinned
                                ? lang === 'bn'
                                  ? 'পিন করা'
                                  : 'Pinned'
                                : lang === 'bn'
                                  ? 'পিন করো'
                                  : 'Pin'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={exporting}
                            onClick={() => void handleExportInstituteCard(false)}
                            className="min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>
                              {lang === 'bn' ? 'সামারি PNG' : 'Export PNG'}
                            </span>
                          </button>
                          <button
                            type="button"
                            data-testid="share-institute-link-btn"
                            onClick={async () => {
                              const origin =
                                typeof window !== 'undefined'
                                  ? window.location.origin
                                  : '';
                              const target =
                                selectedInstitute.instituteCode ||
                                selectedInstitute.instituteName;
                              const url = buildInstituteDeepLinkUrl(
                                origin,
                                target,
                              );
                              const res = await shareLinkOrCopy({
                                title: `${selectedInstitute.instituteName} BTEB Pass Rate (${selectedInstitute.passRatePct.toFixed(1)}%)`,
                                text:
                                  lang === 'bn'
                                    ? `${selectedInstitute.instituteName}-এর বিটিইবি পাশের হার (${selectedInstitute.passRatePct.toFixed(1)}%) ও রোল তালিকা দেখো:`
                                    : `Check ${selectedInstitute.instituteName} BTEB pass rate (${selectedInstitute.passRatePct.toFixed(1)}%) & full roll list:`,
                                url,
                              });
                              if (res === 'shared' || res === 'copied') {
                                setExportNote(
                                  res === 'shared'
                                    ? lang === 'bn'
                                      ? 'ইনস্টিটিউট লিংক শেয়ার হয়েছে!'
                                      : 'Institute Analytics link shared!'
                                    : lang === 'bn'
                                      ? 'ইনস্টিটিউট লিংক কপি হয়েছে!'
                                      : 'Institute Analytics link copied!',
                                );
                              }
                            }}
                            className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>
                              {lang === 'bn' ? 'শেয়ার লিংক' : 'Share Link'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {offlineCachedAt !== null && (
                        <div
                          data-testid="institute-offline-cache-badge"
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] px-3 py-1.5 text-xs"
                        >
                          <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-medium">
                            <WifiOff className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {lang === 'bn'
                                ? 'অফলাইন ক্যাশ থেকে দেখানো হচ্ছে'
                                : 'Cached offline · Instant 0ms snapshot'}
                            </span>
                          </span>
                          <button
                            type="button"
                            disabled={loadingSheet}
                            onClick={() =>
                              void fetchSheetAnalytics(selectedDatasetId || undefined)
                            }
                            className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`w-3 h-3 ${loadingSheet ? 'animate-spin' : ''}`}
                            />
                            <span>
                              {lang === 'bn' ? 'রিফ্রেশ করো' : 'Tap to refresh'}
                            </span>
                          </button>
                        </div>
                      )}

                      {exportNote && (
                        <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          {exportNote}
                        </p>
                      )}

                      {/* Selected Institute 4 KPIs */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div className="rounded-lg border border-zinc-200/80 dark:border-white/[0.06] bg-white dark:bg-[#12161f] p-2.5">
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {lang === 'bn' ? 'মোট' : 'Total'}
                          </p>
                          <p className="font-mono text-base font-bold text-zinc-900 dark:text-zinc-50 tabular-nums">
                            {selectedInstitute.totalRolls.toLocaleString()}
                          </p>
                        </div>
                        <div className="rounded-lg border border-emerald-500/25 bg-white dark:bg-[#12161f] p-2.5">
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {lang === 'bn' ? 'পাস' : 'Passed'}
                          </p>
                          <p className="font-mono text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            {selectedInstitute.passedCount.toLocaleString()}
                          </p>
                        </div>
                        <div className="rounded-lg border border-rose-500/25 bg-white dark:bg-[#12161f] p-2.5">
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {lang === 'bn' ? 'রেফার্ড' : 'Referred'}
                          </p>
                          <p className="font-mono text-base font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                            {selectedInstitute.referredCount.toLocaleString()}
                          </p>
                        </div>
                        <div className="rounded-lg border border-zinc-200/80 dark:border-white/[0.06] bg-white dark:bg-[#12161f] p-2.5">
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {lang === 'bn' ? 'পাসের হার' : 'Pass Rate'}
                          </p>
                          <p className="font-mono text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            {selectedInstitute.passRatePct.toFixed(1)}%
                          </p>
                        </div>
                      </div>

                      {/* Roll Table Controls */}
                      <div className="flex flex-wrap items-center gap-2">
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
                              ? 'রোল ফিল্টার (যেমন ৬১২…)'
                              : 'Filter roll (e.g. 612…)'
                          }
                          className="flex-1 min-w-[140px] min-h-[40px] px-3 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] font-mono text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
                        />

                        <div className="flex items-center rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-0.5 text-[11px] font-semibold">
                          {(
                            [
                              ['all', lang === 'bn' ? 'সব' : 'All'],
                              ['PASSED', lang === 'bn' ? 'পাস' : 'Passed'],
                              ['REFERRED', lang === 'bn' ? 'রেফার্ড' : 'Referred'],
                            ] as const
                          ).map(([val, label]) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => {
                                setRollStatusFilter(val);
                                setPage(1);
                              }}
                              className={`min-h-[34px] px-2.5 rounded-md cursor-pointer transition-colors ${
                                rollStatusFilter === val
                                  ? 'bg-emerald-600 text-white'
                                  : 'text-zinc-600 dark:text-zinc-400'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        <select
                          aria-label="Rows per page"
                          value={pageSize}
                          onChange={(e) => {
                            setPageSize(e.target.value === '100' ? 100 : 50);
                            setPage(1);
                          }}
                          className="min-h-[40px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] font-mono text-xs text-zinc-700 dark:text-zinc-200"
                        >
                          <option value="50">50 / pg</option>
                          <option value="100">100 / pg</option>
                        </select>
                      </div>

                      {/* Bounded Paginated Roll Table */}
                      <div className="overflow-x-auto rounded-xl border border-zinc-200/80 dark:border-white/[0.07] bg-white dark:bg-[#12161f]">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-zinc-200/80 dark:border-white/[0.08] text-[11px] font-mono uppercase text-zinc-500 dark:text-zinc-400">
                              <th className="py-2.5 px-3">
                                {lang === 'bn' ? 'রোল' : 'Roll'}
                              </th>
                              <th className="py-2.5 px-3">
                                {lang === 'bn' ? 'অবস্থা' : 'Status'}
                              </th>
                              <th className="py-2.5 px-3">
                                {lang === 'bn'
                                  ? 'GPA / রেফার্ড বিষয়'
                                  : 'GPA / Referred Subjects'}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-200/60 dark:divide-white/[0.05]">
                            {loadingRolls ? (
                              <tr>
                                <td
                                  colSpan={3}
                                  className="py-6 px-3 text-center text-zinc-500 dark:text-zinc-400"
                                >
                                  {lang === 'bn'
                                    ? 'রোল তালিকা লোড হচ্ছে…'
                                    : 'Loading rolls…'}
                                </td>
                              </tr>
                            ) : !rollsPage || rollsPage.entries.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={3}
                                  className="py-6 px-3 text-center text-zinc-500 dark:text-zinc-400"
                                >
                                  {lang === 'bn'
                                    ? 'এই ফিল্টারে কোনো রোল পাওয়া যায়নি।'
                                    : 'No rolls match this filter.'}
                                </td>
                              </tr>
                            ) : (
                              rollsPage.entries.map((entry) => (
                                <tr
                                  key={entry.roll}
                                  className="hover:bg-stone-50/80 dark:hover:bg-white/[0.02]"
                                >
                                  <td className="py-2.5 px-3 font-mono font-bold text-zinc-900 dark:text-zinc-100 tabular-nums whitespace-nowrap">
                                    {entry.roll}
                                  </td>
                                  <td className="py-2.5 px-3 whitespace-nowrap">
                                    <span
                                      className={`inline-block px-2 py-0.5 rounded-md font-mono text-[11px] font-bold ${
                                        entry.status === 'PASSED'
                                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                      }`}
                                    >
                                      {entry.status === 'PASSED'
                                        ? lang === 'bn'
                                          ? 'পাস'
                                          : 'PASSED'
                                        : lang === 'bn'
                                          ? 'রেফার্ড'
                                          : 'REFERRED'}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-zinc-700 dark:text-zinc-300">
                                    {entry.status === 'PASSED' ? (
                                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                        GPA{' '}
                                        {typeof entry.gpa === 'number'
                                          ? entry.gpa.toFixed(2)
                                          : '—'}
                                      </span>
                                    ) : (
                                      <div className="flex flex-wrap gap-1">
                                        {entry.referredSubjects.map((rawCode) => {
                                          const badge =
                                            parseReferredSubjectBadge(rawCode);
                                          const decoded =
                                            BTEB_SUBJECT_CODE_MAP[badge.code];
                                          return (
                                            <span
                                              key={rawCode}
                                              title={decoded?.nameEn ?? rawCode}
                                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.06] font-mono text-[11px]"
                                            >
                                              <span>{rawCode}</span>
                                              {decoded && (
                                                <span className="font-sans text-[10px] text-zinc-500 dark:text-zinc-400">
                                                  {lang === 'bn' && decoded.nameBn
                                                    ? decoded.nameBn
                                                    : decoded.nameEn}
                                                </span>
                                              )}
                                            </span>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>

                      {/* Pagination Footer */}
                      {rollsPage && rollsPage.totalMatchingRolls > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                          <span className="font-mono tabular-nums">
                            {lang === 'bn'
                              ? `পৃষ্ঠা ${rollsPage.page} / ${rollsPage.totalPages} · মোট ${rollsPage.totalMatchingRolls.toLocaleString()} রোল`
                              : `Page ${rollsPage.page} of ${rollsPage.totalPages} · ${rollsPage.totalMatchingRolls.toLocaleString()} rolls`}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={rollsPage.page <= 1 || loadingRolls}
                              onClick={() => setPage((p) => Math.max(1, p - 1))}
                              className="min-h-[38px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] inline-flex items-center gap-1 font-semibold disabled:opacity-40 cursor-pointer"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'আগে' : 'Prev'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={
                                rollsPage.page >= rollsPage.totalPages ||
                                loadingRolls
                              }
                              onClick={() =>
                                setPage((p) =>
                                  Math.min(rollsPage.totalPages, p + 1),
                                )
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
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export default BtebInstituteResultsTab;
