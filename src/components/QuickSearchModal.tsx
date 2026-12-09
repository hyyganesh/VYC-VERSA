import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bookmark, Search, X } from 'lucide-react';
import { CATEGORY_MAP, searchTools } from '../registry/toolsRegistry';
import { ToolDefinition } from '../types/tool';
import { ToolIcon } from './ToolIcon';

interface QuickSearchModalProps {
  open: boolean;
  favoriteIds: string[];
  animationsEnabled: boolean;
  onClose: () => void;
  onSelectTool: (tool: ToolDefinition, fromQuery?: string) => void;
  onToggleFavorite: (toolId: string) => void;
}

const QUICK_PROMPTS = ['Image', 'PDF', 'QR', 'GST', 'JSON', 'Password', 'Stopwatch'];

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  open,
  favoriteIds,
  animationsEnabled,
  onClose,
  onSelectTool,
  onToggleFavorite,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const results = useMemo(() => searchTools(query, favoriteIds).slice(0, 24), [query, favoriteIds]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const transition = animationsEnabled
    ? { type: 'spring' as const, stiffness: 460, damping: 28 }
    : { duration: 0 };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="quick-search-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={animationsEnabled ? { duration: 0.14 } : { duration: 0 }}
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/55 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={animationsEnabled ? { opacity: 0, y: -12, scale: 0.96 } : { opacity: 1 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={animationsEnabled ? { opacity: 0, y: -8, scale: 0.97 } : { opacity: 0 }}
            transition={transition}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Quick tool search"
            className="vyc-glass-card w-full max-w-lg rounded-3xl bg-white dark:bg-[#0D0D0D] border border-black/15 dark:border-white/18 shadow-2xl overflow-hidden"
          >
            <div className="p-3.5 border-b border-black/10 dark:border-white/10 flex items-center gap-2.5">
              <Search className="w-4 h-4 text-neutral-500 shrink-0 ml-1" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 130 tools..."
                className="flex-1 bg-transparent !bg-transparent border-0 text-sm text-black dark:text-white placeholder:text-neutral-500 focus:outline-none min-h-[38px]"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-neutral-500 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!query.trim() ? (
              <div className="p-4 space-y-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500">
                  Quick Suggestions
                </div>
                <div className="flex flex-wrap gap-2">
                  {QUICK_PROMPTS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(term)}
                      className="px-3 py-1.5 rounded-xl border border-black/12 dark:border-white/14 bg-black/5 dark:bg-white/5 text-xs font-medium text-black dark:text-white hover:border-black/35 dark:hover:border-white/35"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            ) : results.length === 0 ? (
              <div className="p-8 text-center text-sm text-neutral-500">
                No tools matched &ldquo;{query}&rdquo;.
              </div>
            ) : (
              <div className="max-h-[360px] overflow-y-auto divide-y divide-black/8 dark:divide-white/8">
                {results.map((tool) => {
                  const isFav = favSet.has(tool.id);
                  return (
                    <div
                      key={tool.id}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTool(tool, query);
                          onClose();
                        }}
                        className="flex-1 flex items-center gap-3 text-left min-w-0"
                      >
                        <span className="vyc-spatial-tile w-9 h-9 rounded-xl flex items-center justify-center shrink-0">
                          <ToolIcon name={tool.iconName} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-black dark:text-white truncate">
                            {tool.name}
                          </div>
                          <div className="text-xs text-neutral-500 truncate">
                            {CATEGORY_MAP[tool.category]?.shortName} · {tool.description}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(tool.id)}
                        aria-label={isFav ? 'Remove favorite' : 'Favorite tool'}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-neutral-500 hover:text-black dark:hover:text-white"
                      >
                        <Bookmark className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
