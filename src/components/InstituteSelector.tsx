import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  ChevronDown,
  PlusCircle,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ALL_DIRECTORY_ITEMS,
  ANY_INSTITUTE,
  CUSTOM_INSTITUTE_MAX_LEN,
  CUSTOM_INSTITUTE_MIN_LEN,
  GOVT_INSTITUTE_COUNT,
  OTHER_INSTITUTE,
  PRIVATE_INSTITUTE_COUNT,
  filterInstitutesByQueryAndType,
  getInstituteType,
  validateCustomInstituteName,
  type InstituteFilterTab,
} from '../shared/institutes';
import type { UiLanguage } from '../shared/i18n';

interface InstituteSelectorProps {
  value: string;
  onChange: (institute: string) => void;
  helperText?: string | null;
  lang?: UiLanguage;
  label?: string;
  compact?: boolean;
  triggerTestId?: string;
}

export function InstituteSelector({
  value,
  onChange,
  helperText,
  lang = 'en',
  label,
  compact = false,
  triggerTestId = 'institute-selector-trigger',
}: InstituteSelectorProps) {
  const triggerId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<InstituteFilterTab>('all');
  const [customMode, setCustomMode] = useState(false);
  const [customDraft, setCustomDraft] = useState('');
  const [customTouched, setCustomTouched] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const customInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      if (customMode) {
        customInputRef.current?.focus();
      } else {
        searchInputRef.current?.focus();
      }
    }, 10);

    const handleMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setCustomMode(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (customMode) {
          setCustomMode(false);
        } else {
          setOpen(false);
        }
      }
    };

    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, customMode]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredGroups = useMemo(
    () => filterInstitutesByQueryAndType({ query, typeFilter }),
    [query, typeFilter],
  );

  const showAnyOption =
    typeFilter === 'all' &&
    (!normalizedQuery || ANY_INSTITUTE.toLowerCase().includes(normalizedQuery));
  const showOtherOption =
    typeFilter !== 'govt' &&
    (!normalizedQuery ||
      OTHER_INSTITUTE.toLowerCase().includes(normalizedQuery));

  const hasMatches =
    showAnyOption || showOtherOption || filteredGroups.length > 0;

  const selectedType = useMemo(() => getInstituteType(value), [value]);

  const customValidation = useMemo(
    () => validateCustomInstituteName(customDraft),
    [customDraft],
  );
  const customDraftLen = customDraft.trim().length;

  const handleSelect = (inst: string) => {
    onChange(inst);
    setOpen(false);
    setCustomMode(false);
    setQuery('');
  };

  const openCustomForm = (prefill?: string) => {
    const initial =
      typeof prefill === 'string' && prefill.trim().length > 0
        ? prefill.trim().slice(0, CUSTOM_INSTITUTE_MAX_LEN)
        : selectedType === 'custom'
          ? value
          : '';
    setCustomDraft(initial);
    setCustomTouched(false);
    setCustomMode(true);
    window.setTimeout(() => {
      customInputRef.current?.focus();
    }, 15);
  };

  const handleApplyCustom = () => {
    setCustomTouched(true);
    const result = validateCustomInstituteName(customDraft);
    if (!result.ok) {
      customInputRef.current?.focus();
      return;
    }
    onChange(result.cleaned);
    setOpen(false);
    setCustomMode(false);
    setCustomDraft('');
    setCustomTouched(false);
    setQuery('');
  };

  const filterTabs: Array<{
    id: InstituteFilterTab;
    label: string;
    count: number;
    testId: string;
  }> = [
    {
      id: 'all',
      label: lang === 'bn' ? 'সব' : 'All',
      count: ALL_DIRECTORY_ITEMS.length,
      testId: 'inst-filter-all',
    },
    {
      id: 'govt',
      label: lang === 'bn' ? 'সরকারি' : 'Govt',
      count: GOVT_INSTITUTE_COUNT,
      testId: 'inst-filter-govt',
    },
    {
      id: 'private',
      label: lang === 'bn' ? 'বেসরকারি' : 'Private',
      count: PRIVATE_INSTITUTE_COUNT,
      testId: 'inst-filter-private',
    },
  ];

  return (
    <div className={compact ? 'space-y-1 min-w-0' : 'space-y-2 min-w-0'} ref={containerRef}>
      <label
        htmlFor={triggerId}
        className={
          compact
            ? 'block text-xs font-medium text-zinc-600 dark:text-zinc-400'
            : 'block text-sm font-semibold text-zinc-900 dark:text-zinc-100'
        }
      >
        {label ?? (lang === 'bn' ? 'ইনস্টিটিউট' : 'Institute')}{' '}
        {!label && (
          <span className="font-normal text-zinc-500 dark:text-zinc-400">
            {lang === 'bn' ? '(ঐচ্ছিক)' : '(Optional)'}
          </span>
        )}
      </label>

      <div className="relative">
        <button
          id={triggerId}
          data-testid={triggerTestId}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`Institute selector: ${value}`}
          onClick={() => {
            setOpen((prev) => {
              const next = !prev;
              if (!next) setCustomMode(false);
              return next;
            });
          }}
          className={`w-full min-h-[44px] pl-3.5 pr-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 focus:outline-none focus:border-teal-600 dark:focus:border-teal-500 focus:ring-2 focus:ring-teal-600/20 transition-colors cursor-pointer ${
            compact
              ? 'bg-stone-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100'
              : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-sm text-zinc-900 dark:text-zinc-100'
          }`}
        >
          <span className="min-w-0 flex items-center gap-2">
            <span className="truncate">{value}</span>
            {selectedType === 'private' && (
              <span className="shrink-0 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                {lang === 'bn' ? 'বেসরকারি' : 'Private'}
              </span>
            )}
            {selectedType === 'custom' && (
              <span className="shrink-0 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25">
                {lang === 'bn' ? 'কাস্টম' : 'Private'}
              </span>
            )}
          </span>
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
            className="absolute left-0 right-0 top-full mt-1 z-40 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
          >
            {!customMode ? (
              <>
                {/* Search Input + All | Govt | Private Filter Pills */}
                <div className="p-2.5 border-b border-zinc-100 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/75 space-y-2">
                  <div className="relative flex items-center">
                    <Search
                      className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute left-3 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      ref={searchInputRef}
                      data-testid="inst-search-input"
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      aria-label="Search polytechnic institute"
                      placeholder={
                        lang === 'bn'
                          ? 'ইনস্টিটিউট বা বিভাগ খুঁজুন (Govt / Private)...'
                          : 'Search Govt / Private institute or division...'
                      }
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

                  {/* All | Govt | Private Segmented Filter */}
                  <div
                    role="group"
                    aria-label="Filter institutes by type"
                    className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800"
                  >
                    {filterTabs.map((tab) => {
                      const active = typeFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          data-testid={tab.testId}
                          aria-pressed={active}
                          onClick={() => setTypeFilter(tab.id)}
                          className={`min-h-[40px] sm:min-h-[34px] px-1 sm:px-2 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-0.5 sm:gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                          }`}
                        >
                          <span>{tab.label}</span>
                          <span
                            className={`text-[10px] font-mono tabular-nums ${
                              active
                                ? 'text-teal-700 dark:text-teal-400'
                                : 'text-zinc-400 dark:text-zinc-500'
                            }`}
                          >
                            {tab.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Grouped Scrollable Options */}
                <div
                  role="listbox"
                  aria-label="Polytechnic institutes"
                  className="max-h-64 overflow-y-auto overscroll-contain p-1.5 space-y-2"
                >
                  {selectedType === 'custom' && !normalizedQuery && (
                    <button
                      type="button"
                      role="option"
                      aria-selected={true}
                      onClick={() => handleSelect(value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-sm flex items-center justify-between gap-2 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200 font-medium cursor-pointer"
                    >
                      <span className="min-w-0 flex items-center gap-2">
                        <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{value}</span>
                      </span>
                      <span className="shrink-0 inline-flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                          Custom
                        </span>
                        <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      </span>
                    </button>
                  )}

                  {showAnyOption && (
                    <button
                      type="button"
                      role="option"
                      aria-selected={value === ANY_INSTITUTE}
                      onClick={() => handleSelect(ANY_INSTITUTE)}
                      className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        value === ANY_INSTITUTE
                          ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-medium'
                          : 'text-zinc-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <span className="truncate">
                        {lang === 'bn' ? 'যেকোনো পলিটেকনিক (All BD)' : ANY_INSTITUTE}
                      </span>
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
                      {group.entries.map((entry) => {
                        const selected = value === entry.name;
                        const isPrivate = entry.type === 'private';
                        return (
                          <button
                            key={entry.name}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => handleSelect(entry.name)}
                            className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              selected
                                ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-medium'
                                : 'text-zinc-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <span className="leading-snug min-w-0 break-words">
                              {entry.name}
                            </span>
                            <span className="shrink-0 inline-flex items-center gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${
                                  isPrivate
                                    ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20'
                                    : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
                                }`}
                              >
                                {isPrivate ? 'Private' : 'Govt'}
                              </span>
                              {selected && (
                                <Check className="w-4 h-4 shrink-0 text-teal-700 dark:text-teal-400" />
                              )}
                            </span>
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
                        className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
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
                    <div className="px-3 py-4 text-center space-y-2.5">
                      <p className="text-sm text-zinc-500 dark:text-zinc-400">
                        {lang === 'bn'
                          ? `"${query}" নামে কোনো পলিটেকনিক পাওয়া যায়নি`
                          : `No listed institute found for "${query}"`}
                      </p>
                      <button
                        type="button"
                        onClick={() => openCustomForm(query)}
                        className="min-h-[44px] px-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-500/30 text-teal-800 dark:text-teal-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-teal-100 dark:hover:bg-teal-950"
                      >
                        <PlusCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {lang === 'bn'
                            ? 'কাস্টম প্রাইভেট পলিটেকনিক হিসেবে যোগ করুন'
                            : `Add "${query.trim().slice(0, 28)}" as Private Polytechnic`}
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Sticky Footer Action: My Private Polytechnic isn't listed */}
                <div className="p-2 border-t border-zinc-100 dark:border-zinc-800 bg-stone-50/90 dark:bg-zinc-950/85">
                  <button
                    type="button"
                    data-testid="inst-custom-toggle-btn"
                    onClick={() => openCustomForm(query)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-dashed border-sky-500/45 bg-sky-500/8 hover:bg-sky-500/14 text-sky-800 dark:text-sky-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {lang === 'bn'
                        ? 'আমার প্রাইভেট পলিটেকনিক তালিকায় নেই'
                        : "My Private Polytechnic isn't listed"}
                    </span>
                  </button>
                </div>
              </>
            ) : (
              /* Inline Custom Private Polytechnic Entry Form */
              <div className="p-3.5 space-y-3 bg-white dark:bg-zinc-900">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>
                        {lang === 'bn'
                          ? 'আপনার প্রাইভেট পলিটেকনিকের নাম লিখুন'
                          : 'Enter Your Private Polytechnic Name'}
                      </span>
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {lang === 'bn'
                        ? 'চ্যাট, কনফেশন, টং আড্ডা ও স্টোরি কার্ডে ব্যবহার হবে।'
                        : 'Works across 1-on-1 Chat, 3D Reveal, Confessions, Tong Adda & Cards.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCustomMode(false)}
                    aria-label="Back to institute list"
                    className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <input
                    ref={customInputRef}
                    data-testid="inst-custom-input"
                    type="text"
                    maxLength={CUSTOM_INSTITUTE_MAX_LEN}
                    value={customDraft}
                    onChange={(e) => {
                      setCustomDraft(e.target.value);
                      if (!customTouched && e.target.value.trim().length > 0) {
                        setCustomTouched(true);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyCustom();
                      }
                    }}
                    placeholder={
                      lang === 'bn'
                        ? 'যেমন: Mirpur Ideal Polytechnic Institute'
                        : 'e.g. Mirpur Ideal Polytechnic Institute'
                    }
                    aria-label="Custom private polytechnic name"
                    aria-invalid={customTouched && !customValidation.ok}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-xl border bg-stone-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 ${
                      customTouched && !customValidation.ok
                        ? 'border-rose-500 focus:ring-rose-500/25'
                        : 'border-zinc-200 dark:border-zinc-800 focus:border-teal-600 focus:ring-teal-600/20'
                    }`}
                  />

                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400 min-w-0">
                      <ShieldCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                      <span className="truncate">
                        {lang === 'bn'
                          ? 'ফোন নম্বর, লিংক বা @আইডি নিষিদ্ধ'
                          : 'No phone numbers, links, or @handles'}
                      </span>
                    </span>
                    <span
                      className={`font-mono tabular-nums font-semibold shrink-0 ${
                        customDraftLen > 0 && customDraftLen < CUSTOM_INSTITUTE_MIN_LEN
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {customDraftLen}/{CUSTOM_INSTITUTE_MAX_LEN}
                    </span>
                  </div>

                  {customTouched && !customValidation.ok && (
                    <p
                      role="alert"
                      data-testid="inst-custom-error"
                      className="text-xs font-medium text-rose-600 dark:text-rose-400 flex items-start gap-1.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-lg px-2.5 py-2"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        {lang === 'bn'
                          ? customValidation.errorBn
                          : customValidation.errorEn}
                      </span>
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCustomMode(false)}
                    className="min-h-[44px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    {lang === 'bn' ? 'ফিরে যান' : 'Back'}
                  </button>
                  <button
                    type="button"
                    data-testid="inst-custom-apply-btn"
                    onClick={handleApplyCustom}
                    disabled={!customValidation.ok}
                    className={`flex-1 min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                      customValidation.ok
                        ? 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white cursor-pointer'
                        : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 cursor-not-allowed'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {lang === 'bn' ? 'এই ক্যাম্পাস ব্যবহার করুন' : 'Use This Campus'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {helperText && (
        <p className="text-xs text-teal-700 dark:text-teal-400">{helperText}</p>
      )}
    </div>
  );
}
