import { useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Calculator,
  ChevronRight,
  FileSearch,
  HeartHandshake,
  MapPin,
  MessageSquare,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import type { UiLanguage } from '../shared/i18n';
import {
  DEPARTMENT_SEO_PAGES,
  getPolytechnicSeoPageBySlug,
  type PolytechnicSeoPage,
} from '../shared/programmaticSeo';
import { resolveSeoRouteMeta } from '../shared/seoRoutes';
import type { ToolkitTab } from './BtebToolkitScreen';
import { SponsorFooterStrip } from './SponsorFooterStrip';

interface PolytechnicLandingScreenProps {
  page: PolytechnicSeoPage;
  theme: ThemeMode;
  onToggleTheme: () => void;
  lang: UiLanguage;
  onToggleLang: () => void;
  onBackToHome: () => void;
  onCheckInstituteResults: (instituteName: string) => void;
  onChatWithCampusPeers: (instituteName: string) => void;
  onOpenToolkitTab: (tab: ToolkitTab) => void;
  onNavigatePath: (path: string) => void;
}

export function PolytechnicLandingScreen({
  page,
  theme,
  onToggleTheme,
  lang,
  onToggleLang,
  onBackToHome,
  onCheckInstituteResults,
  onChatWithCampusPeers,
  onOpenToolkitTab,
  onNavigatePath,
}: PolytechnicLandingScreenProps) {
  // Keep client-side head tags, canonical URL & EducationalOrganization JSON-LD synced on SPA navigation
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

  const nearbyInstitutes = page.nearbySlugs
    .map((slug) => getPolytechnicSeoPageBySlug(slug))
    .filter((item): item is PolytechnicSeoPage => Boolean(item));

  return (
    <div
      data-testid="polytechnic-landing-screen"
      className="min-h-dvh flex flex-col bg-stone-50 dark:bg-[#0b0e14] text-zinc-900 dark:text-zinc-100 blueprint-grid-bg transition-colors"
    >
      {/* Calm Studio Header */}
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
        {/* Semantic Breadcrumb */}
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
            href="/institute-results"
            onClick={(e) => {
              e.preventDefault();
              onOpenToolkitTab('institutes');
            }}
            className="hover:text-emerald-600 dark:hover:text-emerald-400"
          >
            {lang === 'bn' ? 'ইনস্টিটিউট রেজাল্ট' : 'Institute Results'}
          </a>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          <span className="text-zinc-800 dark:text-zinc-200 font-medium truncate">
            {page.name}
          </span>
        </nav>

        {/* Primary Campus Hero Card */}
        <section className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold ${
                page.type === 'govt'
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25'
                  : 'bg-sky-500/12 text-sky-700 dark:text-sky-400 border border-sky-500/25'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? page.typeLabelBn : page.typeLabelEn}</span>
            </span>

            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-[#191e2a] text-zinc-600 dark:text-zinc-300 font-medium">
              <MapPin className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
              <span>{lang === 'bn' ? page.divisionBn : page.division}</span>
            </span>

            {page.btebCode && (
              <span
                data-testid="poly-bteb-code-badge"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-stone-50 dark:bg-[#0b0e14] font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums"
              >
                <span>{lang === 'bn' ? 'বিটিইবি কোড' : 'BTEB Code'}</span>
                <span>{page.btebCode}</span>
              </span>
            )}
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white text-balance">
              {page.name}
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-2xl">
              {lang === 'bn'
                ? `${page.divisionBn}-এ অবস্থিত ${page.name} (${page.typeLabelBn})-এর বিটিইবি ডিপ্লোমা রেজাল্ট, পাশের হার, প্রবিধান ২০২২ সিজিপিএ ক্যালকুলেটর, বুকলিস্ট এবং সাইনআপ-মুক্ত এনক্রিপ্টেড ক্যাম্পাস চ্যাট।`
                : `Official BTEB Diploma student hub for ${page.name} in ${page.division}, Bangladesh — check institute pass rates, connect anonymously with campus peers, and use offline Probidhan 2022 CGPA & Booklist tools.`}
            </p>
          </div>

          {/* 1-Tap Primary Actions */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              data-testid="poly-check-results-btn"
              onClick={() => onCheckInstituteResults(page.btebCode ?? page.name)}
              className="flex-1 min-h-[48px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <FileSearch className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? 'ইনস্টিটিউট রেজাল্ট ও পাশের হার দেখো'
                  : 'Check Institute Results'}
              </span>
            </button>

            <button
              type="button"
              data-testid="poly-chat-peers-btn"
              onClick={() => onChatWithCampusPeers(page.name)}
              className="flex-1 min-h-[48px] px-5 rounded-xl border border-zinc-200 dark:border-white/[0.12] bg-stone-50 dark:bg-[#191e2a] hover:border-emerald-500/50 text-zinc-900 dark:text-zinc-100 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <MessageSquare
                className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                aria-hidden="true"
              />
              <span>
                {lang === 'bn'
                  ? 'ক্যাম্পাস সহপাঠীদের সাথে চ্যাট করো'
                  : 'Chat with Campus Peers'}
              </span>
            </button>
          </div>

          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>
              {lang === 'bn'
                ? 'কোনো অ্যাকাউন্ট, ফোন নম্বর বা সার্ভার চ্যাট হিস্ট্রি নেই — ১০০% ফ্রি।'
                : 'Zero signup, zero phone number, browser-native E2E encryption — 100% free.'}
            </span>
          </p>
        </section>

        {/* Quick Links to BTEB Academic Tools */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              {
                tab: 'cgpa' as const,
                href: '/cgpa-calculator',
                icon: Calculator,
                titleEn: 'CGPA Calculator',
                titleBn: 'সিজিপিএ ক্যালকুলেটর',
                descEn: 'Probidhan 2022 & 2016 weighted CGPA + Target Simulator',
                descBn: 'প্রবিধান ২০২২ ও ২০১৬ সিজিপিএ এবং টার্গেট সিমুলেটর',
              },
              {
                tab: 'booklist' as const,
                href: '/bteb-booklist',
                icon: BookOpen,
                titleEn: 'Probidhan 2022 Booklist',
                titleBn: 'প্রবিধান ২০২২ বুকলিস্ট',
                descEn: 'Search 5-digit BTEB subject codes across all 8 departments',
                descBn: '৮ ডিপার্টমেন্টের ৫-ডিজিট বিষয় কোড ও বইয়ের তালিকা',
              },
              {
                tab: 'rescue' as const,
                href: '/toolkit?tab=rescue',
                icon: HeartHandshake,
                titleEn: 'Referred Pass Rescue',
                titleBn: 'রেফার্ড পাস রেসকিউ',
                descEn: 'Smart Revision Cards, 40% pass-mark guide & 14-day plan',
                descBn: 'স্মার্ট রিভিশন কার্ড, ৪০% পাস-মার্ক ও ১৪ দিনের প্ল্যান',
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.tab}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  onOpenToolkitTab(item.tab);
                }}
                className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] hover:border-emerald-500/45 p-4 space-y-2 transition-colors block"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{lang === 'bn' ? item.titleBn : item.titleEn}</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-zinc-400" />
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {lang === 'bn' ? item.descBn : item.descEn}
                </p>
              </a>
            );
          })}
        </section>

        {/* Bilingual FAQs */}
        <section className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
            {lang === 'bn'
              ? `${page.name} — সাধারণ জিজ্ঞাসা (FAQ)`
              : `Frequently Asked Questions — ${page.name}`}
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

        {/* Internal SEO Mesh: Nearby Polytechnics in Same Division + 8 Departments */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {nearbyInstitutes.length > 0 && (
            <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {lang === 'bn'
                  ? `${page.divisionBn}-এর অন্যান্য পলিটেকনিক`
                  : `More Polytechnics in ${page.division}`}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {nearbyInstitutes.map((peer) => (
                  <a
                    key={peer.slug}
                    href={peer.path}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePath(peer.path);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] hover:border-emerald-500/45 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition-colors"
                  >
                    {peer.name}
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-3">
            <h2 className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
              {lang === 'bn'
                ? 'বিটিইবি ডিপার্টমেন্ট বুকলিস্ট ও ডুয়েট গাইড'
                : 'Browse BTEB Departments (Probidhan 2022)'}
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
                  className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] hover:border-emerald-500/45 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition-colors"
                >
                  {lang === 'bn' ? dept.titleBn : `${dept.shortLabel} (${dept.techCode})`}
                </a>
              ))}
            </div>
          </div>
        </section>

        <SponsorFooterStrip lang={lang} className="justify-center pt-1 pb-4" />
      </main>
    </div>
  );
}

export default PolytechnicLandingScreen;
