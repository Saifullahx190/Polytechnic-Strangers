import { useState } from 'react';
import { ArrowRight, BookOpen, ChevronDown } from 'lucide-react';
import {
  TOOL_SEO_GUIDES,
  type ToolSeoGuideContent,
} from '../../shared/btebGuides';
import type { UiLanguage } from '../../shared/i18n';

interface ToolSeoGuideAccordionProps {
  toolKey: ToolSeoGuideContent['toolKey'];
  lang: UiLanguage;
  onOpenGuidePath?: (path: string) => void;
}

export function ToolSeoGuideAccordion({
  toolKey,
  lang,
  onOpenGuidePath,
}: ToolSeoGuideAccordionProps) {
  const [open, setOpen] = useState(false);
  const guide = TOOL_SEO_GUIDES[toolKey];
  if (!guide) return null;

  const fullGuidePath = `/guides/${guide.relatedGuideSlug}`;

  return (
    <section
      data-testid={`tool-seo-guide-${toolKey}`}
      className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f] overflow-hidden"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full min-h-[52px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-stone-50/70 dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <BookOpen
            className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              {lang === 'bn' ? guide.headingBn : guide.headingEn}
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {lang === 'bn'
                ? 'ব্যবহারবিধি, বিটিইবি নিয়মাবলি ও সাধারণ প্রশ্নোত্তর (FAQ)'
                : 'How It Works, Official BTEB Rules & FAQ'}
            </p>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-zinc-200/75 dark:border-white/[0.06] space-y-4">
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
            {lang === 'bn' ? guide.overviewBn : guide.overviewEn}
          </p>

          <ol className="space-y-1.5 list-decimal list-inside text-xs sm:text-sm text-zinc-700 dark:text-zinc-300">
            {(lang === 'bn' ? guide.stepsBn : guide.stepsEn).map(
              (step, idx) => (
                <li key={idx} className="leading-relaxed">
                  {step}
                </li>
              ),
            )}
          </ol>

          {guide.faqs.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-zinc-200/70 dark:border-white/[0.06]">
              <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                {lang === 'bn' ? 'সাধারণ প্রশ্নোত্তর (FAQ)' : 'Frequently Asked Questions'}
              </p>
              <dl className="space-y-2.5">
                {guide.faqs.map((faq, idx) => (
                  <div key={idx} className="space-y-0.5">
                    <dt className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {lang === 'bn' ? faq.questionBn : faq.questionEn}
                    </dt>
                    <dd className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {lang === 'bn' ? faq.answerBn : faq.answerEn}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div className="pt-1">
            {onOpenGuidePath ? (
              <button
                type="button"
                onClick={() => onOpenGuidePath(fullGuidePath)}
                className="min-h-[40px] px-3.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/15 text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>
                  {lang === 'bn'
                    ? 'সম্পূর্ণ দ্বিভাষিক বিটিইবি গাইড পড়ো'
                    : 'Read Full Bilingual BTEB Guide'}
                </span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            ) : (
              <a
                href={fullGuidePath}
                className="min-h-[40px] px-3.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/15 text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5 transition-colors"
              >
                <span>
                  {lang === 'bn'
                    ? 'সম্পূর্ণ দ্বিভাষিক বিটিইবি গাইড পড়ো'
                    : 'Read Full Bilingual BTEB Guide'}
                </span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </a>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
