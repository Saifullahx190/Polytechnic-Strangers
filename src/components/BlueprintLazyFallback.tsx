import React from 'react';

interface BlueprintLazyFallbackProps {
  variant?: 'fullscreen' | 'drawer' | 'inline';
  label?: string;
}

/**
 * Lightweight Dark Blueprint Suspense fallback designed for BD 4G networks.
 * Strictly matches Default Dark Mode (#090d16 / zinc-950) so lazy chunks
 * never cause a bright white flash while loading.
 */
export const BlueprintLazyFallback: React.FC<BlueprintLazyFallbackProps> = ({
  variant = 'fullscreen',
  label = 'Loading module…',
}) => {
  if (variant === 'inline') {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="lazy-fallback-inline"
        className="border-b border-zinc-200/80 dark:border-zinc-800/80 bg-stone-50/95 dark:bg-zinc-950/95 px-4 py-5 blueprint-grid-bg"
      >
        <div className="max-w-3xl mx-auto space-y-2.5 animate-pulse">
          <div className="flex items-center justify-between gap-3">
            <div className="h-3.5 w-36 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-6 w-20 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
          </div>
          <div className="h-36 w-full rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/70" />
          <span className="sr-only">{label}</span>
        </div>
      </div>
    );
  }

  if (variant === 'drawer') {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="lazy-fallback-drawer"
        className="fixed inset-0 z-50 flex justify-end bg-zinc-950/65 backdrop-blur-sm"
      >
        <div className="w-full max-w-2xl h-full bg-stone-50 dark:bg-zinc-950 border-l border-zinc-200 dark:border-zinc-800 p-5 space-y-4 blueprint-grid-bg">
          <div className="flex items-center justify-between gap-3 animate-pulse">
            <div className="h-6 w-48 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-10 w-10 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
          </div>
          <div className="h-28 w-full rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-zinc-800 animate-pulse" />
          <div className="h-28 w-full rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-zinc-800 animate-pulse" />
          <div className="h-28 w-full rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-zinc-800 animate-pulse" />
          <span className="sr-only">{label}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="lazy-fallback-fullscreen"
      className="min-h-dvh flex flex-col bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 blueprint-grid-bg"
    >
      <div className="h-14 sm:h-16 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-stone-50/90 dark:bg-zinc-950/90 px-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5 animate-pulse">
          <div className="w-8 h-8 rounded-xl bg-teal-700/30 dark:bg-teal-500/20 border border-teal-500/30" />
          <div className="h-4 w-40 rounded bg-zinc-200 dark:bg-zinc-800" />
        </div>
        <div className="h-8 w-20 rounded-xl bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
      </div>

      <div className="flex-1 max-w-5xl w-full mx-auto px-4 py-8 space-y-5 animate-pulse">
        <div className="space-y-2">
          <div className="h-3.5 w-32 rounded bg-teal-600/25 dark:bg-teal-500/20" />
          <div className="h-8 w-64 max-w-full rounded-lg bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-96 max-w-full rounded bg-zinc-200/80 dark:bg-zinc-800/80" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-64 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white/75 dark:bg-zinc-900/75" />
          <div className="h-64 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white/75 dark:bg-zinc-900/75" />
        </div>
        <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
          {label}
        </p>
      </div>
    </div>
  );
};
