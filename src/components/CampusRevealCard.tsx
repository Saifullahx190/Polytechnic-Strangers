import { useEffect, useState } from 'react';
import { Building2, ChevronDown, ChevronUp, RotateCw, ShieldCheck } from 'lucide-react';
import type { CampusRevealPayload } from '../shared/constants';
import { getDepartmentAccent } from '../shared/departmentTheme';

interface CampusRevealCardProps {
  reveal: CampusRevealPayload;
}

export function CampusRevealCard({ reveal }: CampusRevealCardProps) {
  const [flipped, setFlipped] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Trigger smooth 3D flip shortly after mutual reveal completes
  useEffect(() => {
    const timer = window.setTimeout(() => setFlipped(true), 80);
    return () => window.clearTimeout(timer);
  }, [reveal.revealedAt]);

  const strangerAccent = getDepartmentAccent(reveal.stranger.department);
  const yourAccent = getDepartmentAccent(reveal.you.department);

  if (collapsed) {
    return (
      <div
        data-testid="campus-reveal-card"
        className="mx-auto w-full max-w-xl animate-bubble-in"
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="w-full min-h-[42px] px-4 py-2 rounded-2xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 min-w-0 truncate">
            <Building2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
            <span className="truncate">
              Campus Reveal: {reveal.stranger.institute} · {reveal.stranger.department}
            </span>
          </span>
          <ChevronDown className="w-4 h-4 shrink-0 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid="campus-reveal-card"
      className="mx-auto w-full max-w-xl animate-bubble-in"
    >
      <div className="flip-scene w-full">
        <div className={`flip-card grid w-full ${flipped ? 'flip-card-flipped' : ''}`}>
          {/* Front Face (Sealed Double-Blind Blueprint Card) */}
          <div
            aria-hidden={flipped}
            className="flip-face col-start-1 row-start-1 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md p-5 flex flex-col items-center justify-center text-center min-h-[176px] space-y-2 shadow-xs"
          >
            <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Mutual Campus Reveal Unlocked
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              100% anonymous · Institute, Department &amp; Shift only
            </p>
          </div>

          {/* Back Face (Revealed Campus Info) */}
          <div
            aria-hidden={!flipped}
            className="flip-face flip-face-back col-start-1 row-start-1 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md p-4 sm:p-5 flex flex-col justify-between shadow-sm"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className={`w-4 h-4 shrink-0 ${strangerAccent.accentText}`} aria-hidden="true" />
                <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  Mutual Campus Reveal
                </p>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 hidden sm:inline">
                  · Anonymous
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setFlipped((prev) => !prev)}
                  aria-label="Flip campus reveal card"
                  className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  aria-label="Collapse campus reveal card"
                  className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
              {/* Stranger Campus Column */}
              <div className={`rounded-xl p-3 border ${strangerAccent.softBg} ${strangerAccent.softBorder}`}>
                <p className={`text-[11px] font-semibold ${strangerAccent.accentText}`}>
                  Stranger
                </p>
                <p className="mt-1 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-snug line-clamp-2">
                  {reveal.stranger.institute}
                </p>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                  {reveal.stranger.department} · {reveal.stranger.shift}
                </p>
              </div>

              {/* Your Campus Column */}
              <div className={`rounded-xl p-3 border ${yourAccent.softBg} ${yourAccent.softBorder}`}>
                <p className={`text-[11px] font-semibold ${yourAccent.accentText}`}>
                  You
                </p>
                <p className="mt-1 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-snug line-clamp-2">
                  {reveal.you.institute}
                </p>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                  {reveal.you.department} · {reveal.you.shift}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
