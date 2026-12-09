import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bookmark, Clock, Search, X } from 'lucide-react';
import { CATEGORY_MAP, searchTools } from '../registry/toolsRegistry';
import { useSubBackHandler } from '../services/navigationStack';
import { ToolDefinition } from '../types/tool';
import { ToolIcon } from './ToolIcon';

interface HeaderSearchProps {
  open: boolean;
  query: string;
  recentSearches: string[];
  favoriteIds: string[];
  animationsEnabled?: boolean;
  onOpenChange: (next: boolean) => void;
  onQueryChange: (next: string) => void;
  onSelectTool: (tool: ToolDefinition, fromQuery?: string) => void;
  onToggleFavorite: (toolId: string) => void;
  onClearRecentSearches: () => void;
}

const SUGGESTION_PROMPTS = ['kg', 'PDF', 'QR', 'GST', 'JSON', 'Wi-Fi', 'EMI', 'ZIP'];

export const HeaderSearch: React.FC<HeaderSearchProps> = ({
  open,
  query,
  recentSearches,
  favoriteIds,
  animationsEnabled = true,
  onOpenChange,
  onQueryChange,
  onSelectTool,
  onToggleFavorite,
  onClearRecentSearches,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 400
  );

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const results = useMemo(() => searchTools(query, favoriteIds), [query, favoriteIds]);
  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  useSubBackHandler('header-search', open, () => {
    onOpenChange(false);
    return true;
  });

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 70);
    const onPointerDownOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        onOpenChange(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDownOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('pointerdown', onPointerDownOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onOpenChange]);

  // Expand cleanly leftward from right edge without overlapping Profile (left), VYCVERSA (>=640px), or ThemeToggle (right).
  const expandedWidth =
    viewportWidth < 640
      ? Math.max(152, Math.min(248, viewportWidth - 152))
      : Math.min(280, Math.max(190, Math.round(viewportWidth * 0.24)));

  const springTransition = animationsEnabled
    ? { type: 'spring' as const, stiffness: 420, damping: 30, mass: 0.72 }
    : { duration: 0 };

  const handleSelect = (tool: ToolDefinition) => {
    const activeQuery = query;
    onOpenChange(false);
    onQueryChange('');
    onSelectTool(tool, activeQuery);
  };

  return (
    <div ref={containerRef} className="relative flex items-center justify-end shrink-0">
      {/* Right-Edge-Anchored Expanding Search Pill (never shifts up/down) */}
      <motion.div
        initial={false}
        animate={{
          width: open ? expandedWidth : 40,
        }}
        transition={springTransition}
        style={{
          transformOrigin: 'right center',
          backgroundColor: 'var(--vyc-glass-bg)',
          borderColor: open
            ? 'var(--vyc-border-strong, var(--vyc-glass-border))'
            : 'var(--vyc-glass-border)',
          boxShadow: open
            ? 'inset 0 1px 0 rgba(255,255,255,0.28), 0 0 18px -6px var(--vyc-accent-glow, rgba(20,112,247,0.4))'
            : 'var(--vyc-toggle-shadow)',
        }}
        className="h-10 rounded-full border backdrop-blur-xl flex items-center justify-end overflow-hidden transition-colors"
      >
        {open ? (
          <div className="w-full h-full flex items-center gap-1.5 pl-3 pr-1.5">
            <Search
              className="w-4 h-4 shrink-0 text-neutral-500 dark:text-neutral-300 pointer-events-none"
              strokeWidth={2}
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search tools..."
              aria-label="Search tools"
              className="flex-1 min-w-0 bg-transparent !bg-transparent border-0 text-xs sm:text-sm text-black dark:text-white placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (query) {
                  onQueryChange('');
                  inputRef.current?.focus();
                } else {
                  onOpenChange(false);
                }
              }}
              aria-label={query ? 'Clear search' : 'Close search'}
              className="vyc-bounce-icon w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-neutral-500 hover:text-black dark:text-neutral-300 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onOpenChange(true)}
            aria-label="Search tools"
            title="Search 130+ tools"
            aria-expanded={false}
            className="w-10 h-10 rounded-full flex items-center justify-center text-black dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white"
          >
            <Search className="w-[18px] h-[18px]" strokeWidth={2} />
          </button>
        )}
      </motion.div>

      {/* Dropdown Search Results Panel Anchored Cleanly Below Header */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="header-search-results"
            initial={animationsEnabled ? { opacity: 0, y: -8, scale: 0.97 } : { opacity: 1 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={animationsEnabled ? { opacity: 0, y: -6, scale: 0.97 } : { opacity: 0 }}
            transition={springTransition}
            style={{
              backgroundColor: 'var(--vyc-header-bg, var(--vyc-glass-bg))',
              borderColor: 'var(--vyc-border-strong, var(--vyc-glass-border))',
            }}
            className="vyc-glass-card fixed sm:absolute right-3 sm:right-0 top-[calc(env(safe-area-inset-top)+66px)] sm:top-[52px] z-50 w-[min(92vw,380px)] rounded-3xl border backdrop-blur-2xl shadow-2xl overflow-hidden"
          >
            {!query.trim() ? (
              <div className="p-4 space-y-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                  Quick Suggestions
                </div>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTION_PROMPTS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => onQueryChange(term)}
                      className="vyc-bounce px-3 py-1.5 rounded-xl border border-black/12 dark:border-white/14 bg-black/[0.04] dark:bg-white/[0.06] text-xs font-medium text-black dark:text-white"
                    >
                      {term}
                    </button>
                  ))}
                </div>

                {recentSearches.length > 0 && (
                  <div className="pt-2 border-t border-black/10 dark:border-white/10 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Recent
                      </span>
                      <button
                        type="button"
                        onClick={onClearRecentSearches}
                        className="hover:text-black dark:hover:text-white"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {recentSearches.slice(0, 5).map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => onQueryChange(term)}
                          className="px-2.5 py-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] text-xs text-neutral-700 dark:text-neutral-300"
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
                <div className="px-4 py-2 border-b border-black/10 dark:border-white/10 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                  <span>
                    {results.length} matching tool{results.length === 1 ? '' : 's'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    className="hover:text-black dark:hover:text-white"
                  >
                    Close
                  </button>
                </div>

                {results.length === 0 ? (
                  <div className="p-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
                    No tools matched &ldquo;{query}&rdquo;
                  </div>
                ) : (
                  <div className="max-h-[54dvh] overflow-y-auto divide-y divide-black/8 dark:divide-white/8">
                    {results.slice(0, 20).map((tool) => {
                      const isFav = favSet.has(tool.id);
                      return (
                        <div
                          key={tool.id}
                          className="flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-black/5 dark:hover:bg-white/6"
                        >
                          <button
                            type="button"
                            onClick={() => handleSelect(tool)}
                            className="flex-1 flex items-center gap-2.5 text-left min-w-0"
                          >
                            <span className="vyc-spatial-tile w-9 h-9 rounded-xl flex items-center justify-center shrink-0">
                              <ToolIcon name={tool.iconName} className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-black dark:text-white truncate">
                                {tool.name}
                              </div>
                              <div className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                                {CATEGORY_MAP[tool.category]?.name} · {tool.offline ? 'Offline' : 'Live'}
                              </div>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(tool.id)}
                            aria-label={isFav ? 'Remove favorite' : 'Save favorite'}
                            className="vyc-bounce-icon w-8 h-8 flex items-center justify-center rounded-lg text-neutral-500 hover:text-black dark:hover:text-white"
                          >
                            <Bookmark className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                          </button>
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
    </div>
  );
};
