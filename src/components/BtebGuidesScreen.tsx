import { useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  GraduationCap,
  Moon,
  Sun,
} from 'lucide-react';
import {
  BTEB_GUIDES,
  type BtebGuideArticle,
  type BtebGuideRelatedToolTab,
} from '../shared/btebGuides';
import type { UiLanguage } from '../shared/i18n';
import { resolveSeoRouteMeta } from '../shared/seoRoutes';
import type { ThemeMode } from '../hooks/useTheme';
import { SponsorFooterStrip } from './SponsorFooterStrip';

interface BtebGuidesScreenProps {
  activeGuide: BtebGuideArticle | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  lang: UiLanguage;
  onToggleLang: () => void;
  onNavigateGuidePath: (path: string) => void;
  onOpenToolkitTab: (tab: BtebGuideRelatedToolTab) => void;
  onBackToHome: () => void;
}

export function BtebGuidesScreen({
  activeGuide,
  theme,
  onToggleTheme,
  lang,
  onToggleLang,
  onNavigateGuidePath,
  onOpenToolkitTab,
  onBackToHome,
}: BtebGuidesScreenProps) {
  // Synchronize document title, meta description, canonical link & Article/FAQ JSON-LD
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

    const targetPath = activeGuide ? activeGuide.path : '/guides';
    const resolved = resolveSeoRouteMeta(targetPath);

    document.title = resolved.route.title;
    descMeta?.setAttribute('content', resolved.route.description);
    ogTitleMeta?.setAttribute('content', resolved.route.ogTitle);
    ogDescMeta?.setAttribute('content', resolved.route.ogDescription);
    canonicalLink?.setAttribute('href', resolved.canonicalUrl);

    const scriptId = 'bteb-guides-jsonld';
    let scriptEl = document.getElementById(
      scriptId,
    ) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(resolved.jsonLdObject);

    return () => {
      document.title = prevTitle;
      if (descMeta && prevDesc !== null)
        descMeta.setAttribute('content', prevDesc);
      if (ogTitleMeta && prevOgTitle !== null)
        ogTitleMeta.setAttribute('content', prevOgTitle);
      if (ogDescMeta && prevOgDesc !== null)
        ogDescMeta.setAttribute('content', prevOgDesc);
      if (canonicalLink && prevCanonical !== null)
        canonicalLink.setAttribute('href', prevCanonical);
      document.getElementById(scriptId)?.remove();
    };
  }, [activeGuide]);

  const otherGuides = activeGuide
    ? BTEB_GUIDES.filter((g) => g.slug !== activeGuide.slug)
    : BTEB_GUIDES;

  return (
    <div
      data-testid="bteb-guides-screen"
      className="min-h-dvh flex flex-col bg-stone-50 dark:bg-[#0b0e14] text-zinc-900 dark:text-zinc-100 transition-colors"
    >
      {/* Clean Studio Top Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/90 dark:bg-[#12161f]/95 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={
                activeGuide
                  ? () => onNavigateGuidePath('/guides')
                  : onBackToHome
              }
              data-testid="guides-back-btn"
              className="min-h-[44px] sm:min-h-[38px] px-2.5 sm:px-3 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#191e2a] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/50 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">
                {activeGuide
                  ? lang === 'bn'
                    ? 'সব গাইড'
                    : 'All Guides'
                  : lang === 'bn'
                    ? 'হোম'
                    : 'Home'}
              </span>
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" aria-hidden="true" />
              </div>
              <span className="font-display font-bold text-sm sm:text-base tracking-tight truncate">
                {lang === 'bn'
                  ? 'বিটিইবি স্টুডেন্ট গাইডস'
                  : 'BTEB Student Guides'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenToolkitTab('results')}
              className="hidden sm:inline-flex min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#191e2a] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/50 items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <GraduationCap className="w-3.5 h-3.5 text-emerald-500" />
              <span>{lang === 'bn' ? 'টুলকিট' : 'BTEB Toolkit'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleLang}
              aria-label={
                lang === 'en' ? 'Switch UI to Bangla' : 'Switch UI to English'
              }
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[40px] px-2.5 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#191e2a] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'en' ? 'বাং' : 'EN'}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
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

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        {activeGuide ? (
          /* ================================================================ */
          /* SINGLE GUIDE ARTICLE VIEW (/guides/:slug)                        */
          /* ================================================================ */
          <article
            data-testid={`guide-article-${activeGuide.slug}`}
            className="space-y-8"
          >
            <header className="space-y-3 border-b border-zinc-200/80 dark:border-white/[0.08] pb-6">
              <p className="font-mono text-xs text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  {lang === 'bn'
                    ? activeGuide.categoryBn
                    : activeGuide.categoryEn}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  {activeGuide.readMinutes}{' '}
                  {lang === 'bn' ? 'মিনিট পড়া' : 'min read'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-zinc-500 dark:text-zinc-400">
                  {lang === 'bn' ? 'আপডেট' : 'Updated'} {activeGuide.updatedDate}
                </span>
              </p>

              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 leading-tight text-balance">
                {lang === 'bn' ? activeGuide.titleBn : activeGuide.titleEn}
              </h1>

              <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-2xl">
                {lang === 'bn' ? activeGuide.summaryBn : activeGuide.summaryEn}
              </p>
            </header>

            {/* Structured Sections */}
            <div className="space-y-6">
              {activeGuide.sections.map((section, idx) => {
                const bullets =
                  lang === 'bn' ? section.bulletsBn : section.bulletsEn;
                return (
                  <section
                    key={idx}
                    className="rounded-2xl border border-zinc-200/85 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 sm:p-6 space-y-3"
                  >
                    <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
                      {lang === 'bn' ? section.headingBn : section.headingEn}
                    </h2>
                    <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      {lang === 'bn' ? section.bodyBn : section.bodyEn}
                    </p>
                    {bullets && bullets.length > 0 && (
                      <ul className="space-y-2 pt-1 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 list-disc list-inside">
                        {bullets.map((b, bIdx) => (
                          <li key={bIdx} className="leading-relaxed">
                            {b}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>

            {/* Interactive Tool CTA */}
            <div className="rounded-2xl border border-emerald-500/35 bg-emerald-50/80 dark:bg-emerald-950/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                  {lang === 'bn' ? 'অফলাইন টুল ব্যবহার করো' : 'Interactive BTEB Tool'}
                </p>
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {lang === 'bn'
                    ? activeGuide.relatedToolLabelBn
                    : activeGuide.relatedToolLabelEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenToolkitTab(activeGuide.relatedToolTab)}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              >
                <span>
                  {lang === 'bn'
                    ? activeGuide.relatedToolLabelBn
                    : activeGuide.relatedToolLabelEn}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>

            {/* FAQ Section (matches FAQPage JSON-LD) */}
            {activeGuide.faqs.length > 0 && (
              <section className="rounded-2xl border border-zinc-200/85 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 sm:p-6 space-y-4">
                <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  {lang === 'bn'
                    ? 'সচরাচর জিজ্ঞাসিত প্রশ্ন (FAQ)'
                    : 'Frequently Asked Questions'}
                </h2>
                <dl className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                  {activeGuide.faqs.map((faq, idx) => (
                    <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <dt className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {lang === 'bn' ? faq.questionBn : faq.questionEn}
                      </dt>
                      <dd className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        {lang === 'bn' ? faq.answerBn : faq.answerEn}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {/* Cross-links to other BTEB Guides */}
            <section className="space-y-3 pt-2">
              <h2 className="font-display text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
                {lang === 'bn'
                  ? 'আরও পলিটেকনিক ও বিটিইবি গাইড'
                  : 'More BTEB & Polytechnic Guides'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {otherGuides.map((g) => (
                  <button
                    key={g.slug}
                    type="button"
                    onClick={() => onNavigateGuidePath(g.path)}
                    className="text-left rounded-xl border border-zinc-200/85 dark:border-white/[0.08] bg-white dark:bg-[#12161f] hover:border-emerald-500/45 p-4 space-y-1.5 transition-colors cursor-pointer"
                  >
                    <p className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                      {lang === 'bn' ? g.categoryBn : g.categoryEn} · {g.readMinutes}{' '}
                      min
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">
                      {lang === 'bn' ? g.titleBn : g.titleEn}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          </article>
        ) : (
          /* ================================================================ */
          /* GUIDES HUB INDEX VIEW (/guides)                                  */
          /* ================================================================ */
          <div data-testid="guides-hub-list" className="space-y-6">
            <header className="space-y-2 max-w-2xl">
              <p className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {lang === 'bn'
                  ? 'অফিশিয়াল প্রবিধান ২০২২ ও ২০১৬ রিসোর্স'
                  : 'Official BTEB Probidhan 2022 & 2016 Handbook'}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
                {lang === 'bn'
                  ? 'বাংলাদেশ পলিটেকনিক ও বিটিইবি স্টুডেন্ট গাইডস'
                  : 'BTEB Diploma & Polytechnic Student Guides'}
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {lang === 'bn'
                  ? 'সিজিপিএ ওয়েটেজ, রেফার্ড (T)/(P) নিয়ম, TC/TF/PC/PF ৪০% পাস মার্ক, ডুয়েট ভর্তি প্রস্তুতি এবং ফর্ম ফিলাপ চেকলিস্ট — সব এক জায়গায় বাংলা ও ইংরেজিতে।'
                  : 'Clear, authoritative bilingual guides on Probidhan 2022/2016 CGPA weights, Referred (T)/(P) rules, TC/TF/PC/PF 40% pass bars, DUET admission prep, and BTEB form fill-up checklists.'}
              </p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {BTEB_GUIDES.map((guide) => (
                <article
                  key={guide.slug}
                  className="rounded-2xl border border-zinc-200/85 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-5 flex flex-col justify-between gap-4 hover:border-emerald-500/45 transition-colors"
                >
                  <div className="space-y-2">
                    <p className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                      {lang === 'bn' ? guide.categoryBn : guide.categoryEn} ·{' '}
                      {guide.readMinutes} {lang === 'bn' ? 'মিনিট' : 'min read'}
                    </p>
                    <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 leading-snug">
                      <button
                        type="button"
                        onClick={() => onNavigateGuidePath(guide.path)}
                        className="text-left hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                      >
                        {lang === 'bn' ? guide.titleBn : guide.titleEn}
                      </button>
                    </h2>
                    <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {lang === 'bn' ? guide.summaryBn : guide.summaryEn}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-200/70 dark:border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => onNavigateGuidePath(guide.path)}
                      className="min-h-[38px] text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <span>{lang === 'bn' ? 'সম্পূর্ণ পড়ো' : 'Read Guide'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenToolkitTab(guide.relatedToolTab)}
                      className="min-h-[36px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40 cursor-pointer"
                    >
                      {lang === 'bn'
                        ? guide.relatedToolLabelBn
                        : guide.relatedToolLabelEn}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        <SponsorFooterStrip lang={lang} className="justify-center pt-2 pb-4" />
      </main>
    </div>
  );
}

export default BtebGuidesScreen;
