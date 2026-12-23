import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Share2,
  Trophy,
  X,
  Clock,
  Check,
  Building2,
  Layers,
  ArrowRight,
} from 'lucide-react';
import type { UiLanguage } from '../shared/i18n';
import {
  SHOWDOWN_DEPARTMENTS,
  formatShowdownCountdown,
  getNextMidnightBstMs,
  getShowdownDayKey,
  type CampusShowdownSnapshot,
} from '../shared/campusShowdown';

interface CampusShowdownDrawerProps {
  open: boolean;
  lang: UiLanguage;
  snapshot: CampusShowdownSnapshot | null | undefined;
  onClose: () => void;
  onStartChat?: () => void;
}

type ShowdownTab = 'departments' | 'sectors';

function buildFallbackSnapshot(nowMs: number): CampusShowdownSnapshot {
  const departments = SHOWDOWN_DEPARTMENTS.map((meta, idx) => ({
    rank: idx + 1,
    id: meta.id,
    shortLabel: meta.shortLabel,
    labelEn: meta.labelEn,
    labelBn: meta.labelBn,
    points: 0,
    actionsCount: 0,
    activeCount: 0,
    barScale: 0.06,
    sharePct: 0,
  }));
  return {
    dayKey: getShowdownDayKey(nowMs),
    nextResetAt: getNextMidnightBstMs(nowMs),
    totalPoints: 0,
    leaderDept: departments[0] ?? null,
    departments,
    sectors: {
      govt: { sector: 'govt', points: 0, actionsCount: 0, activeCount: 0, pct: 50 },
      private: { sector: 'private', points: 0, actionsCount: 0, activeCount: 0, pct: 50 },
      leader: 'tie',
    },
  };
}

export const CampusShowdownDrawer: React.FC<CampusShowdownDrawerProps> = ({
  open,
  lang,
  snapshot,
  onClose,
  onStartChat,
}) => {
  const [activeTab, setActiveTab] = useState<ShowdownTab>('departments');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [exportStatus, setExportStatus] = useState<'idle' | 'working' | 'done' | 'error'>('idle');
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const data = useMemo(
    () => snapshot ?? buildFallbackSnapshot(nowMs),
    [snapshot, nowMs],
  );

  // Live 1-second midnight BST countdown timer while drawer is open
  useEffect(() => {
    if (!open) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open]);

  // Body scroll lock, Escape close, and focus restoration
  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const raf = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      const prevEl = previousFocusRef.current;
      if (prevEl && typeof prevEl.focus === 'function' && document.contains(prevEl)) {
        prevEl.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  const countdown = formatShowdownCountdown(Math.max(0, data.nextResetAt - nowMs));
  const leader = data.leaderDept ?? data.departments[0] ?? null;
  const govtScale = Math.max(0.05, Math.min(0.95, data.sectors.govt.pct / 100));
  const privScale = Math.max(0.05, Math.min(0.95, data.sectors.private.pct / 100));

  const handleShareCard = async () => {
    if (exportStatus === 'working') return;
    setExportStatus('working');
    try {
      const { exportShowdownVictoryCardPng } = await import('../utils/showdownCardExport');
      const result = await exportShowdownVictoryCardPng({
        snapshot: data,
        lang,
        preferShare: true,
      });
      setExportStatus(result === 'failed' ? 'error' : 'done');
      window.setTimeout(() => setExportStatus('idle'), 2600);
    } catch {
      setExportStatus('error');
      window.setTimeout(() => setExportStatus('idle'), 2600);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/65 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? 'লাইভ ক্যাম্পাস শোডাউন' : 'Live Campus Showdown'}
      onClick={onClose}
      data-testid="campus-showdown-drawer"
    >
      <div
        className="animate-modal-in w-full max-w-xl max-h-[90dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#11151d] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3.5 border-b border-slate-200/80 dark:border-white/[0.07]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
                {lang === 'bn' ? '২৪/৭ ক্যাম্পাস শোডাউন' : '24/7 Campus Showdown'}
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {lang === 'bn'
                ? 'ডিপার্টমেন্ট ও সরকারি বনাম বেসরকারি লড়াই'
                : 'Department & Sector Tug-of-War'}
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            aria-label={lang === 'bn' ? 'শোডাউন বন্ধ করুন' : 'Close Campus Showdown'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Leader Crown + Midnight BST Reset Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 bg-slate-50/90 dark:bg-[#0b0e14]/70 border-b border-slate-200/70 dark:border-white/[0.06]">
          <div className="flex items-center gap-2 min-w-0">
            <Crown className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
              {lang === 'bn' ? 'আজকের শীর্ষে:' : "Today's Leader:"}{' '}
              <strong className="font-bold text-slate-950 dark:text-white">
                {leader ? (lang === 'bn' ? leader.labelBn : leader.shortLabel) : 'CST'}
              </strong>
              {leader && leader.points > 0 ? (
                <span className="ml-1.5 font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {leader.points.toLocaleString()} pts
                </span>
              ) : null}
            </span>
          </div>

          <div
            className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums"
            title={lang === 'bn' ? 'রাত ১২টা (BST) রিসেট কাউন্টডাউন' : 'Resets at midnight Bangladesh time (UTC+6)'}
          >
            <Clock className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
            <span>
              {lang === 'bn' ? 'রিসেট' : 'Resets'} {countdown} BST
            </span>
          </div>
        </div>

        {/* Segment Toggle: Departments | Govt vs. Private */}
        <div className="px-5 pt-3.5 pb-2">
          <div
            role="tablist"
            aria-label={lang === 'bn' ? 'শোডাউন ভিউ' : 'Showdown view'}
            className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-[#0b0e14] border border-slate-200/80 dark:border-white/[0.06]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'departments'}
              onClick={() => setActiveTab('departments')}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'departments'
                  ? 'bg-white dark:bg-[#191f2b] text-slate-950 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{lang === 'bn' ? '৮ ডিপার্টমেন্ট' : 'Departments'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sectors'}
              onClick={() => setActiveTab('sectors')}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'sectors'
                  ? 'bg-white dark:bg-[#191f2b] text-slate-950 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{lang === 'bn' ? 'সরকারি বনাম বেসরকারি' : 'Govt vs. Private'}</span>
            </button>
          </div>
        </div>

        {/* Scrollable Standings Content */}
        <div className="flex-1 overflow-y-auto px-5 py-3">
          {activeTab === 'departments' ? (
            <div className="space-y-2.5" data-testid="showdown-departments-list">
              {data.departments.map((dept) => {
                const isFirst = dept.rank === 1;
                const clampedScale = Math.max(0.04, Math.min(1, dept.barScale));
                return (
                  <div
                    key={dept.id}
                    className={`rounded-xl px-3.5 py-2.5 border transition-colors ${
                      isFirst
                        ? 'border-emerald-500/35 bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08]'
                        : 'border-slate-200/75 dark:border-white/[0.06] bg-slate-50/50 dark:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 text-left font-mono text-xs font-bold tabular-nums shrink-0 ${
                            isFirst
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          #{dept.rank}
                        </span>
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {lang === 'bn' ? dept.labelBn : dept.labelEn}
                        </span>
                        {isFirst && (
                          <Crown
                            className="w-3.5 h-3.5 text-amber-500 shrink-0"
                            aria-label={lang === 'bn' ? 'শীর্ষ ডিপার্টমেন্ট' : 'Leading department'}
                          />
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0 font-mono text-xs tabular-nums">
                        {dept.activeCount > 0 && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {dept.activeCount} {lang === 'bn' ? 'লাইভ' : 'live'}
                          </span>
                        )}
                        <span
                          className={`font-bold ${
                            isFirst
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {dept.points.toLocaleString()} pts
                        </span>
                      </div>
                    </div>

                    {/* GPU-composited transform: scaleX() progress bar */}
                    <div className="mt-2 h-2 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.07] overflow-hidden">
                      <div
                        className={`h-full w-full rounded-full origin-left transition-transform duration-500 ease-out motion-reduce:transition-none will-change-transform ${
                          isFirst
                            ? 'bg-emerald-500'
                            : dept.rank <= 3
                              ? 'bg-emerald-500/70 dark:bg-emerald-400/65'
                              : 'bg-slate-400/70 dark:bg-slate-500/70'
                        }`}
                        style={{ transform: `scaleX(${clampedScale})` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-2 space-y-5" data-testid="showdown-sectors-panel">
              {/* Tug-of-War Header Percentages */}
              <div className="flex items-end justify-between gap-4">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    {lang === 'bn' ? 'সরকারি পলিটেকনিক' : 'Govt Polytechnic'}
                  </span>
                  <div className="mt-0.5 font-mono text-3xl font-extrabold text-slate-950 dark:text-white tabular-nums">
                    {data.sectors.govt.pct}%
                  </div>
                </div>

                <div className="text-right">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                    {lang === 'bn' ? 'বেসরকারি পলিটেকনিক' : 'Private Polytechnic'}
                  </span>
                  <div className="mt-0.5 font-mono text-3xl font-extrabold text-slate-950 dark:text-white tabular-nums">
                    {data.sectors.private.pct}%
                  </div>
                </div>
              </div>

              {/* Dual GPU-composited scaleX Tug-of-War Track */}
              <div className="relative h-5 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 w-full bg-emerald-500 origin-left transition-transform duration-500 ease-out motion-reduce:transition-none will-change-transform"
                  style={{ transform: `scaleX(${govtScale})` }}
                />
                <div
                  className="absolute inset-y-0 right-0 w-full bg-sky-500 origin-right transition-transform duration-500 ease-out motion-reduce:transition-none will-change-transform"
                  style={{ transform: `scaleX(${privScale})` }}
                />
                <div
                  className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-0.5 bg-white/80 dark:bg-[#0b0e14]/90 pointer-events-none"
                  aria-hidden="true"
                />
              </div>

              {/* Clean Side-by-Side Comparison Metrics */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.05] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {lang === 'bn' ? 'সরকারি সেক্টর' : 'Govt Sector'}
                    </span>
                    {data.sectors.leader === 'govt' && (
                      <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <div className="mt-2 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {data.sectors.govt.points.toLocaleString()} pts
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {data.sectors.govt.actionsCount}{' '}
                    {lang === 'bn' ? 'ভেরিফায়েড একশন' : 'verified actions'}
                    {data.sectors.govt.activeCount > 0
                      ? ` · ${data.sectors.govt.activeCount} ${lang === 'bn' ? 'লাইভ' : 'live'}`
                      : ''}
                  </p>
                </div>

                <div className="rounded-xl border border-sky-500/25 bg-sky-500/[0.05] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {lang === 'bn' ? 'বেসরকারি সেক্টর' : 'Private Sector'}
                    </span>
                    {data.sectors.leader === 'private' && (
                      <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <div className="mt-2 font-mono text-xl font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                    {data.sectors.private.points.toLocaleString()} pts
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {data.sectors.private.actionsCount}{' '}
                    {lang === 'bn' ? 'ভেরিফায়েড একশন' : 'verified actions'}
                    {data.sectors.private.activeCount > 0
                      ? ` · ${data.sectors.private.activeCount} ${lang === 'bn' ? 'লাইভ' : 'live'}`
                      : ''}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Subtle Transparent Scoring Line */}
          <p className="mt-4 pt-3 border-t border-slate-200/70 dark:border-white/[0.06] text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'পয়েন্ট অটো-যুক্ত হয়: শান্তিপূর্ণ ৬০ সে.+ আড্ডা (+১৫), আর্কেড জয় (+১২), ফোকাস স্প্রিন্ট (+২০), ভাইভা ডুয়েল (+১০)। ১০০% অ্যানোনিমাস।'
              : 'Auto-scored on verified actions: 60s+ peaceful chat (+15), Arcade win (+12), Focus sprint (+20), Viva Duel (+10). Zero-PII daily BST totals.'}
          </p>
        </div>

        {/* Footer Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3.5 border-t border-slate-200/80 dark:border-white/[0.07] bg-slate-50/80 dark:bg-[#0b0e14]/85">
          <button
            type="button"
            onClick={handleShareCard}
            disabled={exportStatus === 'working'}
            data-testid="share-dept-standings-btn"
            className="flex-1 min-w-[200px] min-h-[44px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {exportStatus === 'done' ? (
              <>
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {lang === 'bn' ? '৯:১৬ কার্ড সেভ হয়েছে' : '9:16 Card Ready'}
                </span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {exportStatus === 'working'
                    ? lang === 'bn'
                      ? 'কার্ড তৈরি হচ্ছে...'
                      : 'Rendering Card...'
                    : lang === 'bn'
                      ? 'ডিপার্টমেন্ট র‍্যাঙ্ক শেয়ার করো'
                      : 'Share Dept Standings'}
                </span>
              </>
            )}
          </button>

          {onStartChat && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartChat();
              }}
              className="min-h-[44px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/[0.1] text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              <span>{lang === 'bn' ? 'আড্ডা শুরু' : 'Earn Points'}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default CampusShowdownDrawer;
