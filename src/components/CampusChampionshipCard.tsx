import { useState } from 'react';
import { Flame, Trophy, Users } from 'lucide-react';
import type { CampusPulsePayload } from '../shared/campusPulse';
import {
  DEPT_BATTLE_BUCKETS,
  type ChampionshipWindow,
} from '../shared/championship';
import { ANY_INSTITUTE } from '../shared/institutes';
import type { UiLanguage } from '../shared/i18n';

interface CampusChampionshipCardProps {
  campusPulse: CampusPulsePayload;
  selectedInstitute: string;
  lang: UiLanguage;
  rallyToast?: string | null;
  onSelectInstitute: (institute: string) => void;
  onRallyCampus: (institute?: string) => void;
}

type ChampionshipTab = 'campuses' | 'departments';

function getBlueprintRankBadge(rank: number): {
  emoji: string;
  pillClass: string;
  barClass: string;
} {
  if (rank === 1) {
    return {
      emoji: '🥇',
      pillClass:
        'border-amber-400/70 bg-amber-500/15 text-amber-700 dark:text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.18)]',
      barClass: 'from-amber-400 via-yellow-400 to-amber-500',
    };
  }
  if (rank === 2) {
    return {
      emoji: '🥈',
      pillClass:
        'border-slate-400/60 bg-slate-500/15 text-slate-700 dark:text-slate-200',
      barClass: 'from-slate-300 to-cyan-400',
    };
  }
  if (rank === 3) {
    return {
      emoji: '🥉',
      pillClass:
        'border-orange-500/60 bg-orange-500/15 text-orange-700 dark:text-orange-300',
      barClass: 'from-orange-400 to-amber-500',
    };
  }
  return {
    emoji: `#${rank}`,
    pillClass:
      'border-zinc-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400',
    barClass: 'from-teal-500 to-cyan-400',
  };
}

export function CampusChampionshipCard({
  campusPulse,
  selectedInstitute,
  lang,
  rallyToast,
  onSelectInstitute,
  onRallyCampus,
}: CampusChampionshipCardProps) {
  const [activeTab, setActiveTab] = useState<ChampionshipTab>('campuses');
  const [timeWindow, setTimeWindow] = useState<ChampionshipWindow>('daily');

  const championship = campusPulse.championship;
  const board = championship ? championship[timeWindow] : null;
  const campuses = board?.campuses ?? [];
  const departments = board?.departments ?? [];

  // Fallback to legacy topInstitutes if championship snapshot hasn't arrived yet
  const displayCampuses =
    campuses.length > 0
      ? campuses
      : campusPulse.topInstitutes.map((item) => ({
          rank: item.rank,
          institute: item.institute,
          points: item.count * 2,
          activeCount: item.count,
          sharePct: item.sharePct,
        }));

  const rallyTargetInstitute =
    selectedInstitute !== ANY_INSTITUTE
      ? selectedInstitute
      : displayCampuses[0]?.institute;

  return (
    <div
      data-testid="campus-leaderboard"
      className="rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f] p-3.5 sm:p-4 space-y-3"
    >
      {/* Top Header + Daily / Weekly Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Trophy className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-display font-bold text-zinc-900 dark:text-zinc-100 truncate">
              {lang === 'bn'
                ? 'ক্যাম্পাস চ্যাম্পিয়নশিপ'
                : 'Campus Championship'}
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              {lang === 'bn'
                ? 'চ্যাট, আর্কেড জয় ও শেয়ারে পয়েন্ট বাড়ান'
                : 'Peaceful chats, Arcade wins & rallies earn points'}
            </p>
          </div>
        </div>

        <div
          className="inline-flex items-center rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-100/90 dark:bg-[#0b0e14] p-0.5 shrink-0"
          role="group"
          aria-label="Championship timeframe"
        >
          <button
            type="button"
            data-testid="championship-window-daily"
            onClick={() => setTimeWindow('daily')}
            className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
              timeWindow === 'daily'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            {lang === 'bn' ? 'আজকে' : 'Today'}
          </button>
          <button
            type="button"
            data-testid="championship-window-weekly"
            onClick={() => setTimeWindow('weekly')}
            className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
              timeWindow === 'weekly'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            {lang === 'bn' ? 'এই সপ্তাহ' : 'This Week'}
          </button>
        </div>
      </div>

      {/* Clean 2-Tab Toggle: Campuses vs Departments */}
      <div
        className="grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-stone-100/70 dark:bg-zinc-950/80 p-1"
        role="tablist"
        aria-label="Championship rankings"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'campuses'}
          data-testid="championship-tab-campuses"
          onClick={() => setActiveTab('campuses')}
          className={`min-h-[44px] sm:min-h-[38px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'campuses'
              ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 border border-zinc-200 dark:border-zinc-700 shadow-xs'
              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
          }`}
        >
          <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {lang === 'bn' ? 'ক্যাম্পাস (Top-10)' : 'Campuses'}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'departments'}
          data-testid="championship-tab-departments"
          onClick={() => setActiveTab('departments')}
          className={`min-h-[44px] sm:min-h-[38px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'departments'
              ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 border border-zinc-200 dark:border-zinc-700 shadow-xs'
              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
          }`}
        >
          <Flame className="w-3.5 h-3.5 text-cyan-500 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {lang === 'bn' ? 'ডিপার্টমেন্ট ব্যাটল' : 'Departments'}
          </span>
        </button>
      </div>

      {/* TAB 1: Top-10 Govt + Private Polytechnics Trophy Race */}
      {activeTab === 'campuses' && (
        <div className="space-y-2" data-testid="championship-campuses-list">
          {displayCampuses.length > 0 ? (
            <div className="space-y-2 max-h-[264px] overflow-y-auto pr-0.5">
              {displayCampuses.map((item) => {
                const isSelected = selectedInstitute === item.institute;
                const badge = getBlueprintRankBadge(item.rank);
                return (
                  <button
                    key={item.institute}
                    type="button"
                    onClick={() => onSelectInstitute(item.institute)}
                    className={`w-full text-left group rounded-xl px-2.5 py-2 border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-teal-500/70 bg-teal-500/10'
                        : 'border-zinc-200/70 dark:border-zinc-800/80 bg-stone-50/70 dark:bg-zinc-950/60 hover:border-teal-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className={`inline-flex items-center justify-center min-w-[26px] h-[22px] px-1 rounded-md border font-mono text-[11px] font-bold shrink-0 ${badge.pillClass}`}
                        >
                          {badge.emoji}
                        </span>
                        <span
                          className={`truncate font-semibold ${
                            isSelected
                              ? 'text-teal-700 dark:text-teal-300'
                              : 'text-zinc-800 dark:text-zinc-100 group-hover:text-teal-700 dark:group-hover:text-teal-300'
                          }`}
                        >
                          {item.institute}
                        </span>
                      </span>

                      <span className="inline-flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                        {item.activeCount > 0 && (
                          <span className="hidden min-[360px]:inline-flex items-center gap-0.5 text-[10px] text-emerald-700 dark:text-emerald-400">
                            <Users className="w-3 h-3" aria-hidden="true" />
                            {item.activeCount}
                          </span>
                        )}
                        <span className="text-[11px] font-bold text-zinc-800 dark:text-zinc-100">
                          {item.points}{' '}
                          <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                            pts
                          </span>
                        </span>
                      </span>
                    </div>

                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-zinc-200/80 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full w-full origin-left rounded-full bg-gradient-to-r ${badge.barClass} transition-transform duration-500`}
                        style={{
                          transform: `scaleX(${Math.max(0.08, item.sharePct / 100)})`,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/60 px-3 py-3 text-center space-y-1">
              <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {lang === 'bn'
                  ? 'আপনার পলিটেকনিক বেছে নিয়ে #১ ট্রফি রেস শুরু করুন!'
                  : 'Pick your Govt or Private Polytechnic to put your campus at #1!'}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {lang === 'bn'
                  ? '২+ মি. শান্তিপূর্ণ চ্যাট (+১৫) · আর্কেড জয় (+১০) · শেয়ার (+৫)'
                  : '2m+ peaceful chat (+15) · Arcade win (+10) · Campus rally (+5)'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Live Department Battle (CST, EEE, Civil, Mechanical, Electronics, Power/RAC/Others) */}
      {activeTab === 'departments' && (
        <div className="space-y-2" data-testid="championship-departments-list">
          {(departments.length > 0
            ? departments
            : DEPT_BATTLE_BUCKETS.map((meta, idx) => ({
                rank: idx + 1,
                id: meta.id,
                labelEn: meta.labelEn,
                labelBn: meta.labelBn,
                shortLabel: meta.shortLabel,
                points: 0,
                activeCount: 0,
                sharePct: 6,
              }))
          ).map((dept) => {
            const meta =
              DEPT_BATTLE_BUCKETS.find((b) => b.id === dept.id) ??
              DEPT_BATTLE_BUCKETS[DEPT_BATTLE_BUCKETS.length - 1];
            const badge = getBlueprintRankBadge(dept.rank);

            return (
              <div
                key={dept.id}
                data-testid={`dept-battle-row-${dept.id}`}
                className="rounded-xl px-2.5 py-2 border border-zinc-200/70 dark:border-zinc-800/80 bg-stone-50/70 dark:bg-zinc-950/60"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center min-w-[26px] h-[22px] px-1 rounded-md border font-mono text-[11px] font-bold shrink-0 ${badge.pillClass}`}
                    >
                      {badge.emoji}
                    </span>
                    <span className={`truncate font-semibold ${meta.accentClass}`}>
                      {lang === 'bn' ? dept.labelBn : dept.labelEn}
                    </span>
                  </span>

                  <span className="inline-flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                    {dept.activeCount > 0 && (
                      <span className="text-[10px] text-emerald-700 dark:text-emerald-400">
                        {dept.activeCount} live
                      </span>
                    )}
                    <span className="text-[11px] font-bold text-zinc-800 dark:text-zinc-100">
                      {dept.points}{' '}
                      <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                        pts
                      </span>
                    </span>
                  </span>
                </div>

                <div className="mt-1.5 h-1.5 w-full rounded-full bg-zinc-200/80 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className={`h-full w-full origin-left rounded-full bg-gradient-to-r ${meta.barClass} transition-transform duration-500`}
                    style={{
                      transform: `scaleX(${Math.max(0.06, dept.sharePct / 100)})`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer Scoring Legend + 1-Tap "📣 Rally Your Campus" Share Button */}
      <div className="pt-1 border-t border-zinc-200/70 dark:border-zinc-800/80 space-y-2">
        <div className="flex flex-col min-[380px]:flex-row items-stretch min-[380px]:items-center justify-between gap-2">
          <p className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
            {lang === 'bn'
              ? '+১৫ চ্যাট · +১০ আর্কেড · +৫ র‍্যালি'
              : '+15 2m chat · +10 Arcade · +5 Rally'}
          </p>

          <button
            type="button"
            data-testid="rally-campus-btn"
            onClick={() => onRallyCampus(rallyTargetInstitute)}
            className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-all active:scale-[0.98] cursor-pointer shrink-0"
          >
            <span>
              {lang === 'bn' ? '📣 ক্যাম্পাস র‍্যালি শেয়ার' : '📣 Rally Your Campus'}
            </span>
          </button>
        </div>

        {rallyToast && (
          <p
            role="status"
            data-testid="rally-campus-toast"
            className="animate-bubble-in text-xs font-medium text-emerald-700 dark:text-emerald-300 text-right"
          >
            ✓ {rallyToast}
          </p>
        )}
      </div>
    </div>
  );
}
