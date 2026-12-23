import { useEffect, useState } from 'react';
import {
  BASELINE_AMBIENT_ITEMS,
  type AmbientActivityItem,
} from '../shared/activityTicker';
import type { UiLanguage } from '../shared/i18n';

interface AmbientActivityTickerProps {
  items?: AmbientActivityItem[];
  connected: boolean;
  lang: UiLanguage;
  variant?: 'card' | 'inline';
}

function formatRelativeAge(createdAt: number, now: number, lang: UiLanguage): string | null {
  if (!createdAt || createdAt <= 0) return null;
  const diffSec = Math.max(1, Math.floor((now - createdAt) / 1000));
  if (diffSec < 60) {
    return lang === 'bn' ? `${diffSec} সে.` : `${diffSec}s`;
  }
  const mins = Math.floor(diffSec / 60);
  return lang === 'bn' ? `${mins} মি.` : `${mins}m`;
}

export function AmbientActivityTicker({
  items,
  connected,
  lang,
  variant = 'card',
}: AmbientActivityTickerProps) {
  const feed =
    items && items.length > 0 ? items : BASELINE_AMBIENT_ITEMS;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setIndex(0);
  }, [feed.length, feed[0]?.id]);

  useEffect(() => {
    if (paused || feed.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % feed.length);
      setNow(Date.now());
    }, 4500);
    return () => window.clearInterval(timer);
  }, [paused, feed.length]);

  const activeItem = feed[index % feed.length] ?? feed[0];
  if (!activeItem) return null;

  const text = lang === 'bn' ? activeItem.textBn : activeItem.textEn;
  const ageLabel = formatRelativeAge(activeItem.createdAt, now, lang);

  return (
    <div
      data-testid="ambient-activity-ticker"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-live="polite"
      className={
        variant === 'inline'
          ? 'flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400 min-w-0'
          : 'flex items-center justify-between gap-2 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white/85 dark:bg-[#12161f]/90 px-3 py-2 text-xs text-zinc-700 dark:text-zinc-300'
      }
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
            connected ? 'bg-emerald-500' : 'bg-amber-400'
          }`}
          aria-hidden="true"
        />
        <span className="font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
          {lang === 'bn' ? 'লাইভ' : 'Live'}
        </span>
        <span
          className="text-zinc-300 dark:text-zinc-700 select-none shrink-0"
          aria-hidden="true"
        >
          ·
        </span>
        <span
          key={activeItem.id}
          data-testid="ambient-activity-text"
          className={
            variant === 'inline'
              ? 'animate-ticker-in truncate text-zinc-600 dark:text-zinc-400'
              : 'animate-ticker-in truncate font-medium text-zinc-800 dark:text-zinc-200'
          }
        >
          {text}
        </span>
      </div>

      {ageLabel && (
        <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
          {ageLabel}
        </span>
      )}
    </div>
  );
}
