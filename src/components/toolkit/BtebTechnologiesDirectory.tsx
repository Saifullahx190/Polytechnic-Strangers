import { useMemo, useState } from 'react';
import { Check, Copy, Layers, Search, X } from 'lucide-react';
import {
  BTEB_TECHNOLOGIES_2016,
  BTEB_TECHNOLOGIES_2022,
  filterBtebTechnologies,
  type BtebTechnologyRegulation,
} from '../../shared/btebTechnologies';
import type { UiLanguage } from '../../shared/i18n';

interface BtebTechnologiesDirectoryProps {
  lang: UiLanguage;
}

export function BtebTechnologiesDirectory({
  lang,
}: BtebTechnologiesDirectoryProps) {
  const [regulation, setRegulation] = useState<BtebTechnologyRegulation>('2022');
  const [query, setQuery] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const technologies = useMemo(
    () => filterBtebTechnologies({ regulation, query }),
    [regulation, query],
  );

  const handleCopyCode = async (code: string, nameEn: string) => {
    try {
      await navigator.clipboard.writeText(`${code} — ${nameEn}`);
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? null : prev));
      }, 1800);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  return (
    <div
      data-testid="bteb-technologies-directory"
      className="space-y-4"
    >
      {/* Top Filter Bar */}
      <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <h3 className="font-display text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'সম্পূর্ণ বিটিইবি টেকনোলজি কোড ডিরেক্টরি'
                  : 'Complete BTEB Technology Code Catalog'}
              </span>
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {lang === 'bn'
                ? 'প্রবিধান ২০২২-এর ৪১টি (২-ডিজিট কোড) এবং প্রবিধান ২০১৬-এর ৩৩টি (৩-ডিজিট কোড) অফিসিয়াল টেকনোলজি।'
                : 'All 41 Probidhan-2022 (2-digit) and 33 Probidhan-2016 (3-digit) official Diploma-in-Engineering technologies.'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="BTEB Technology Regulation"
            className="inline-flex rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] p-1 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={regulation === '2022'}
              data-testid="tech-reg-2022-btn"
              onClick={() => setRegulation('2022')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                regulation === '2022'
                  ? 'bg-emerald-600 text-white'
                  : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {lang === 'bn'
                ? `প্রবিধান ২০২২ (${BTEB_TECHNOLOGIES_2022.length})`
                : `Probidhan 2022 (${BTEB_TECHNOLOGIES_2022.length})`}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={regulation === '2016'}
              data-testid="tech-reg-2016-btn"
              onClick={() => setRegulation('2016')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                regulation === '2016'
                  ? 'bg-emerald-600 text-white'
                  : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {lang === 'bn'
                ? `প্রবিধান ২০১৬ (${BTEB_TECHNOLOGIES_2016.length})`
                : `Probidhan 2016 (${BTEB_TECHNOLOGIES_2016.length})`}
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            data-testid="tech-directory-search"
            placeholder={
              lang === 'bn'
                ? 'কোড বা টেকনোলজি নাম খুঁজো (যেমন: 85, CST, 666, Mechatronics, Marine)...'
                : 'Search technology code or name (e.g. 85, CST, 664, Mechatronics, Marine)...'
            }
            className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
          <span>
            {lang === 'bn'
              ? `${technologies.length}টি টেকনোলজি দেখানো হচ্ছে`
              : `Showing ${technologies.length} ${technologies.length === 1 ? 'technology' : 'technologies'}`}
          </span>
          <span>
            {regulation === '2022' ? '2-Digit Codes' : '3-Digit Codes'}
          </span>
        </div>
      </div>

      {/* Results Grid */}
      {technologies.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-8 text-center">
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            {lang === 'bn'
              ? `"${query}" এর সাথে কোনো টেকনোলজি মেলেনি।`
              : `No technologies matched "${query}".`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {technologies.map((tech) => {
            const isCopied = copiedCode === tech.code;
            return (
              <div
                key={`${tech.regulation}-${tech.code}`}
                className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] p-3.5 flex items-start justify-between gap-2.5 hover:border-emerald-500/35 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/12 border border-emerald-500/25 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {tech.code}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                      {tech.shortName}
                    </span>
                    {tech.equivalentCode && (
                      <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                        {regulation === '2022' ? '2016:' : '2022:'} {tech.equivalentCode}
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">
                    {tech.nameEn}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                    {tech.nameBn}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopyCode(tech.code, tech.nameEn)}
                  title={lang === 'bn' ? 'কোড কপি করো' : 'Copy code'}
                  aria-label={`Copy ${tech.code} ${tech.nameEn}`}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#0b0e14] text-zinc-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-500/40 shrink-0 cursor-pointer transition-colors"
                >
                  {isCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default BtebTechnologiesDirectory;
