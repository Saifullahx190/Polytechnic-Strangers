import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  GraduationCap,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import {
  BTEB_NAV_GROUPS,
  getActiveNavGroupForTarget,
  isNavItemActive,
  type BtebActiveNavTarget,
  type BtebNavGroupId,
  type BtebNavItemDefinition,
} from '../shared/btebNavUx';
import type { ToolkitRouteTabId } from '../shared/seoRoutes';
import type { UiLanguage } from '../shared/i18n';
import type { ThemeMode } from '../hooks/useTheme';

interface BtebGroupedNavBarProps {
  activeTarget: BtebActiveNavTarget;
  lang: UiLanguage;
  onToggleLang: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onBackToChat: () => void;
  onSelectToolkitItem: (
    tab: ToolkitRouteTabId,
    resultSubMode?: 'single' | 'batch',
  ) => void;
  onOpenGuides: () => void;
}

/**
 * Calm, single-row Studio top navigation bar shared across `/toolkit`, all dedicated
 * BTEB academic routes, and `/guides`.
 *
 * - Desktop (`md+`): 3 clean grouped dropdown menus (Results, Calculators, Study & Routine)
 *   with keyboard `Escape` close, click-outside close, and visible `focus-visible` rings.
 * - Mobile (`<md`): clean >=44px trigger opening a slide-up bottom drawer with 3 accordions,
 *   safe down to 320px width and strictly within the <=15% sticky header height budget.
 */
export function BtebGroupedNavBar({
  activeTarget,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  onBackToChat,
  onSelectToolkitItem,
  onOpenGuides,
}: BtebGroupedNavBarProps) {
  const [openDesktopGroup, setOpenDesktopGroup] =
    useState<BtebNavGroupId | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [expandedMobileGroup, setExpandedMobileGroup] =
    useState<BtebNavGroupId>(() => getActiveNavGroupForTarget(activeTarget));

  const navContainerRef = useRef<HTMLDivElement | null>(null);
  const mobileMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const activeGroup = getActiveNavGroupForTarget(activeTarget);

  useEffect(() => {
    setExpandedMobileGroup(activeGroup);
  }, [activeGroup]);

  // Global Escape key + outside-click dismissal (never traps keyboard focus)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openDesktopGroup !== null) {
          setOpenDesktopGroup(null);
        }
        if (mobileDrawerOpen) {
          setMobileDrawerOpen(false);
          mobileMenuBtnRef.current?.focus();
        }
      }
    };

    const handlePointerDown = (e: MouseEvent) => {
      if (
        openDesktopGroup !== null &&
        navContainerRef.current &&
        !navContainerRef.current.contains(e.target as Node)
      ) {
        setOpenDesktopGroup(null);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [openDesktopGroup, mobileDrawerOpen]);

  const handleChooseItem = (item: BtebNavItemDefinition) => {
    setOpenDesktopGroup(null);
    setMobileDrawerOpen(false);
    if (item.kind === 'guides') {
      onOpenGuides();
      return;
    }
    if (item.toolkitTab) {
      onSelectToolkitItem(item.toolkitTab, item.resultSubMode);
    }
  };

  return (
    <>
      <header
        data-testid="bteb-grouped-navbar"
        className="sticky top-0 z-30 border-b border-zinc-200/80 dark:border-white/[0.08] bg-stone-50/92 dark:bg-[#12161f]/95 backdrop-blur-md"
      >
        <div
          ref={navContainerRef}
          className="max-w-5xl mx-auto px-2.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2"
        >
          {/* Left Zone: 1-tap Adda Chat back button + compact brand */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackToChat}
              data-testid="toolkit-back-btn"
              aria-label={lang === 'bn' ? 'আড্ডা চ্যাটে ফিরো' : 'Back to Adda Chat'}
              className="min-h-[44px] sm:min-h-[38px] px-2.5 sm:px-3 rounded-xl border border-zinc-200/90 dark:border-white/[0.1] bg-white/95 dark:bg-[#191e2a] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{lang === 'bn' ? 'আড্ডা চ্যাট' : 'Adda Chat'}</span>
            </button>

            <span className="hidden lg:inline-flex items-center gap-1.5 text-sm font-display font-bold tracking-tight text-zinc-900 dark:text-zinc-50 whitespace-nowrap shrink-0 pl-1">
              <GraduationCap
                className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                aria-hidden="true"
              />
              <span>{lang === 'bn' ? 'বিটিইবি হাব' : 'BTEB Hub'}</span>
            </span>
          </div>

          {/* Center Zone (Desktop md+): 3 Clean Grouped Dropdown Menus */}
          <nav
            aria-label={lang === 'bn' ? 'বিটিইবি টুলস মেনু' : 'BTEB Tools Navigation'}
            className="hidden md:flex items-center gap-1.5 shrink-0"
          >
            {BTEB_NAV_GROUPS.map((group) => {
              const isOpen = openDesktopGroup === group.id;
              const isGroupActive = activeGroup === group.id;
              const primaryItems = group.items.filter((i) => !i.secondary);
              const secondaryItems = group.items.filter((i) => i.secondary);

              return (
                <div key={group.id} className="relative">
                  <button
                    type="button"
                    data-testid={`bteb-nav-group-${group.id}`}
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    onClick={() =>
                      setOpenDesktopGroup((prev) =>
                        prev === group.id ? null : group.id,
                      )
                    }
                    className={`min-h-[40px] px-3.5 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer ${
                      isGroupActive || isOpen
                        ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/[0.08] dark:bg-emerald-500/[0.12]'
                        : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-zinc-50 hover:bg-zinc-200/50 dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <span>{lang === 'bn' ? group.labelBn : group.labelEn}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {isOpen && (
                    <div
                      role="menu"
                      data-testid={`bteb-nav-dropdown-${group.id}`}
                      className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-72 rounded-2xl border border-zinc-200/90 dark:border-white/[0.1] bg-white dark:bg-[#141924] shadow-xl shadow-black/10 dark:shadow-black/40 p-1.5 z-50"
                    >
                      <div className="space-y-0.5">
                        {primaryItems.map((item) => {
                          const active = isNavItemActive(item, activeTarget);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              role="menuitem"
                              data-testid={`bteb-nav-item-${item.id}`}
                              onClick={() => handleChooseItem(item)}
                              className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer ${
                                active
                                  ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                                  : 'text-zinc-800 dark:text-zinc-100 hover:bg-stone-100 dark:hover:bg-white/[0.06]'
                              }`}
                            >
                              <p className="text-xs font-semibold leading-tight">
                                {lang === 'bn' ? item.labelBn : item.labelEn}
                              </p>
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                                {lang === 'bn' ? item.descBn : item.descEn}
                              </p>
                            </button>
                          );
                        })}
                      </div>

                      {secondaryItems.length > 0 && (
                        <div className="mt-1.5 pt-1.5 border-t border-zinc-200/75 dark:border-white/[0.08] space-y-0.5">
                          {secondaryItems.map((item) => {
                            const active = isNavItemActive(item, activeTarget);
                            return (
                              <button
                                key={item.id}
                                type="button"
                                role="menuitem"
                                data-testid={`bteb-nav-item-${item.id}`}
                                onClick={() => handleChooseItem(item)}
                                className={`w-full text-left px-3 py-2 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer ${
                                  active
                                    ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-white/[0.06]'
                                }`}
                              >
                                <p className="text-xs font-medium leading-tight">
                                  {lang === 'bn' ? item.labelBn : item.labelEn}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Right Zone: EN / বাংলা toggle + Theme toggle + Mobile Menu Trigger */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              data-testid="toolkit-lang-toggle"
              aria-label={
                lang === 'en' ? 'Switch UI to Bangla' : 'Switch UI to English'
              }
              className="min-h-[44px] sm:min-h-[38px] px-2.5 sm:px-3 rounded-xl border border-zinc-200/90 dark:border-white/[0.1] bg-white/95 dark:bg-[#191e2a] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'en' ? 'বাংলা' : 'EN'}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              data-testid="toolkit-theme-toggle"
              aria-label={
                theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-xl text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Moon className="w-5 h-5" aria-hidden="true" />
              )}
            </button>

            <button
              ref={mobileMenuBtnRef}
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              data-testid="bteb-mobile-menu-btn"
              aria-expanded={mobileDrawerOpen}
              aria-label={lang === 'bn' ? 'টুলস মেনু খুলো' : 'Open BTEB tools menu'}
              className="md:hidden min-h-[44px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 shrink-0 whitespace-nowrap cursor-pointer"
            >
              <Menu className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{lang === 'bn' ? 'মেনু' : 'Tools'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Up Bottom Drawer with 3 Clean Accordions (>=44px touch targets) */}
      {mobileDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'bn' ? 'বিটিইবি টুলস মেনু' : 'BTEB Tools Menu'}
          data-testid="bteb-mobile-nav-drawer"
          className="md:hidden fixed inset-0 z-50 flex flex-col justify-end"
        >
          {/* Backdrop */}
          <div
            onClick={() => setMobileDrawerOpen(false)}
            className="absolute inset-0 bg-black/55 backdrop-blur-xs"
            aria-hidden="true"
          />

          {/* Sheet */}
          <div className="relative z-10 max-h-[82dvh] flex flex-col rounded-t-3xl border-t border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#12161f] shadow-2xl">
            <div className="w-10 h-1.5 rounded-full bg-zinc-300 dark:bg-zinc-700 mx-auto mt-2.5 mb-1 shrink-0" />
            <div className="px-4 py-2.5 flex items-center justify-between border-b border-zinc-200/80 dark:border-white/[0.08] shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <GraduationCap
                  className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                  aria-hidden="true"
                />
                <span className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-50 truncate">
                  {lang === 'bn' ? 'বিটিইবি একাডেমিক টুলস' : 'BTEB Academic Tools'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                data-testid="bteb-mobile-drawer-close"
                aria-label={lang === 'bn' ? 'মেনু বন্ধ করো' : 'Close menu'}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto px-4 py-3 pb-6 space-y-2.5">
              {BTEB_NAV_GROUPS.map((group) => {
                const isExpanded = expandedMobileGroup === group.id;
                const isGroupActive = activeGroup === group.id;
                return (
                  <div
                    key={group.id}
                    className="rounded-2xl border border-zinc-200/85 dark:border-white/[0.08] bg-stone-50/75 dark:bg-[#0b0e14] overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedMobileGroup(group.id)}
                      className="w-full min-h-[48px] px-4 flex items-center justify-between text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 cursor-pointer"
                    >
                      <span
                        className={`text-sm font-bold ${
                          isGroupActive
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      >
                        {lang === 'bn' ? group.labelBn : group.labelEn}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-zinc-500 transition-transform duration-150 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {isExpanded && (
                      <div className="px-2 pb-2 space-y-1 border-t border-zinc-200/70 dark:border-white/[0.06] pt-1.5">
                        {group.items.map((item) => {
                          const active = isNavItemActive(item, activeTarget);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              data-testid={`bteb-mobile-item-${item.id}`}
                              onClick={() => handleChooseItem(item)}
                              className={`w-full min-h-[48px] px-3 py-2 rounded-xl text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer ${
                                active
                                  ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                                  : 'text-zinc-800 dark:text-zinc-100 hover:bg-white dark:hover:bg-[#191e2a]'
                              }`}
                            >
                              <p className="text-xs font-semibold leading-tight">
                                {lang === 'bn' ? item.labelBn : item.labelEn}
                              </p>
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                                {lang === 'bn' ? item.descBn : item.descEn}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
