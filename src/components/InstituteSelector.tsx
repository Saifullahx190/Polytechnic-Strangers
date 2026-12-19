import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import {
  ANY_INSTITUTE,
  INSTITUTE_DIVISIONS,
  OTHER_INSTITUTE,
} from '../shared/institutes';

interface InstituteSelectorProps {
  value: string;
  onChange: (institute: string) => void;
  helperText?: string | null;
}

export function InstituteSelector({
  value,
  onChange,
  helperText,
}: InstituteSelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);

    const handleMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    if (!normalizedQuery) return INSTITUTE_DIVISIONS;
    return INSTITUTE_DIVISIONS.map((group) => {
      const divisionMatches = group.division
        .toLowerCase()
        .includes(normalizedQuery);
      const institutes = divisionMatches
        ? group.institutes
        : group.institutes.filter((inst) =>
            inst.toLowerCase().includes(normalizedQuery),
          );
      return {
        division: group.division,
        institutes,
      };
    }).filter((group) => group.institutes.length > 0);
  }, [normalizedQuery]);

  const showAnyOption =
    !normalizedQuery || ANY_INSTITUTE.toLowerCase().includes(normalizedQuery);
  const showOtherOption =
    !normalizedQuery ||
    OTHER_INSTITUTE.toLowerCase().includes(normalizedQuery);

  const hasMatches =
    showAnyOption || showOtherOption || filteredGroups.length > 0;

  const handleSelect = (inst: string) => {
    onChange(inst);
    setOpen(false);
    setQuery('');
  };

  return (
    <div className="space-y-2" ref={containerRef}>
      <label
        htmlFor="institute-selector-trigger"
        className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100"
      >
        Institute{' '}
        <span className="font-normal text-zinc-500 dark:text-zinc-400">
          (Optional)
        </span>
      </label>

      <div className="relative">
        <button
          id="institute-selector-trigger"
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`Institute selector: ${value}`}
          onClick={() => setOpen((prev) => !prev)}
          className="w-full min-h-[44px] pl-3.5 pr-3 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-sm text-left text-zinc-900 dark:text-zinc-100 flex items-center justify-between gap-2 focus:outline-none focus:border-teal-600 dark:focus:border-teal-500 focus:ring-2 focus:ring-teal-600/20 transition-colors cursor-pointer"
        >
          <span className="truncate">{value}</span>
          <ChevronDown
            className={`w-4 h-4 shrink-0 text-zinc-500 dark:text-zinc-400 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {open && (
          <div
            role="dialog"
            aria-label="Choose Polytechnic Institute"
            className="absolute left-0 right-0 top-full mt-0.5 z-40 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden"
          >
          {/* Search Input */}
          <div className="p-2.5 border-b border-zinc-100 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/60">
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search polytechnic institute"
                placeholder="Search institute or division..."
                className="w-full min-h-[40px] pl-9 pr-9 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-teal-600 dark:focus:border-teal-500"
              />
              {query.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear institute search"
                  className="absolute right-0.5 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Grouped Scrollable Options */}
          <div
            role="listbox"
            aria-label="Polytechnic institutes"
            className="max-h-72 overflow-y-auto overscroll-contain p-1.5 space-y-2"
          >
            {showAnyOption && (
              <button
                type="button"
                role="option"
                aria-selected={value === ANY_INSTITUTE}
                onClick={() => handleSelect(ANY_INSTITUTE)}
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-left text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  value === ANY_INSTITUTE
                    ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-medium'
                    : 'text-zinc-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800'
                }`}
              >
                <span>{ANY_INSTITUTE}</span>
                {value === ANY_INSTITUTE && (
                  <Check className="w-4 h-4 shrink-0 text-teal-700 dark:text-teal-400" />
                )}
              </button>
            )}

            {filteredGroups.map((group) => (
              <div key={group.division} className="space-y-0.5">
                <p className="px-3 pt-2 pb-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  {group.division}
                </p>
                {group.institutes.map((inst) => {
                  const selected = value === inst;
                  return (
                    <button
                      key={inst}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => handleSelect(inst)}
                      className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-left text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-medium'
                          : 'text-zinc-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <span className="leading-snug">{inst}</span>
                      {selected && (
                        <Check className="w-4 h-4 shrink-0 text-teal-700 dark:text-teal-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))}

            {showOtherOption && (
              <div className="pt-1 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  type="button"
                  role="option"
                  aria-selected={value === OTHER_INSTITUTE}
                  onClick={() => handleSelect(OTHER_INSTITUTE)}
                  className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-left text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    value === OTHER_INSTITUTE
                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-medium'
                      : 'text-zinc-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <span>{OTHER_INSTITUTE}</span>
                  {value === OTHER_INSTITUTE && (
                    <Check className="w-4 h-4 shrink-0 text-teal-700 dark:text-teal-400" />
                  )}
                </button>
              </div>
            )}

            {!hasMatches && (
              <p className="px-3 py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
                No institute found for &ldquo;{query}&rdquo;
              </p>
            )}
          </div>
        </div>
        )}
      </div>

      {helperText && (
        <p className="text-xs text-teal-700 dark:text-teal-400">{helperText}</p>
      )}
    </div>
  );
}
