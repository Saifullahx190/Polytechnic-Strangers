import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Building2,
  CheckCircle2,
  ClipboardPaste,
  Download,
  ExternalLink,
  FileSearch,
  HeartHandshake,
  PenLine,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import {
  BTEB_EXAMS,
  BTEB_MAX_BATCH_CHECK_ROLLS,
  BTEB_OFFICIAL_RESULT_URL,
  BTEB_REGULATIONS,
  BTEB_SEMESTERS,
  extractOrderedSemesterGpaChips,
  formatBtebSheetVariantLabel,
  isOfficialCgpaEntry,
  isValidBtebRoll,
  normalizeBtebRollInput,
  normalizeReferredSubjects,
  parseBatchRollsInput,
  parseReferredSubjectBadge,
  type BtebAutoLookupMatch,
  type BtebAutoLookupOutcome,
  type BtebBatchCheckOutcome,
  type BtebDatasetSummary,
  type BtebExam,
  type BtebInstituteSnapshot,
  type BtebLookupOutcome,
  type BtebRegulation,
  type BtebResultStatus,
  type BtebSemester,
} from '../../shared/btebResults';
import { buildRollAcademicTimeline } from '../../shared/btebRollTimeline';
import { decodeBtebSubjectCode } from '../../shared/btebSubjectCodes';
import {
  SEMESTER_ORDINALS_BN,
  SEMESTER_ORDINALS_EN,
} from '../../shared/btebToolkit';
import type { UiLanguage } from '../../shared/i18n';
import {
  buildRollDeepLinkUrl,
  buildSquadDeepLinkUrl,
  parseDeepLinkRoll,
  parseDeepLinkSquadRolls,
} from '../../shared/btebDeepLinks';
import {
  localVault,
  type BtebFavoriteItem,
  type ToolkitResultLookupEntry,
} from '../../utils/localVault';
import { TabSyncClient } from '../../utils/tabSync';
import { shareLinkOrCopy } from '../../utils/webShare';
import { sanitizePastedRoll } from '../../shared/btebNavUx';
import { ResultCardSkeleton } from './ToolkitSkeletons';

interface BtebResultFinderTabProps {
  lang: UiLanguage;
  defaultInstitute: string;
  requestedSubMode?: { mode: 'single' | 'batch'; nonce: number } | null;
  onCardExported: (message: string) => void;
  onLaunchPassRescue?: (referredCodes: string[]) => void;
}

type LookupSubMode = 'single' | 'batch';

export function BtebResultFinderTab({
  lang,
  defaultInstitute,
  requestedSubMode,
  onCardExported,
  onLaunchPassRescue,
}: BtebResultFinderTabProps) {
  const [subMode, setSubMode] = useState<LookupSubMode>(
    requestedSubMode?.mode ?? 'single',
  );
  const [autoDetect, setAutoDetect] = useState(true);
  const [pasteHint, setPasteHint] = useState<string | null>(null);
  const rollInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (requestedSubMode) {
      setSubMode(requestedSubMode.mode);
      if (requestedSubMode.mode === 'batch') {
        setManualMode(false);
      }
    }
  }, [requestedSubMode]);

  // Auto-focus 6-digit Roll input on desktop (never pops up mobile virtual keyboard unexpectedly)
  useEffect(() => {
    if (subMode !== 'single' || typeof window === 'undefined') return;
    const isDesktop =
      window.innerWidth >= 768 &&
      (!window.matchMedia || !window.matchMedia('(pointer: coarse)').matches);
    if (isDesktop) {
      rollInputRef.current?.focus();
    }
  }, [subMode]);

  const handlePasteRollFromClipboard = async () => {
    setPasteHint(null);
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      setPasteHint(
        lang === 'bn'
          ? 'বক্সে ট্যাপ করে পেস্ট করো (ক্লিপবোর্ড অ্যাক্সেস বন্ধ আছে)।'
          : 'Tap inside the box and paste directly (clipboard permission unavailable).',
      );
      rollInputRef.current?.focus();
      return;
    }
    try {
      const raw = await navigator.clipboard.readText();
      const cleaned = sanitizePastedRoll(raw);
      if (!cleaned) {
        setPasteHint(
          lang === 'bn'
            ? 'ক্লিপবোর্ডে কোনো রোল নম্বর পাওয়া যায়নি।'
            : 'No roll digits found in your clipboard.',
        );
        return;
      }
      setRollInput(cleaned);
      setErrorMsg(null);
      setPasteHint(
        lang === 'bn'
          ? `পেস্ট হয়েছে: ${cleaned}`
          : `Pasted roll: ${cleaned}`,
      );
      rollInputRef.current?.focus();
    } catch {
      setPasteHint(
        lang === 'bn'
          ? 'ব্রাউজার পেস্ট অনুমতি দেয়নি — সরাসরি বক্সে পেস্ট করো।'
          : 'Clipboard access blocked — press Ctrl+V or long-press inside the box.',
      );
      rollInputRef.current?.focus();
    }
  };

  const [rollInput, setRollInput] = useState('');
  const [exam, setExam] = useState<BtebExam>('Diploma in Engineering');
  const [semester, setSemester] = useState<BtebSemester>(4);
  const [regulation, setRegulation] = useState<BtebRegulation>('2022');

  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<BtebLookupOutcome | null>(null);
  const [autoOutcome, setAutoOutcome] = useState<BtebAutoLookupOutcome | null>(
    null,
  );
  const [selectedAutoIdx, setSelectedAutoIdx] = useState(0);
  const [queriedRoll, setQueriedRoll] = useState<string>('');
  const [availableSheets, setAvailableSheets] = useState<BtebDatasetSummary[]>(
    [],
  );

  // Squad / Batch Result Checker (Up to 10 Rolls)
  const [batchInput, setBatchInput] = useState('');
  const [batchSearching, setBatchSearching] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchOutcome, setBatchOutcome] =
    useState<BtebBatchCheckOutcome | null>(null);

  // Instant Manual Result Card PNG mode (works offline / before official sheet upload)
  const [manualMode, setManualMode] = useState(false);
  const [manualStatus, setManualStatus] = useState<BtebResultStatus>('PASSED');
  const [manualGpa, setManualGpa] = useState('3.75');
  const [manualReferred, setManualReferred] = useState('25911(T), 28521(T,P)');
  const [exporting, setExporting] = useState(false);
  const [recentLookups, setRecentLookups] = useState<
    ToolkitResultLookupEntry[]
  >([]);
  const [favorites, setFavorites] = useState<BtebFavoriteItem[]>([]);
  const [offlineCachedAt, setOfflineCachedAt] = useState<number | null>(null);
  const deepLinkTriggeredRef = useRef(false);
  const tabSyncRef = useRef<TabSyncClient | null>(null);

  useEffect(() => {
    let active = true;
    void localVault.loadToolkitHistory().then((history) => {
      if (active && history.recentResults.length > 0) {
        setRecentLookups(history.recentResults);
      }
    });
    void localVault.loadBtebFavorites().then((savedFavs) => {
      if (active) {
        setFavorites(savedFavs);
      }
    });
    const sync = new TabSyncClient();
    tabSyncRef.current = sync;
    const unsubscribe = sync.subscribe((msg) => {
      if (msg.type === 'bteb_favorites_updated') {
        void localVault.loadBtebFavorites().then((savedFavs) => {
          if (active) setFavorites(savedFavs);
        });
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
      unsubscribe();
      sync.dispose();
      tabSyncRef.current = null;
    };
  }, []);

  const canShareFiles =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const normalizedRoll = normalizeBtebRollInput(rollInput);
  const parsedBatchRolls = useMemo(
    () => parseBatchRollsInput(batchInput),
    [batchInput],
  );
  const batchHasOverflow = useMemo(() => {
    const rawTokens = batchInput
      .split(/[\s,;|\n\r]+/)
      .map((t) => t.replace(/\D/g, ''))
      .filter((t) => t.length === 6);
    return new Set(rawTokens).size > BTEB_MAX_BATCH_CHECK_ROLLS;
  }, [batchInput]);

  const executeRollLookup = async (
    targetRoll: string,
    forceAutoDetect = autoDetect,
  ) => {
    const clean = normalizeBtebRollInput(targetRoll);
    if (!isValidBtebRoll(clean)) {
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
    setOfflineCachedAt(null);
    let cachedHit: Awaited<
      ReturnType<typeof localVault.loadOfflineRollSnapshot>
    > = null;
    try {
      if (forceAutoDetect) {
        // 0ms Offline Result Vault hydration before live refresh
        cachedHit = await localVault.loadOfflineRollSnapshot(clean);
        if (cachedHit) {
          setQueriedRoll(clean);
          setOutcome(null);
          setAutoOutcome(cachedHit.outcome);
          setSelectedAutoIdx(0);
          setOfflineCachedAt(cachedHit.cachedAt);
        }

        const qs = new URLSearchParams({ roll: clean });
        const res = await fetch(`/api/bteb-results/auto?${qs.toString()}`, {
          cache: 'no-store',
        });
        const body = (await res.json().catch(() => ({}))) as
          | (BtebAutoLookupOutcome & { error?: string })
          | { error?: string };
        if (!res.ok) {
          if (cachedHit) {
            return;
          }
          setErrorMsg(
            ('error' in body && body.error) ||
              (lang === 'bn'
                ? 'রেজাল্ট লোড করা যায়নি। একটু পরে আবার চেষ্টা করো।'
                : 'Could not look up result right now. Please try again.'),
          );
          return;
        }
        const autoData = body as BtebAutoLookupOutcome;
        setQueriedRoll(clean);
        setOutcome(null);
        setAutoOutcome(autoData);
        setSelectedAutoIdx(0);
        setOfflineCachedAt(null);

        if (autoData.status === 'found' && autoData.matches.length > 0) {
          void localVault.saveOfflineRollSnapshot(clean, autoData);
          const top = autoData.matches[0];
          void localVault
            .appendToolkitResultHistory({
              roll: clean,
              exam: top.dataset.exam,
              semester: top.dataset.semester,
              regulation: top.dataset.regulation,
              status: top.entry.status,
              gpa:
                typeof top.entry.gpa === 'number'
                  ? top.entry.gpa.toFixed(2)
                  : null,
              checkedAt: Date.now(),
            })
            .then((updated) => setRecentLookups(updated.recentResults));
        }
      } else {
        const qs = new URLSearchParams({
          roll: clean,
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
        setQueriedRoll(clean);
        setAutoOutcome(null);
        setOutcome(body);
        setOfflineCachedAt(null);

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
            roll: clean,
            exam,
            semester,
            regulation,
            status: historyStatus,
            gpa: historyGpa,
            checkedAt: Date.now(),
          })
          .then((updated) => setRecentLookups(updated.recentResults));
      }
    } catch {
      if (cachedHit) {
        setOfflineCachedAt(cachedHit.cachedAt);
        return;
      }
      setErrorMsg(
        lang === 'bn'
          ? 'নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করো।'
          : 'Network error while checking BTEB result.',
      );
    } finally {
      setSearching(false);
    }
  };

  // Auto-run strict validated ?roll=874009 or ?rolls=874009,654321 deep-link on mount
  useEffect(() => {
    if (deepLinkTriggeredRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const deepRoll = parseDeepLinkRoll(params.get('roll'));
    if (deepRoll) {
      deepLinkTriggeredRef.current = true;
      setSubMode('single');
      setAutoDetect(true);
      setRollInput(deepRoll);
      void executeRollLookup(deepRoll, true);
      return;
    }
    const deepRolls = parseDeepLinkSquadRolls(params.get('rolls'));
    if (deepRolls.length > 0) {
      deepLinkTriggeredRef.current = true;
      setSubMode('batch');
      setAutoDetect(true);
      setBatchInput(deepRolls.join(', '));
      void executeBatchLookup([...deepRolls]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeRollLookup(normalizedRoll, autoDetect);
  };

  const executeBatchLookup = async (rolls: string[]) => {
    if (rolls.length === 0) {
      setBatchError(
        lang === 'bn'
          ? 'কমপক্ষে একটি সঠিক ৬-ডিজিটের রোল নম্বর লিখো (কমা বা নতুন লাইনে)।'
          : 'Enter at least one valid 6-digit BTEB roll number (comma, space, or newline separated).',
      );
      return;
    }

    setBatchSearching(true);
    setBatchError(null);
    try {
      const res = await fetch('/api/bteb-results/batch-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify(
          autoDetect
            ? { rolls, autoDetect: true }
            : {
                rolls,
                autoDetect: false,
                exam,
                semester,
                regulation,
              },
        ),
      });
      const body = (await res.json().catch(() => ({}))) as BtebBatchCheckOutcome & {
        error?: string;
      };
      if (!res.ok) {
        setBatchError(
          body.error ??
            (lang === 'bn'
              ? 'ব্যাচ রেজাল্ট চেক করা যায়নি।'
              : 'Could not check squad rolls right now.'),
        );
        return;
      }
      setBatchOutcome(body);
    } catch {
      setBatchError(
        lang === 'bn'
          ? 'নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করো।'
          : 'Network error while checking multiple rolls.',
      );
    } finally {
      setBatchSearching(false);
    }
  };

  const handleBatchLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeBatchLookup(parsedBatchRolls);
  };

  const parsedManualGpa = Number.parseFloat(manualGpa);
  const manualGpaValid =
    Number.isFinite(parsedManualGpa) &&
    parsedManualGpa >= 0 &&
    parsedManualGpa <= 4;
  const manualRefList = normalizeReferredSubjects(manualReferred);

  const selectedAutoMatch =
    autoOutcome?.status === 'found'
      ? (autoOutcome.matches[selectedAutoIdx] ?? autoOutcome.matches[0] ?? null)
      : null;

  const activeCardData: {
    roll: string;
    exam: BtebExam;
    semester: BtebSemester;
    regulation: BtebRegulation;
    status: BtebResultStatus;
    gpa: number | null;
    semesterGpas?: Record<string, number>;
    referredSubjects: string[];
    instituteName?: string;
    instituteCode?: string;
    examYear?: string;
    publishedDate?: string;
    instituteSnapshot?: BtebInstituteSnapshot;
    isManual: boolean;
  } | null = manualMode
    ? {
        roll: isValidBtebRoll(normalizedRoll) ? normalizedRoll : '654321',
        exam,
        semester,
        regulation,
        status: manualStatus,
        gpa:
          manualStatus === 'PASSED' && manualGpaValid
            ? Math.round(parsedManualGpa * 100) / 100
            : null,
        semesterGpas: undefined,
        referredSubjects: manualStatus === 'REFERRED' ? manualRefList : [],
        instituteName: undefined,
        instituteCode: undefined,
        examYear: undefined,
        publishedDate: undefined,
        instituteSnapshot: undefined,
        isManual: true,
      }
    : selectedAutoMatch
      ? {
          roll: selectedAutoMatch.entry.roll,
          exam: selectedAutoMatch.dataset.exam,
          semester: selectedAutoMatch.dataset.semester,
          regulation: selectedAutoMatch.dataset.regulation,
          status: selectedAutoMatch.entry.status,
          gpa: selectedAutoMatch.entry.gpa,
          semesterGpas: selectedAutoMatch.entry.semesterGpas,
          referredSubjects: selectedAutoMatch.entry.referredSubjects,
          instituteName: selectedAutoMatch.entry.instituteName,
          instituteCode: selectedAutoMatch.entry.instituteCode,
          examYear: selectedAutoMatch.dataset.examYear,
          publishedDate: selectedAutoMatch.dataset.publishedDate,
          instituteSnapshot: selectedAutoMatch.instituteSnapshot,
          isManual: false,
        }
      : outcome?.status === 'found'
        ? {
            roll: outcome.entry.roll,
            exam: outcome.dataset.exam,
            semester: outcome.dataset.semester,
            regulation: outcome.dataset.regulation,
            status: outcome.entry.status,
            gpa: outcome.entry.gpa,
            semesterGpas: outcome.entry.semesterGpas,
            referredSubjects: outcome.entry.referredSubjects,
            instituteName: outcome.entry.instituteName,
            instituteCode: outcome.entry.instituteCode,
            examYear: outcome.dataset.examYear,
            publishedDate: outcome.dataset.publishedDate,
            instituteSnapshot: outcome.instituteSnapshot,
            isManual: false,
          }
        : null;

  const handleExportResultCard = async (preferShare: boolean) => {
    if (!activeCardData) return;
    if (activeCardData.status === 'PASSED' && activeCardData.gpa === null) {
      return;
    }
    setExporting(true);
    try {
      const { exportBtebResultCardPng } = await import(
        '../../utils/btebCardExport'
      );
      const res = await exportBtebResultCardPng({
        roll: activeCardData.roll,
        exam: activeCardData.exam,
        semester: activeCardData.semester,
        regulation: activeCardData.regulation,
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

  const handleExportSquadCard = async (preferShare: boolean) => {
    if (!batchOutcome || batchOutcome.results.length === 0) return;
    setExporting(true);
    try {
      const { exportSquadResultCardPng } = await import(
        '../../utils/btebCardExport'
      );
      const res = await exportSquadResultCardPng({
        rows: batchOutcome.results.map((r) => ({
          roll: r.roll,
          status: r.status,
          gpa: r.entry?.gpa ?? null,
          referredSubjects: r.entry?.referredSubjects ?? [],
          instituteName: r.entry?.instituteName,
          semester: r.dataset?.semester,
        })),
        lang,
        preferShare,
      });
      if (res === 'shared') {
        onCardExported(
          lang === 'bn'
            ? 'স্কোয়াড রেজাল্ট কার্ড শেয়ার করা হয়েছে!'
            : 'Squad Result Card shared!',
        );
      } else if (res === 'downloaded') {
        onCardExported(
          lang === 'bn'
            ? 'স্কোয়াড রেজাল্ট কার্ড (9:16 PNG) ডাউনলোড হয়েছে!'
            : 'Squad Result Card (9:16 PNG) downloaded!',
        );
      }
    } finally {
      setExporting(false);
    }
  };

  const rollTimeline = useMemo(() => {
    if (manualMode) return null;
    if (autoOutcome?.status === 'found' && autoOutcome.matches.length > 0) {
      return buildRollAcademicTimeline(
        queriedRoll || autoOutcome.matches[0].entry.roll,
        autoOutcome.matches,
      );
    }
    if (outcome?.status === 'found') {
      const singleMatch: BtebAutoLookupMatch = {
        dataset: outcome.dataset,
        entry: outcome.entry,
        instituteSnapshot: outcome.instituteSnapshot,
      };
      return buildRollAcademicTimeline(outcome.entry.roll, [singleMatch]);
    }
    return null;
  }, [manualMode, autoOutcome, outcome, queriedRoll]);

  const rollOrSquadFavorites = useMemo(
    () => favorites.filter((f) => f.kind === 'roll' || f.kind === 'squad'),
    [favorites],
  );

  const activeRollFavId = activeCardData && !activeCardData.isManual
    ? `roll:${activeCardData.roll}`
    : null;
  const isActiveRollPinned = Boolean(
    activeRollFavId && favorites.some((f) => f.id === activeRollFavId),
  );

  const activeSquadRolls = useMemo(
    () => (batchOutcome ? batchOutcome.results.map((r) => r.roll) : []),
    [batchOutcome],
  );
  const activeSquadFavId =
    activeSquadRolls.length > 0
      ? `squad:${[...activeSquadRolls].sort().join(',')}`
      : null;
  const isActiveSquadPinned = Boolean(
    activeSquadFavId && favorites.some((f) => f.id === activeSquadFavId),
  );

  const handleTogglePinRoll = async () => {
    if (!activeCardData || activeCardData.isManual || !activeRollFavId) return;
    const { favorites: next, pinned } = await localVault.toggleBtebFavorite({
      id: activeRollFavId,
      kind: 'roll',
      label: `Roll ${activeCardData.roll}`,
      value: activeCardData.roll,
      subtitle:
        rollTimeline?.runningCgpa !== null && rollTimeline
          ? `CGPA ${rollTimeline.runningCgpaFormatted} · ${activeCardData.instituteName ?? `Probidhan ${activeCardData.regulation}`}`
          : activeCardData.instituteName ?? `Sem ${activeCardData.semester}`,
    });
    setFavorites(next);
    tabSyncRef.current?.broadcastBtebFavoritesUpdated();
    onCardExported(
      pinned
        ? lang === 'bn'
          ? `রোল ${activeCardData.roll} ফেভারিটে পিন করা হয়েছে (অফলাইন ডিভাইসে)।`
          : `Roll ${activeCardData.roll} pinned to Favorites on this device.`
        : lang === 'bn'
          ? `রোল ${activeCardData.roll} ফেভারিট থেকে সরানো হয়েছে।`
          : `Roll ${activeCardData.roll} removed from Favorites.`,
    );
  };

  const handleTogglePinSquad = async () => {
    if (!activeSquadFavId || activeSquadRolls.length === 0) return;
    const { favorites: next, pinned } = await localVault.toggleBtebFavorite({
      id: activeSquadFavId,
      kind: 'squad',
      label:
        lang === 'bn'
          ? `স্কোয়াড (${activeSquadRolls.length} রোল)`
          : `Squad (${activeSquadRolls.length} rolls)`,
      value: activeSquadRolls.join(', '),
      subtitle: activeSquadRolls.slice(0, 3).join(', '),
    });
    setFavorites(next);
    tabSyncRef.current?.broadcastBtebFavoritesUpdated();
    onCardExported(
      pinned
        ? lang === 'bn'
          ? 'স্কোয়াড রোল লিস্ট ফেভারিটে পিন করা হয়েছে।'
          : 'Squad roll list pinned to Favorites.'
        : lang === 'bn'
          ? 'স্কোয়াড রোল লিস্ট ফেভারিট থেকে সরানো হয়েছে।'
          : 'Squad roll list removed from Favorites.',
    );
  };

  const handleRemoveFavorite = async (id: string) => {
    const next = await localVault.removeBtebFavorite(id);
    setFavorites(next);
    tabSyncRef.current?.broadcastBtebFavoritesUpdated();
  };

  const handleActivateFavorite = (fav: BtebFavoriteItem) => {
    if (fav.kind === 'roll') {
      setSubMode('single');
      setAutoDetect(true);
      setRollInput(fav.value);
      void executeRollLookup(fav.value, true);
    } else if (fav.kind === 'squad') {
      const rolls = parseBatchRollsInput(fav.value);
      setSubMode('batch');
      setManualMode(false);
      setBatchInput(fav.value);
      void executeBatchLookup(rolls);
    }
  };

  const displaySemester = activeCardData?.semester ?? semester;
  const displayRegulation = activeCardData?.regulation ?? regulation;
  const displayExam = activeCardData?.exam ?? exam;
  const semLabel =
    lang === 'bn'
      ? `${SEMESTER_ORDINALS_BN[displaySemester - 1]} সেমিস্টার`
      : `${SEMESTER_ORDINALS_EN[displaySemester - 1]} Semester`;

  const noSheetsUploaded =
    outcome?.status === 'sheet_not_uploaded' ||
    autoOutcome?.status === 'no_sheets_uploaded';
  const rollNotFound =
    outcome?.status === 'not_in_sheet' || autoOutcome?.status === 'not_found';

  return (
    <div
      data-testid="toolkit-results-panel"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
    >
      {/* Left 6 cols: Roll Lookup Form / Squad Batch Checker */}
      <section className="lg:col-span-6 rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-4">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base sm:text-lg font-semibold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
              <FileSearch className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'বিটিইবি রোল রেজাল্ট ফাইন্ডার'
                  : 'BTEB Roll Result Finder'}
              </span>
            </h2>
            {subMode === 'single' && (
              <button
                type="button"
                data-testid="toggle-manual-result-btn"
                onClick={() => setManualMode((prev) => !prev)}
                className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  manualMode
                    ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a] text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40'
                }`}
              >
                <PenLine className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'bn' ? 'ম্যানুয়াল কার্ড' : 'Manual Card'}</span>
              </button>
            )}
          </div>

          {/* Sub-mode switcher: Single Roll vs Check Multiple Rolls (Friends) */}
          <div
            role="tablist"
            aria-label={lang === 'bn' ? 'রেজাল্ট সার্চ মোড' : 'Result search mode'}
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-[#0b0e14] border border-zinc-200/80 dark:border-white/[0.08]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subMode === 'single'}
              data-testid="result-mode-single-btn"
              onClick={() => setSubMode('single')}
              className={`min-h-[40px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                subMode === 'single'
                  ? 'bg-white dark:bg-[#191e2a] text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'bn' ? 'একক রোল' : 'Single Roll'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subMode === 'batch'}
              data-testid="result-mode-batch-btn"
              onClick={() => {
                setSubMode('batch');
                setManualMode(false);
              }}
              className={`min-h-[40px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                subMode === 'batch'
                  ? 'bg-white dark:bg-[#191e2a] text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {lang === 'bn'
                  ? 'বন্ধুদের রোল (১০টি)'
                  : 'Check Multiple Rolls'}
              </span>
            </button>
          </div>
        </div>

        {/* Auto-Find Across All Published Sheets Toggle (Default ON) */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/80 dark:bg-[#0b0e14] px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'সব প্রকাশিত শিটে অটো-সার্চ'
                  : 'Auto-Find Across All Sheets'}
              </span>
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
              {autoDetect
                ? lang === 'bn'
                  ? 'সেমিস্টার বা প্রবিধান বাছাই ছাড়াই মুহূর্তেই সব রেজাল্ট দেখাবে।'
                  : 'Instant Search across every published semester sheet—no dropdown guessing.'
                : lang === 'bn'
                  ? 'নির্দিষ্ট পরীক্ষা, সেমিস্টার ও প্রবিধান অনুযায়ী খুঁজছে।'
                  : 'Filtering by specific Exam, Semester & Regulation below.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoDetect}
            data-testid="bteb-autodetect-toggle"
            onClick={() => setAutoDetect((prev) => !prev)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              autoDetect
                ? 'bg-emerald-600'
                : 'bg-zinc-300 dark:bg-zinc-700'
            }`}
          >
            <span className="sr-only">
              {lang === 'bn'
                ? 'সব শিটে অটো-সার্চ টগল'
                : 'Toggle Auto-Find Across All Sheets'}
            </span>
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                autoDetect ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Saved on This Phone Pinned Favorites Bar (Roll & Squad) */}
        {rollOrSquadFavorites.length > 0 && (
          <div
            data-testid="bteb-pinned-favorites-bar"
            className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.04] dark:bg-[#0b0e14] px-3 py-2.5 space-y-2"
          >
            <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'পিন করা রোল (এই ফোনেই সেভ)'
                  : 'Pinned Favorites (Saved on This Phone)'}
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {rollOrSquadFavorites.slice(0, 8).map((fav) => (
                <div
                  key={fav.id}
                  className="inline-flex items-center rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#191e2a] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => handleActivateFavorite(fav)}
                    className="min-h-[34px] px-2.5 text-xs font-mono font-semibold tabular-nums text-zinc-800 dark:text-zinc-100 hover:text-emerald-600 dark:hover:text-emerald-400 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{fav.kind === 'roll' ? fav.value : fav.label}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Unpin ${fav.label}`}
                    onClick={() => void handleRemoveFavorite(fav.id)}
                    className="min-h-[34px] px-1.5 text-zinc-400 hover:text-rose-500 border-l border-zinc-200/80 dark:border-white/[0.06] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {subMode === 'single' ? (
          <>
            {recentLookups.length > 0 && (
              <div className="space-y-1.5" data-testid="bteb-recent-lookups">
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {lang === 'bn'
                    ? 'সাম্প্রতিক সার্চ (এই ফোনেই সেভ)'
                    : 'Recent checks (Saved on This Phone)'}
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
              {/* 6-Digit Roll Input with 1-Tap Paste & Clear */}
              <div className="space-y-1.5">
                <label
                  htmlFor="bteb-roll-input"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  {lang === 'bn'
                    ? '৬-ডিজিট বোর্ড রোল নম্বর'
                    : '6-Digit Board Roll Number'}
                </label>
                <div className="relative flex items-center">
                  <input
                    ref={rollInputRef}
                    id="bteb-roll-input"
                    data-testid="bteb-roll-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={24}
                    value={normalizedRoll}
                    onChange={(e) => {
                      setRollInput(sanitizePastedRoll(e.target.value));
                      if (errorMsg) setErrorMsg(null);
                      if (pasteHint) setPasteHint(null);
                    }}
                    onPaste={(e) => {
                      const pasted = e.clipboardData?.getData('text') ?? '';
                      if (pasted) {
                        e.preventDefault();
                        const cleaned = sanitizePastedRoll(pasted);
                        setRollInput(cleaned);
                        if (errorMsg) setErrorMsg(null);
                      }
                    }}
                    placeholder="e.g. 654321"
                    className="w-full min-h-[48px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] pl-3.5 pr-28 font-mono text-base font-semibold tracking-wider tabular-nums text-zinc-900 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <div className="absolute right-1.5 flex items-center gap-1">
                    {normalizedRoll.length > 0 && (
                      <button
                        type="button"
                        data-testid="bteb-roll-clear-btn"
                        onClick={() => {
                          setRollInput('');
                          setErrorMsg(null);
                          setPasteHint(null);
                          rollInputRef.current?.focus();
                        }}
                        aria-label={lang === 'bn' ? 'রোল মুছে ফেলো' : 'Clear roll number'}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="bteb-roll-paste-btn"
                      onClick={() => void handlePasteRollFromClipboard()}
                      className="min-h-[38px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#191e2a] hover:border-emerald-500/50 text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer whitespace-nowrap"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'পেস্ট' : 'Paste'}</span>
                    </button>
                  </div>
                </div>
                {pasteHint && (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    {pasteHint}
                  </p>
                )}
              </div>

              {/* Manual Exam/Semester/Regulation filters (shown when Auto-Find is OFF or Manual Card is ON) */}
              {(!autoDetect || manualMode) && (
                <div className="space-y-3">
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
                            {lang === 'bn'
                              ? `প্রবিধান ${reg}`
                              : `Probidhan ${reg}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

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
                    : autoDetect
                      ? lang === 'bn'
                        ? 'সব শিটে রেজাল্ট খুঁজো'
                        : 'Auto-Find My Result'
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
                      {lang === 'bn'
                        ? 'জিপিএ (০.০০ – ৪.০০)'
                        : 'GPA (0.00 – 4.00)'}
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
                        ? 'রেফার্ড বিষয় কোড (কমা দিয়ে আলাদা — অটো নাম দেখাবে)'
                        : 'Referred Subject Codes (comma-separated — auto-decoded)'}
                    </span>
                    <input
                      type="text"
                      value={manualReferred}
                      onChange={(e) =>
                        setManualReferred(e.target.value.slice(0, 120))
                      }
                      placeholder="25911(T), 28521(T,P)"
                      className="w-full min-h-[42px] rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#0b0e14] px-3 font-mono text-xs text-zinc-900 dark:text-zinc-100"
                    />
                  </label>
                )}
              </div>
            )}
          </>
        ) : (
          /* Squad / Batch Multi-Roll Form */
          <form onSubmit={handleBatchLookup} className="space-y-3.5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="bteb-batch-rolls-input"
                  className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  {lang === 'bn'
                    ? 'বন্ধুদের ৬-ডিজিট রোল (সর্বোচ্চ ১০টি)'
                    : 'Enter up to 10 Friend Roll Numbers'}
                </label>
                <span className="font-mono text-[11px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {parsedBatchRolls.length}/{BTEB_MAX_BATCH_CHECK_ROLLS}
                </span>
              </div>
              <textarea
                id="bteb-batch-rolls-input"
                data-testid="bteb-batch-rolls-input"
                rows={4}
                value={batchInput}
                onChange={(e) => {
                  setBatchInput(e.target.value.slice(0, 260));
                  if (batchError) setBatchError(null);
                }}
                placeholder={
                  lang === 'bn'
                    ? 'যেমন:\n654321, 654322, 654323\nঅথবা প্রতি লাইনে একটি রোল'
                    : 'e.g. 654321, 654322, 654323 (comma, space, or newline separated)'
                }
                className="w-full rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-3 font-mono text-sm tabular-nums text-zinc-900 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 resize-y"
              />
              {batchHasOverflow && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                  {lang === 'bn'
                    ? `প্রথম ${BTEB_MAX_BATCH_CHECK_ROLLS}টি ইউনিক রোল চেক করা হবে।`
                    : `Capped at first ${BTEB_MAX_BATCH_CHECK_ROLLS} unique 6-digit rolls.`}
                </p>
              )}
            </div>

            {!autoDetect && (
              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
                <select
                  aria-label="Squad Semester"
                  value={semester}
                  onChange={(e) =>
                    setSemester(Number(e.target.value) as BtebSemester)
                  }
                  className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 text-sm text-zinc-900 dark:text-zinc-100"
                >
                  {BTEB_SEMESTERS.map((sem) => (
                    <option key={sem} value={sem}>
                      {lang === 'bn'
                        ? `${SEMESTER_ORDINALS_BN[sem - 1]} সেমিস্টার`
                        : `${SEMESTER_ORDINALS_EN[sem - 1]} Semester`}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Squad Regulation"
                  value={regulation}
                  onChange={(e) =>
                    setRegulation(e.target.value as BtebRegulation)
                  }
                  className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] px-3 text-sm text-zinc-900 dark:text-zinc-100"
                >
                  {BTEB_REGULATIONS.map((reg) => (
                    <option key={reg} value={reg}>
                      Probidhan {reg}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {batchError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/35 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
              >
                {batchError}
              </p>
            )}

            <button
              type="submit"
              disabled={batchSearching || parsedBatchRolls.length === 0}
              data-testid="bteb-batch-search-btn"
              className="w-full min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Users className="w-4 h-4" />
              <span>
                {batchSearching
                  ? lang === 'bn'
                    ? 'চেক করা হচ্ছে…'
                    : 'Checking Squad…'
                  : lang === 'bn'
                    ? `${parsedBatchRolls.length || ''} বন্ধুর রেজাল্ট একসাথে দেখো`
                    : `Check ${parsedBatchRolls.length || ''} Friend Rolls`}
              </span>
            </button>
          </form>
        )}

        {/* Indexed sheets footnote (unboxed, clean) */}
        {availableSheets.length > 0 && (
          <div className="pt-2 border-t border-zinc-200/80 dark:border-white/[0.06] space-y-1.5">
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
                    setAutoDetect(false);
                    setExam(ds.exam);
                    setSemester(ds.semester);
                    setRegulation(ds.regulation);
                  }}
                  className="text-[11px] font-mono px-2 py-0.5 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a] text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40 cursor-pointer"
                >
                  Sem {ds.semester} ({ds.regulation}
                  {ds.sheetVariant && ds.sheetVariant !== 'regular'
                    ? ` · ${formatBtebSheetVariantLabel(ds.sheetVariant)}`
                    : ''}
                  ) · {ds.totalRolls}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Right 6 cols: Squad Table OR Single Result Blueprint Card OR Skeleton OR Empty State */}
      <aside className="lg:col-span-6 space-y-4">
        {(subMode === 'batch' && batchSearching) ||
        (subMode === 'single' && searching) ? (
          <ResultCardSkeleton />
        ) : subMode === 'batch' ? (
          batchOutcome ? (
            <div
              data-testid="bteb-batch-results-table"
              className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    {lang === 'bn'
                      ? 'স্কোয়াড রেজাল্ট তুলনা বোর্ড'
                      : 'Squad Result Comparison'}
                  </h3>
                  <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {batchOutcome.results.filter((r) => r.status === 'PASSED').length}{' '}
                    Passed ·{' '}
                    {batchOutcome.results.filter((r) => r.status === 'REFERRED').length}{' '}
                    Referred · {batchOutcome.searchedSheetsCount} sheet
                    {batchOutcome.searchedSheetsCount === 1 ? '' : 's'} scanned
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="pin-squad-favorite-btn"
                    onClick={() => void handleTogglePinSquad()}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                      isActiveSquadPinned
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'border-zinc-200 dark:border-white/[0.1] bg-stone-50 dark:bg-[#191e2a] text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/40'
                    }`}
                  >
                    {isActiveSquadPinned ? (
                      <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Bookmark className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {isActiveSquadPinned
                        ? lang === 'bn'
                          ? 'পিন করা'
                          : 'Pinned'
                        : lang === 'bn'
                          ? 'পিন করো'
                          : 'Pin Squad'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    data-testid="export-squad-card-btn"
                    onClick={() => void handleExportSquadCard(false)}
                    className="min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'bn' ? 'স্কোয়াড কার্ড PNG' : 'Export Squad PNG'}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="share-squad-link-btn"
                    onClick={async () => {
                      const origin =
                        typeof window !== 'undefined'
                          ? window.location.origin
                          : '';
                      const rolls = batchOutcome.results.map((r) => r.roll);
                      const url = buildSquadDeepLinkUrl(origin, rolls);
                      const res = await shareLinkOrCopy({
                        title: `BTEB Squad Results (${rolls.length} rolls)`,
                        text:
                          lang === 'bn'
                            ? `আমাদের ${rolls.length} বন্ধুর বিটিইবি রেজাল্ট একসাথে দেখো:`
                            : `Compare our ${rolls.length}-friend BTEB Squad results live:`,
                        url,
                      });
                      if (res === 'shared' || res === 'copied') {
                        onCardExported(
                          res === 'shared'
                            ? lang === 'bn'
                              ? 'স্কোয়াড রেজাল্ট লিংক শেয়ার হয়েছে!'
                              : 'Squad Result link shared!'
                            : lang === 'bn'
                              ? 'স্কোয়াড রেজাল্ট লিংক কপি হয়েছে!'
                              : 'Squad Result link copied!',
                        );
                      }
                    }}
                    className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-stone-50 dark:bg-[#191e2a] hover:border-emerald-500/40 text-zinc-700 dark:text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'শেয়ার লিংক' : 'Share Link'}</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto -mx-1 px-1">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-white/[0.08] text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                      <th className="py-2 pr-2 font-semibold">Roll</th>
                      <th className="py-2 px-2 font-semibold">Status</th>
                      <th className="py-2 px-2 font-semibold">GPA / Referred</th>
                      <th className="py-2 pl-2 font-semibold">Institute</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                    {batchOutcome.results.map((row) => (
                      <tr key={row.roll} className="align-top">
                        <td className="py-2.5 pr-2 font-mono font-bold tabular-nums text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                          {row.roll}
                          {row.dataset && (
                            <span className="block text-[10px] font-normal text-zinc-400">
                              Sem {row.dataset.semester} ({row.dataset.regulation}
                              {row.dataset.sheetVariant &&
                              row.dataset.sheetVariant !== 'regular'
                                ? ` · ${formatBtebSheetVariantLabel(row.dataset.sheetVariant)}`
                                : ''}
                              )
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-md font-mono text-[10px] font-bold ${
                              row.status === 'PASSED'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                : row.status === 'REFERRED'
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                                  : 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                            }`}
                          >
                            {row.status === 'NOT_FOUND' ? 'N/A' : row.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 font-mono tabular-nums">
                          {row.status === 'PASSED' ? (
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {typeof row.entry?.gpa === 'number'
                                ? row.entry.gpa.toFixed(2)
                                : 'PASS'}
                            </span>
                          ) : row.status === 'REFERRED' ? (
                            <div className="flex flex-wrap gap-1">
                              {(row.entry?.referredSubjects ?? []).map((raw) => {
                                const decoded = decodeBtebSubjectCode(raw);
                                return (
                                  <span
                                    key={raw}
                                    title={decoded ? decoded.nameEn : raw}
                                    className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px]"
                                  >
                                    {raw}
                                    {decoded ? ` (${decoded.nameEn})` : ''}
                                  </span>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>
                        <td className="py-2.5 pl-2 text-[11px] text-zinc-600 dark:text-zinc-400 max-w-[160px] truncate">
                          {row.entry?.instituteName ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 space-y-3.5">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                <Users className="w-4 h-4" />
                <span>
                  {lang === 'bn'
                    ? 'এক ক্লিকে ১০ বন্ধুর রেজাল্ট ও স্কোয়াড কার্ড'
                    : 'Squad Result Checker (Up to 10 Friends)'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {lang === 'bn'
                  ? 'বাম পাশে তোমার গ্রুপের সর্বোচ্চ ১০ জনের রোল বসাও। কে পাস করেছে, কার জিপিএ কত আর কার কোন সাবজেক্ট রেফার্ড (নামসহ) — এক টেবিলে দেখো এবং ৯:১৬ স্কোয়াড কার্ড PNG শেয়ার করো।'
                  : 'Paste up to 10 friend roll numbers on the left to compare GPAs, decoded referred subjects, and institutes side-by-side—then export a 9:16 Squad Result Card PNG.'}
              </p>
              <button
                type="button"
                data-testid="squad-try-sample-btn"
                onClick={() => {
                  setBatchInput('654321, 654322, 654323');
                  setBatchError(null);
                }}
                className="min-h-[40px] px-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn'
                    ? 'স্যাম্পল রোল বসিয়ে দেখো'
                    : 'Try Sample Rolls'}
                </span>
              </button>
            </div>
          )
        ) : activeCardData ? (
          <div className="space-y-3">
            {/* Multi-semester switcher when Auto-Find matches >1 published semester */}
            {!manualMode &&
              autoOutcome?.status === 'found' &&
              autoOutcome.matches.length > 1 && (
                <div
                  data-testid="bteb-auto-semester-tabs"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mr-1">
                    {lang === 'bn'
                      ? `${autoOutcome.matches.length}টি সেমিস্টার পাওয়া গেছে:`
                      : `${autoOutcome.matches.length} semesters matched:`}
                  </span>
                  {autoOutcome.matches.map((m, idx) => (
                    <button
                      key={m.dataset.id}
                      type="button"
                      onClick={() => setSelectedAutoIdx(idx)}
                      className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-mono font-semibold cursor-pointer transition-colors ${
                        selectedAutoIdx === idx
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : 'border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40'
                      }`}
                    >
                      Sem {m.dataset.semester} ({m.dataset.regulation}
                      {m.dataset.sheetVariant && m.dataset.sheetVariant !== 'regular'
                        ? ` · ${formatBtebSheetVariantLabel(m.dataset.sheetVariant)}`
                        : ''}
                      )
                      {m.entry.status === 'PASSED' && m.entry.gpa !== null
                        ? ` · ${m.entry.gpa.toFixed(2)}`
                        : ' · Ref'}
                    </button>
                  ))}
                </div>
              )}

            {offlineCachedAt !== null && !manualMode && (
              <div
                data-testid="bteb-offline-cache-badge"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08] px-3 py-2 text-xs"
              >
                <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-medium">
                  <WifiOff className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? 'অফলাইন ভল্ট থেকে তাৎক্ষণিক দেখানো হচ্ছে'
                      : 'Cached offline · Instant 0ms snapshot'}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={searching}
                  onClick={() => void executeRollLookup(queriedRoll, true)}
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${searching ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {lang === 'bn' ? 'রিফ্রেশ করতে ট্যাপ করো' : 'Tap to refresh'}
                  </span>
                </button>
              </div>
            )}

            <div
              data-testid="bteb-result-card-preview"
              className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-[#0b0e14] text-zinc-100 p-5 sm:p-6 space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="font-mono text-[11px] font-semibold tracking-wider text-emerald-400">
                    BTEB · Probidhan {displayRegulation}
                    {activeCardData.examYear
                      ? ` · ${activeCardData.examYear}`
                      : ''}
                    {activeCardData.isManual ? ' · Manual' : ''}
                  </p>
                  <p className="text-xs text-zinc-400 truncate">
                    {displayExam} · {semLabel}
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
                  <span>
                    {activeCardData.status === 'PASSED' ? 'Passed' : 'Referred'}
                  </span>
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
                  (() => {
                    const showOfficialCgpa = isOfficialCgpaEntry(
                      activeCardData,
                      activeCardData.semester,
                    );
                    return (
                      <div className="text-right">
                        <p className="font-mono text-[10px] text-zinc-400 tracking-wider">
                          {showOfficialCgpa
                            ? lang === 'bn'
                              ? 'অফিশিয়াল সিজিপিএ'
                              : 'Official CGPA'
                            : 'GPA'}
                        </p>
                        <p
                          data-testid="bteb-result-gpa-value"
                          className="font-mono text-3xl sm:text-4xl font-extrabold tabular-nums text-emerald-400 mt-0.5"
                        >
                          {showOfficialCgpa && activeCardData.gpa !== null && (
                            <span className="text-sm sm:text-base font-bold text-emerald-300/90 mr-1.5">
                              CGPA
                            </span>
                          )}
                          {activeCardData.gpa !== null
                            ? activeCardData.gpa.toFixed(2)
                            : '—'}
                        </p>
                      </div>
                    );
                  })()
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

              {/* Zero-PII Anonymized Institute Snapshot */}
              {activeCardData.instituteSnapshot && (
                <div
                  data-testid="bteb-institute-snapshot"
                  className="rounded-xl border border-emerald-500/20 bg-emerald-500/8 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {lang === 'bn'
                        ? `প্রতিষ্ঠানের পাশের হার: ${activeCardData.instituteSnapshot.passRatePct}%`
                        : `Institute Pass Rate: ${activeCardData.instituteSnapshot.passRatePct}%`}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-zinc-300 tabular-nums">
                    {activeCardData.instituteSnapshot.passedCount} /{' '}
                    {activeCardData.instituteSnapshot.totalRolls}{' '}
                    {lang === 'bn' ? 'জন পাস (এই শিটে)' : 'passed in this sheet'}
                  </span>
                </div>
              )}

              {/* Multi-Semester GPA Breakdown Chips (Sem 8: 4.00 · Sem 7: 3.02 · ...) */}
              {activeCardData.status === 'PASSED' &&
                (() => {
                  const semChips = extractOrderedSemesterGpaChips(
                    activeCardData.semesterGpas,
                  );
                  if (semChips.length === 0) return null;
                  return (
                    <div
                      data-testid="bteb-result-multi-gpa"
                      className="rounded-xl border border-white/[0.08] bg-[#12161f] p-3.5 space-y-2.5"
                    >
                      <p className="text-[11px] font-medium text-zinc-400">
                        {lang === 'bn'
                          ? 'সেমিস্টার-ভিত্তিক জিপিএ'
                          : 'Semester-wise GPA Breakdown'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {semChips.map((chip) => (
                          <span
                            key={chip.key}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0b0e14] px-2.5 py-1.5 font-mono text-xs tabular-nums"
                          >
                            <span className="text-zinc-400">{chip.label}:</span>
                            <span className="font-bold text-emerald-400">
                              {chip.gpa.toFixed(2)}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })()}

              {/* Referred Subject Codes with Auto-Decoded Names + Theory (T) / Practical (P) badges */}
              {activeCardData.status === 'REFERRED' && (
                <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5 space-y-2.5">
                  <p className="text-[11px] font-medium text-amber-300">
                    {lang === 'bn'
                      ? 'রেফার্ড বিষয় ও অটো-ডিকোডেড নাম (T = তত্ত্বীয় · P = ব্যবহারিক)'
                      : 'Referred Subjects & Decoded Titles (T = Theory · P = Practical)'}
                  </p>
                  <div
                    data-testid="bteb-result-referred-codes"
                    className="space-y-2"
                  >
                    {activeCardData.referredSubjects.length > 0 ? (
                      activeCardData.referredSubjects.map((rawCode) => {
                        const badge = parseReferredSubjectBadge(rawCode);
                        const decoded = decodeBtebSubjectCode(rawCode);
                        return (
                          <div
                            key={rawCode}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-[#0b0e14] px-3 py-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono text-xs font-bold tabular-nums text-white shrink-0">
                                {badge.code}
                              </span>
                              {decoded && (
                                <span className="text-xs font-medium text-zinc-200 truncate">
                                  {lang === 'bn' && decoded.nameBn
                                    ? `${decoded.nameEn} (${decoded.nameBn})`
                                    : decoded.nameEn}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {badge.tags.map((t) => (
                                <span
                                  key={t}
                                  title={t === 'T' ? 'Theory' : 'Practical'}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                                    t === 'T'
                                      ? 'bg-amber-500/20 text-amber-300'
                                      : 'bg-sky-500/20 text-sky-300'
                                  }`}
                                >
                                  {t === 'T' ? 'T · Theory' : 'P · Practical'}
                                </span>
                              ))}
                            </div>
                          </div>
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
                      `Probidhan ${displayRegulation}`,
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
                {!activeCardData.isManual && (
                  <button
                    type="button"
                    data-testid="pin-roll-favorite-btn"
                    onClick={() => void handleTogglePinRoll()}
                    className={`min-h-[44px] px-3.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                      isActiveRollPinned
                        ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                        : 'border-white/[0.12] bg-[#191e2a] hover:bg-zinc-800 text-zinc-100'
                    }`}
                  >
                    {isActiveRollPinned ? (
                      <BookmarkCheck className="w-4 h-4 shrink-0" />
                    ) : (
                      <Bookmark className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {isActiveRollPinned
                        ? lang === 'bn'
                          ? 'পিন করা'
                          : 'Pinned'
                        : lang === 'bn'
                          ? 'ফেভারিটে পিন'
                          : 'Pin to Favorites'}
                    </span>
                  </button>
                )}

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

                {!activeCardData.isManual && (
                  <button
                    type="button"
                    data-testid="share-roll-link-btn"
                    onClick={async () => {
                      const origin =
                        typeof window !== 'undefined'
                          ? window.location.origin
                          : '';
                      const url = buildRollDeepLinkUrl(
                        origin,
                        activeCardData.roll,
                      );
                      const statusSummary =
                        activeCardData.status === 'PASSED' &&
                        activeCardData.gpa !== null
                          ? `GPA ${activeCardData.gpa.toFixed(2)}`
                          : activeCardData.status;
                      const res = await shareLinkOrCopy({
                        title: `BTEB Result — Roll ${activeCardData.roll} (${statusSummary})`,
                        text:
                          lang === 'bn'
                            ? `রোল ${activeCardData.roll}-এর বিটিইবি রেজাল্ট দেখো (${statusSummary}):`
                            : `Check BTEB Result for Roll ${activeCardData.roll} (${statusSummary}):`,
                        url,
                      });
                      if (res === 'shared' || res === 'copied') {
                        onCardExported(
                          res === 'shared'
                            ? lang === 'bn'
                              ? 'রেজাল্ট লিংক শেয়ার হয়েছে!'
                              : 'Result deep-link shared!'
                            : lang === 'bn'
                              ? 'রেজাল্ট লিংক কপি হয়েছে!'
                              : 'Result deep-link copied!',
                        );
                      }
                    }}
                    className="min-h-[44px] px-4 rounded-xl border border-white/[0.12] bg-[#191e2a] hover:bg-zinc-800 text-zinc-100 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'শেয়ার লিংক' : 'Share Link'}</span>
                  </button>
                )}

                {canShareFiles && (
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => handleExportResultCard(true)}
                    aria-label={lang === 'bn' ? 'কার্ড ছবি শেয়ার' : 'Share PNG Image'}
                    className="min-h-[44px] px-3.5 rounded-xl border border-white/[0.12] bg-[#191e2a] hover:bg-zinc-800 text-zinc-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'PNG শেয়ার' : 'Share PNG'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Complete Multi-Semester Academic Progress Timeline & Pending/Cleared Referred Tracker */}
            {rollTimeline && rollTimeline.semesters.length > 0 && (
              <div
                data-testid="bteb-roll-academic-timeline"
                className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100">
                      {lang === 'bn'
                        ? 'একাডেমিক প্রোগ্রেস টাইমলাইন (১ম → ৮ম সেমিস্টার)'
                        : 'Academic Progress Timeline (1st → 8th Sem)'}
                    </h3>
                    <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                      Roll {rollTimeline.roll} · Probidhan {rollTimeline.probidhan} ·{' '}
                      {rollTimeline.semesters.length}{' '}
                      {lang === 'bn' ? 'টি সেমিস্টার রেকর্ড' : 'semester record'}
                      {rollTimeline.semesters.length === 1 || lang === 'bn'
                        ? ''
                        : 's'}
                    </p>
                  </div>
                  {rollTimeline.trendDelta !== null && (
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums ${
                        rollTimeline.trendDelta >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {rollTimeline.trendDelta >= 0 ? (
                        <TrendingUp className="w-3.5 h-3.5" />
                      ) : (
                        <TrendingDown className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {rollTimeline.trendDelta >= 0 ? '+' : ''}
                        {rollTimeline.trendDelta.toFixed(2)}
                      </span>
                    </span>
                  )}
                </div>

                {/* Live Running CGPA & Summary KPI Row */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.06] bg-stone-50 dark:bg-[#0b0e14] p-3">
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {lang === 'bn' ? 'চলমান সিজিপিএ' : 'Running CGPA'}
                    </p>
                    <p
                      data-testid="timeline-running-cgpa"
                      className="font-mono text-lg sm:text-xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5"
                    >
                      {rollTimeline.runningCgpaFormatted}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {rollTimeline.gradeInfo.letter} · {rollTimeline.coveredWeightPct}% wt
                    </p>
                  </div>

                  <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.06] bg-stone-50 dark:bg-[#0b0e14] p-3">
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {lang === 'bn' ? 'পাস সেমিস্টার' : 'Passed Semesters'}
                    </p>
                    <p className="font-mono text-lg sm:text-xl font-extrabold tabular-nums text-zinc-900 dark:text-zinc-50 mt-0.5">
                      {rollTimeline.passedSemestersCount}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {rollTimeline.bestSemester
                        ? `Best ${rollTimeline.bestSemester.gpa.toFixed(2)} (${rollTimeline.bestSemester.semester}S)`
                        : '—'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.06] bg-stone-50 dark:bg-[#0b0e14] p-3">
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {lang === 'bn' ? 'পেন্ডিং রেফার্ড' : 'Pending Referred'}
                    </p>
                    <p
                      data-testid="timeline-pending-referred-count"
                      className={`font-mono text-lg sm:text-xl font-extrabold tabular-nums mt-0.5 ${
                        rollTimeline.pendingReferred.length === 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {rollTimeline.pendingReferred.length}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {rollTimeline.clearedReferred.length > 0
                        ? `${rollTimeline.clearedReferred.length} cleared`
                        : rollTimeline.pendingReferred.length === 0
                          ? lang === 'bn'
                            ? 'সব ক্লিয়ার'
                            : 'All Clear'
                          : lang === 'bn'
                            ? 'বাকি আছে'
                            : 'Active'}
                    </p>
                  </div>
                </div>

                {/* Chronological 1st -> 8th Semester Timeline Rows */}
                <ol className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] border-t border-zinc-200/70 dark:border-white/[0.06]">
                  {rollTimeline.semesters.map((rec) => {
                    const matchIdx =
                      autoOutcome?.status === 'found'
                        ? autoOutcome.matches.findIndex(
                            (m) =>
                              m.dataset.semester === rec.semester &&
                              m.dataset.uploadedAt === rec.uploadedAt,
                          )
                        : -1;
                    const isSelected =
                      matchIdx >= 0 && matchIdx === selectedAutoIdx;
                    const rowSemLabel =
                      lang === 'bn'
                        ? `${SEMESTER_ORDINALS_BN[rec.semester - 1]} সেমিস্টার`
                        : `${SEMESTER_ORDINALS_EN[rec.semester - 1]} Sem`;

                    return (
                      <li key={`${rec.semester}-${rec.source}`} className="py-2.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              {matchIdx >= 0 ? (
                                <button
                                  type="button"
                                  onClick={() => setSelectedAutoIdx(matchIdx)}
                                  className={`text-xs sm:text-sm font-semibold cursor-pointer hover:underline ${
                                    isSelected
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-zinc-900 dark:text-zinc-100'
                                  }`}
                                >
                                  {rowSemLabel}
                                </button>
                              ) : (
                                <span className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                  {rowSemLabel}
                                </span>
                              )}
                              <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                                {rec.weightPct}% wt
                                {rec.examYear ? ` · ${rec.examYear}` : ''}
                                {rec.clearedPreviousReferral
                                  ? lang === 'bn'
                                    ? ' · রেফার্ড ক্লিয়ার্ড'
                                    : ' · Cleared'
                                  : ''}
                              </span>
                            </div>
                          </div>

                          <div className="shrink-0 text-right font-mono tabular-nums">
                            {rec.status === 'PASSED' ? (
                              <span className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400">
                                {rec.gpa !== null ? rec.gpa.toFixed(2) : 'PASS'}
                              </span>
                            ) : (
                              <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                                {rec.referredSubjects.length}{' '}
                                {lang === 'bn' ? 'রেফার্ড' : 'Ref'}
                              </span>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>

                {/* Pending & Cleared Referred Subject Tracker */}
                {rollTimeline.allTrackedReferred.length > 0 && (
                  <div
                    data-testid="bteb-referred-tracker"
                    className="pt-3 border-t border-zinc-200/80 dark:border-white/[0.08] space-y-2"
                  >
                    <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                      {lang === 'bn'
                        ? 'রেফার্ড সাবজেক্ট ট্র্যাকার (পেন্ডিং বনাম ক্লিয়ার্ড)'
                        : 'Referred Subject Tracker (Pending vs. Cleared)'}
                    </p>
                    <div className="space-y-1.5">
                      {rollTimeline.allTrackedReferred.map((item) => (
                        <div
                          key={`${item.semester}-${item.code}`}
                          className={`rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
                            item.status === 'cleared'
                              ? 'border-emerald-500/25 bg-emerald-500/[0.05] text-zinc-600 dark:text-zinc-300'
                              : 'border-amber-500/30 bg-amber-500/[0.06] text-zinc-800 dark:text-zinc-100'
                          }`}
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span
                              className={`font-mono font-bold tabular-nums shrink-0 ${
                                item.status === 'cleared' ? 'line-through opacity-75' : ''
                              }`}
                            >
                              {item.code}
                              {item.tags.length > 0 ? `(${item.tags.join(',')})` : ''}
                            </span>
                            <span
                              className={`truncate ${
                                item.status === 'cleared' ? 'line-through opacity-75' : 'font-medium'
                              }`}
                            >
                              {lang === 'bn' && item.subjectNameBn
                                ? `${item.subjectName} (${item.subjectNameBn})`
                                : item.subjectName}
                            </span>
                          </div>
                          <span
                            className={`font-mono text-[11px] font-bold shrink-0 ${
                              item.status === 'cleared'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {item.status === 'cleared'
                              ? `Cleared${typeof item.clearedGpa === 'number' ? ` · ${item.clearedGpa.toFixed(2)}` : ''}`
                              : `Pending · ${item.semester}S`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Seamless 1-Tap Zero-Shame Bridge to Referred Rescue & Pass Engine */}
            {(activeCardData.status === 'REFERRED' ||
              (rollTimeline && rollTimeline.pendingReferred.length > 0)) &&
              onLaunchPassRescue && (
                <div
                  data-testid="referred-rescue-cta-card"
                  className="rounded-2xl border border-emerald-500/35 bg-emerald-50/90 dark:bg-emerald-950/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <HeartHandshake
                      className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-emerald-900 dark:text-emerald-200">
                        {lang === 'bn'
                          ? 'টেনশন নেই — স্মার্ট প্ল্যানে সহজেই পাস করবে'
                          : 'No stress — turn this around with a calm 25-min daily plan'}
                      </p>
                      <p className="text-[11px] sm:text-xs text-emerald-800/90 dark:text-emerald-300/85">
                        {lang === 'bn'
                          ? 'তোমার রেফার্ড কোডগুলো অটো-সিলেক্ট করে স্মার্ট রিভিশন কার্ড ও ৪০% পাস-মার্ক প্ল্যান খুলে যাবে।'
                          : 'Pre-loads your referred subjects into Smart Revision Cards, 40% pass-mark guide & 14-day checklist.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="launch-pass-rescue-btn"
                    onClick={() => {
                      const pendingCodes =
                        rollTimeline && rollTimeline.pendingReferred.length > 0
                          ? rollTimeline.pendingReferred.map((r) => r.raw)
                          : activeCardData.referredSubjects;
                      onLaunchPassRescue(pendingCodes);
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                  >
                    <span>
                      {lang === 'bn'
                        ? '১৪ দিনের পাস রেসকিউ প্ল্যান বানাও'
                        : 'Build 14-Day Pass Rescue Plan'}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              )}
          </div>
        ) : noSheetsUploaded ? (
          <div
            data-testid="bteb-sheet-not-uploaded"
            className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 space-y-4"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="font-display text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {lang === 'bn'
                    ? 'অফিশিয়াল BTEB PDF শিট এখনো আপলোড হয়নি'
                    : 'Official BTEB PDF sheet not uploaded yet'}
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'এই পরীক্ষার অফিশিয়াল শিট এখনো ইনডেক্স হয়নি। তুমি অফিশিয়াল bteb.gov.bd দেখতে পারো অথবা নিচ থেকে সাথে সাথে ম্যানুয়াল PNG রেজাল্ট কার্ড বানাতে পারো।'
                    : 'No matching official sheet has been indexed yet. Check bteb.gov.bd directly or create your shareable Result Card PNG manually right now.'}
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
        ) : rollNotFound ? (
          <div
            data-testid="bteb-roll-not-found"
            className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 space-y-3"
          >
            <h3 className="font-display text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {lang === 'bn'
                ? `রোল ${queriedRoll} প্রকাশিত শিটে পাওয়া যায়নি`
                : `Roll ${queriedRoll} not found in indexed sheets`}
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {lang === 'bn'
                ? 'রোল নম্বরটি সঠিক কিনা যাচাই করো অথবা ম্যানুয়াল কার্ড মোড ব্যবহার করে তোমার ৯:১৬ রেজাল্ট কার্ড বানাও।'
                : 'Double-check your 6-digit roll number, try toggling Auto-Find, or switch to Manual Result Card mode.'}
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
          <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 space-y-3.5">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {lang === 'bn'
                  ? 'মুহূর্তেই রেজাল্ট ও বিষয় কোডের নাম'
                  : 'Instant Search & Subject Code Decoder'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {lang === 'bn'
                ? 'বাম পাশে তোমার ৬-ডিজিট রোল লিখো বা "পেস্ট" বাটনে ট্যাপ করো। সব প্রকাশিত পর্বের রেজাল্ট, ইনস্টিটিউটের পাশের হার এবং রেফার্ড কোডের (যেমন 25911) পূর্ণ নাম একসাথে দেখাবে।'
                : 'Type your 6-digit roll on the left or tap Paste from Messenger/WhatsApp. Instantly checks every published semester sheet, shows your institute pass rate, and translates referred codes like 25911 into full subject names.'}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setManualMode(true)}
                className="min-h-[38px] px-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn' ? 'স্যাম্পল কার্ড দেখো' : 'Try Sample Card'}
                </span>
              </button>
              <a
                href={BTEB_OFFICIAL_RESULT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>bteb.gov.bd</span>
              </a>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
