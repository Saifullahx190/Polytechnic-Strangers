import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Compass,
  Download,
  RotateCcw,
  Share2,
} from 'lucide-react';
import {
  CAREER_COMPASS_QUESTIONS,
  evaluateCareerCompass,
} from '../../shared/btebToolkit';
import type { Department } from '../../shared/constants';
import type { UiLanguage } from '../../shared/i18n';
import { localVault } from '../../utils/localVault';

interface CareerCompassCardProps {
  lang: UiLanguage;
  defaultDepartment: Department;
  onCardExported: (message: string) => void;
}

export function CareerCompassCard({
  lang,
  defaultDepartment,
  onCardExported,
}: CareerCompassCardProps) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [completedMilestones, setCompletedMilestones] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;
    void localVault.loadCareerCompass().then((saved) => {
      if (!active) return;
      if (saved.updatedAt > 0) {
        setAnswers(saved.answers);
        setCompletedMilestones(saved.completedMilestones);
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      void localVault.saveCareerCompass({ answers, completedMilestones });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [hydrated, answers, completedMilestones]);

  const result = useMemo(() => evaluateCareerCompass(answers), [answers]);

  const completedSet = useMemo(
    () => new Set(completedMilestones),
    [completedMilestones],
  );

  const toggleMilestone = (id: string) => {
    setCompletedMilestones((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id],
    );
  };

  const handleReset = () => {
    setAnswers({});
    setCompletedMilestones([]);
  };

  const canShareFiles =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleExportBlueprint = async (preferShare: boolean) => {
    if (result.answeredCount === 0) return;
    setExporting(true);
    try {
      const { exportCareerBlueprintCardPng } = await import(
        '../../utils/btebCardExport'
      );
      const outcome = await exportCareerBlueprintCardPng({
        trackTitleEn: result.trackTitleEn,
        trackTitleBn: result.trackTitleBn,
        summaryEn: result.summaryEn,
        summaryBn: result.summaryBn,
        readinessPct: result.readinessPct,
        milestones: result.milestones.map((m) => ({
          ...m,
          done: completedSet.has(m.id),
        })),
        department: defaultDepartment,
        lang,
        preferShare,
      });
      if (outcome === 'shared') {
        onCardExported(
          lang === 'bn'
            ? 'ক্যারিয়ার অ্যাকশন ব্লুপ্রিন্ট শেয়ার হয়েছে!'
            : 'Career Action Blueprint shared!',
        );
      } else if (outcome === 'downloaded') {
        onCardExported(
          lang === 'bn'
            ? 'ক্যারিয়ার অ্যাকশন ব্লুপ্রিন্ট PNG ডাউনলোড হয়েছে!'
            : 'Career Action Blueprint PNG downloaded!',
        );
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <section
      data-testid="career-compass-card"
      className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f] p-4 sm:p-5 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
            <Compass className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {lang === 'bn'
                ? 'ডুয়েট / সরকারি চাকরি / টেক ক্যারিয়ার কম্পাস'
                : 'DUET / Govt SAE / Tech Career Readiness Compass'}
            </span>
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {lang === 'bn'
              ? '৬টি দ্রুত প্রশ্নের উত্তর দাও — ১০০% অফলাইনে তোমার ডিভাইসে সেভ হবে এবং ৯:১৬ অ্যাকশন ব্লুপ্রিন্ট PNG তৈরি করবে।'
              : 'Answer 6 quick questions to get your tailored Diploma roadmap, saved offline on your device.'}
          </p>
        </div>
        {result.answeredCount > 0 && (
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[36px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-rose-500 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'রিসেট' : 'Reset'}</span>
          </button>
        )}
      </div>

      {/* 6 Quick Questions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {CAREER_COMPASS_QUESTIONS.map((q, idx) => (
          <fieldset
            key={q.id}
            className="rounded-xl border border-zinc-200/80 dark:border-white/[0.07] bg-stone-50/75 dark:bg-[#0b0e14] p-3.5 space-y-2"
          >
            <legend className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 px-1">
              {idx + 1}. {lang === 'bn' ? q.promptBn : q.promptEn}
            </legend>
            <div className="space-y-1.5">
              {q.options.map((opt) => {
                const selected = answers[q.id] === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    data-testid={`compass-${q.id}-${opt.id}`}
                    onClick={() =>
                      setAnswers((prev) => ({ ...prev, [q.id]: opt.id }))
                    }
                    className={`w-full min-h-[40px] px-3 py-2 rounded-lg border text-left text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'border-emerald-500 bg-emerald-600/12 text-emerald-800 dark:text-emerald-300'
                        : 'border-zinc-200/80 dark:border-white/[0.07] bg-white dark:bg-[#12161f] text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40'
                    }`}
                  >
                    {lang === 'bn' ? opt.labelBn : opt.labelEn}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>

      {/* Live Recommendation + Offline Milestone Checklist */}
      {result.answeredCount > 0 && (
        <div
          data-testid="career-compass-result"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                {lang === 'bn'
                  ? `প্রস্তাবিত ট্র্যাক (${result.answeredCount}/6 উত্তর)`
                  : `RECOMMENDED TRACK (${result.answeredCount}/6 ANSWERED)`}
              </p>
              <h3 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
                {lang === 'bn' ? result.trackTitleBn : result.trackTitleEn}
              </h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed max-w-2xl">
                {lang === 'bn' ? result.summaryBn : result.summaryEn}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-500/35 bg-white dark:bg-[#0b0e14] px-3.5 py-2 text-center shrink-0">
              <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                {lang === 'bn' ? 'প্রস্তুতি' : 'READINESS'}
              </p>
              <p className="font-mono text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                {result.readinessPct}%
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
              {lang === 'bn'
                ? '৫-ধাপের অ্যাকশন চেকলিস্ট (অফলাইন ভল্টে সেভ থাকবে):'
                : '5-Step Action Checklist (saved offline in your browser):'}
            </p>
            <div className="space-y-1.5">
              {result.milestones.map((m) => {
                const done = completedSet.has(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMilestone(m.id)}
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-left text-xs font-medium flex items-center gap-2.5 cursor-pointer transition-colors ${
                      done
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 line-through'
                        : 'border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0b0e14] text-zinc-800 dark:text-zinc-200 hover:border-emerald-500/40'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-zinc-400 shrink-0" />
                    )}
                    <span>{lang === 'bn' ? m.labelBn : m.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={exporting}
              data-testid="export-career-blueprint-btn"
              onClick={() => void handleExportBlueprint(false)}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>
                {lang === 'bn'
                  ? '৯:১৬ অ্যাকশন ব্লুপ্রিন্ট PNG ডাউনলোড'
                  : 'Download 9:16 Action Blueprint PNG'}
              </span>
            </button>
            {canShareFiles && (
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExportBlueprint(true)}
                className="min-h-[44px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#191e2a] text-xs font-semibold text-zinc-800 dark:text-zinc-100 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>{lang === 'bn' ? 'শেয়ার' : 'Share'}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
