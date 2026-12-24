import { useEffect, useReducer } from 'react';
import { WifiOff, X } from 'lucide-react';
import {
  createOfflineStatusState,
  getOfflineBannerModel,
  reduceOfflineStatusState,
} from '../shared/btebNavUx';
import type { UiLanguage } from '../shared/i18n';

interface OfflineResilienceBannerProps {
  lang: UiLanguage;
}

/**
 * Calm, dismissible slim banner shown ONLY when the browser drops offline.
 * Built for Bangladesh mobile data: reassures students that cached results,
 * GPA/CGPA calculators, Booklists & Pass Rescue continue working offline.
 * Renders null when online (zero layout shift).
 */
export function OfflineResilienceBanner({
  lang,
}: OfflineResilienceBannerProps) {
  const [state, dispatch] = useReducer(
    reduceOfflineStatusState,
    typeof navigator !== 'undefined' ? navigator.onLine : true,
    createOfflineStatusState,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => dispatch({ type: 'online' });
    const handleOffline = () => dispatch({ type: 'offline' });
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const banner = getOfflineBannerModel(state, lang);
  if (!banner.visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-resilience-banner"
      className="border-b border-amber-300/70 dark:border-amber-500/25 bg-amber-50/95 dark:bg-[#171b24] text-amber-950 dark:text-amber-200"
    >
      <div className="max-w-5xl mx-auto px-3.5 sm:px-6 py-2 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0 text-xs leading-snug">
          <WifiOff
            className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
            aria-hidden="true"
          />
          <p className="font-medium">{banner.message}</p>
        </div>
        <button
          type="button"
          onClick={() => dispatch({ type: 'dismiss' })}
          data-testid="dismiss-offline-banner-btn"
          aria-label={lang === 'bn' ? 'বার্তাটি বন্ধ করো' : 'Dismiss offline notice'}
          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-amber-800/80 dark:text-amber-300/80 hover:bg-amber-200/50 dark:hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
