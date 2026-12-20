import { useState } from 'react';
import { Download, Share, PlusSquare, WifiOff, X } from 'lucide-react';
import type { UiLanguage } from '../shared/i18n';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  lang: UiLanguage;
}

export function PWAInstallButton({ lang }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isInstallable) {
            void promptInstall();
          } else if (isIOS) {
            setShowIOSGuide(true);
          }
        }}
        data-testid="pwa-install-btn"
        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-teal-500/35 bg-teal-50/90 px-3.5 py-2 text-xs font-semibold text-teal-800 shadow-xs transition-transform active:scale-[0.98] hover:bg-teal-100/90 dark:border-teal-400/30 dark:bg-teal-500/12 dark:text-teal-200 dark:hover:bg-teal-500/20"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>{lang === 'bn' ? 'অ্যাপ ইনস্টল' : 'Install App'}</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/65 p-4 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={
            lang === 'bn'
              ? 'হোম স্ক্রিনে ইনস্টল করার গাইড'
              : 'Install on iPhone or iPad'
          }
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="animate-modal-in w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-[#0c1220]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                  {lang === 'bn'
                    ? 'হোম স্ক্রিনে অ্যাপ যোগ করুন'
                    : 'Add PolyChat to Home Screen'}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {lang === 'bn'
                    ? 'ফুল-স্ক্রিন নেটিভ অ্যাপের মতো ব্যবহার করতে নিচের ২টি ধাপ অনুসরণ করুন:'
                    : 'Launch full-screen like a native app in two quick taps:'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="mt-4 space-y-2.5 text-xs text-zinc-700 dark:text-zinc-300">
              <li className="flex items-center gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/70">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-300">
                  <Share className="h-4 w-4" />
                </span>
                <span>
                  {lang === 'bn'
                    ? '১. Safari-র নিচের Share আইকনে ট্যাপ করুন।'
                    : '1. Tap the Share button in Safari.'}
                </span>
              </li>
              <li className="flex items-center gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/70">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-300">
                  <PlusSquare className="h-4 w-4" />
                </span>
                <span>
                  {lang === 'bn'
                    ? '২. "Add to Home Screen" সিলেক্ট করে Add চাপুন।'
                    : '2. Scroll and tap "Add to Home Screen".'}
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white transition-transform active:scale-[0.98] hover:bg-teal-500"
            >
              {lang === 'bn' ? 'বুঝেছি' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator({ lang }: { lang: UiLanguage }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-indicator"
      className="fixed top-2.5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-500/40 bg-zinc-950/95 px-3.5 py-2 text-xs font-medium text-amber-200 shadow-lg backdrop-blur-md"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
      <span>
        {lang === 'bn'
          ? 'অফলাইন — ইন্টারনেট ফিরে এলেই যুক্ত হবে'
          : 'Offline — waiting for connection'}
      </span>
    </div>
  );
}
