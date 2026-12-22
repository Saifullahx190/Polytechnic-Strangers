import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { formatCountdown } from '../shared/validation';
import type { SponsorConfig } from '../shared/sponsor';
import type { UiLanguage } from '../shared/i18n';
import { VIVA_QUESTION_BANK, type VivaQuestion } from '../shared/vivaDuel';
import { AdSlot } from './AdSlot';

interface CooldownPauseCardProps {
  remainingMs: number;
  /** Total duration of the cooldown window in ms (defaults to 5 minutes). */
  totalDurationMs?: number;
  /** Brief explanation shown next to the countdown ring. */
  reasonEn?: string;
  reasonBn?: string;
  lang: UiLanguage;
  sponsor?: SponsorConfig | null;
  testId?: string;
}

const DEFAULT_COOLDOWN_TOTAL_MS = 5 * 60 * 1000;
const RING_RADIUS = 19;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function pickNextPracticeQuestion(excludeId?: string): VivaQuestion {
  const pool =
    excludeId && VIVA_QUESTION_BANK.length > 1
      ? VIVA_QUESTION_BANK.filter((q) => q.id !== excludeId)
      : VIVA_QUESTION_BANK;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] ?? VIVA_QUESTION_BANK[0];
}

/**
 * Upgraded minor cooldown card (2–5 min temporary pause) featuring:
 * - Precision SVG countdown ring
 * - Optional Direct Sponsor Spotlight (VITE_SPONSOR_NAME / URL / TAGLINE)
 * - Built-in "Practice BTEB Viva Quiz" solo drawer so students stay productive
 * - Optional non-incentivized `<AdSlot placement="cooldown" />` (never unlocks/skips timer)
 */
export function CooldownPauseCard({
  remainingMs,
  totalDurationMs = DEFAULT_COOLDOWN_TOTAL_MS,
  reasonEn = 'Sending paused for 5 minutes (Strike 2/3). A 3rd strike triggers an automatic 30-minute IP ban.',
  reasonBn = '৫ মিনিটের জন্য মেসেজ পাঠানো বিরতিতে আছে (স্ট্রাইক ২/৩)। ৩য় স্ট্রাইকে স্বয়ংক্রিয় ৩০ মিনিটের আইপি ব্যান হবে।',
  lang,
  sponsor = null,
  testId = 'safety-cooldown-banner',
}: CooldownPauseCardProps) {
  const [quizOpen, setQuizOpen] = useState(false);
  const [question, setQuestion] = useState<VivaQuestion>(() =>
    pickNextPracticeQuestion(),
  );
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });

  const clampedTotal = Math.max(remainingMs, totalDurationMs, 1000);
  const progress = Math.max(0, Math.min(1, remainingMs / clampedTotal));
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress);

  const options = useMemo(
    () => (lang === 'bn' ? question.optionsBn : question.optionsEn),
    [lang, question],
  );

  const handleSelectOption = (idx: number) => {
    if (selectedIdx !== null) return;
    setSelectedIdx(idx);
    setScore((prev) => ({
      right: prev.right + (idx === question.correctIndex ? 1 : 0),
      total: prev.total + 1,
    }));
  };

  const handleNextQuestion = () => {
    setQuestion((prev) => pickNextPracticeQuestion(prev.id));
    setSelectedIdx(null);
  };

  return (
    <div
      role="alert"
      data-testid={testId}
      className="rounded-2xl border border-rose-300/80 dark:border-rose-500/30 bg-rose-50/90 dark:bg-[#12161f] p-3 sm:p-3.5 space-y-2.5 text-zinc-900 dark:text-zinc-100"
    >
      {/* Top Row: SVG Countdown Ring + Explanation + Viva Practice Trigger */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {/* SVG Countdown Ring */}
          <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
            <svg
              className="w-12 h-12 -rotate-90"
              viewBox="0 0 46 46"
              aria-hidden="true"
            >
              <circle
                cx="23"
                cy="23"
                r={RING_RADIUS}
                fill="none"
                strokeWidth="3"
                className="stroke-rose-200 dark:stroke-white/[0.08]"
              />
              <circle
                cx="23"
                cy="23"
                r={RING_RADIUS}
                fill="none"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                className="stroke-rose-600 dark:stroke-rose-400 transition-[stroke-dashoffset] duration-500 ease-linear"
              />
            </svg>
            <span
              data-testid="cooldown-timer"
              className="absolute font-mono text-[11px] font-bold tabular-nums text-rose-700 dark:text-rose-300"
            >
              {formatCountdown(remainingMs)}
            </span>
          </div>

          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-semibold text-rose-800 dark:text-rose-200 leading-snug">
              {lang === 'bn' ? reasonBn : reasonEn}
            </p>
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
              {lang === 'bn'
                ? 'টাইমার শেষ হলেই স্বাভাবিকভাবে মেসেজ পাঠানো যাবে।'
                : 'Messaging resumes automatically once the countdown finishes.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="cooldown-viva-practice-btn"
          onClick={() => setQuizOpen((prev) => !prev)}
          className="min-h-[38px] px-2.5 sm:px-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">
            {lang === 'bn' ? 'BTEB ভাইভা প্র্যাকটিস' : 'Practice BTEB Viva Quiz'}
          </span>
          <span className="sm:hidden">
            {lang === 'bn' ? 'ভাইভা' : 'Viva Quiz'}
          </span>
        </button>
      </div>

      {/* Built-In Solo BTEB Viva Practice Quiz Panel */}
      {quizOpen && (
        <div
          data-testid="cooldown-viva-quiz-panel"
          className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#191e2a] p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              {lang === 'bn' ? 'BTEB ভাইভা কুইজ' : 'BTEB Viva Practice'}
              {score.total > 0 && (
                <span className="ml-2 text-zinc-500 dark:text-zinc-400 tabular-nums">
                  ({score.right}/{score.total})
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={() => setQuizOpen(false)}
              aria-label="Close Viva Practice Quiz"
              className="p-1 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 leading-snug">
            {lang === 'bn' ? question.promptBn : question.promptEn}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {options.map((opt, idx) => {
              const revealed = selectedIdx !== null;
              const isCorrect = idx === question.correctIndex;
              const isPicked = idx === selectedIdx;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={revealed}
                  onClick={() => handleSelectOption(idx)}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-left text-xs font-medium flex items-center justify-between gap-2 transition-colors ${
                    revealed
                      ? isCorrect
                        ? 'border-emerald-500/60 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                        : isPicked
                          ? 'border-rose-500/60 bg-rose-500/12 text-rose-700 dark:text-rose-300'
                          : 'border-zinc-200/70 dark:border-white/[0.06] bg-stone-50/50 dark:bg-[#12161f]/60 text-zinc-500 dark:text-zinc-400'
                      : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#12161f] hover:border-emerald-500/40 text-zinc-800 dark:text-zinc-200 cursor-pointer'
                  }`}
                >
                  <span className="leading-snug">{opt}</span>
                  {revealed && isCorrect && (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                  )}
                  {revealed && isPicked && !isCorrect && (
                    <XCircle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                  )}
                </button>
              );
            })}
          </div>

          {selectedIdx !== null && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleNextQuestion}
                className="min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn' ? 'পরবর্তী প্রশ্ন' : 'Next Question'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Optional Direct Sponsor Spotlight */}
      {sponsor && (
        <div
          data-testid="sponsor-spotlight-cooldown"
          className="rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#191e2a]/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="min-w-0">
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mr-2">
              {lang === 'bn' ? 'স্পনসর স্পটলাইট' : 'Campus Partner'}
            </span>
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {sponsor.name}
            </span>
            {sponsor.tagline && (
              <span className="text-zinc-600 dark:text-zinc-400 ml-1.5">
                — {sponsor.tagline}
              </span>
            )}
          </div>
          {sponsor.url && (
            <a
              href={sponsor.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-2 shrink-0"
            >
              <span>{lang === 'bn' ? 'ভিজিট' : 'Visit'}</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      {/* Optional Policy-Safe Non-Incentivized AdSlot (renders null when unset) */}
      <AdSlot placement="cooldown" lang={lang} />
    </div>
  );
}
