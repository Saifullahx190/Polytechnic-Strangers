import { useEffect, useState } from 'react';
import { Flag, X } from 'lucide-react';
import { REPORT_REASONS, type ReportReason } from '../shared/constants';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitReport: (reason: ReportReason) => void;
}

export function ReportModal({
  open,
  onClose,
  onSubmitReport,
}: ReportModalProps) {
  const [selectedReason, setSelectedReason] = useState<ReportReason>(
    REPORT_REASONS[0],
  );

  useEffect(() => {
    if (open) {
      setSelectedReason(REPORT_REASONS[0]);
    }
  }, [open]);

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
      aria-labelledby="report-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-modal-in w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Flag
              className="w-4 h-4 text-rose-600 dark:text-rose-400"
              aria-hidden="true"
            />
            <h2
              id="report-modal-title"
              className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Report & Next
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel report"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmitReport(selectedReason);
          }}
          className="px-5 py-4 space-y-4"
        >
          <p className="text-xs sm:text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            Select a reason. Only the last 20 messages of this chat are logged
            for safety review. This stranger will be blocked from re-matching
            you in this session.
          </p>

          <fieldset className="space-y-2">
            <legend className="sr-only">Report reason</legend>
            {REPORT_REASONS.map((reason) => {
              const active = selectedReason === reason;
              return (
                <label
                  key={reason}
                  className={`flex items-center gap-3 min-h-[48px] px-4 py-2.5 rounded-xl border text-sm font-medium cursor-pointer transition-colors ${
                    active
                      ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100'
                      : 'border-zinc-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/60 text-zinc-800 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="report-reason"
                    value={reason}
                    checked={active}
                    onChange={() => setSelectedReason(reason)}
                    className="w-4 h-4 accent-rose-600 cursor-pointer"
                  />
                  <span>{reason}</span>
                </label>
              );
            })}
          </fieldset>

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] px-4 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-sm font-medium text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Submit Report & Next
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
