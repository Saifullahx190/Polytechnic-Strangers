import { ArrowLeft, Compass, FileSearch, GraduationCap } from 'lucide-react';
import type { UiLanguage } from '../shared/i18n';
import type { ToolkitTab } from './BtebToolkitScreen';

interface NotFoundScreenProps {
  requestedPath: string;
  lang: UiLanguage;
  onBackToHome: () => void;
  onOpenToolkitTab: (tab: ToolkitTab) => void;
}

export function NotFoundScreen({
  requestedPath,
  lang,
  onBackToHome,
  onOpenToolkitTab,
}: NotFoundScreenProps) {
  return (
    <div
      data-testid="not-found-screen"
      className="min-h-dvh flex items-center justify-center px-4 py-12 bg-stone-50 dark:bg-[#0b0e14] text-zinc-900 dark:text-zinc-100 blueprint-grid-bg"
    >
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-6 sm:p-8 text-center space-y-5">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
          <Compass className="w-6 h-6" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <p className="font-mono text-xs font-bold tracking-wider text-emerald-600 dark:text-emerald-400">
            HTTP 404
          </p>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">
            {lang === 'bn' ? 'পেজটি পাওয়া যায়নি' : 'Page Not Found'}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {lang === 'bn'
              ? `দুঃখিত, "${requestedPath}" ঠিকানাটি আমাদের পলিটেকনিক ডিরেক্টরিতে নেই।`
              : `We couldn’t find "${requestedPath}" in our Polytechnic directory or BTEB Toolkit.`}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            onClick={onBackToHome}
            className="w-full min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === 'bn' ? 'হোম পেজে ফিরে যাও' : 'Back to Home'}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onOpenToolkitTab('results')}
              className="min-h-[44px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-stone-50 dark:bg-[#191e2a] text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileSearch className="w-3.5 h-3.5 text-emerald-500" />
              <span>{lang === 'bn' ? 'BTEB রেজাল্ট' : 'BTEB Result'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenToolkitTab('institutes')}
              className="min-h-[44px] px-3 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-stone-50 dark:bg-[#191e2a] text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <GraduationCap className="w-3.5 h-3.5 text-emerald-500" />
              <span>{lang === 'bn' ? 'ইনস্টিটিউট' : 'Institutes'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default NotFoundScreen;
