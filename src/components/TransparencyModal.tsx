import { useEffect, useState } from 'react';
import {
  EyeOff,
  Lock,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  PRIVACY_BANNER_TEXT,
  type SafetyTransparencyStats,
  type SafetyTransparencySummary,
} from '../shared/transparency';
import { getUiStrings, type UiLanguage } from '../shared/i18n';

interface TransparencyModalProps {
  open: boolean;
  onClose: () => void;
  lang: UiLanguage;
  liveSummary?: SafetyTransparencySummary;
}

export function TransparencyModal({
  open,
  onClose,
  lang,
  liveSummary,
}: TransparencyModalProps) {
  const s = getUiStrings(lang);
  const [fetched, setFetched] = useState<SafetyTransparencyStats | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);

    fetch('/api/transparency', { credentials: 'omit' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SafetyTransparencyStats | null) => {
        if (!cancelled && data && typeof data.messagesAutoBlockedSinceStart === 'number') {
          setFetched(data);
        }
      })
      .catch(() => {
        // Fallback smoothly to live broadcast summary if offline
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const blockedToday =
    liveSummary?.messagesAutoBlockedToday ??
    fetched?.messagesAutoBlockedToday ??
    0;
  const blockedTotal = Math.max(
    liveSummary?.messagesAutoBlockedSinceStart ?? 0,
    fetched?.messagesAutoBlockedSinceStart ?? 0,
  );
  const activeShields =
    liveSummary?.activeAutomatedShields ??
    fetched?.activeAutomatedShields ??
    0;
  const autoBlurredToday =
    liveSummary?.autoBlurredToday ?? fetched?.autoBlurredToday ?? 0;
  const dateKey = liveSummary?.dateKey ?? fetched?.dateKey ?? 'BST';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-zinc-950/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transparency-modal-title"
      data-testid="transparency-modal"
      onClick={onClose}
    >
      <div
        className="animate-modal-in w-full sm:max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-5 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-teal-500/15 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="transparency-modal-title"
                className="text-base font-semibold text-zinc-900 dark:text-zinc-50 truncate"
              >
                {s.transparencyTitle}
              </h2>
              <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                {s.transparencyLiveSub} · {dateKey}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close safety and transparency modal"
            data-testid="close-transparency-modal-btn"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
          {/* Privacy Guarantees Strip */}
          <div
            data-testid="transparency-guarantees"
            className="rounded-xl border border-teal-500/35 bg-teal-50/70 dark:bg-teal-950/35 px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-teal-900 dark:text-teal-100"
          >
            <Lock className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" />
            <span className="leading-snug">
              {fetched?.privacyBanner ?? PRIVACY_BANNER_TEXT}
            </span>
          </div>

          {/* Live Anonymized Aggregate Counters */}
          <div className="grid grid-cols-2 gap-2.5">
            <div
              data-testid="transparency-blocked-stat"
              className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/70 p-3.5 space-y-1"
            >
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 leading-tight">
                {s.transparencyBlockedLabel}
              </p>
              <p className="font-mono text-2xl font-bold text-zinc-900 dark:text-zinc-50 tabular-nums">
                {loading && !liveSummary && !fetched ? '—' : blockedToday}
              </p>
              <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                {blockedTotal} {s.transparencySinceStart}
              </p>
            </div>

            <div
              data-testid="transparency-shields-stat"
              className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/70 p-3.5 space-y-1"
            >
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 leading-tight">
                {s.transparencyShieldsLabel}
              </p>
              <p className="font-mono text-2xl font-bold text-teal-700 dark:text-teal-400 tabular-nums">
                {loading && !liveSummary && !fetched ? '—' : activeShields}
              </p>
              <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                {autoBlurredToday} {s.transparencyBlurredToday}
              </p>
            </div>
          </div>

          {/* How Our Automated Safety Shields Work */}
          <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/50 p-3.5 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
              {s.transparencyHowItWorks}
            </h3>
            <ul className="space-y-2 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              <li className="flex items-start gap-2">
                <EyeOff
                  className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{s.transparencyAutoBlurDesc}</span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldAlert
                  className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{s.transparencyThreeStrikeDesc}</span>
              </li>
            </ul>
          </div>

          {/* 1-Tap Bangladesh Helplines */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {s.transparencyHelplinesTitle}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href="tel:999"
                data-testid="transparency-helpline-999"
                className="min-h-[48px] flex items-center justify-between gap-2 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/35 px-3.5 py-2.5 hover:bg-rose-100/70 dark:hover:bg-rose-950/55 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-rose-900 dark:text-rose-100 truncate">
                    {s.helplineEmergency}
                  </p>
                  <p className="text-[11px] text-rose-700 dark:text-rose-300">
                    24/7 Toll-Free
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg bg-rose-600 text-white px-2.5 py-1.5 text-xs font-mono font-bold shrink-0 tabular-nums">
                  <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                  999
                </span>
              </a>

              <a
                href="tel:+8809612119911"
                data-testid="transparency-helpline-kpr"
                className="min-h-[48px] flex items-center justify-between gap-2 rounded-xl border border-teal-200 dark:border-teal-900/70 bg-teal-50/70 dark:bg-teal-950/35 px-3.5 py-2.5 hover:bg-teal-100/70 dark:hover:bg-teal-950/55 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-teal-900 dark:text-teal-100 truncate">
                    Kaan Pete Roi
                  </p>
                  <p className="text-[11px] text-teal-700 dark:text-teal-300">
                    +880 9612-119911
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg bg-teal-700 text-white px-2.5 py-1.5 text-xs font-semibold shrink-0">
                  <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                  {s.callNow}
                </span>
              </a>
            </div>
          </div>
        </div>

        {/* Footer Close CTA */}
        <div className="shrink-0 px-5 py-3.5 border-t border-zinc-100 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/50 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-sm font-medium transition-colors cursor-pointer"
          >
            {s.closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
