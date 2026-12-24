import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  MessageSquare,
  GraduationCap,
  MapPin,
  Coffee,
  Flame,
  Gamepad2,
  Code2,
  Cpu,
  PenTool,
  FileSearch,
  Calculator,
  Moon,
  Sun,
  Languages,
  ShieldCheck,
  CornerDownLeft,
  Trophy,
  HeartHandshake,
  Headphones,
  Building2,
} from 'lucide-react';
import type { UiLanguage } from '../shared/i18n';
import {
  BLUEPRINT_COMMANDS,
  filterBlueprintCommands,
  type BlueprintCommandItem,
  type CommandActionId,
  type CommandCategory,
} from '../shared/blueprintOs';
import {
  searchPolytechnicSeoPages,
  type PolytechnicSeoPage,
} from '../shared/programmaticSeo';

interface BlueprintCommandPaletteProps {
  open: boolean;
  lang: UiLanguage;
  darkMode: boolean;
  inActiveChat: boolean;
  onClose: () => void;
  onExecute: (actionId: CommandActionId) => void;
  onNavigatePath?: (path: string) => void;
}

type PaletteEntry =
  | { kind: 'command'; item: BlueprintCommandItem }
  | { kind: 'institute'; page: PolytechnicSeoPage };

const CATEGORY_LABELS: Record<CommandCategory, { en: string; bn: string }> = {
  connect: { en: 'Connect & Campus', bn: 'কানেক্ট ও ক্যাম্পাস' },
  labs: { en: 'Engineering Labs & Arcade', bn: 'ইঞ্জিনিয়ারিং ল্যাব ও আর্কেড' },
  toolkit: { en: 'BTEB Student Toolkit', bn: 'BTEB স্টুডেন্ট টুলকিট' },
  system: { en: 'Workspace & Safety', bn: 'ওয়ার্কস্পেস ও নিরাপত্তা' },
};

function renderCommandIcon(id: CommandActionId, darkMode: boolean) {
  const cls = 'w-4 h-4 shrink-0';
  switch (id) {
    case 'start-adda':
      return <MessageSquare className={cls} />;
    case 'study-duet':
      return <GraduationCap className={cls} />;
    case 'campus-map':
      return <MapPin className={cls} />;
    case 'campus-showdown':
      return <Trophy className={cls} />;
    case 'tong-adda':
      return <Coffee className={cls} />;
    case 'confessions':
      return <Flame className={cls} />;
    case 'arcade-games':
      return <Gamepad2 className={cls} />;
    case 'codepad-lab':
      return <Code2 className={cls} />;
    case 'logic-lab':
      return <Cpu className={cls} />;
    case 'schematic-canvas':
      return <PenTool className={cls} />;
    case 'night-owl-fm':
      return <Headphones className={cls} />;
    case 'bteb-result':
      return <FileSearch className={cls} />;
    case 'pass-rescue':
      return <HeartHandshake className={cls} />;
    case 'cgpa-calc':
      return <Calculator className={cls} />;
    case 'theme-toggle':
      return darkMode ? <Sun className={cls} /> : <Moon className={cls} />;
    case 'language-toggle':
      return <Languages className={cls} />;
    case 'safety-guide':
      return <ShieldCheck className={cls} />;
  }
}

export const BlueprintCommandPalette: React.FC<BlueprintCommandPaletteProps> = ({
  open,
  lang,
  darkMode,
  inActiveChat,
  onClose,
  onExecute,
  onNavigatePath,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const filteredCommands = useMemo(
    () => filterBlueprintCommands(BLUEPRINT_COMMANDS, query),
    [query],
  );

  const matchedInstitutes = useMemo(
    () => (onNavigatePath ? searchPolytechnicSeoPages(query, 6) : []),
    [query, onNavigatePath],
  );

  const entries = useMemo<PaletteEntry[]>(() => {
    const trimmed = query.trim();
    const isCodeLike = /^\d{2,5}$/.test(trimmed);
    const instEntries: PaletteEntry[] = matchedInstitutes.map((page) => ({
      kind: 'institute',
      page,
    }));
    const cmdEntries: PaletteEntry[] = filteredCommands.map((item) => ({
      kind: 'command',
      item,
    }));
    // Prioritize 5-digit BTEB institute code matches when the user types digits
    return isCodeLike
      ? [...instEntries, ...cmdEntries]
      : [...cmdEntries, ...instEntries];
  }, [filteredCommands, matchedInstitutes, query]);

  // Reset query/selection, lock body scroll cleanly, and restore previous focus on close
  useEffect(() => {
    if (!open) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    setQuery('');
    setActiveIndex(0);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.body.style.overflow = prevOverflow;
      const prevEl = previousFocusRef.current;
      if (prevEl && typeof prevEl.focus === 'function' && document.contains(prevEl)) {
        prevEl.focus();
      }
    };
  }, [open]);

  // Keep activeIndex in bounds whenever entries change
  useEffect(() => {
    setActiveIndex((prev) => {
      if (entries.length === 0) return 0;
      return Math.min(prev, entries.length - 1);
    });
  }, [entries.length]);

  // Keep selected option scrolled into view on keyboard nav
  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeNode = listRef.current.querySelector<HTMLElement>(
      `[data-cmd-index="${activeIndex}"]`,
    );
    activeNode?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  if (!open) return null;

  const handleSelectEntry = (entry: PaletteEntry) => {
    onClose();
    if (entry.kind === 'command') {
      onExecute(entry.item.id);
    } else if (onNavigatePath) {
      onNavigatePath(entry.page.path);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (entries.length > 0) {
        setActiveIndex((prev) => (prev + 1) % entries.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (entries.length > 0) {
        setActiveIndex((prev) => (prev - 1 + entries.length) % entries.length);
      }
      return;
    }
    if (e.key === 'Enter' && entries[activeIndex]) {
      e.preventDefault();
      handleSelectEntry(entries[activeIndex]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] sm:pt-[13vh] px-3 sm:px-4 bg-slate-950/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? 'ব্লুপ্রিন্ট কমান্ড প্যালেট' : 'Blueprint Command Palette'}
      onClick={onClose}
    >
      <div
        className="animate-modal-in w-full max-w-lg rounded-2xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#12161f] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 border-b border-slate-200 dark:border-white/[0.08]">
          <Search className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder={
              lang === 'bn'
                ? 'সার্চ: ডুয়েট, কোডপ্যাড, রেজাল্ট, বা ৫-ডিজিট কোড (50117, 64024)...'
                : 'Search commands, Polytechnics, or 5-digit BTEB code (50117, 64024)...'
            }
            className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none py-1.5"
            aria-autocomplete="list"
            aria-controls="blueprint-command-list"
          />
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] -mr-1.5 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close Command Palette'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results List */}
        <div
          id="blueprint-command-list"
          ref={listRef}
          role="listbox"
          className="max-h-[58vh] overflow-y-auto p-2 space-y-1"
        >
          {entries.length === 0 ? (
            <div className="py-10 px-4 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {lang === 'bn'
                  ? `"${query}" এর জন্য কোনো কমান্ড বা পলিটেকনিক পাওয়া যায়নি`
                  : `No matching commands or institutes for "${query}"`}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'লিখুন: 50117, 64024, Dhaka, Adda, DUET, Codepad, Result, CGPA'
                  : 'Try: 50117, 64024, Dhaka, Adda, DUET, Codepad, Logic, Result, CGPA'}
              </p>
            </div>
          ) : (
            entries.map((entry, idx) => {
              const isSelected = idx === activeIndex;
              const prevEntry = idx > 0 ? entries[idx - 1] : null;

              if (entry.kind === 'institute') {
                const showInstituteHeader = prevEntry?.kind !== 'institute';
                const { page } = entry;
                return (
                  <React.Fragment key={`inst-${page.slug}`}>
                    {showInstituteHeader && (
                      <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {lang === 'bn'
                          ? 'পলিটেকনিক ইনস্টিটিউট ও কোড'
                          : 'Polytechnic Institutes & BTEB Codes'}
                      </div>
                    )}
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      data-cmd-index={idx}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelectEntry(entry)}
                      className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-500/12 dark:bg-emerald-500/15 text-slate-950 dark:text-white border border-emerald-500/35'
                          : 'border border-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                            isSelected
                              ? 'bg-emerald-600 text-white border-emerald-500'
                              : 'bg-slate-100 dark:bg-[#191e2a] text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/[0.08]'
                          }`}
                        >
                          <Building2 className="w-4 h-4 shrink-0" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {page.btebCode && (
                              <span className="shrink-0 font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 tabular-nums">
                                {page.btebCode}
                              </span>
                            )}
                            <span className="text-sm font-semibold truncate">
                              {page.name}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {lang === 'bn'
                              ? `${page.typeLabelBn} · ${page.divisionBn}`
                              : `${page.typeLabelEn} · ${page.division}`}
                          </p>
                        </div>
                      </div>

                      {isSelected && (
                        <CornerDownLeft
                          className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </React.Fragment>
                );
              }

              const { item } = entry;
              const prevCategory =
                prevEntry?.kind === 'command' ? prevEntry.item.category : null;
              const showGroupHeader = !query.trim() && item.category !== prevCategory;

              return (
                <React.Fragment key={item.id}>
                  {showGroupHeader && (
                    <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {lang === 'bn'
                        ? CATEGORY_LABELS[item.category].bn
                        : CATEGORY_LABELS[item.category].en}
                    </div>
                  )}
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-cmd-index={idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelectEntry(entry)}
                    className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/12 dark:bg-emerald-500/15 text-slate-950 dark:text-white border border-emerald-500/35'
                        : 'border border-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                          isSelected
                            ? 'bg-emerald-600 text-white border-emerald-500'
                            : 'bg-slate-100 dark:bg-[#191e2a] text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/[0.08]'
                        }`}
                      >
                        {renderCommandIcon(item.id, darkMode)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold truncate">
                            {lang === 'bn' ? item.labelBn : item.labelEn}
                          </span>
                          {item.prefersActiveChat && !inActiveChat && (
                            <span className="shrink-0 font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400">
                              {lang === 'bn' ? 'ম্যাচে খুলবে' : 'In Chat'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {lang === 'bn' ? item.descBn : item.descEn}
                        </p>
                      </div>
                    </div>

                    {isSelected && (
                      <CornerDownLeft
                        className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Footer Keyboard Hints */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-t border-slate-200 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#0b0e14]/80 text-[11px] font-mono text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span>↑↓ {lang === 'bn' ? 'নির্বাচন' : 'Navigate'}</span>
            <span>↵ {lang === 'bn' ? 'চালান' : 'Open'}</span>
            <span>Esc {lang === 'bn' ? 'বন্ধ' : 'Close'}</span>
          </div>
          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
            Blueprint OS
          </span>
        </div>
      </div>
    </div>
  );
};

export default BlueprintCommandPalette;
