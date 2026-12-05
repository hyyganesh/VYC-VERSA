import React, { useMemo } from 'react';
import { Bookmark, Clock, Search, X } from 'lucide-react';
import { CATEGORY_MAP, searchTools } from '../registry/toolsRegistry';
import { ToolDefinition } from '../types/tool';
import { ToolIcon } from './ToolIcon';

interface UniversalSearchProps {
  query: string;
  onQueryChange: (q: string) => void;
  recentSearches: string[];
  favoriteIds: string[];
  onSelectTool: (tool: ToolDefinition, fromQuery?: string) => void;
  onClearRecentSearches: () => void;
  onToggleFavorite: (toolId: string) => void;
}

const SUGGESTION_PROMPTS = ['kg', 'PDF', 'QR', 'GST', 'JSON', 'Wi-Fi', 'EMI', 'ZIP'];

export const UniversalSearch: React.FC<UniversalSearchProps> = ({
  query,
  onQueryChange,
  recentSearches,
  favoriteIds,
  onSelectTool,
  onClearRecentSearches,
  onToggleFavorite,
}) => {
  const results = useMemo(() => searchTools(query, favoriteIds), [query, favoriteIds]);
  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search 130 tools (e.g. photos to pdf, kg, QR, GST, JSON)..."
          aria-label="Search all 130 tools"
          className="w-full min-h-[48px] pl-11 pr-11 rounded-2xl bg-neutral-100 dark:bg-[#0E0E0E] border border-black/12 dark:border-white/14 text-black dark:text-white placeholder:text-neutral-500 text-sm focus:outline-none focus:border-black dark:focus:border-white transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => onQueryChange('')}
            aria-label="Clear search"
            className="vyc-bounce-icon absolute right-2 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-neutral-500 hover:text-black dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {!query.trim() ? (
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-neutral-500">
          <span>Try:</span>
          {SUGGESTION_PROMPTS.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => onQueryChange(term)}
              className="vyc-bounce-icon font-mono text-black dark:text-white hover:underline underline-offset-4 whitespace-nowrap"
            >
              {term}
            </button>
          ))}
          {recentSearches.length > 0 && (
            <>
              <span aria-hidden="true" className="text-neutral-400">·</span>
              <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> Recent:</span>
              {recentSearches.slice(0, 4).map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => onQueryChange(term)}
                  className="text-neutral-700 dark:text-neutral-300 hover:underline underline-offset-4 whitespace-nowrap"
                >
                  {term}
                </button>
              ))}
              <button
                type="button"
                onClick={onClearRecentSearches}
                className="text-neutral-400 hover:text-black dark:hover:text-white ml-auto"
              >
                Clear
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="vyc-glass-card rounded-2xl bg-neutral-50 dark:bg-[#0D0D0D] border border-black/10 dark:border-white/12 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-black/10 dark:border-white/10 flex items-center justify-between text-xs text-neutral-500">
            <span>{results.length} matching tool{results.length === 1 ? '' : 's'}</span>
            <button type="button" onClick={() => onQueryChange('')} className="hover:text-black dark:hover:text-white">
              Close search
            </button>
          </div>

          {results.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm font-medium text-black dark:text-white">No tools matched &ldquo;{query}&rdquo;</p>
              <p className="text-xs text-neutral-500">
                Try keywords like kg, currency, pdf, qr, json, password, stopwatch, or periodic.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-black/8 dark:divide-white/8 max-h-[420px] overflow-y-auto">
              {results.map((tool) => {
                const isFav = favSet.has(tool.id);
                return (
                  <div
                    key={tool.id}
                    className="vyc-bounce flex items-center gap-3 px-4 py-3 hover:bg-black/5 dark:hover:bg-white/6"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectTool(tool, query)}
                      className="flex-1 flex items-center gap-3 text-left min-w-0"
                    >
                      <span className="vyc-spatial-tile w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <ToolIcon name={tool.iconName} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-black dark:text-white truncate">{tool.name}</div>
                        <div className="text-xs text-neutral-500 truncate">
                          {CATEGORY_MAP[tool.category]?.name} · {tool.offline ? 'Offline' : 'Online'} · {tool.description}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(tool.id)}
                      aria-label={isFav ? 'Remove favorite' : 'Favorite tool'}
                      className="vyc-bounce-icon min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-neutral-500 hover:text-black dark:hover:text-white"
                    >
                      <Bookmark className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
