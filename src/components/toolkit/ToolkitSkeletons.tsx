/**
 * Dark-graphite Skeleton Shimmer cards for zero-CLS loading states
 * across BTEB Result Finder, Institute Results, and Latest Results Feed.
 * Respects `prefers-reduced-motion` (`motion-reduce:animate-none`).
 */

export function ResultCardSkeleton() {
  return (
    <div
      data-testid="result-card-skeleton"
      aria-busy="true"
      aria-label="Loading result"
      className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-4 animate-pulse motion-reduce:animate-none"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2 flex-1">
          <div className="h-3 w-28 rounded-md bg-zinc-200/85 dark:bg-[#1e2433]" />
          <div className="h-6 w-48 rounded-lg bg-zinc-200 dark:bg-[#232a3b]" />
        </div>
        <div className="h-10 w-24 rounded-xl bg-zinc-200/90 dark:bg-[#1e2433]" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <div className="h-16 rounded-xl bg-stone-100 dark:bg-[#191e2a]" />
        <div className="h-16 rounded-xl bg-stone-100 dark:bg-[#191e2a]" />
        <div className="h-16 rounded-xl bg-stone-100 dark:bg-[#191e2a] col-span-2 sm:col-span-1" />
      </div>

      <div className="space-y-2 pt-1">
        <div className="h-3.5 w-36 rounded-md bg-zinc-200/80 dark:bg-[#1e2433]" />
        <div className="h-12 w-full rounded-xl bg-stone-100 dark:bg-[#191e2a]" />
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        <div className="h-10 w-36 rounded-xl bg-zinc-200/80 dark:bg-[#1e2433]" />
        <div className="h-10 w-28 rounded-xl bg-stone-100 dark:bg-[#191e2a]" />
      </div>
    </div>
  );
}

export function InstituteAnalyticsSkeleton() {
  return (
    <div
      data-testid="institute-analytics-skeleton"
      aria-busy="true"
      aria-label="Loading institute analytics"
      className="space-y-4 animate-pulse motion-reduce:animate-none"
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-20 rounded-2xl border border-zinc-200/80 dark:border-white/[0.06] bg-white dark:bg-[#12161f] p-3.5 space-y-2"
          >
            <div className="h-3 w-20 rounded bg-zinc-200/80 dark:bg-[#1e2433]" />
            <div className="h-6 w-24 rounded-md bg-zinc-200 dark:bg-[#232a3b]" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-2xl border border-zinc-200/80 dark:border-white/[0.06] bg-white dark:bg-[#12161f] p-4 space-y-2.5">
          <div className="h-10 w-full rounded-xl bg-stone-100 dark:bg-[#191e2a]" />
          {[0, 1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-14 w-full rounded-xl bg-stone-100/90 dark:bg-[#191e2a]"
            />
          ))}
        </div>
        <div className="lg:col-span-7 rounded-2xl border border-zinc-200/80 dark:border-white/[0.06] bg-white dark:bg-[#12161f] p-4 space-y-3">
          <div className="h-6 w-56 rounded-md bg-zinc-200 dark:bg-[#232a3b]" />
          <div className="h-3.5 w-40 rounded bg-zinc-200/75 dark:bg-[#1e2433]" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="h-12 rounded-xl bg-stone-100 dark:bg-[#191e2a]"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LatestFeedSkeleton() {
  return (
    <div
      data-testid="latest-feed-skeleton"
      aria-busy="true"
      aria-label="Loading latest results"
      className="space-y-3 animate-pulse motion-reduce:animate-none"
    >
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="rounded-xl border border-zinc-200/80 dark:border-white/[0.06] bg-stone-50/70 dark:bg-[#0b0e14] p-4 space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2 flex-1">
              <div className="h-4 w-3/4 max-w-xs rounded bg-zinc-200 dark:bg-[#232a3b]" />
              <div className="h-3 w-48 rounded bg-zinc-200/80 dark:bg-[#1e2433]" />
            </div>
            <div className="h-6 w-20 rounded-lg bg-zinc-200/80 dark:bg-[#1e2433]" />
          </div>
          <div className="h-2 w-full rounded-full bg-zinc-200/80 dark:bg-[#191e2a]" />
          <div className="flex flex-wrap gap-2">
            <div className="h-9 w-24 rounded-lg bg-zinc-200/80 dark:bg-[#1e2433]" />
            <div className="h-9 w-28 rounded-lg bg-stone-200/70 dark:bg-[#191e2a]" />
            <div className="h-9 w-24 rounded-lg bg-stone-200/70 dark:bg-[#191e2a]" />
          </div>
        </div>
      ))}
    </div>
  );
}
