import { useEffect } from 'react';
import { PhoneCall, X } from 'lucide-react';

interface SafetyHelpModalProps {
  open: boolean;
  onClose: () => void;
}

export function SafetyHelpModal({ open, onClose }: SafetyHelpModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-zinc-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-modal-in w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <h2
            id="help-modal-title"
            className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
          >
            Need Help? Bangladesh Safety Support
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close safety support dialog"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-5 space-y-4">
          <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            If you are feeling overwhelmed, unsafe, or dealing with an
            emergency, free and confidential help is available in Bangladesh.
          </p>

          <div className="space-y-3">
            <a
              href="tel:999"
              className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/35 p-4 hover:bg-rose-100/70 dark:hover:bg-rose-950/55 transition-colors"
            >
              <div className="space-y-0.5 min-w-0">
                <p className="text-sm font-semibold text-rose-900 dark:text-rose-100">
                  Bangladesh National Emergency Service
                </p>
                <p className="text-xs text-rose-700 dark:text-rose-300">
                  Police, Fire & Ambulance · 24/7 toll-free
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 text-white px-3.5 py-2 text-sm font-semibold shrink-0 tabular-nums">
                <PhoneCall className="w-4 h-4" aria-hidden="true" />
                999
              </span>
            </a>

            <a
              href="tel:+8809612119911"
              className="flex items-center justify-between gap-3 rounded-2xl border border-teal-200 dark:border-teal-900/70 bg-teal-50/70 dark:bg-teal-950/35 p-4 hover:bg-teal-100/70 dark:hover:bg-teal-950/55 transition-colors"
            >
              <div className="space-y-0.5 min-w-0">
                <p className="text-sm font-semibold text-teal-900 dark:text-teal-100">
                  Kaan Pete Roi
                </p>
                <p className="text-xs text-teal-700 dark:text-teal-300">
                  Free confidential emotional support helpline
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 text-white px-3 py-2 text-xs font-semibold shrink-0 tabular-nums whitespace-nowrap">
                <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                +880 9612-119911
              </span>
            </a>
          </div>
        </div>

        <div className="px-5 py-4 border-t border-zinc-100 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/50">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-sm font-medium transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
