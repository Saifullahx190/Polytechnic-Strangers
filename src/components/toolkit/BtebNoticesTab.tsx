import { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  Clock,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import {
  DEFAULT_OFFICIAL_BTEB_LINKS,
  getExamCountdownDays,
  type BtebNoticeCategory,
  type BtebNoticeItem,
} from '../../shared/btebNotices';
import type { UiLanguage } from '../../shared/i18n';

interface BtebNoticesTabProps {
  lang: UiLanguage;
}

function getCategoryLabel(cat: BtebNoticeCategory, lang: UiLanguage): string {
  if (cat === 'exam_routine') {
    return lang === 'bn' ? 'পরীক্ষার রুটিন' : 'Exam Routine';
  }
  if (cat === 'result_alert') {
    return lang === 'bn' ? 'রেজাল্ট আপডেট' : 'Result Alert';
  }
  return lang === 'bn' ? 'অফিশিয়াল নোটিশ' : 'Official Notice';
}

export function BtebNoticesTab({ lang }: BtebNoticesTabProps) {
  const [notices, setNotices] = useState<BtebNoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotices = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch('/api/bteb-notices', { cache: 'no-cache' });
      if (res.ok) {
        const data = (await res.json()) as { notices?: BtebNoticeItem[] };
        if (Array.isArray(data.notices)) {
          setNotices(data.notices);
        }
      }
    } catch {
      // Keep graceful fallback links visible
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadNotices(false);
  }, []);

  const examRoutines = notices.filter((n) => n.category === 'exam_routine');
  const generalNotices = notices.filter((n) => n.category !== 'exam_routine');

  return (
    <section
      data-testid="toolkit-notices-panel"
      className="space-y-4"
    >
      <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#12161f] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'বিটিইবি পরীক্ষার রুটিন ও অফিশিয়াল নোটিশ বোর্ড'
                  : 'BTEB Exam Routine & Official Notice Board'}
              </span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {lang === 'bn'
                ? 'আসন্ন বিটিইবি সেমিস্টার পরীক্ষার লাইভ কাউন্টডাউন (বাংলাদেশ সময়) ও যাচাইকৃত HTTPS অফিশিয়াল লিংক।'
                : 'Live Bangladesh-time (BST) countdowns for upcoming BTEB exams and verified HTTPS official notices.'}
            </p>
          </div>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void loadNotices(true)}
            className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
            />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>

        {loading ? (
          <div className="rounded-xl border border-zinc-200/70 dark:border-white/[0.06] bg-stone-50 dark:bg-[#0b0e14] p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {lang === 'bn' ? 'নোটিশ লোড হচ্ছে…' : 'Loading BTEB notices…'}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Upcoming Exam Routine Cards with Live Countdown */}
            {examRoutines.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                  <span>
                    {lang === 'bn'
                      ? 'আসন্ন পরীক্ষার রুটিন ও কাউন্টডাউন'
                      : 'Upcoming Exam Routines & Countdowns'}
                  </span>
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {examRoutines.map((item) => {
                    const daysLeft = getExamCountdownDays(item.examDate);
                    return (
                      <article
                        key={item.id}
                        className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/75 dark:bg-[#0b0e14] p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                              {getCategoryLabel(item.category, lang)}
                            </span>
                            {daysLeft !== null && (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-bold tabular-nums ${
                                  daysLeft < 0
                                    ? 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                                    : daysLeft === 0
                                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                }`}
                              >
                                <Clock className="w-3 h-3" />
                                <span>
                                  {daysLeft < 0
                                    ? lang === 'bn'
                                      ? 'সম্পন্ন'
                                      : 'Completed'
                                    : daysLeft === 0
                                      ? lang === 'bn'
                                        ? 'আজ পরীক্ষা!'
                                        : 'Exam Today'
                                      : lang === 'bn'
                                        ? `${daysLeft} দিন বাকি`
                                        : `${daysLeft} days left`}
                                </span>
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">
                            {item.title}
                          </h3>
                          {(item.examDate || item.meta) && (
                            <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                              {[item.examDate, item.meta]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                        </div>

                        {item.officialUrl &&
                          item.officialUrl.startsWith('https://') && (
                            <a
                              href={item.officialUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>
                                {lang === 'bn'
                                  ? 'অফিশিয়াল রুটিন দেখো'
                                  : 'View Official Routine'}
                              </span>
                            </a>
                          )}
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Admin-Published Official Notices & Result Alerts */}
            {generalNotices.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {lang === 'bn'
                    ? 'সর্বশেষ বিটিইবি নোটিশ ও রেজাল্ট অ্যালার্ট'
                    : 'Latest BTEB Notices & Result Alerts'}
                </p>
                <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.06] rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/75 dark:bg-[#0b0e14]">
                  {generalNotices.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            {getCategoryLabel(item.category, lang)}
                          </span>
                          {item.meta && (
                            <span className="text-zinc-500 dark:text-zinc-400">
                              · {item.meta}
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {item.title}
                        </p>
                      </div>
                      {item.officialUrl &&
                        item.officialUrl.startsWith('https://') && (
                          <a
                            href={item.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[38px] px-3 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#191e2a] text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5 shrink-0"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>{lang === 'bn' ? 'লিংক' : 'Open'}</span>
                          </a>
                        )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Verified Permanent Official BTEB Links */}
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {lang === 'bn'
                  ? 'যাচাইকৃত অফিশিয়াল বিটিইবি পোর্টাল লিংক:'
                  : 'Verified Official BTEB Portal Links:'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEFAULT_OFFICIAL_BTEB_LINKS.map((link) => (
                  <a
                    key={link.id}
                    href={link.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/75 dark:bg-[#0b0e14] hover:border-emerald-500/40 p-3.5 flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {link.title}
                      </p>
                      <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {link.meta}
                      </p>
                    </div>
                    <ExternalLink className="w-4 h-4 text-emerald-500 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default BtebNoticesTab;
