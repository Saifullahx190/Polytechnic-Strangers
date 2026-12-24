import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Building2,
  Calendar,
  ChevronDown,
  FileSearch,
  Newspaper,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { BtebDatasetSummary } from '../../shared/btebResults';
import type { UiLanguage } from '../../shared/i18n';
import {
  LATEST_RESULTS_FAQS,
  LATEST_RESULTS_PUBLISH_GUIDE_STEPS,
  buildLatestResultsFeed,
} from '../../shared/latestResultsFeed';
import {
  SEMESTER_ORDINALS_BN,
  SEMESTER_ORDINALS_EN,
} from '../../shared/btebToolkit';

interface BtebLatestResultsTabProps {
  lang: UiLanguage;
  onJumpToCheckRoll: () => void;
  onJumpToInstituteStats: () => void;
  onJumpToPointResults: () => void;
}

export function BtebLatestResultsTab({
  lang,
  onJumpToCheckRoll,
  onJumpToInstituteStats,
  onJumpToPointResults,
}: BtebLatestResultsTabProps) {
  const [datasets, setDatasets] = useState<BtebDatasetSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const loadFeed = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch('/api/bteb-results/datasets', {
        cache: 'no-cache',
      });
      if (res.ok) {
        const data = (await res.json()) as {
          datasets?: BtebDatasetSummary[];
        };
        if (Array.isArray(data.datasets)) {
          setDatasets(data.datasets);
        }
      }
    } catch {
      // Keep prior state smoothly
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadFeed(false);
  }, []);

  const feedItems = useMemo(
    () => buildLatestResultsFeed(datasets),
    [datasets],
  );

  return (
    <section
      data-testid="toolkit-latest-results-panel"
      className="space-y-5"
    >
      {/* Header + Feed List */}
      <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
              <Newspaper className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'সর্বশেষ প্রকাশিত বিটিইবি রেজাল্ট ফিড'
                  : 'Latest Published BTEB Results Feed'}
              </span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {lang === 'bn'
                ? 'সদ্য প্রকাশিত সকল ডিপ্লোমা রেজাল্ট শিট (নতুন থেকে পুরোনো), পাশের হার ও ১-ট্যাপ রোল/ইনস্টিটিউট/মেরিট শর্টকাট।'
                : 'Every published BTEB result gazette sorted newest-first with pass-rate bars and 1-tap Roll, Institute, and GPA Merit lookup.'}
            </p>
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void loadFeed(true)}
            className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
            />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {lang === 'bn'
              ? 'সর্বশেষ বিটিইবি রেজাল্ট তালিকা লোড হচ্ছে…'
              : 'Loading latest published BTEB sheets…'}
          </div>
        ) : feedItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 dark:border-white/[0.12] p-6 text-center space-y-2.5">
            <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
              {lang === 'bn'
                ? 'এখনো কোনো রেজাল্ট শিট পাবলিশ করা হয়নি'
                : 'No published BTEB result sheets indexed yet'}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              {lang === 'bn'
                ? 'বোর্ড নতুন পিডিএফ প্রকাশ করার সাথে সাথেই এখানে তাৎক্ষণিক রোল ও পাশের হার দেখা যাবে।'
                : 'As soon as official BTEB PDF result sheets are published, they appear here automatically with live pass rates.'}
            </p>
            <button
              type="button"
              onClick={onJumpToCheckRoll}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSearch className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn' ? 'রোল ফাইন্ডারে যাও' : 'Open BTEB Result Finder'}
              </span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {feedItems.map((item) => {
              const semLabel =
                lang === 'bn'
                  ? `${SEMESTER_ORDINALS_BN[item.semester - 1]} পর্ব`
                  : `${SEMESTER_ORDINALS_EN[item.semester - 1]} Semester`;
              const variantTone =
                item.sheetVariant === 'regular'
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25'
                  : item.sheetVariant === 'irregular'
                    ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25'
                    : 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25';

              return (
                <article
                  key={item.id}
                  data-testid="latest-result-feed-card"
                  className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/75 dark:bg-[#0b0e14] p-4 space-y-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                        <span
                          className={`px-2 py-0.5 rounded-md border font-bold ${variantTone}`}
                        >
                          {item.variantLabel}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-zinc-200/70 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 font-semibold">
                          Probidhan {item.regulation}
                        </span>
                        <span className="text-zinc-500 dark:text-zinc-400">
                          {item.exam} · {semLabel}
                        </span>
                      </div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-50 leading-snug">
                        {item.title}
                      </h3>
                    </div>

                    {item.publishedDate && (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{item.publishedDate}</span>
                      </span>
                    )}
                  </div>

                  {/* Pass Rate Progress Bar + Aggregate Zero-PII Stats */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                      <span className="text-zinc-600 dark:text-zinc-300 font-semibold">
                        {item.totalRolls.toLocaleString()}{' '}
                        {lang === 'bn' ? 'জন শিক্ষার্থী' : 'students'}
                        {item.instituteCount > 0
                          ? ` · ${item.instituteCount} ${lang === 'bn' ? 'প্রতিষ্ঠান' : 'institutes'}`
                          : ''}
                      </span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        {lang === 'bn' ? 'পাশের হার:' : 'Pass Rate:'}{' '}
                        {item.passRatePct.toFixed(1)}% ({item.passedCount.toLocaleString()}{' '}
                        {lang === 'bn' ? 'পাস' : 'passed'})
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-rose-500/20 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.max(0, item.passRatePct))}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* 1-Tap Action Shortcuts */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={onJumpToCheckRoll}
                      className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileSearch className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'রোল চেক' : 'Check Roll'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onJumpToInstituteStats}
                      className="min-h-[38px] px-3 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] hover:border-emerald-500/40 text-zinc-800 dark:text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Building2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        {lang === 'bn' ? 'ইনস্টিটিউট স্ট্যাটস' : 'Institute Stats'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={onJumpToPointResults}
                      className="min-h-[38px] px-3 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] hover:border-emerald-500/40 text-zinc-800 dark:text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Award className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{lang === 'bn' ? 'জিপিএ মেরিট' : 'GPA Merit'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Bilingual SEO Guide: How BTEB Results Are Published & FAQ */}
      <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f] p-4 sm:p-5 space-y-5">
        <div className="space-y-1">
          <h3 className="font-display text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {lang === 'bn'
                ? 'বিটিইবি ডিপ্লোমা রেজাল্ট কীভাবে প্রকাশিত হয়?'
                : 'How BTEB Diploma Results Are Published'}
            </span>
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {lang === 'bn'
              ? 'সরকারি ও বেসরকারি পলিটেকনিক শিক্ষার্থীদের জন্য অফিসিয়াল বোর্ড গেজেট থেকে তাৎক্ষণিক রেজাল্ট দেখার নির্দেশিকা।'
              : 'Official gazette workflow for Government & Private Polytechnic students across Bangladesh.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {LATEST_RESULTS_PUBLISH_GUIDE_STEPS.map((step) => (
            <div
              key={step.titleEn}
              className="rounded-xl border border-zinc-200/80 dark:border-white/[0.07] bg-stone-50/75 dark:bg-[#0b0e14] p-3.5 space-y-1.5"
            >
              <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                {lang === 'bn' ? step.titleBn : step.titleEn}
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {lang === 'bn' ? step.bodyBn : step.bodyEn}
              </p>
            </div>
          ))}
        </div>

        {/* Clean Bilingual FAQ Accordion */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
            {lang === 'bn' ? 'সাধারণ প্রশ্নোত্তর (FAQ)' : 'Frequently Asked Questions'}
          </p>
          <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.06] rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/60 dark:bg-[#0b0e14] overflow-hidden">
            {LATEST_RESULTS_FAQS.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={faq.questionEn}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 cursor-pointer"
                  >
                    <span>{lang === 'bn' ? faq.questionBn : faq.questionEn}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="px-3.5 pb-3.5 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {lang === 'bn' ? faq.answerBn : faq.answerEn}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export default BtebLatestResultsTab;
