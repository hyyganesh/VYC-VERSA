import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  Bookmark,
  Calculator,
  Clock,
  Code2,
  FileText,
  FolderArchive,
  Globe,
  Home,
  Image,
  Layers,
  Plus,
  QrCode,
  Search,
  Shield,
  Sparkles,
  Timer,
  Type,
  X,
} from 'lucide-react';
import { CATEGORY_MAP } from '../registry/toolsRegistry';
import { SearchFilterDomain, searchUniversal, UniversalSearchResult } from '../modules/search/universalSearchService';
import { useSubBackHandler } from '../services/navigationStack';
import { NavTab, ToolCategoryId, ToolDefinition } from '../types/tool';
import { ToolIcon } from './ToolIcon';

interface QuickShortcut {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  action: { type: 'tool'; toolId: string } | { type: 'category'; categoryId: ToolCategoryId } | { type: 'tab'; tab: NavTab };
}

/**
 * Crisp high-contrast Internet Globe SVG icon specifically tuned for dark frosted glass tiles.
 */
const InternetGlobeIcon: React.FC<{ className?: string; strokeWidth?: number }> = ({
  className = 'w-[23px] h-[23px]',
  strokeWidth = 2,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9.5" />
    <ellipse cx="12" cy="12" rx="4.2" ry="9.5" />
    <path d="M2.8 12h18.4" />
    <path d="M4.6 7.5h14.8" />
    <path d="M4.6 16.5h14.8" />
  </svg>
);

const QUICK_LAUNCH_TILES: QuickShortcut[] = [
  { id: 'ql-calc', label: 'Calc', icon: Calculator, action: { type: 'tool', toolId: 'standard-calculator' } },
  { id: 'ql-convert', label: 'Convert', icon: ArrowLeftRight, action: { type: 'category', categoryId: 'converters' } },
  { id: 'ql-qr', label: 'QR Code', icon: QrCode, action: { type: 'tool', toolId: 'qr-code-generator' } },
  { id: 'ql-image', label: 'Images', icon: Image, action: { type: 'category', categoryId: 'image' } },
  { id: 'ql-pdf', label: 'PDF', icon: FileText, action: { type: 'tool', toolId: 'images-to-pdf' } },
  { id: 'ql-text', label: 'Text', icon: Type, action: { type: 'category', categoryId: 'text' } },
  { id: 'ql-files', label: 'ZIP', icon: FolderArchive, action: { type: 'tool', toolId: 'zip-creator' } },
  { id: 'ql-timer', label: 'Timer', icon: Timer, action: { type: 'tool', toolId: 'stopwatch' } },
  { id: 'ql-dev', label: 'JSON', icon: Code2, action: { type: 'tool', toolId: 'json-formatter' } },
  { id: 'ql-net', label: 'Network', icon: InternetGlobeIcon, action: { type: 'category', categoryId: 'network' } },
  { id: 'ql-vault', label: 'Vault', icon: Shield, action: { type: 'tool', toolId: 'local-privacy-vault' } },
  { id: 'ql-all', label: 'All 130', icon: Layers, action: { type: 'tab', tab: 'explore' } },
];

const SEARCH_SUGGESTIONS: Array<{ label: string; query: string; toolId?: string }> = [
  { label: 'Images to PDF', query: 'images to pdf', toolId: 'images-to-pdf' },
  { label: 'Image Resizer', query: 'image', toolId: 'image-resizer' },
  { label: 'Stopwatch', query: 'time', toolId: 'stopwatch' },
  { label: 'QR Code', query: 'qr', toolId: 'qr-code-generator' },
  { label: 'PDF Merge', query: 'pdf', toolId: 'pdf-merger' },
  { label: 'KG Converter', query: 'kg' },
  { label: 'GST / EMI', query: 'gst' },
  { label: 'JSON', query: 'json' },
];

interface FloatingDockProps {
  activeTab: NavTab;
  activeToolId: string | null;
  isDrawerOpen: boolean;
  animationsEnabled?: boolean;
  searchQuery?: string;
  recentSearches?: string[];
  favoriteIds?: string[];
  onSearchQueryChange?: (q: string) => void;
  onSelectSearchTool?: (tool: ToolDefinition, fromQuery?: string) => void;
  onOpenSettings?: () => void;
  onToggleFavorite?: (toolId: string) => void;
  onClearRecentSearches?: () => void;
  onToggleDrawer: (open: boolean) => void;
  onSelectTab: (tab: NavTab) => void;
  onOpenTool: (toolId: string) => void;
  onSelectCategory: (categoryId: ToolCategoryId) => void;
}

const DOCK_TABS: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'explore', label: 'Explore', icon: Layers },
  { id: 'favorites', label: 'Favorites', icon: Bookmark },
  { id: 'history', label: 'History', icon: Clock },
];

const MORPH_SPRING = {
  type: 'spring' as const,
  stiffness: 640,
  damping: 34,
  mass: 0.45,
};

const BOUNCE_SPRING = {
  type: 'spring' as const,
  stiffness: 680,
  damping: 26,
  mass: 0.42,
};

const SEARCH_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 28,
  mass: 0.7,
};

export const FloatingDock: React.FC<FloatingDockProps> = ({
  activeTab,
  activeToolId,
  isDrawerOpen,
  animationsEnabled = true,
  searchQuery = '',
  recentSearches = [],
  favoriteIds = [],
  onSearchQueryChange,
  onSelectSearchTool,
  onOpenSettings,
  onToggleFavorite,
  onClearRecentSearches,
  onToggleDrawer,
  onSelectTab,
  onOpenTool,
  onSelectCategory,
}) => {
  const [isFlashing, setIsFlashing] = useState(false);
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [searchFilter, setSearchFilter] = useState<SearchFilterDomain>('all');
  const [searchResults, setSearchResults] = useState<UniversalSearchResult[]>([]);
  const flashTimerRef = useRef<number | null>(null);
  const searchRegionRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const deferredQuery = useDeferredValue(searchQuery);
  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  useEffect(() => {
    if (!isSearchExpanded || !deferredQuery.trim()) {
      setSearchResults([]);
      return;
    }
    let active = true;
    void searchUniversal(deferredQuery, {
      filter: searchFilter,
      favoriteIds,
      limit: 16,
    }).then((res) => {
      if (active) setSearchResults(res);
    });
    return () => {
      active = false;
    };
  }, [isSearchExpanded, deferredQuery, searchFilter, favoriteIds]);

  const morphTransition = animationsEnabled ? MORPH_SPRING : { duration: 0 };
  const bounceTransition = animationsEnabled ? BOUNCE_SPRING : { duration: 0 };
  const searchTransition = animationsEnabled ? SEARCH_SPRING : { duration: 0 };
  const tapMotion = animationsEnabled ? { scale: 0.84 } : undefined;
  const hoverMotion = animationsEnabled ? { scale: 1.09 } : undefined;

  useSubBackHandler('dock-expanded-search', isSearchExpanded, () => {
    setIsSearchExpanded(false);
    return true;
  });

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onToggleDrawer(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDrawerOpen, onToggleDrawer]);

  useEffect(() => {
    if (!isSearchExpanded) return;
    const timer = window.setTimeout(() => searchInputRef.current?.focus(), 40);
    const onPointerDownOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (searchRegionRef.current && target && !searchRegionRef.current.contains(target)) {
        setIsSearchExpanded(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSearchExpanded(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDownOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerdown', onPointerDownOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isSearchExpanded]);

  const handleOpenMiniSearch = () => {
    if (isDrawerOpen) {
      onToggleDrawer(false);
    }
    setIsSearchExpanded(true);
  };

  const triggerFlashAndToggle = () => {
    if (isSearchExpanded) {
      setIsSearchExpanded(false);
    }
    if (animationsEnabled) {
      setIsFlashing(true);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => setIsFlashing(false), 210);
    }
    onToggleDrawer(!isDrawerOpen);
  };

  const handleShortcutClick = (tile: QuickShortcut) => {
    onToggleDrawer(false);
    if (tile.action.type === 'tool') {
      onOpenTool(tile.action.toolId);
    } else if (tile.action.type === 'category') {
      onSelectCategory(tile.action.categoryId);
    } else {
      onSelectTab(tile.action.tab);
    }
  };

  const handleLaunchSearchResult = (item: UniversalSearchResult) => {
    const q = searchQuery;
    setIsSearchExpanded(false);
    onSearchQueryChange?.('');
    if (item.tool) {
      if (onSelectSearchTool) {
        onSelectSearchTool(item.tool, q);
      } else {
        onOpenTool(item.tool.id);
      }
      return;
    }
    if (item.categoryId) {
      onSelectCategory(item.categoryId);
      return;
    }
    if (item.domain === 'setting') {
      onOpenSettings?.();
    }
  };

  return (
    <>
      <AnimatePresence>
        {(isDrawerOpen || isSearchExpanded) && (
          <motion.div
            key="dock-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => {
              if (isDrawerOpen) onToggleDrawer(false);
              if (isSearchExpanded) setIsSearchExpanded(false);
            }}
            className="fixed inset-0 z-40 bg-black/55 dark:bg-black/75"
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <div className="fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-50 w-full max-w-[440px] px-3.5 sm:px-4 pb-[env(safe-area-inset-bottom)] pointer-events-none">
        <div ref={searchRegionRef} className="relative flex flex-col items-end pointer-events-auto">
          {/* Expanded Search Suggestions & Results Panel Directly Above the Search Pill */}
          <AnimatePresence>
            {isSearchExpanded && (
              <motion.div
                key="expanded-search-panel"
                initial={animationsEnabled ? { opacity: 0, y: 12, scale: 0.96 } : { opacity: 1 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={animationsEnabled ? { opacity: 0, y: 10, scale: 0.96 } : { opacity: 0 }}
                transition={searchTransition}
                className="vyc-spatial-dock w-full mb-2.5 rounded-[26px] overflow-hidden"
              >
                {!searchQuery.trim() ? (
                  <div className="p-3.5 sm:p-4 space-y-2.5">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                      Suggestions
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SEARCH_SUGGESTIONS.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => {
                            if (item.toolId) {
                              onOpenTool(item.toolId);
                              setIsSearchExpanded(false);
                            } else {
                              onSearchQueryChange?.(item.query);
                              searchInputRef.current?.focus();
                            }
                          }}
                          className="vyc-bounce inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-black/14 dark:border-white/18 bg-black/[0.04] dark:bg-white/[0.06] text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:border-black/35 dark:hover:border-white/35"
                        >
                          <span>{item.label}</span>
                        </button>
                      ))}
                    </div>

                    {recentSearches.length > 0 && (
                      <div className="pt-2 border-t border-black/10 dark:border-white/10 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Recent
                          </span>
                          {onClearRecentSearches && (
                            <button
                              type="button"
                              onClick={onClearRecentSearches}
                              className="hover:text-black dark:hover:text-white"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {recentSearches.slice(0, 5).map((term) => (
                            <button
                              key={term}
                              type="button"
                              onClick={() => {
                                onSearchQueryChange?.(term);
                                searchInputRef.current?.focus();
                              }}
                              className="vyc-bounce inline-flex items-center px-2.5 py-0.5 rounded-full border border-black/12 dark:border-white/14 bg-black/[0.03] dark:bg-white/[0.05] text-[11px] text-neutral-700 dark:text-neutral-300"
                            >
                              {term}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <div className="px-4 py-2 border-b border-black/10 dark:border-white/10 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                        <span>
                          {searchResults.length} match{searchResults.length === 1 ? '' : 'es'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSearchQueryChange?.('')}
                          className="hover:text-black dark:hover:text-white"
                        >
                          Clear
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 overflow-x-auto vyc-no-scrollbar">
                        {(
                          [
                            ['all', 'All'],
                            ['tool', 'Tools'],
                            ['task', 'Tasks'],
                            ['note', 'Notes'],
                            ['event', 'Events'],
                            ['document', 'Docs'],
                            ['setting', 'Settings'],
                          ] as Array<[SearchFilterDomain, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setSearchFilter(id)}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium whitespace-nowrap border transition-colors ${
                              searchFilter === id
                                ? 'bg-black text-white dark:bg-white dark:text-black border-transparent'
                                : 'border-black/12 dark:border-white/14 text-neutral-500'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    {searchResults.length === 0 ? (
                      <div className="p-5 text-center text-xs text-neutral-500 dark:text-neutral-400">
                        No matches for &ldquo;{searchQuery}&rdquo;
                      </div>
                    ) : (
                      <div className="max-h-[240px] overflow-y-auto divide-y divide-black/8 dark:divide-white/8">
                        {searchResults.map((item) => {
                          const toolId = item.tool?.id;
                          const isFav = toolId ? favSet.has(toolId) : false;
                          return (
                            <div
                              key={item.id}
                              className="flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-black/5 dark:hover:bg-white/6"
                            >
                              <button
                                type="button"
                                onClick={() => handleLaunchSearchResult(item)}
                                className="flex-1 flex items-center gap-2.5 text-left min-w-0"
                              >
                                <span className="vyc-spatial-tile w-8 h-8 rounded-lg flex items-center justify-center shrink-0">
                                  {item.iconName ? (
                                    <ToolIcon name={item.iconName} className="w-4 h-4" />
                                  ) : (
                                    <Search className="w-3.5 h-3.5" />
                                  )}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-black dark:text-white truncate">
                                    {item.title}
                                  </div>
                                  <div className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                                    {item.badge} · {item.subtitle}
                                  </div>
                                </div>
                              </button>
                              {onToggleFavorite && toolId && (
                                <button
                                  type="button"
                                  onClick={() => onToggleFavorite(toolId)}
                                  aria-label={isFav ? 'Remove favorite' : 'Save favorite'}
                                  className="vyc-bounce-icon w-8 h-8 flex items-center justify-center rounded-lg text-neutral-500 hover:text-black dark:hover:text-white"
                                >
                                  <Bookmark className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Dedicated Standalone Vyc AI Pill (separate from Tools & Primary Nav Dock) */}
          <AnimatePresence initial={false}>
            {!isSearchExpanded && !isDrawerOpen && !activeToolId && (
              <motion.button
                key="dedicated-vyc-ai-button"
                type="button"
                initial={animationsEnabled ? { opacity: 0, scale: 0.86 } : { opacity: 1 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={animationsEnabled ? { opacity: 0, scale: 0.86 } : { opacity: 0 }}
                whileHover={animationsEnabled ? { scale: 1.05 } : undefined}
                whileTap={animationsEnabled ? { scale: 0.92 } : undefined}
                transition={bounceTransition}
                onClick={() => onOpenTool('vyc-ai-assistant')}
                aria-label="Open Vyc AI Assistant"
                title="Vyc AI Assistant"
                style={{
                  borderColor: 'var(--vyc-glass-border)',
                  boxShadow: 'var(--vyc-toggle-shadow)',
                }}
                className="vyc-spatial-toggle self-start mb-2.5 h-[44px] px-4 rounded-full inline-flex items-center gap-2 text-xs font-semibold text-black dark:text-white border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white"
              >
                <Sparkles className="w-4 h-4" strokeWidth={2.1} />
                <span>Vyc AI</span>
              </motion.button>
            )}
          </AnimatePresence>

          {/* BOTTOM ROW + ROW ABOVE:
              [ ONE COMPLETE NAVIGATION DOCK / EXPANDED SEARCH PILL ]  [ MINI SEARCH (58px) directly above PLUS (58px) ] */}
          <div className="relative w-full flex items-end justify-between gap-3">
            {/* Left Horizontal Track: Continuous Liquid-Glass Nav Dock OR Expanded Video-Style Search Pill */}
            <AnimatePresence mode="wait" initial={false}>
              {isSearchExpanded ? (
                <motion.div
                  key="expanded-search-bar"
                  initial={animationsEnabled ? { opacity: 0, scaleX: 0.72, y: 4 } : { opacity: 1 }}
                  animate={{ opacity: 1, scaleX: 1, y: 0 }}
                  exit={animationsEnabled ? { opacity: 0, scaleX: 0.72, y: 4 } : { opacity: 0 }}
                  transition={searchTransition}
                  style={{ transformOrigin: 'right center' }}
                  className="vyc-spatial-dock relative flex-1 min-w-0 h-[58px] rounded-full px-4 flex items-center gap-2.5 overflow-hidden"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-white/75 dark:via-white/35 to-transparent"
                  />
                  <Search
                    className="w-[18px] h-[18px] shrink-0 text-neutral-500 dark:text-neutral-300"
                    strokeWidth={2}
                  />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => onSearchQueryChange?.(e.target.value)}
                    placeholder="Search for anything (e.g. image, time, etc.)"
                    aria-label="Search for anything"
                    className="flex-1 min-w-0 bg-transparent !bg-transparent border-0 text-xs sm:text-sm text-black dark:text-white placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (searchQuery) {
                        onSearchQueryChange?.('');
                        searchInputRef.current?.focus();
                      } else {
                        setIsSearchExpanded(false);
                      }
                    }}
                    aria-label={searchQuery ? 'Clear search text' : 'Close search'}
                    className="vyc-bounce-icon w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-neutral-500 hover:text-black dark:text-neutral-300 dark:hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  key="continuous-nav-dock"
                  initial={false}
                  animate={{
                    height: isDrawerOpen ? 318 : 58,
                    borderRadius: isDrawerOpen ? 28 : 29,
                  }}
                  transition={morphTransition}
                  style={{
                    transformOrigin: 'bottom right',
                    willChange: 'height, border-radius',
                    maxHeight: isDrawerOpen ? 'calc(100dvh - 144px)' : undefined,
                  }}
                  className={`vyc-spatial-dock relative flex-1 min-w-0 overflow-hidden ${
                    isDrawerOpen ? 'vyc-plus-drawer-open' : ''
                  }`}
                >
                  {/* Top specular sheen line */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-white/75 dark:via-white/35 to-transparent"
                  />

                  {/* Collapsed State: ONE Continuous Horizontal 4-Icon Navigation Bar */}
                  <motion.nav
                    initial={false}
                    animate={
                      isDrawerOpen
                        ? { opacity: 0, scale: 0.9, y: 8, pointerEvents: 'none' as const }
                        : { opacity: 1, scale: 1, y: 0, pointerEvents: 'auto' as const }
                    }
                    transition={
                      animationsEnabled ? { duration: 0.14, ease: [0.22, 1, 0.36, 1] } : { duration: 0 }
                    }
                    aria-label="Primary navigation"
                    aria-hidden={isDrawerOpen}
                    className="absolute inset-x-0 bottom-0 h-[58px] px-2.5 grid grid-cols-4 items-center gap-1"
                  >
                    {DOCK_TABS.map((tab) => {
                      const Icon = tab.icon;
                      const isActive = !activeToolId && activeTab === tab.id;
                      return (
                        <motion.button
                          key={tab.id}
                          type="button"
                          whileHover={hoverMotion}
                          whileTap={tapMotion}
                          transition={bounceTransition}
                          onClick={() => onSelectTab(tab.id)}
                          aria-label={tab.label}
                          aria-current={isActive ? 'page' : undefined}
                          title={tab.label}
                          className={`relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white transition-colors duration-150 ${
                            isActive
                              ? 'vyc-dock-tab-active text-black dark:text-white'
                              : 'text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                          }`}
                        >
                          <Icon className="w-[21px] h-[21px]" strokeWidth={isActive ? 2.2 : 1.75} />
                        </motion.button>
                      );
                    })}
                  </motion.nav>

                  {/* Expanded State: Scrollable 4-Column Liquid-Glass Quick-Launch Drawer */}
                  <motion.div
                    initial={false}
                    animate={
                      isDrawerOpen
                        ? { opacity: 1, scale: 1, y: 0, pointerEvents: 'auto' as const }
                        : { opacity: 0, scale: 0.9, y: 16, pointerEvents: 'none' as const }
                    }
                    transition={morphTransition}
                    role="menu"
                    aria-label="Quick launch tools and categories"
                    aria-hidden={!isDrawerOpen}
                    style={{ WebkitOverflowScrolling: 'touch' }}
                    className="absolute inset-0 overflow-y-auto overflow-x-hidden overscroll-y-contain vyc-no-scrollbar px-3.5 py-4 sm:px-4 sm:py-4"
                  >
                    <div className="min-h-full w-full flex items-center justify-center">
                      <div className="w-full grid grid-cols-4 gap-x-2.5 gap-y-3.5 sm:gap-x-3 sm:gap-y-4">
                        {QUICK_LAUNCH_TILES.map((tile, index) => {
                          const Icon = tile.icon;
                          return (
                            <motion.button
                              key={tile.id}
                              type="button"
                              tabIndex={isDrawerOpen ? 0 : -1}
                              initial={false}
                              animate={
                                isDrawerOpen
                                  ? { opacity: 1, scale: 1, y: 0 }
                                  : { opacity: 0, scale: 0.78, y: 12 }
                              }
                              transition={
                                animationsEnabled
                                  ? { duration: 0.14, ease: [0.22, 1, 0.36, 1] }
                                  : { duration: 0 }
                              }
                              whileHover={animationsEnabled ? { scale: 1.07, y: -2 } : undefined}
                              whileTap={animationsEnabled ? { scale: 0.84 } : undefined}
                              onClick={() => handleShortcutClick(tile)}
                              className="group flex flex-col items-center justify-start gap-2 py-0.5 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white"
                            >
                              <span className="vyc-spatial-tile vyc-plus-tile w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-[16px] flex items-center justify-center shrink-0 text-neutral-900 dark:text-white group-hover:bg-black/14 dark:group-hover:bg-white/18 transition-colors">
                                <Icon className="w-[23px] h-[23px] text-neutral-900 dark:text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]" strokeWidth={2} />
                              </span>
                              <span className="w-full text-center text-[11px] font-medium tracking-tight text-neutral-800 dark:text-white/95 leading-tight truncate whitespace-nowrap">
                                {tile.label}
                              </span>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Right Column: MINI SEARCH (58px, directly ABOVE PLUS) & EXISTING PLUS (58px, aligned horizontally with Dock) */}
            <div className="flex flex-col items-center gap-3 shrink-0">
              {/* Row Above PLUS: Mini Search Circle — EXACT same 58px diameter & centered directly over PLUS */}
              <AnimatePresence initial={false}>
                {!isSearchExpanded && !isDrawerOpen && (
                  <motion.button
                    key="mini-search-circle"
                    type="button"
                    initial={animationsEnabled ? { opacity: 0, scale: 0.8 } : { opacity: 1 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={animationsEnabled ? { opacity: 0, scale: 0.8 } : { opacity: 0 }}
                    whileHover={animationsEnabled ? { scale: 1.08 } : undefined}
                    whileTap={animationsEnabled ? { scale: 0.84 } : undefined}
                    transition={bounceTransition}
                    onClick={handleOpenMiniSearch}
                    aria-label="Open Search"
                    title="Search"
                    style={{
                      borderColor: 'var(--vyc-glass-border)',
                      boxShadow: 'var(--vyc-toggle-shadow)',
                    }}
                    className="vyc-spatial-toggle relative shrink-0 w-[58px] h-[58px] rounded-full flex items-center justify-center text-black dark:text-white border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white"
                  >
                    <Search className="relative z-10 w-[21px] h-[21px]" strokeWidth={2.05} />
                  </motion.button>
                )}
              </AnimatePresence>

              {/* Bottom Row Beside Dock: Existing PLUS (+) Button (58px) */}
              <div className="relative shrink-0">
                {animationsEnabled && (
                  <motion.span
                    aria-hidden="true"
                    animate={
                      isDrawerOpen
                        ? { opacity: 0.6, scale: 1.06 }
                        : { opacity: [0.24, 0.56, 0.24], scale: [0.94, 1.1, 0.94] }
                    }
                    transition={
                      isDrawerOpen
                        ? { duration: 0.2 }
                        : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }
                    }
                    className="vyc-plus-halo pointer-events-none absolute -inset-2 rounded-full blur-md"
                  />
                )}

                <motion.button
                  type="button"
                  data-flashing={animationsEnabled && isFlashing}
                  whileHover={animationsEnabled ? { scale: 1.08 } : undefined}
                  whileTap={animationsEnabled ? { scale: 0.84 } : undefined}
                  animate={animationsEnabled ? { scale: isFlashing ? 1.08 : 1 } : { scale: 1 }}
                  transition={bounceTransition}
                  onClick={triggerFlashAndToggle}
                  aria-label={isDrawerOpen ? 'Close quick launch menu' : 'Open quick launch menu'}
                  aria-expanded={isDrawerOpen}
                  style={{
                    borderColor: 'var(--vyc-glass-border)',
                    boxShadow: 'var(--vyc-toggle-shadow)',
                  }}
                  className="vyc-spatial-toggle relative shrink-0 w-[58px] h-[58px] rounded-full flex items-center justify-center text-black dark:text-white border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white"
                >
                  <motion.span
                    animate={
                      animationsEnabled
                        ? { rotate: isDrawerOpen ? 90 : 0, scale: isFlashing ? 1.12 : 1 }
                        : { rotate: 0, scale: 1 }
                    }
                    transition={bounceTransition}
                    className="relative z-10 flex items-center justify-center"
                  >
                    {isDrawerOpen ? (
                      <X className="w-[22px] h-[22px]" strokeWidth={2.25} />
                    ) : (
                      <Plus className="w-[23px] h-[23px]" strokeWidth={2.15} />
                    )}
                  </motion.span>
                </motion.button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
