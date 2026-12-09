import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Timer,
  Type,
  X,
} from 'lucide-react';
import { CATEGORY_MAP, searchTools } from '../registry/toolsRegistry';
import { useSubBackHandler } from '../services/navigationStack';
import { NavTab, ToolCategoryId, ToolDefinition } from '../types/tool';
import { ToolIcon } from './ToolIcon';

interface QuickShortcut {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  action: { type: 'tool'; toolId: string } | { type: 'category'; categoryId: ToolCategoryId } | { type: 'tab'; tab: NavTab };
}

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
  { id: 'ql-net', label: 'Network', icon: Globe, action: { type: 'category', categoryId: 'network' } },
  { id: 'ql-vault', label: 'Vault', icon: Shield, action: { type: 'tool', toolId: 'local-privacy-vault' } },
  { id: 'ql-all', label: 'All 130', icon: Layers, action: { type: 'tab', tab: 'explore' } },
];

interface FloatingDockProps {
  activeTab: NavTab;
  activeToolId: string | null;
  isDrawerOpen: boolean;
  animationsEnabled?: boolean;
  searchQuery?: string;
  favoriteIds?: string[];
  onSearchQueryChange?: (q: string) => void;
  onSelectSearchTool?: (tool: ToolDefinition, fromQuery?: string) => void;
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
  stiffness: 490,
  damping: 25,
  mass: 0.62,
};

const BOUNCE_SPRING = {
  type: 'spring' as const,
  stiffness: 560,
  damping: 19,
  mass: 0.55,
};

const SEARCH_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 28,
  mass: 0.72,
};

export const FloatingDock: React.FC<FloatingDockProps> = ({
  activeTab,
  activeToolId,
  isDrawerOpen,
  animationsEnabled = true,
  searchQuery = '',
  favoriteIds = [],
  onSearchQueryChange,
  onSelectSearchTool,
  onToggleDrawer,
  onSelectTab,
  onOpenTool,
  onSelectCategory,
}) => {
  const [isFlashing, setIsFlashing] = useState(false);
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const flashTimerRef = useRef<number | null>(null);
  const searchAreaRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const morphTransition = animationsEnabled ? MORPH_SPRING : { duration: 0 };
  const bounceTransition = animationsEnabled ? BOUNCE_SPRING : { duration: 0 };
  const searchTransition = animationsEnabled ? SEARCH_SPRING : { duration: 0 };
  const tapMotion = animationsEnabled ? { scale: 0.8 } : undefined;
  const hoverMotion = animationsEnabled ? { scale: 1.09 } : undefined;

  const searchResults = useMemo(() => {
    if (!isSearchExpanded || !searchQuery.trim()) return [];
    return searchTools(searchQuery, favoriteIds).slice(0, 8);
  }, [isSearchExpanded, searchQuery, favoriteIds]);

  useSubBackHandler('floating-dock-search', isSearchExpanded, () => {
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
    requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    const handlePointerDownOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (searchAreaRef.current && target && !searchAreaRef.current.contains(target)) {
        setIsSearchExpanded(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSearchExpanded(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDownOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSearchExpanded]);

  const handleOpenSearch = () => {
    if (isDrawerOpen) {
      onToggleDrawer(false);
    }
    setIsSearchExpanded((prev) => !prev);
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

  const handleSelectMatchedTool = (tool: ToolDefinition) => {
    const q = searchQuery;
    setIsSearchExpanded(false);
    onSearchQueryChange?.('');
    if (onSelectSearchTool) {
      onSelectSearchTool(tool, q);
    } else {
      onOpenTool(tool.id);
    }
  };

  return (
    <>
      <AnimatePresence>
        {isDrawerOpen && (
          <motion.div
            key="dock-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => onToggleDrawer(false)}
            className="fixed inset-0 z-40 bg-black/45 dark:bg-black/68"
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 w-full max-w-[448px] px-3.5 pb-[env(safe-area-inset-bottom)] pointer-events-none">
        <div ref={searchAreaRef} className="relative flex flex-col items-end pointer-events-auto">
          {/* Compact Floating Results Card Above Search Pill */}
          <AnimatePresence>
            {isSearchExpanded && searchQuery.trim().length > 0 && (
              <motion.div
                key="floating-search-results"
                initial={animationsEnabled ? { opacity: 0, y: 10, scale: 0.96 } : { opacity: 1 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={animationsEnabled ? { opacity: 0, y: 8, scale: 0.96 } : { opacity: 0 }}
                transition={searchTransition}
                className="vyc-spatial-dock mb-2.5 w-full max-w-[350px] mr-[66px] rounded-2xl overflow-hidden"
              >
                {searchResults.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-neutral-500 dark:text-neutral-400">
                    No tools matched &ldquo;{searchQuery}&rdquo;
                  </div>
                ) : (
                  <div className="max-h-[240px] overflow-y-auto divide-y divide-black/8 dark:divide-white/8">
                    {searchResults.map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => handleSelectMatchedTool(tool)}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left hover:bg-black/5 dark:hover:bg-white/8 transition-colors"
                      >
                        <span className="vyc-spatial-tile w-8 h-8 rounded-lg flex items-center justify-center shrink-0">
                          <ToolIcon name={tool.iconName} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-black dark:text-white truncate">
                            {tool.name}
                          </div>
                          <div className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                            {CATEGORY_MAP[tool.category]?.name} · {tool.offline ? 'Offline' : 'Online'}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom Floating Row: Navigation Dock Pill <-> Compact Expanding Search Pill + Search Circle + Animated (+) */}
          <div className="relative w-full flex items-end justify-end gap-2">
            {/* Collapsed/Drawer Dock Pill (hidden while compact Search pill expands cleanly) */}
            {!isSearchExpanded && (
              <motion.div
                initial={false}
                animate={{
                  height: isDrawerOpen ? 276 : 58,
                  borderRadius: isDrawerOpen ? 28 : 29,
                }}
                transition={morphTransition}
                style={{ transformOrigin: 'bottom right', willChange: 'height, border-radius' }}
                className="vyc-spatial-dock relative flex-1 min-w-0 overflow-hidden"
              >
                {/* Top specular sheen line */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-white/75 dark:via-white/35 to-transparent"
                />

                {/* Collapsed State: 4-Icon Navigation Pill Bar */}
                <motion.nav
                  initial={false}
                  animate={
                    isDrawerOpen
                      ? { opacity: 0, scale: 0.9, y: 8, pointerEvents: 'none' as const }
                      : { opacity: 1, scale: 1, y: 0, pointerEvents: 'auto' as const }
                  }
                  transition={animationsEnabled ? { duration: 0.14, ease: [0.22, 1, 0.36, 1] } : { duration: 0 }}
                  aria-label="Primary navigation"
                  aria-hidden={isDrawerOpen}
                  className="absolute inset-x-0 bottom-0 h-[58px] px-2 grid grid-cols-4 items-center gap-0.5"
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
                        className={`relative min-h-[42px] min-w-[40px] flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white transition-colors duration-150 ${
                          isActive
                            ? 'vyc-dock-tab-active text-black dark:text-white'
                            : 'text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                        }`}
                      >
                        <Icon className="w-[20px] h-[20px]" strokeWidth={isActive ? 2.2 : 1.75} />
                      </motion.button>
                    );
                  })}
                </motion.nav>

                {/* Expanded State: 4x3 Glass Tile Quick-Launch Drawer (Smooth Expanding Bubble Animation) */}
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
                  className="absolute inset-0 p-4 flex items-center justify-center"
                >
                  <div className="w-full grid grid-cols-4 gap-2.5">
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
                              ? {
                                  ...BOUNCE_SPRING,
                                  delay: isDrawerOpen ? Math.min(index * 0.012, 0.1) : 0,
                                }
                              : { duration: 0 }
                          }
                          whileHover={animationsEnabled ? { scale: 1.07, y: -2 } : undefined}
                          whileTap={animationsEnabled ? { scale: 0.84 } : undefined}
                          onClick={() => handleShortcutClick(tile)}
                          className="group flex flex-col items-center justify-center gap-1.5 py-1 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white"
                        >
                          <span className="vyc-spatial-tile w-12 h-12 rounded-[16px] flex items-center justify-center text-black dark:text-white group-hover:bg-black/14 dark:group-hover:bg-white/18 transition-colors">
                            <Icon className="w-[21px] h-[21px]" strokeWidth={1.85} />
                          </span>
                          <span className="text-[11px] font-medium text-neutral-700 dark:text-neutral-300 leading-none truncate max-w-full whitespace-nowrap">
                            {tile.label}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </motion.div>
              </motion.div>
            )}

            {/* Compact Circular Glass Search Button <-> Smoothly Expanding Rounded Glass Search Field */}
            {!isDrawerOpen && (
              <AnimatePresence mode="wait" initial={false}>
                {isSearchExpanded ? (
                  <motion.div
                    key="compact-search-pill"
                    initial={animationsEnabled ? { opacity: 0, scaleX: 0.35, scaleY: 0.92 } : { opacity: 1 }}
                    animate={{ opacity: 1, scaleX: 1, scaleY: 1 }}
                    exit={animationsEnabled ? { opacity: 0, scaleX: 0.35, scaleY: 0.92 } : { opacity: 0 }}
                    transition={searchTransition}
                    style={{ transformOrigin: 'right center' }}
                    className="vyc-spatial-dock flex-1 max-w-[332px] h-[52px] rounded-full px-3.5 flex items-center gap-2.5 self-center"
                  >
                    <Search className="w-[17px] h-[17px] shrink-0 text-neutral-500 dark:text-neutral-300" />
                    <input
                      ref={searchInputRef}
                      type="search"
                      value={searchQuery}
                      onChange={(e) => onSearchQueryChange?.(e.target.value)}
                      placeholder="Search anything..."
                      aria-label="Search anything"
                      className="flex-1 min-w-0 bg-transparent border-0 text-sm text-black dark:text-white placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-none !bg-transparent"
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
                      aria-label={searchQuery ? 'Clear search text' : 'Collapse search'}
                      className="vyc-bounce-icon w-7 h-7 rounded-full flex items-center justify-center text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </motion.div>
                ) : (
                  <motion.button
                    key="compact-search-circle"
                    type="button"
                    initial={animationsEnabled ? { opacity: 0, scale: 0.82 } : { opacity: 1 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={animationsEnabled ? { opacity: 0, scale: 0.82 } : { opacity: 0 }}
                    whileHover={animationsEnabled ? { scale: 1.07 } : undefined}
                    whileTap={animationsEnabled ? { scale: 0.86 } : undefined}
                    transition={bounceTransition}
                    onClick={handleOpenSearch}
                    aria-label="Open compact search"
                    title="Search"
                    className="vyc-spatial-toggle relative shrink-0 w-[50px] h-[50px] mb-[4px] rounded-full flex items-center justify-center text-black dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white"
                  >
                    <Search className="relative z-10 w-[19px] h-[19px]" strokeWidth={2} />
                  </motion.button>
                )}
              </AnimatePresence>
            )}

            {/* Animated Floating (+) Button with Gentle Float, Breathing Halo Glow & Elastic Bounce */}
            <div className="relative shrink-0">
              {animationsEnabled && (
                <motion.span
                  aria-hidden="true"
                  animate={
                    isDrawerOpen
                      ? { opacity: 0.55, scale: 1.05 }
                      : { opacity: [0.3, 0.72, 0.3], scale: [0.92, 1.14, 0.92] }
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
                whileHover={animationsEnabled ? { scale: 1.08, y: -2 } : undefined}
                whileTap={animationsEnabled ? { scale: 0.84 } : undefined}
                animate={
                  animationsEnabled && !isDrawerOpen
                    ? { y: [0, -3.5, 0], scale: isFlashing ? 1.08 : 1 }
                    : { y: 0, scale: isFlashing ? 1.08 : 1 }
                }
                transition={
                  animationsEnabled && !isDrawerOpen
                    ? {
                        y: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
                        scale: bounceTransition,
                      }
                    : bounceTransition
                }
                onClick={triggerFlashAndToggle}
                aria-label={isDrawerOpen ? 'Close quick launch menu' : 'Open quick launch menu'}
                aria-expanded={isDrawerOpen}
                className="vyc-spatial-toggle relative shrink-0 w-[58px] h-[58px] rounded-full flex items-center justify-center text-black dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white"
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
    </>
  );
};
