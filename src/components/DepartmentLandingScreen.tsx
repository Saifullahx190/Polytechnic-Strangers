import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Calculator,
  ChevronRight,
  GraduationCap,
  HeartHandshake,
  Lightbulb,
  Moon,
  Search,
  Sun,
  Users,
} from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import type { Department } from '../shared/constants';
import type { UiLanguage } from '../shared/i18n';
import { filterBtebBooklist } from '../shared/btebBooklist';
import {
  DEPARTMENT_SEO_PAGES,
  type DepartmentSeoPage,
} from '../shared/programmaticSeo';
import { resolveSeoRouteMeta } from '../shared/seoRoutes';
import type { ToolkitTab } from './BtebToolkitScreen';
import { SponsorFooterStrip } from './SponsorFooterStrip';

interface DepartmentLandingScreenProps {
  page: DepartmentSeoPage;
  theme: ThemeMode;
  onToggleTheme: () => void;
  lang: UiLanguage;
  onToggleLang: () => void;
  onBackToHome: () => void;
  onFindDeptStudyPartner: (department: Department) => void;
  onOpenToolkitTab: (tab: ToolkitTab) => void;
  onNavigatePath: (path: string) => void;
}

const SEMESTERS = ['all', 1, 2, 3, 4, 5, 6, 7, 8] as const;

export function DepartmentLandingScreen({
  page,
  theme,
  onToggleTheme,
  lang,
  onToggleLang,
  onBackToHome,
  onFindDeptStudyPartner,
  onOpenToolkitTab,
  onNavigatePath,
}: DepartmentLandingScreenProps) {
  const [selectedSem, setSelectedSem] = useState<(typeof SEMESTERS)[number]>('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    setSelectedSem('all');
    setQuery('');
  }, [page.slug]);

  // Keep client-side head metadata & JSON-LD synced on SPA navigation
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const prevTitle = document.title;
    const resolved = resolveSeoRouteMeta(page.path, window.location.origin);
    document.title = resolved.route.title;

    const descMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    );
    const canonicalLink = document.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    const prevDesc = descMeta?.getAttribute('content') ?? null;
    const prevCanonical = canonicalLink?.getAttribute('href') ?? null;
    descMeta?.setAttribute('content', resolved.route.description);
    canonicalLink?.setAttribute('href', resolved.canonicalUrl);

    const scriptId = 'programmatic-seo-jsonld';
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
      if (canonicalLink && prevCanonical !== null) {
        canonicalLink.setAttribute('href', prevCanonical);
      }
      document.getElementById(scriptId)?.remove();
    };
  }, [page.path]);

  const books = useMemo(
    () =>
      filterBtebBooklist({
        department: page.deptId,
        semester: selectedSem,
        query,
      }),
    [page.deptId, selectedSem, query],
  );

  return (
    <div
      data-testid="department-landing-screen"
      className="min-h-dvh flex flex-col bg-stone-50 dark:bg-[#0b0e14] text-zinc-900 dark:text-zinc-100 blueprint-grid-bg transition-colors"
    >
      {/* Studio Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/90 dark:bg-[#12161f]/95 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackToHome}
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] px-2.5 sm:px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#191e2a] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/50 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">
                {lang === 'bn' ? 'হোম' : 'Home'}
              </span>
            </button>
            <span className="font-display font-bold text-sm sm:text-base tracking-tight truncate">
              Polytechnic Strangers
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              className="min-h-[44px] sm:min-h-[38px] px-2.5 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#191e2a] text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
            >
              {lang === 'en' ? 'বাং' : 'EN'}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-white/[0.06] cursor-pointer"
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

      <main className="flex-1 w-full max-w-4xl mx-auto px-3.5 sm:px-6 py-6 sm:py-9 space-y-6">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400"
        >
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onBackToHome();
            }}
            className="hover:text-emerald-600 dark:hover:text-emerald-400"
          >
            {lang === 'bn' ? 'হোম' : 'Home'}
          </a>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          <a
            href="/bteb-booklist"
            onClick={(e) => {
              e.preventDefault();
              onOpenToolkitTab('booklist');
            }}
            className="hover:text-emerald-600 dark:hover:text-emerald-400"
          >
            {lang === 'bn' ? 'বিটিইবি বুকলিস্ট' : 'BTEB Booklist'}
          </a>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          <span className="text-zinc-800 dark:text-zinc-200 font-medium">
            {lang === 'bn' ? page.titleBn : page.titleEn}
          </span>
        </nav>

        {/* Department Hero */}
        <section className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 font-mono font-semibold">
              <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Probidhan 2022 · Tech Code {page.techCode}</span>
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white text-balance">
              {lang === 'bn'
                ? `${page.titleBn} (${page.shortLabel})`
                : `${page.titleEn} (${page.shortLabel})`}
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-2xl">
              {lang === 'bn' ? page.summaryBn : page.summaryEn}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              data-testid="dept-study-partner-btn"
              onClick={() => onFindDeptStudyPartner(page.chatDepartment)}
              className="min-h-[46px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? `${page.shortLabel} স্টাডি পার্টনার খুঁজো`
                  : `Find ${page.shortLabel} Study Partner`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenToolkitTab('cgpa')}
              className="min-h-[46px] px-4 rounded-xl border border-zinc-200 dark:border-white/[0.12] bg-stone-50 dark:bg-[#191e2a] hover:border-emerald-500/45 text-zinc-800 dark:text-zinc-100 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Calculator className="w-4 h-4 text-emerald-500" />
              <span>{lang === 'bn' ? 'CGPA হিসাব করো' : 'CGPA Calculator'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenToolkitTab('rescue')}
              className="min-h-[46px] px-4 rounded-xl border border-zinc-200 dark:border-white/[0.12] bg-stone-50 dark:bg-[#191e2a] hover:border-emerald-500/45 text-zinc-800 dark:text-zinc-100 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <HeartHandshake className="w-4 h-4 text-emerald-500" />
              <span>{lang === 'bn' ? 'পাস রেসকিউ' : 'Pass Rescue'}</span>
            </button>
          </div>
        </section>

        {/* Probidhan 2022 Booklist & Subject Codes */}
        <section className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-display text-base sm:text-lg font-bold">
                {lang === 'bn'
                  ? `${page.shortLabel} প্রবিধান ২০২২ বুকলিস্ট ও বিষয় কোড (${books.length})`
                  : `${page.shortLabel} Probidhan 2022 Booklist & Codes (${books.length})`}
              </h2>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'কোড বা বিষয়ের নাম লিখো…'
                    : 'Search 5-digit code or subject…'
                }
                className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-xs sm:text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {SEMESTERS.map((sem) => (
              <button
                key={String(sem)}
                type="button"
                onClick={() => setSelectedSem(sem)}
                className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  selectedSem === sem
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {sem === 'all'
                  ? lang === 'bn'
                    ? 'সব সেমিস্টার'
                    : 'All Semesters'
                  : lang === 'bn'
                    ? `${sem}ম সেমিস্টার`
                    : `Sem ${sem}`}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto -mx-1 px-1">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-white/[0.08] text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                  <th className="py-2 pr-3 font-semibold">Code</th>
                  <th className="py-2 px-2 font-semibold">Subject</th>
                  <th className="py-2 px-2 font-semibold">Sem</th>
                  <th className="py-2 pl-2 font-semibold text-right">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                {books.map((book) => (
                  <tr key={`${book.code}-${book.semester}`}>
                    <td className="py-2.5 pr-3 font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {book.code}
                    </td>
                    <td className="py-2.5 px-2 text-zinc-900 dark:text-zinc-100">
                      <span className="font-medium">
                        {lang === 'bn' ? book.titleBn : book.titleEn}
                      </span>
                      <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                        {lang === 'bn' ? book.titleEn : book.titleBn}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 font-mono text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                      S{book.semester}
                    </td>
                    <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                      <span className="inline-flex px-2 py-0.5 rounded bg-stone-100 dark:bg-white/[0.06] font-mono text-[10px] text-zinc-700 dark:text-zinc-300">
                        {book.type} · {book.credits} Cr
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* DUET Study Tips & Career Roadmap */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
              <Lightbulb className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'স্টাডি ও ডুয়েট (DUET) প্রস্তুতি টিপস'
                  : 'Study & DUET Admission Tips'}
              </span>
            </div>
            <ul className="space-y-2 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed list-disc pl-4">
              {(lang === 'bn' ? page.duetTipsBn : page.duetTipsEn).map(
                (tip, idx) => (
                  <li key={idx}>{tip}</li>
                ),
              )}
            </ul>
          </div>

          <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
              <Briefcase className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'ক্যারিয়ার ও সরকারি চাকরির পথ'
                  : 'Top Career & Govt Job Paths'}
              </span>
            </div>
            <ul className="space-y-2 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed list-disc pl-4">
              {(lang === 'bn' ? page.careerPathsBn : page.careerPathsEn).map(
                (pathItem, idx) => (
                  <li key={idx}>{pathItem}</li>
                ),
              )}
            </ul>
          </div>
        </section>

        {/* Bilingual FAQs */}
        <section className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-base sm:text-lg font-bold">
            {lang === 'bn'
              ? `${page.shortLabel} ডিপার্টমেন্ট — সাধারণ জিজ্ঞাসা`
              : `Frequently Asked Questions — ${page.titleEn}`}
          </h2>
          <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.06]">
            {page.faqs.map((faq, idx) => (
              <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {lang === 'bn' ? faq.questionBn : faq.questionEn}
                </h3>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {lang === 'bn' ? faq.answerBn : faq.answerEn}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Internal SEO Mesh: Other 7 Departments */}
        <section className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-3">
          <h2 className="font-display text-sm font-bold">
            {lang === 'bn'
              ? 'অন্যান্য বিটিইবি ডিপার্টমেন্ট দেখো'
              : 'Explore All 8 BTEB Core Departments'}
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {DEPARTMENT_SEO_PAGES.map((dept) => (
              <a
                key={dept.slug}
                href={dept.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePath(dept.path);
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  dept.slug === page.slug
                    ? 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                    : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/45'
                }`}
              >
                {lang === 'bn' ? dept.titleBn : `${dept.shortLabel} (${dept.techCode})`}
              </a>
            ))}
          </div>
        </section>

        <SponsorFooterStrip lang={lang} className="justify-center pt-1 pb-4" />
      </main>
    </div>
  );
}

export default DepartmentLandingScreen;
