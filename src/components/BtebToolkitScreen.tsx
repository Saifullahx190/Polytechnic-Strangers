import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Banknote,
  Bell,
  BookOpen,
  Building2,
  Calculator,
  CalendarClock,
  CheckCircle2,
  Download,
  FileSearch,
  GraduationCap,
  HeartHandshake,
  IdCard,
  ListChecks,
  Moon,
  Newspaper,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Wand2,
} from 'lucide-react';
import {
  DEFAULT_FLEX_CONFIG,
  FLEX_MOTTOS,
  PROBIDHAN_WEIGHTS,
  SEMESTER_NUMBERS,
  SEMESTER_ORDINALS_BN,
  SEMESTER_ORDINALS_EN,
  calculateBtebCgpa,
  calculateTargetCgpaPlan,
  validateFlexCodename,
  type PolyFlexCardConfig,
  type ProbidhanYear,
  type SemesterNumber,
} from '../shared/btebToolkit';
import {
  DEPARTMENTS,
  SHIFTS,
  type Department,
  type Shift,
} from '../shared/constants';
import {
  getDepartmentAccent,
  getShortDepartmentName,
} from '../shared/departmentTheme';
import { getUiStrings, type UiLanguage } from '../shared/i18n';
import { ANY_INSTITUTE } from '../shared/institutes';
import type { ThemeMode } from '../hooks/useTheme';
import { InstituteSelector } from './InstituteSelector';
import { BtebResultFinderTab } from './toolkit/BtebResultFinderTab';
import { BtebCalculatorsTab } from './toolkit/BtebCalculatorsTab';
import { BtebFunToolsTab } from './toolkit/BtebFunToolsTab';
import { BtebEducationalGuide } from './toolkit/BtebEducationalGuide';
import { ToolSeoGuideAccordion } from './toolkit/ToolSeoGuideAccordion';
import { CareerCompassCard } from './toolkit/CareerCompassCard';
import { AdSlot } from './AdSlot';
import { SponsorFooterStrip } from './SponsorFooterStrip';
import { localVault } from '../utils/localVault';
import {
  getSeoPathForToolkitTab,
  resolveSeoRouteMeta,
} from '../shared/seoRoutes';

const LazyBtebBooklistTab = lazy(() => import('./toolkit/BtebBooklistTab'));
const LazyBtebNoticesTab = lazy(() => import('./toolkit/BtebNoticesTab'));
const LazyBtebInstituteResultsTab = lazy(
  () => import('./toolkit/BtebInstituteResultsTab'),
);
const LazyBtebPointResultsTab = lazy(
  () => import('./toolkit/BtebPointResultsTab'),
);
const LazyBtebFormFillupFeeTab = lazy(
  () => import('./toolkit/BtebFormFillupFeeTab'),
);
const LazyBtebPassRescueTab = lazy(
  () => import('./toolkit/BtebPassRescueTab'),
);
const LazyBtebSubjectGpaTab = lazy(
  () => import('./toolkit/BtebSubjectGpaTab'),
);
const LazyBtebLatestResultsTab = lazy(
  () => import('./toolkit/BtebLatestResultsTab'),
);

export type ToolkitTab =
  | 'results'
  | 'latest-results'
  | 'point-results'
  | 'rescue'
  | 'institutes'
  | 'gpa'
  | 'cgpa'
  | 'booklist'
  | 'notices'
  | 'fee'
  | 'calculators'
  | 'flex'
  | 'fun';

interface BtebToolkitScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  lang: UiLanguage;
  onToggleLang: () => void;
  defaultInstitute: string;
  defaultDepartment: Department;
  defaultShift: Shift;
  initialTab?: ToolkitTab;
  initialInstituteQuery?: string;
  onBackToHome: () => void;
  onOpenGuidePath?: (path: string) => void;
  onFlexCardExported?: (institute?: string) => void;
  onStudyWithPeer?: (department: Department, topicHint?: string) => void;
}

const EMPTY_SEMESTERS: readonly string[] = ['', '', '', '', '', '', '', ''];
const SAMPLE_SEMESTERS: readonly string[] = [
  '3.45',
  '3.60',
  '3.72',
  '3.80',
  '3.85',
  '',
  '',
  '',
];

export function BtebToolkitScreen({
  theme,
  onToggleTheme,
  lang,
  onToggleLang,
  defaultInstitute,
  defaultDepartment,
  defaultShift,
  initialTab = 'cgpa',
  initialInstituteQuery,
  onBackToHome,
  onOpenGuidePath,
  onFlexCardExported,
  onStudyWithPeer,
}: BtebToolkitScreenProps) {
  const s = getUiStrings(lang);

  const [activeTab, setActiveTab] = useState<ToolkitTab>(initialTab);
  const [rescueInitialReferredCodes, setRescueInitialReferredCodes] = useState<
    string[]
  >([]);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [probidhan, setProbidhan] = useState<ProbidhanYear>('2022');
  const [semesterInputs, setSemesterInputs] = useState<string[]>([
    ...EMPTY_SEMESTERS,
  ]);
  const [targetInput, setTargetInput] = useState<string>('3.75');

  // Optional campus metadata for CGPA PNG export
  const [cardInstitute, setCardInstitute] = useState<string>(defaultInstitute);
  const [cardDepartment, setCardDepartment] =
    useState<Department>(defaultDepartment);

  // Polytechnic Identity Flex Card config
  const [flexConfig, setFlexConfig] = useState<PolyFlexCardConfig>(() => ({
    ...DEFAULT_FLEX_CONFIG,
    institute: defaultInstitute || ANY_INSTITUTE,
    department:
      defaultDepartment && defaultDepartment !== 'Any Department'
        ? defaultDepartment
        : 'CST / Computer',
    shift: defaultShift && defaultShift !== 'Any' ? defaultShift : '1st Shift',
  }));

  const [exporting, setExporting] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);
  const [vaultHydrated, setVaultHydrated] = useState(false);

  // Hydrate saved BTEB CGPA draft asynchronously from IndexedDB vault (non-blocking)
  useEffect(() => {
    let mounted = true;
    void localVault.loadToolkitHistory().then((history) => {
      if (!mounted) return;
      if (history.updatedAt > 0) {
        setProbidhan(history.probidhan);
        if (history.semesterInputs.some((v) => v.length > 0)) {
          setSemesterInputs(history.semesterInputs);
        }
        if (history.targetCgpa) {
          setTargetInput(history.targetCgpa);
        }
      }
      setVaultHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Debounced async persistence of CGPA inputs into IndexedDB vault
  useEffect(() => {
    if (!vaultHydrated) return;
    const timer = window.setTimeout(() => {
      void localVault.saveToolkitCgpaDraft({
        probidhan,
        semesterInputs,
        targetCgpa: targetInput,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [vaultHydrated, probidhan, semesterInputs, targetInput]);

  useEffect(() => {
    if (!exportFeedback) return;
    const timer = window.setTimeout(() => setExportFeedback(null), 3200);
    return () => window.clearTimeout(timer);
  }, [exportFeedback]);

  // Dynamic dedicated-route SEO metadata, canonical URL & JSON-LD structured data
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const prevTitle = document.title;
    const descMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    );
    const ogTitleMeta = document.querySelector<HTMLMetaElement>(
      'meta[property="og:title"]',
    );
    const ogDescMeta = document.querySelector<HTMLMetaElement>(
      'meta[property="og:description"]',
    );
    const canonicalLink = document.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    const prevDesc = descMeta?.getAttribute('content') ?? null;
    const prevOgTitle = ogTitleMeta?.getAttribute('content') ?? null;
    const prevOgDesc = ogDescMeta?.getAttribute('content') ?? null;
    const prevCanonical = canonicalLink?.getAttribute('href') ?? null;

    const seoPath = getSeoPathForToolkitTab(activeTab);
    const resolved = resolveSeoRouteMeta(seoPath);

    document.title = resolved.route.title;
    descMeta?.setAttribute('content', resolved.route.description);
    ogTitleMeta?.setAttribute('content', resolved.route.ogTitle);
    ogDescMeta?.setAttribute('content', resolved.route.ogDescription);
    canonicalLink?.setAttribute('href', resolved.canonicalUrl);

    const scriptId = 'toolkit-superhub-jsonld';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(resolved.jsonLdObject);

    return () => {
      document.title = prevTitle;
      if (descMeta && prevDesc !== null) descMeta.setAttribute('content', prevDesc);
      if (ogTitleMeta && prevOgTitle !== null)
        ogTitleMeta.setAttribute('content', prevOgTitle);
      if (ogDescMeta && prevOgDesc !== null)
        ogDescMeta.setAttribute('content', prevOgDesc);
      if (canonicalLink && prevCanonical !== null)
        canonicalLink.setAttribute('href', prevCanonical);
      document.getElementById(scriptId)?.remove();
    };
  }, [activeTab]);

  const handleSelectTab = (nextTab: ToolkitTab) => {
    setActiveTab(nextTab);
    if (typeof window !== 'undefined') {
      const targetPath = getSeoPathForToolkitTab(nextTab);
      if (window.location.pathname !== targetPath) {
        try {
          window.history.replaceState(null, '', targetPath);
        } catch {
          // Ignore restricted history API contexts
        }
      }
    }
  };

  const cgpaSummary = useMemo(
    () => calculateBtebCgpa(probidhan, semesterInputs),
    [probidhan, semesterInputs],
  );

  const targetPlan = useMemo(
    () => calculateTargetCgpaPlan(cgpaSummary, targetInput),
    [cgpaSummary, targetInput],
  );

  const codenameCheck = useMemo(
    () => validateFlexCodename(flexConfig.codename),
    [flexConfig.codename],
  );

  const activeMotto = useMemo(
    () =>
      FLEX_MOTTOS.find((m) => m.id === flexConfig.mottoId) ?? FLEX_MOTTOS[0],
    [flexConfig.mottoId],
  );

  const flexAccent = getDepartmentAccent(flexConfig.department);
  const cgpaAccent = getDepartmentAccent(cardDepartment);
  const weights = PROBIDHAN_WEIGHTS[probidhan];

  const handleSemesterChange = (idx: number, raw: string) => {
    // Allow digits, Bengali digits, and one decimal point; cap length cleanly
    const nextVal = raw.slice(0, 6);
    setSemesterInputs((prev) => {
      const next = [...prev];
      next[idx] = nextVal;
      return next;
    });
  };

  const handleExportCgpa = async (preferShare: boolean) => {
    if (cgpaSummary.completedCount === 0 || cgpaSummary.invalidCount > 0) return;
    setExporting(true);
    try {
      const { exportBtebCgpaCardPng } = await import('../utils/btebCardExport');
      const result = await exportBtebCgpaCardPng({
        summary: cgpaSummary,
        institute: cardInstitute,
        department: cardDepartment,
        lang,
        preferShare,
      });
      if (result === 'shared') {
        setExportFeedback(s.toolkitCardSharedNotice);
        onFlexCardExported?.(cardInstitute);
      } else if (result === 'downloaded') {
        setExportFeedback(s.toolkitCardSavedNotice);
        onFlexCardExported?.(cardInstitute);
      }
    } finally {
      setExporting(false);
    }
  };

  const handleExportFlex = async (preferShare: boolean) => {
    if (!codenameCheck.ok) return;
    setExporting(true);
    try {
      const { exportPolyFlexCardPng } = await import('../utils/btebCardExport');
      const result = await exportPolyFlexCardPng({
        config: flexConfig,
        cleanedCodename: codenameCheck.cleaned,
        lang,
        preferShare,
      });
      if (result === 'shared') {
        setExportFeedback(s.toolkitCardSharedNotice);
        onFlexCardExported?.(flexConfig.institute);
      } else if (result === 'downloaded') {
        setExportFeedback(s.toolkitCardSavedNotice);
        onFlexCardExported?.(flexConfig.institute);
      }
    } finally {
      setExporting(false);
    }
  };

  const canShareFiles =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  // Deterministic preview barcode bars for Flex Card
  const previewBarcode = useMemo(() => {
    const seedStr = `${flexConfig.codename}-${flexConfig.semester}-${activeMotto.badgeCode}`;
    let seed = 7;
    for (let i = 0; i < seedStr.length; i += 1) {
      seed = (seed * 31 + seedStr.charCodeAt(i)) % 100000;
    }
    return Array.from({ length: 28 }, (_, idx) => ({
      width: (seed + idx * 17) % 3 === 0 ? 4 : 2,
      accent: idx % 5 === 0,
    }));
  }, [flexConfig.codename, flexConfig.semester, activeMotto.badgeCode]);

  const flexDeptShort =
    flexConfig.department === 'Any Department'
      ? lang === 'bn'
        ? 'ডিপ্লোমা'
        : 'Diploma'
      : getShortDepartmentName(flexConfig.department);

  const flexShiftText =
    flexConfig.shift === 'Any'
      ? lang === 'bn'
        ? 'যেকোনো'
        : 'All Shifts'
      : lang === 'bn'
        ? flexConfig.shift === '1st Shift'
          ? '১ম শিফট'
          : '২য় শিফট'
        : flexConfig.shift;

  const flexSemText =
    lang === 'bn'
      ? `${SEMESTER_ORDINALS_BN[flexConfig.semester - 1]} সেমিস্টার`
      : `${SEMESTER_ORDINALS_EN[flexConfig.semester - 1]} Sem`;

  const flexInstituteText =
    flexConfig.institute === ANY_INSTITUTE
      ? lang === 'bn'
        ? 'বাংলাদেশ পলিটেকনিক নেটওয়ার্ক'
        : 'Bangladesh Polytechnic Network'
      : flexConfig.institute;

  return (
    <div
      data-testid="bteb-toolkit-screen"
      className="min-h-dvh flex flex-col bg-stone-50 dark:bg-[#0b0e14] text-zinc-900 dark:text-zinc-100 blueprint-grid-bg transition-colors"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/90 dark:bg-[#12161f]/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackToHome}
              data-testid="toolkit-back-btn"
              aria-label={s.toolkitBackToChat}
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] px-2 sm:px-3 rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-white/90 dark:bg-zinc-900/90 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-teal-500/60 inline-flex items-center justify-center gap-1.5 shrink-0 transition-transform active:scale-[0.97] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline whitespace-nowrap">
                {s.home}
              </span>
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-teal-700 dark:bg-teal-600 text-white flex items-center justify-center shrink-0">
                <GraduationCap className="w-4 h-4" aria-hidden="true" />
              </div>
              <span className="font-display font-bold text-sm sm:text-base tracking-tight truncate">
                {s.toolkitTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              data-testid="toolkit-lang-toggle"
              aria-label={
                lang === 'en' ? 'Switch UI to Bangla' : 'Switch UI to English'
              }
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[40px] px-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-white/90 dark:bg-zinc-900/90 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-teal-500/60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'en' ? 'বাং' : 'EN'}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              data-testid="toolkit-theme-toggle"
              aria-label={
                theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-xl text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-5 h-5" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-5">
        {/* Intro + Mode Tab Bar */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {s.toolkitOfflineNote}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
                {s.toolkitTitle}
              </h1>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
                {s.toolkitSubtitle}
              </p>
            </div>
            {onOpenGuidePath && (
              <button
                type="button"
                data-testid="toolkit-open-guides-btn"
                onClick={() => onOpenGuidePath('/guides')}
                className="self-start sm:self-end min-h-[40px] px-3.5 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-white dark:bg-[#12161f] hover:border-emerald-500/45 text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{lang === 'bn' ? 'বিটিইবি গাইডস' : 'BTEB Guides'}</span>
              </button>
            )}
          </div>

          {/* 9-Tab Studio Segmented Strip (scroll-clean no-scrollbar on mobile) */}
          <div
            role="tablist"
            aria-label={s.toolkitTitle}
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 rounded-2xl bg-stone-200/70 dark:bg-[#12161f] border border-zinc-200/80 dark:border-white/[0.08]"
          >
            {(
              [
                {
                  id: 'results' as const,
                  testId: 'toolkit-tab-results',
                  icon: FileSearch,
                  label: lang === 'bn' ? 'বিটিইবি রেজাল্ট' : 'BTEB Result',
                },
                {
                  id: 'latest-results' as const,
                  testId: 'toolkit-tab-latest-results',
                  icon: Newspaper,
                  label: lang === 'bn' ? 'সর্বশেষ রেজাল্ট' : 'Latest Results',
                },
                {
                  id: 'point-results' as const,
                  testId: 'toolkit-tab-point-results',
                  icon: Award,
                  label: lang === 'bn' ? 'পয়েন্ট রেজাল্ট' : 'Point Results',
                },
                {
                  id: 'rescue' as const,
                  testId: 'toolkit-tab-rescue',
                  icon: HeartHandshake,
                  label: lang === 'bn' ? 'পাস রেসকিউ' : 'Pass Rescue',
                },
                {
                  id: 'institutes' as const,
                  testId: 'toolkit-tab-institutes',
                  icon: Building2,
                  label: lang === 'bn' ? 'ইনস্টিটিউট রেজাল্ট' : 'Institute Results',
                },
                {
                  id: 'gpa' as const,
                  testId: 'toolkit-tab-gpa',
                  icon: ListChecks,
                  label: lang === 'bn' ? 'জিপিএ (৪.০০)' : 'GPA Calc',
                },
                {
                  id: 'cgpa' as const,
                  testId: 'toolkit-tab-cgpa',
                  icon: Calculator,
                  label: s.toolkitTabCgpa,
                },
                {
                  id: 'booklist' as const,
                  testId: 'toolkit-tab-booklist',
                  icon: BookOpen,
                  label: lang === 'bn' ? 'বুকলিস্ট ও কোড' : 'Booklist & Codes',
                },
                {
                  id: 'notices' as const,
                  testId: 'toolkit-tab-notices',
                  icon: Bell,
                  label: lang === 'bn' ? 'রুটিন ও নোটিশ' : 'Routine & Notices',
                },
                {
                  id: 'fee' as const,
                  testId: 'toolkit-tab-fee',
                  icon: Banknote,
                  label: lang === 'bn' ? 'ফর্ম ফিলাপ ফি' : 'Form Fill-up Fee',
                },
                {
                  id: 'calculators' as const,
                  testId: 'toolkit-tab-calculators',
                  icon: CalendarClock,
                  label: lang === 'bn' ? '৭৫% ও বয়স' : '75% & Age',
                },
                {
                  id: 'flex' as const,
                  testId: 'toolkit-tab-flex',
                  icon: IdCard,
                  label: s.toolkitTabFlex,
                },
                {
                  id: 'fun' as const,
                  testId: 'toolkit-tab-fun',
                  icon: Wand2,
                  label: lang === 'bn' ? 'ভাইব ও এক্সকিউজ' : 'Vibe & Excuse',
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={tab.testId}
                  onClick={() => handleSelectTab(tab.id)}
                  className={`min-h-[44px] sm:min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-100 cursor-pointer ${
                    selected
                      ? 'bg-white dark:bg-[#191e2a] text-emerald-700 dark:text-emerald-400 border border-zinc-200/90 dark:border-emerald-500/30 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Export confirmation toast */}
        {exportFeedback && (
          <div
            role="status"
            data-testid="toolkit-export-toast"
            className="rounded-xl border border-emerald-300/80 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-emerald-900 dark:text-emerald-200 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{exportFeedback}</span>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 0: ROLL-BASED BTEB RESULT FINDER                             */}
        {/* ================================================================ */}
        {activeTab === 'results' && (
          <BtebResultFinderTab
            lang={lang}
            defaultInstitute={defaultInstitute}
            onCardExported={(msg) => setExportFeedback(msg)}
            onLaunchPassRescue={(referredCodes) => {
              setRescueInitialReferredCodes(referredCodes);
              handleSelectTab('rescue');
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
          />
        )}

        {/* ================================================================ */}
        {/* TAB 0-LATEST: LAZY LATEST PUBLISHED BTEB RESULTS FEED            */}
        {/* ================================================================ */}
        {activeTab === 'latest-results' && (
          <Suspense
            fallback={
              <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-8 text-center text-xs text-zinc-500">
                {lang === 'bn'
                  ? 'সর্বশেষ প্রকাশিত বিটিইবি রেজাল্ট ফিড লোড হচ্ছে…'
                  : 'Loading Latest Published BTEB Results Feed…'}
              </div>
            }
          >
            <LazyBtebLatestResultsTab
              lang={lang}
              onJumpToCheckRoll={() => handleSelectTab('results')}
              onJumpToInstituteStats={() => handleSelectTab('institutes')}
              onJumpToPointResults={() => handleSelectTab('point-results')}
            />
          </Suspense>
        )}

        {/* ================================================================ */}
        {/* TAB 0A: LAZY POINT RESULTS / GPA MERIT DISTRIBUTION EXPLORER     */}
        {/* ================================================================ */}
        {activeTab === 'point-results' && (
          <Suspense
            fallback={
              <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-8 text-center text-xs text-zinc-500">
                {lang === 'bn'
                  ? 'জিপিএ পয়েন্ট ও মেরিট ডিস্ট্রিবিউশন লোড হচ্ছে…'
                  : 'Loading GPA Point & Merit Distribution…'}
              </div>
            }
          >
            <LazyBtebPointResultsTab lang={lang} />
          </Suspense>
        )}

        {/* ================================================================ */}
        {/* TAB 0B: LAZY REFERRED RESCUE & PASS ENGINE (SM-2 + 40% PLANNER)  */}
        {/* ================================================================ */}
        {activeTab === 'rescue' && (
          <Suspense
            fallback={
              <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-8 text-center text-xs text-zinc-500">
                {lang === 'bn'
                  ? 'রেফার্ড রেসকিউ ও SM-2 ফ্ল্যাশকার্ড লোড হচ্ছে…'
                  : 'Loading Pass Rescue & SM-2 Flashcards…'}
              </div>
            }
          >
            <LazyBtebPassRescueTab
              lang={lang}
              initialReferredCodes={rescueInitialReferredCodes}
              onConsumeInitialReferredCodes={() =>
                setRescueInitialReferredCodes([])
              }
              onStudyWithPeer={onStudyWithPeer}
            />
          </Suspense>
        )}

        {/* ================================================================ */}
        {/* TAB 0C: LAZY SUBJECT-WISE BTEB SEMESTER GPA CALCULATOR (4.00)    */}
        {/* ================================================================ */}
        {activeTab === 'gpa' && (
          <Suspense
            fallback={
              <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-8 text-center text-xs text-zinc-500">
                {lang === 'bn'
                  ? 'বিষয়ভিত্তিক সেমিস্টার জিপিএ ক্যালকুলেটর লোড হচ্ছে…'
                  : 'Loading Subject-Wise Semester GPA Calculator…'}
              </div>
            }
          >
            <LazyBtebSubjectGpaTab
              lang={lang}
              onSendToCgpa={(sem, gpa) => {
                setSemesterInputs((prev) => {
                  const next = [...prev];
                  next[sem - 1] = gpa.toFixed(2);
                  return next;
                });
                handleSelectTab('cgpa');
                setExportFeedback(
                  lang === 'bn'
                    ? `${SEMESTER_ORDINALS_BN[sem - 1]} সেমিস্টার জিপিএ (${gpa.toFixed(2)}) সিজিপিএ ক্যালকুলেটরে যুক্ত হয়েছে।`
                    : `${SEMESTER_ORDINALS_EN[sem - 1]} Semester GPA (${gpa.toFixed(2)}) sent to CGPA Calculator.`,
                );
                if (typeof window !== 'undefined') {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              onCardExported={(msg) => setExportFeedback(msg)}
            />
          </Suspense>
        )}

        {/* ================================================================ */}
        {/* TAB 1: OFFICIAL BTEB CGPA CALCULATOR, TARGET SIMULATOR & COMPASS */}
        {/* ================================================================ */}
        {activeTab === 'cgpa' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left 7 cols: Probidhan selector + 8 Semester Inputs & Visual Breakdown */}
            <section className="lg:col-span-7 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/90 p-4 sm:p-5 space-y-4">
              {/* Probidhan Switch + Demo/Reset */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div
                  role="group"
                  aria-label="BTEB Probidhan"
                  className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex-1 sm:flex-initial min-w-[230px]"
                >
                  <button
                    type="button"
                    aria-pressed={probidhan === '2022'}
                    data-testid="probidhan-2022-btn"
                    onClick={() => setProbidhan('2022')}
                    className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      probidhan === '2022'
                        ? 'bg-teal-700 dark:bg-teal-600 text-white shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    {s.toolkitProbidhan2022}
                  </button>
                  <button
                    type="button"
                    aria-pressed={probidhan === '2016'}
                    data-testid="probidhan-2016-btn"
                    onClick={() => setProbidhan('2016')}
                    className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      probidhan === '2016'
                        ? 'bg-teal-700 dark:bg-teal-600 text-white shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    {s.toolkitProbidhan2016}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="cgpa-demo-fill-btn"
                    onClick={() => setSemesterInputs([...SAMPLE_SEMESTERS])}
                    className="min-h-[44px] sm:min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:border-teal-500/60 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    <span>{s.toolkitLoadSample}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="cgpa-clear-btn"
                    onClick={() => setSemesterInputs([...EMPTY_SEMESTERS])}
                    className="min-h-[44px] sm:min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{s.toolkitClearAll}</span>
                  </button>
                </div>
              </div>

              {/* Official weightage summary line (clean unboxed metadata) */}
              <p
                data-testid="probidhan-weights-line"
                className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums"
              >
                BTEB {probidhan} {s.toolkitWeightLabel}:{' '}
                {weights.map((w) => `${w}%`).join(' · ')} = 100%
              </p>

              {/* 8 Semester Rows */}
              <div className="space-y-2.5">
                {cgpaSummary.rows.map((row, idx) => {
                  const semName =
                    lang === 'bn'
                      ? `${SEMESTER_ORDINALS_BN[idx]} ${s.toolkitSemesterLabel}`
                      : `${SEMESTER_ORDINALS_EN[idx]} ${s.toolkitSemesterLabel}`;
                  const isInvalid = row.status === 'invalid';

                  return (
                    <div
                      key={row.semester}
                      className={`rounded-xl border p-3 transition-colors ${
                        isInvalid
                          ? 'border-rose-400/80 dark:border-rose-700 bg-rose-50/50 dark:bg-rose-950/20'
                          : 'border-zinc-200/80 dark:border-zinc-800 bg-stone-50/75 dark:bg-zinc-950/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <label
                              htmlFor={`bteb-sem-${row.semester}`}
                              className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate"
                            >
                              {semName}
                            </label>
                            <span className="font-mono text-xs text-teal-700 dark:text-teal-400 font-semibold tabular-nums shrink-0">
                              {row.weightPct}%
                            </span>
                          </div>
                          <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                            {row.gpa !== null
                              ? `+${row.contribution.toFixed(3)} / ${row.maxContribution.toFixed(2)}`
                              : `Max +${row.maxContribution.toFixed(2)}`}
                          </p>
                        </div>

                        <div className="w-28 sm:w-32 shrink-0">
                          <input
                            id={`bteb-sem-${row.semester}`}
                            data-testid={`cgpa-sem-input-${row.semester}`}
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            value={row.rawInput}
                            onChange={(e) =>
                              handleSemesterChange(idx, e.target.value)
                            }
                            placeholder={s.toolkitGpaPlaceholder}
                            aria-invalid={isInvalid}
                            className={`w-full min-h-[44px] rounded-xl border px-3 text-right font-mono text-sm font-semibold tabular-nums bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-2 ${
                              isInvalid
                                ? 'border-rose-500 focus:ring-rose-500/30'
                                : 'border-zinc-200 dark:border-zinc-800 focus:border-teal-600 focus:ring-teal-600/20'
                            }`}
                          />
                        </div>
                      </div>

                      {/* Semester visual progress bar */}
                      <div className="mt-2.5 h-1.5 w-full rounded-full bg-zinc-200/80 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${
                            isInvalid
                              ? 'bg-rose-500'
                              : row.gpa !== null && row.gpa >= 3.5
                                ? 'bg-teal-600 dark:bg-teal-400'
                                : row.gpa !== null && row.gpa >= 2.75
                                  ? 'bg-amber-500 dark:bg-amber-400'
                                  : row.gpa !== null
                                    ? 'bg-rose-500 dark:bg-rose-400'
                                    : 'bg-transparent'
                          }`}
                          style={{ width: `${row.fillPct}%` }}
                        />
                      </div>

                      {isInvalid && (
                        <p
                          role="alert"
                          className="mt-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-400"
                        >
                          {s.toolkitInvalidGpa}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Right 5 cols: Live CGPA Summary + Target Planner + 4:5 PNG Export */}
            <aside className="lg:col-span-5 space-y-4">
              {/* Live Weighted CGPA Score Card */}
              <div
                data-testid="cgpa-result-card"
                className="rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                      {cgpaSummary.completedCount === 8
                        ? s.toolkitFinalCgpa
                        : s.toolkitCumulativeCgpa}
                    </p>
                    <p
                      data-testid="cgpa-live-value"
                      className="mt-1 font-mono text-4xl sm:text-5xl font-extrabold tracking-tight tabular-nums text-zinc-900 dark:text-white"
                    >
                      {cgpaSummary.currentCgpa !== null
                        ? cgpaSummary.currentCgpa.toFixed(2)
                        : '0.00'}
                    </p>
                  </div>

                  {/* Official BTEB Letter Grade Box */}
                  <div className="rounded-xl border border-teal-500/35 bg-teal-50/80 dark:bg-teal-950/50 px-3.5 py-2.5 text-center shrink-0 min-w-[82px]">
                    <p className="text-[10px] font-mono font-semibold text-teal-700 dark:text-teal-400">
                      {s.toolkitBtebGrade}
                    </p>
                    <p
                      data-testid="cgpa-grade-letter"
                      className="font-display text-2xl font-extrabold text-teal-800 dark:text-teal-200 leading-tight mt-0.5"
                    >
                      {cgpaSummary.grade.letter}
                    </p>
                  </div>
                </div>

                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300 flex items-center gap-1.5">
                  <Award
                    className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {lang === 'bn'
                      ? cgpaSummary.grade.remarkBn
                      : cgpaSummary.grade.remarkEn}
                  </span>
                </p>

                {/* Dual Metrics: Earned 8-Sem Total & Completed Weight */}
                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-zinc-200/80 dark:border-zinc-800">
                  <div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {s.toolkitEarnedTotal}
                    </p>
                    <p
                      data-testid="cgpa-projected-total"
                      className="font-mono text-base font-bold tabular-nums text-zinc-900 dark:text-zinc-100 mt-0.5"
                    >
                      {cgpaSummary.projectedTotal.toFixed(2)} / 4.00
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {s.toolkitCompletedWeight}
                    </p>
                    <p
                      data-testid="cgpa-completed-weight"
                      className="font-mono text-base font-bold tabular-nums text-zinc-900 dark:text-zinc-100 mt-0.5"
                    >
                      {cgpaSummary.completedWeightPct}% ({cgpaSummary.completedCount}
                      /8)
                    </p>
                  </div>
                </div>
              </div>

              {/* Target CGPA Planner */}
              <div
                data-testid="target-planner-card"
                className="rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 p-4 sm:p-5 space-y-3.5"
              >
                <div className="flex items-center gap-2">
                  <Target
                    className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0"
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-sm sm:text-base font-bold">
                    {s.toolkitTargetTitle}
                  </h2>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {s.toolkitTargetSub}
                </p>

                <div className="flex items-center gap-2">
                  <label htmlFor="target-cgpa-input" className="sr-only">
                    {s.toolkitTargetLabel}
                  </label>
                  <input
                    id="target-cgpa-input"
                    data-testid="target-cgpa-input"
                    type="text"
                    inputMode="decimal"
                    value={targetInput}
                    onChange={(e) => setTargetInput(e.target.value.slice(0, 5))}
                    placeholder="3.75"
                    className="w-28 min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 px-3 text-right font-mono text-sm font-bold tabular-nums text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-teal-600"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {['3.50', '3.75', '3.85'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setTargetInput(preset)}
                        className={`min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border font-mono text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                          targetInput === preset
                            ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200'
                            : 'border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 hover:border-zinc-400'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Target Calculation Output */}
                <div
                  data-testid="target-planner-result"
                  className={`rounded-xl border p-3 text-xs sm:text-sm ${
                    targetPlan.status === 'achievable' &&
                    targetPlan.difficulty === 'stretch'
                      ? 'border-amber-300/80 dark:border-amber-700/80 bg-amber-50/75 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                      : targetPlan.status === 'achievable' ||
                          targetPlan.status === 'already_achieved'
                        ? 'border-emerald-300/80 dark:border-emerald-800 bg-emerald-50/75 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200'
                        : targetPlan.status === 'impossible' ||
                            targetPlan.status === 'invalid_target'
                          ? 'border-rose-300/80 dark:border-rose-800 bg-rose-50/75 dark:bg-rose-950/35 text-rose-900 dark:text-rose-200'
                          : 'border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {targetPlan.status === 'achievable' &&
                    targetPlan.requiredAvgGpa !== null && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs opacity-90">
                            {s.toolkitTargetAchievable} (
                            {targetPlan.remainingWeightPct}%):
                          </p>
                          <span
                            data-testid="target-difficulty-badge"
                            className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase shrink-0 ${
                              targetPlan.difficulty === 'stretch'
                                ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                : 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                            }`}
                          >
                            {targetPlan.difficulty === 'stretch'
                              ? lang === 'bn'
                                ? 'চ্যালেঞ্জিং (Stretch)'
                                : 'Stretch'
                              : lang === 'bn'
                                ? 'অর্জনযোগ্য'
                                : 'Achievable'}
                          </span>
                        </div>
                        <p
                          data-testid="target-required-gpa"
                          className="font-mono text-2xl font-extrabold tabular-nums"
                        >
                          {targetPlan.requiredAvgGpa.toFixed(2)} GPA
                        </p>
                        <p className="text-[11px] font-mono opacity-80 tabular-nums">
                          {s.toolkitMaxPossible}:{' '}
                          {targetPlan.maxPossibleFinalCgpa.toFixed(2)}
                        </p>
                      </div>
                    )}

                  {targetPlan.status === 'impossible' &&
                    targetPlan.requiredAvgGpa !== null && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold flex items-center gap-1.5">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>{s.toolkitTargetImpossible}</span>
                          </p>
                          <span
                            data-testid="target-difficulty-badge"
                            className="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase bg-rose-500/20 text-rose-800 dark:text-rose-200 shrink-0"
                          >
                            Exceeds 4.00
                          </span>
                        </div>
                        <p className="text-xs font-mono tabular-nums">
                          Needed: {targetPlan.requiredAvgGpa.toFixed(2)} ·{' '}
                          {s.toolkitMaxPossible}:{' '}
                          {targetPlan.maxPossibleFinalCgpa.toFixed(2)}
                        </p>
                      </div>
                    )}

                  {targetPlan.status === 'already_achieved' && (
                    <p className="font-medium flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>{s.toolkitTargetSecured}</span>
                    </p>
                  )}

                  {targetPlan.status === 'all_completed' && (
                    <p className="font-medium">{s.toolkitTargetCompleted}</p>
                  )}

                  {targetPlan.status === 'empty' && (
                    <p>{s.toolkitTargetEmpty}</p>
                  )}

                  {targetPlan.status === 'invalid_target' && (
                    <p className="font-medium">{s.toolkitTargetInvalid}</p>
                  )}
                </div>
              </div>

              {/* 1-Tap 4:5 BTEB CGPA Card PNG Export */}
              <div className="rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 p-4 sm:p-5 space-y-3.5">
                <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  {s.toolkitCardOptionalMeta}
                </p>

                <InstituteSelector
                  value={cardInstitute}
                  onChange={setCardInstitute}
                  lang={lang}
                  triggerTestId="cgpa-institute-selector"
                />

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    {s.department} {s.optional}
                  </span>
                  <select
                    aria-label="CGPA Card Department"
                    value={cardDepartment}
                    onChange={(e) =>
                      setCardDepartment(e.target.value as Department)
                    }
                    className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 px-3 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-teal-600"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    data-testid="export-cgpa-png-btn"
                    disabled={
                      exporting ||
                      cgpaSummary.completedCount === 0 ||
                      cgpaSummary.invalidCount > 0
                    }
                    onClick={() => void handleExportCgpa(false)}
                    className={`flex-1 min-h-[46px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.99] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${cgpaAccent.solidBg} ${cgpaAccent.solidBgHover} text-white`}
                  >
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{s.toolkitExportCgpaBtn}</span>
                  </button>

                  {canShareFiles && (
                    <button
                      type="button"
                      disabled={
                        exporting ||
                        cgpaSummary.completedCount === 0 ||
                        cgpaSummary.invalidCount > 0
                      }
                      onClick={() => void handleExportCgpa(true)}
                      className="min-h-[46px] px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{s.toolkitShareBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            </aside>
            </div>

            {/* Offline DUET / Govt Job / Tech Career Readiness Compass */}
            <CareerCompassCard
              lang={lang}
              defaultDepartment={cardDepartment}
              onCardExported={(msg) => setExportFeedback(msg)}
            />
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 1B: LAZY BTEB PROBIDHAN 2022 BOOKLIST & SUBJECT DIRECTORY    */}
        {/* ================================================================ */}
        {activeTab === 'booklist' && (
          <Suspense
            fallback={
              <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-8 text-center text-xs text-zinc-500">
                {lang === 'bn'
                  ? 'প্রবিধান ২০২২ বুকলিস্ট লোড হচ্ছে…'
                  : 'Loading Probidhan 2022 Booklist…'}
              </div>
            }
          >
            <LazyBtebBooklistTab lang={lang} />
          </Suspense>
        )}

        {/* ================================================================ */}
        {/* TAB 1C: LAZY BTEB EXAM ROUTINE & OFFICIAL NOTICE BOARD           */}
        {/* ================================================================ */}
        {activeTab === 'notices' && (
          <Suspense
            fallback={
              <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-8 text-center text-xs text-zinc-500">
                {lang === 'bn'
                  ? 'পরীক্ষার রুটিন ও নোটিশ লোড হচ্ছে…'
                  : 'Loading BTEB Exam Routines & Notices…'}
              </div>
            }
          >
            <LazyBtebNoticesTab lang={lang} />
          </Suspense>
        )}

        {/* ================================================================ */}
        {/* TAB: INSTITUTE-WISE RESULT BROWSER & NATIONAL SHEET ANALYTICS    */}
        {/* ================================================================ */}
        {activeTab === 'institutes' && (
          <Suspense
            fallback={
              <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-8 text-center text-xs text-zinc-500">
                {lang === 'bn'
                  ? 'ইনস্টিটিউট অ্যানালিটিক্স লোড হচ্ছে…'
                  : 'Loading Institute Results & National Analytics…'}
              </div>
            }
          >
            <LazyBtebInstituteResultsTab
              lang={lang}
              initialInstituteQuery={initialInstituteQuery}
            />
          </Suspense>
        )}

        {/* ================================================================ */}
        {/* TAB: BTEB FORM FILL-UP FEE ESTIMATOR                             */}
        {/* ================================================================ */}
        {activeTab === 'fee' && (
          <Suspense
            fallback={
              <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-8 text-center text-xs text-zinc-500">
                {lang === 'bn'
                  ? 'ফর্ম ফিলাপ ফি ক্যালকুলেটর লোড হচ্ছে…'
                  : 'Loading Form Fill-up Fee Estimator…'}
              </div>
            }
          >
            <LazyBtebFormFillupFeeTab lang={lang} />
          </Suspense>
        )}

        {/* ================================================================ */}
        {/* TAB 2: VIRAL "POLYTECHNIC IDENTITY FLEX CARD" (9:16 STORY PNG)   */}
        {/* ================================================================ */}
        {activeTab === 'flex' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left 6 cols: Card Customizer */}
            <section className="lg:col-span-6 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 p-4 sm:p-5 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-base sm:text-lg font-bold">
                  {s.toolkitFlexTitle}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {s.toolkitFlexSub}
                </p>
              </div>

              {/* Anonymous Codename Input (Safety Filtered) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="flex-codename-input"
                  className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                >
                  {s.toolkitFlexCodenameLabel}
                </label>
                <input
                  id="flex-codename-input"
                  data-testid="flex-codename-input"
                  type="text"
                  maxLength={26}
                  value={flexConfig.codename}
                  onChange={(e) =>
                    setFlexConfig((prev) => ({
                      ...prev,
                      codename: e.target.value,
                    }))
                  }
                  placeholder="Engineer #404"
                  aria-invalid={!codenameCheck.ok}
                  className={`w-full min-h-[44px] rounded-xl border px-3.5 text-sm font-semibold bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 ${
                    !codenameCheck.ok
                      ? 'border-rose-500 focus:ring-rose-500/25'
                      : 'border-zinc-200 dark:border-zinc-800 focus:border-teal-600 focus:ring-teal-600/20'
                  }`}
                />
                {!codenameCheck.ok ? (
                  <p
                    role="alert"
                    data-testid="flex-codename-error"
                    className="text-xs font-medium text-rose-600 dark:text-rose-400"
                  >
                    {lang === 'bn'
                      ? codenameCheck.errorBn
                      : codenameCheck.errorEn}
                  </p>
                ) : (
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                    <span>{s.toolkitFlexCodenameHint}</span>
                  </p>
                )}
              </div>

              {/* Institute Selector (120+ Govt & Private Polytechnics + Custom) */}
              <InstituteSelector
                value={flexConfig.institute}
                onChange={(institute) =>
                  setFlexConfig((prev) => ({ ...prev, institute }))
                }
                lang={lang}
                triggerTestId="flex-institute-selector"
              />

              {/* Department + Shift */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {s.department}
                  </span>
                  <select
                    aria-label="Flex Card Department"
                    data-testid="flex-department-select"
                    value={flexConfig.department}
                    onChange={(e) =>
                      setFlexConfig((prev) => ({
                        ...prev,
                        department: e.target.value as Department,
                      }))
                    }
                    className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 px-3 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-teal-600"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </label>

                <fieldset className="space-y-1">
                  <legend className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {s.shift}
                  </legend>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SHIFTS.filter((sh) => sh !== 'Any').map((shiftVal) => {
                      const active = flexConfig.shift === shiftVal;
                      return (
                        <button
                          key={shiftVal}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setFlexConfig((prev) => ({
                              ...prev,
                              shift: shiftVal,
                            }))
                          }
                          className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? `${flexAccent.solidBg} border-transparent text-white`
                              : 'border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          {lang === 'bn'
                            ? shiftVal === '1st Shift'
                              ? '১ম শিফট'
                              : '২য় শিফট'
                            : shiftVal}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              </div>

              {/* Semester 1st–8th Selector */}
              <fieldset className="space-y-1.5">
                <legend className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {s.toolkitFlexSemesterLabel}
                </legend>
                <div className="grid grid-cols-4 gap-1.5">
                  {SEMESTER_NUMBERS.map((sem) => {
                    const active = flexConfig.semester === sem;
                    return (
                      <button
                        key={sem}
                        type="button"
                        aria-pressed={active}
                        data-testid={`flex-sem-btn-${sem}`}
                        onClick={() =>
                          setFlexConfig((prev) => ({
                            ...prev,
                            semester: sem as SemesterNumber,
                          }))
                        }
                        className={`min-h-[44px] rounded-xl border text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                          active
                            ? `${flexAccent.solidBg} border-transparent text-white`
                            : 'border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                        }`}
                      >
                        {lang === 'bn'
                          ? SEMESTER_ORDINALS_BN[sem - 1]
                          : SEMESTER_ORDINALS_EN[sem - 1]}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Motto / Tagline Chip Selector */}
              <fieldset className="space-y-1.5">
                <legend className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {s.toolkitFlexMottoLabel}
                </legend>
                <div className="flex flex-wrap gap-1.5">
                  {FLEX_MOTTOS.map((motto) => {
                    const active = flexConfig.mottoId === motto.id;
                    return (
                      <button
                        key={motto.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`flex-motto-${motto.id}`}
                        onClick={() =>
                          setFlexConfig((prev) => ({
                            ...prev,
                            mottoId: motto.id,
                          }))
                        }
                        className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? `${flexAccent.solidBg} border-transparent text-white`
                            : 'border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                        }`}
                      >
                        {lang === 'bn' ? motto.labelBn : motto.labelEn}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Download / Share 9:16 PNG */}
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <button
                  type="button"
                  data-testid="export-flex-png-btn"
                  disabled={exporting || !codenameCheck.ok}
                  onClick={() => void handleExportFlex(false)}
                  className={`flex-1 min-h-[46px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.99] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${flexAccent.solidBg} ${flexAccent.solidBgHover} text-white`}
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{s.toolkitExportFlexBtn}</span>
                </button>

                {canShareFiles && (
                  <button
                    type="button"
                    disabled={exporting || !codenameCheck.ok}
                    onClick={() => void handleExportFlex(true)}
                    className="min-h-[46px] px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{s.toolkitShareBtn}</span>
                  </button>
                )}
              </div>
            </section>

            {/* Right 6 cols: Live 9:16 Dark Engineering Blueprint Preview */}
            <aside className="lg:col-span-6 flex flex-col items-center space-y-2.5">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {s.toolkitFlexPreviewLabel} · 1080×1920
              </p>

              <div
                data-testid="flex-card-preview"
                className="w-full max-w-[330px] aspect-[9/16] rounded-[24px] p-4 sm:p-5 bg-[#080d16] text-white border border-zinc-700/80 shadow-xl relative overflow-hidden flex flex-col justify-between"
              >
                {/* Blueprint corner frame */}
                <div
                  className="pointer-events-none absolute inset-2.5 rounded-[18px] border border-slate-500/25"
                  aria-hidden="true"
                />

                {/* Top Header */}
                <div className="relative z-10 text-center space-y-2.5 pt-2">
                  <p
                    className="font-mono text-[9px] font-bold tracking-wider uppercase"
                    style={{ color: flexAccent.swatchHex }}
                  >
                    Bangladesh Polytechnic Student ID
                  </p>

                  <div
                    className="mx-auto w-14 h-14 rounded-full flex items-center justify-center font-mono text-sm font-extrabold border-2"
                    style={{
                      borderColor: flexAccent.swatchHex,
                      backgroundColor: `${flexAccent.swatchHex}22`,
                    }}
                  >
                    {flexDeptShort.toUpperCase().slice(0, 5)}
                  </div>

                  <div className="space-y-1 px-1">
                    <p className="text-[10px] text-slate-400 font-medium">
                      {lang === 'bn'
                        ? 'অ্যানোনিমাস কোডনেম'
                        : 'ANONYMOUS CODENAME'}
                    </p>
                    <p
                      data-testid="flex-preview-codename"
                      className="font-display text-xl sm:text-2xl font-extrabold tracking-tight truncate"
                    >
                      {codenameCheck.ok ? codenameCheck.cleaned : 'Engineer #404'}
                    </p>
                  </div>

                  <div
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold border"
                    style={{
                      borderColor: `${flexAccent.swatchHex}99`,
                      backgroundColor: `${flexAccent.swatchHex}24`,
                    }}
                  >
                    <span>
                      {lang === 'bn'
                        ? activeMotto.labelBn
                        : activeMotto.labelEn}
                    </span>
                    <span className="font-mono opacity-80">
                      · {activeMotto.badgeCode}
                    </span>
                  </div>
                </div>

                {/* Middle Institute + 3 Specs */}
                <div className="relative z-10 space-y-2.5 px-1">
                  <div className="rounded-xl bg-slate-900/85 border border-slate-700/70 p-3 text-center">
                    <p
                      className="font-mono text-[9px] font-bold uppercase"
                      style={{ color: flexAccent.swatchHex }}
                    >
                      {lang === 'bn'
                        ? 'পলিটেকনিক ইনস্টিটিউট'
                        : 'POLYTECHNIC INSTITUTE'}
                    </p>
                    <p
                      data-testid="flex-preview-institute"
                      className="mt-1 text-xs sm:text-sm font-bold leading-snug line-clamp-2"
                    >
                      {flexInstituteText}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-center">
                    <div className="rounded-xl bg-slate-900/80 border border-slate-700/60 p-2">
                      <p className="font-mono text-[8px] text-slate-400 uppercase">
                        {lang === 'bn' ? 'ডিপার্টমেন্ট' : 'DEPT'}
                      </p>
                      <p className="mt-0.5 text-[11px] font-bold truncate">
                        {flexDeptShort}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-900/80 border border-slate-700/60 p-2">
                      <p className="font-mono text-[8px] text-slate-400 uppercase">
                        {lang === 'bn' ? 'শিফট' : 'SHIFT'}
                      </p>
                      <p className="mt-0.5 text-[11px] font-bold truncate">
                        {flexShiftText}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-900/80 border border-slate-700/60 p-2">
                      <p className="font-mono text-[8px] text-slate-400 uppercase">
                        {lang === 'bn' ? 'সেমিস্টার' : 'SEM'}
                      </p>
                      <p className="mt-0.5 text-[11px] font-bold truncate">
                        {flexSemText}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Schematic Barcode + Watermark Footer */}
                <div className="relative z-10 space-y-2.5 px-1 pb-1">
                  <div className="rounded-xl bg-slate-900/65 border border-slate-700/50 px-3 py-2.5 flex flex-col items-center gap-1.5">
                    <div
                      className="h-7 w-full flex items-stretch justify-center gap-[3px]"
                      aria-hidden="true"
                    >
                      {previewBarcode.map((bar, idx) => (
                        <span
                          key={idx}
                          className="rounded-xs"
                          style={{
                            width: `${bar.width}px`,
                            backgroundColor: bar.accent
                              ? flexAccent.swatchHex
                              : 'rgba(226, 232, 240, 0.72)',
                          }}
                        />
                      ))}
                    </div>
                    <p className="font-mono text-[9px] text-slate-400">
                      BTEB-BD · SEM-0{flexConfig.semester} ·{' '}
                      {activeMotto.badgeCode}
                    </p>
                  </div>

                  <div className="text-center border-t border-slate-800 pt-2">
                    <p className="font-mono text-xs font-extrabold tracking-tight text-white">
                      polytechnicstrangers.bd
                    </p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 3: BTEB 75% ATTENDANCE & SMART AGE CALCULATORS               */}
        {/* ================================================================ */}
        {activeTab === 'calculators' && <BtebCalculatorsTab lang={lang} />}

        {/* ================================================================ */}
        {/* TAB 4: SEMESTER VIBE FORTUNE 9:16 & LATE-CLASS EXCUSE GENERATOR  */}
        {/* ================================================================ */}
        {activeTab === 'fun' && (
          <BtebFunToolsTab
            lang={lang}
            defaultDepartment={defaultDepartment}
            onCardExported={(msg) => setExportFeedback(msg)}
          />
        )}

        {/* Concise Collapsible Bilingual Tool SEO Guide + FAQ Accordion */}
        {(activeTab === 'results' ||
          activeTab === 'point-results' ||
          activeTab === 'institutes' ||
          activeTab === 'cgpa' ||
          activeTab === 'booklist' ||
          activeTab === 'fee') && (
          <ToolSeoGuideAccordion
            toolKey={activeTab}
            lang={lang}
            onOpenGuidePath={onOpenGuidePath}
          />
        )}

        {/* High-Value Bilingual BTEB Academic Guide (Probidhan 2022 vs 2016, Grading Scale & Tips) */}
        <BtebEducationalGuide lang={lang} />

        {/* Optional Policy-Safe Zero-CLS Toolkit Footer AdSlot (renders null when unset) */}
        <AdSlot placement="toolkit" lang={lang} />

        {/* Optional Clean Host / Partner Footer Strip (renders null when unset) */}
        <SponsorFooterStrip lang={lang} className="justify-center pt-1 pb-4" />
      </main>
    </div>
  );
}
