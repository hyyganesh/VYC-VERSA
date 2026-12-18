import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  Download,
  FileText,
  HardDrive,
  Heart,
  Image,
  MessageSquare,
  Moon,
  Plus,
  QrCode,
  Sun,
  Trash2,
  Type,
  Upload,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { ToolIcon } from '../components/ToolIcon';
import { GlassSearchField } from '../components/LiquidGlassUI';
import { ThemeSelectorGrid } from '../components/ThemeSelectorGrid';
import { SmartDashboardSection } from '../modules/dashboard/SmartDashboardWidgets';
import { AccountAndBackupSection } from '../modules/sync/AccountAndBackupSection';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface } from '../components/ToolShell';
import { VisualExperienceEntryCard, VisualExperiencePanel } from '../components/VisualExperienceSection';
import { COLOR_THEMES } from '../services/colorThemes';
import { APP_EDITION_NAME, APP_VERSION, SUPPORT_EMAIL } from '../services/appInfo';
import { isUpdateAvailable, ReleaseInfo } from '../services/updateChecker';
import { CATEGORY_MAP, TOOL_CATEGORIES, TOOL_MAP, TOOLS_REGISTRY } from '../registry/toolsRegistry';
import { NotificationCategoryKey, NotificationPreferences, notify, setNotificationPreferences, subscribeNotificationStatus } from '../services/notifications';
import { resizeWallpaperFileToDataUrl } from '../services/profileUtils';
import {
  clearCustomAudio,
  CustomNotificationAudio,
  DEFAULT_NOTIFICATION_SOUND,
  getCustomAudioInfo,
  NOTIFICATION_SOUND_OPTIONS,
  NotificationSoundId,
  playNotificationSound,
  validateAndSaveCustomAudio,
} from '../services/soundEffects';
import { downloadText, storageService } from '../services/storage';
import { ColorThemeId, FontPreset, HistoryEntry, ToolCategoryId, ToolDefinition, UserPreferences, UserProfile } from '../types/tool';

const FONT_OPTIONS: Array<{
  id: FontPreset;
  name: string;
  subtitle: string;
  previewFamily: string;
}> = [
  {
    id: 'modern',
    name: 'Default Font',
    subtitle: 'Original Vyc Versa Clean Sans',
    previewFamily: '"Plus Jakarta Sans", sans-serif',
  },
  {
    id: 'dot-matrix',
    name: 'Dot Matrix',
    subtitle: 'Original Bundled Offline Dot Matrix',
    previewFamily: '"VycDotMatrix", sans-serif',
  },
  {
    id: 'cursive',
    name: 'Cursive',
    subtitle: 'Elegant Flowing Cursive Script',
    previewFamily: '"VycCursive", Georgia, cursive',
  },
  {
    id: 'system',
    name: 'System Font',
    subtitle: 'Native Android Roboto / SF Pro / Segoe UI',
    previewFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  {
    id: 'geometric',
    name: 'Geometric',
    subtitle: 'Outfit & Manrope',
    previewFamily: '"Outfit", sans-serif',
  },
  {
    id: 'editorial',
    name: 'Editorial Serif',
    subtitle: 'Fraunces & Source Serif 4',
    previewFamily: '"Fraunces", Georgia, serif',
  },
  {
    id: 'mono',
    name: 'Technical Mono',
    subtitle: 'JetBrains Mono everywhere',
    previewFamily: '"JetBrains Mono", ui-monospace, monospace',
  },
];

const HOME_CATEGORY_LABELS: Partial<Record<ToolCategoryId, string>> = {
  converters: 'Convert',
  calculators: 'Calculate',
  'qr-barcode': 'QR Tools',
  image: 'Images',
  pdf: 'PDF Tools',
  text: 'Text',
  file: 'Files',
  productivity: 'Time',
  developer: 'Developer',
  network: 'Network',
  security: 'Security',
  education: 'Study',
  everyday: 'Everyday',
};

const DEFAULT_RECENT_IDS = ['internet-speed-test', 'uuid-generator', 'weight-converter', 'images-to-pdf'];

interface ToolCardProps {
  tool: ToolDefinition;
  isFavorite: boolean;
  onOpen: (tool: ToolDefinition) => void;
  onToggleFavorite: (id: string) => void;
}

const ToolCard: React.FC<ToolCardProps> = ({ tool, isFavorite, onOpen, onToggleFavorite }) => {
  return (
    <div className="vyc-lg-surface vyc-glass-card vyc-bounce group rounded-3xl hover:-translate-y-0.5 p-4 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpen(tool)}
          className="flex items-start gap-3 text-left min-w-0 flex-1 focus-visible:outline-none"
        >
          <span className="vyc-glass-icon-3d w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 text-[var(--vyc-ink)] group-hover:scale-105 transition-transform duration-200">
            <ToolIcon name={tool.iconName} className="relative z-10 w-[18px] h-[18px]" />
          </span>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[var(--vyc-ink)] truncate">{tool.name}</div>
            <div className="mt-0.5 text-xs text-[var(--vyc-ink-muted)]">
              {CATEGORY_MAP[tool.category]?.shortName} · {tool.offline ? 'Offline' : 'Live'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onToggleFavorite(tool.id)}
          aria-label={isFavorite ? 'Remove from favorites' : 'Save to favorites'}
          className="vyc-bounce-icon min-h-[36px] min-w-[36px] -mt-1 -mr-1 rounded-lg flex items-center justify-center text-neutral-400 hover:text-black dark:hover:text-white"
        >
          <Bookmark className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onOpen(tool)}
        className="text-left text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed"
      >
        {tool.description}
      </button>
    </div>
  );
};

interface HomeViewProps {
  username?: string;
  onOpenUsernameSetup?: () => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  recentSearches: string[];
  onClearRecentSearches: () => void;
  favoriteIds: string[];
  recentIds: string[];
  onOpenTool: (tool: ToolDefinition, fromQuery?: string) => void;
  onToggleFavorite: (id: string) => void;
  onSelectCategory: (cat: ToolCategoryId) => void;
  onGoExplore: () => void;
  onGoFavorites: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  username,
  onOpenUsernameSetup,
  searchQuery,
  onSearchQueryChange,
  recentSearches,
  onClearRecentSearches,
  favoriteIds,
  recentIds,
  onOpenTool,
  onToggleFavorite,
  onSelectCategory,
  onGoExplore,
  onGoFavorites,
}) => {
  const [showAllCategories, setShowAllCategories] = useState(false);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return TOOLS_REGISTRY.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.toLowerCase().includes(q))
    ).slice(0, 8);
  }, [searchQuery]);

  const recentTools = useMemo(() => {
    const ids = recentIds.length > 0 ? recentIds : DEFAULT_RECENT_IDS;
    return ids.map((id) => TOOL_MAP[id]).filter(Boolean).slice(0, 8);
  }, [recentIds]);

  const favoriteTools = useMemo(() => favoriteIds.map((id) => TOOL_MAP[id]).filter(Boolean).slice(0, 10), [favoriteIds]);

  const displayedCategories = useMemo(
    () => (showAllCategories ? TOOL_CATEGORIES : TOOL_CATEGORIES.slice(0, 9)),
    [showAllCategories]
  );

  const openById = (id: string) => {
    const found = TOOL_MAP[id];
    if (found) onOpenTool(found);
  };

  return (
    <div className="relative space-y-8 pb-28">
      {/* Subtle monochrome ambient geometry matching reference */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-24 -right-24 w-[360px] h-[360px] rounded-full bg-black/[0.025] dark:bg-white/[0.03] blur-2xl -z-10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-24 -left-24 w-[320px] h-[320px] rounded-full bg-black/[0.02] dark:bg-white/[0.025] blur-2xl -z-10"
      />

      {/* Personalized Workspace Greeting & Editorial Hero */}
      <section className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="text-base sm:text-lg font-semibold tracking-tight text-black dark:text-white">
              {username?.trim() ? `Hey, ${username.trim()} 👋` : 'Hey there 👋'}
            </p>
            {!username?.trim() && onOpenUsernameSetup && (
              <button
                type="button"
                onClick={onOpenUsernameSetup}
                className="vyc-bounce inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-black/14 dark:border-white/18 bg-black/[0.04] dark:bg-white/[0.06] text-[11px] font-medium text-neutral-700 dark:text-neutral-300 hover:border-black/35 dark:hover:border-white/35"
              >
                <span>Set your name</span>
              </button>
            )}
          </div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500 dark:text-neutral-400 pt-0.5">
            All-in-One Tools
          </div>
          <h1 className="text-[28px] sm:text-4xl font-bold tracking-tight text-black dark:text-white leading-tight">
            Everything you need in one place.
          </h1>
          <p className="text-sm text-[var(--vyc-ink-muted)]">
            Your everyday utility workspace – 130+ tools.
          </p>
        </div>

        {/* Liquid Glass Pill Search Bar (Text-Based AI + Tool Search) */}
        <div className="space-y-2.5">
          <GlassSearchField
            value={searchQuery}
            onChange={onSearchQueryChange}
            placeholder="Search anything..."
            onSubmit={() => {
              if (searchMatches[0]) onOpenTool(searchMatches[0]);
              else if (searchQuery.trim()) openById('vyc-ai-assistant');
            }}
            rightSlot={
              searchQuery.trim() ? (
                <button
                  type="button"
                  onClick={() => openById('vyc-ai-assistant')}
                  className="vyc-lg-pill px-3 py-1.5 text-[11px] font-semibold bg-gradient-to-r from-cyan-500/25 to-violet-500/25 text-[var(--vyc-ink)] shrink-0"
                >
                  Ask AI
                </button>
              ) : undefined
            }
          />
          {searchQuery.trim() && (
            <div className="vyc-lg-surface vyc-glass-card rounded-3xl p-3 space-y-2">
              {searchMatches.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {searchMatches.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onOpenTool(tool)}
                      className="vyc-lg-pill px-3 py-2 flex items-center gap-2.5 text-left hover:brightness-105 transition-all"
                    >
                      <ToolIcon name={tool.iconName} className="w-4 h-4 shrink-0 text-[var(--vyc-accent)]" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[var(--vyc-ink)] truncate">{tool.name}</div>
                        <div className="text-[11px] text-[var(--vyc-ink-muted)] truncate">{tool.description}</div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => openById('vyc-ai-assistant')}
                  className="w-full py-2 text-xs font-semibold text-cyan-600 dark:text-cyan-300"
                >
                  No direct tool match — Ask Vyc AI about "{searchQuery.trim()}" →
                </button>
              )}
            </div>
          )}
        </div>

        {/* Horizontal Quick Action Chips (Reference-Matched) */}
        <div className="flex items-center gap-2.5 overflow-x-auto vyc-no-scrollbar py-0.5 -mx-1 px-1">
          <button
            type="button"
            onClick={() => openById('images-to-pdf')}
            className="vyc-bounce inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-black text-white dark:bg-white dark:text-black text-sm font-semibold whitespace-nowrap shrink-0 shadow-sm hover:opacity-90"
          >
            <Plus className="w-4 h-4" strokeWidth={2.3} />
            <span>Upload File</span>
          </button>

          <button
            type="button"
            onClick={() => openById('phone-file-manager')}
            className="vyc-bounce vyc-glass-card inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-[var(--vyc-accent)]/12 border border-[var(--vyc-accent)]/35 text-black dark:text-white text-sm font-semibold whitespace-nowrap shrink-0 hover:border-[var(--vyc-accent)]"
          >
            <HardDrive className="w-4 h-4 text-[var(--vyc-accent)]" strokeWidth={2} />
            <span>Vyc Files</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectCategory('file')}
            className="vyc-bounce vyc-glass-card inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-neutral-100 dark:bg-[#0E0E0E] border border-black/12 dark:border-white/14 text-black dark:text-white text-sm font-medium whitespace-nowrap shrink-0 hover:border-black/35 dark:hover:border-white/35"
          >
            <ArrowLeftRight className="w-4 h-4" strokeWidth={1.9} />
            <span>File Studio</span>
          </button>

          <button
            type="button"
            onClick={() => openById('images-to-pdf')}
            className="vyc-bounce vyc-glass-card inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-neutral-100 dark:bg-[#0E0E0E] border border-black/12 dark:border-white/14 text-black dark:text-white text-sm font-medium whitespace-nowrap shrink-0 hover:border-black/35 dark:hover:border-white/35"
          >
            <FileText className="w-4 h-4" strokeWidth={1.9} />
            <span>Photos → PDFs</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectCategory('image')}
            className="vyc-bounce vyc-glass-card inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-neutral-100 dark:bg-[#0E0E0E] border border-black/12 dark:border-white/14 text-black dark:text-white text-sm font-medium whitespace-nowrap shrink-0 hover:border-black/35 dark:hover:border-white/35"
          >
            <Image className="w-4 h-4" strokeWidth={1.9} />
            <span>Image Lab</span>
          </button>

          <button
            type="button"
            onClick={() => openById('vyc-ai-assistant')}
            className="vyc-bounce vyc-glass-card inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-neutral-100 dark:bg-[#0E0E0E] border border-black/12 dark:border-white/14 text-black dark:text-white text-sm font-medium whitespace-nowrap shrink-0 hover:border-black/35 dark:hover:border-white/35"
          >
            <QrCode className="w-4 h-4 hidden" />
            <span>Vyc AI</span>
          </button>

          <button
            type="button"
            onClick={() => openById('finance-tracker')}
            className="vyc-bounce vyc-glass-card inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-neutral-100 dark:bg-[#0E0E0E] border border-black/12 dark:border-white/14 text-black dark:text-white text-sm font-medium whitespace-nowrap shrink-0 hover:border-black/35 dark:hover:border-white/35"
          >
            <span>Finance</span>
          </button>

          <button
            type="button"
            onClick={() => openById('qr-code-generator')}
            className="vyc-bounce vyc-glass-card inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-neutral-100 dark:bg-[#0E0E0E] border border-black/12 dark:border-white/14 text-black dark:text-white text-sm font-medium whitespace-nowrap shrink-0 hover:border-black/35 dark:hover:border-white/35"
          >
            <QrCode className="w-4 h-4" strokeWidth={1.9} />
            <span>QR Studio</span>
          </button>
        </div>
      </section>

      {/* Vyc Versa 3.0 Smart Home Dashboard (Customizable Cards + Live Overview) */}
      <SmartDashboardSection onOpenToolById={openById} onSelectCategory={onSelectCategory} />

      {/* Categories 3x3 Grid (Reference-Matched) */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight text-black dark:text-white">Categories</h2>
          <div className="flex items-center gap-3 text-xs font-medium">
            <button
              type="button"
              onClick={() => setShowAllCategories((v) => !v)}
              className="text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
            >
              {showAllCategories ? 'Show 9' : 'All 13'}
            </button>
            <button
              type="button"
              onClick={onGoExplore}
              className="inline-flex items-center gap-1 text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
            >
              <span>View all</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {displayedCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="vyc-lg-surface vyc-glass-card vyc-bounce group rounded-[24px] hover:-translate-y-0.5 px-3 py-5 flex flex-col items-center justify-center text-center gap-2"
            >
              <span className="vyc-glass-icon-3d w-11 h-11 rounded-2xl flex items-center justify-center text-[var(--vyc-ink)] group-hover:scale-110 transition-transform duration-200">
                <ToolIcon name={cat.iconName} className="relative z-10 w-5 h-5" />
              </span>
              <div className="space-y-0.5 min-w-0 w-full">
                <div className="text-xs sm:text-sm font-semibold text-[var(--vyc-ink)] truncate">
                  {HOME_CATEGORY_LABELS[cat.id] || cat.shortName}
                </div>
                <div className="text-[11px] font-mono text-[var(--vyc-ink-muted)] tabular-nums">
                  {cat.count} tools
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recently Used Horizontal Carousel */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight text-black dark:text-white">Recently Used</h2>
          <span className="text-xs font-mono text-neutral-500">{recentTools.length} quick picks</span>
        </div>
        <div className="flex items-stretch gap-3 overflow-x-auto vyc-no-scrollbar snap-x pb-1 -mx-1 px-1">
          {recentTools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => onOpenTool(tool)}
              className="vyc-glass-card vyc-bounce snap-start shrink-0 w-[166px] sm:w-[196px] rounded-[20px] bg-neutral-50 dark:bg-[#0D0D0D] border border-black/10 dark:border-white/12 hover:border-black/35 dark:hover:border-white/35 hover:-translate-y-0.5 p-4 text-left flex flex-col justify-between gap-3"
            >
              <span className="w-9 h-9 rounded-xl bg-black/5 dark:bg-white/10 flex items-center justify-center text-black dark:text-white">
                <ToolIcon name={tool.iconName} className="w-[18px] h-[18px]" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-black dark:text-white truncate">{tool.name}</div>
                <div className="mt-0.5 text-xs text-neutral-500 truncate">
                  {CATEGORY_MAP[tool.category]?.name}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Favorites Horizontal Carousel */}
      {favoriteTools.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight text-black dark:text-white">Favorites</h2>
            <button
              type="button"
              onClick={onGoFavorites}
              className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
            >
              <span>Manage</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
          <div className="flex items-stretch gap-3 overflow-x-auto vyc-no-scrollbar snap-x pb-1 -mx-1 px-1">
            {favoriteTools.map((tool) => (
              <div
                key={tool.id}
                className="vyc-glass-card vyc-bounce snap-start shrink-0 w-[166px] sm:w-[196px] rounded-[20px] bg-neutral-50 dark:bg-[#0D0D0D] border border-black/10 dark:border-white/12 hover:border-black/35 dark:hover:border-white/35 hover:-translate-y-0.5 p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenTool(tool)}
                    className="w-9 h-9 rounded-xl bg-black/5 dark:bg-white/10 flex items-center justify-center text-black dark:text-white"
                    aria-label={`Open ${tool.name}`}
                  >
                    <ToolIcon name={tool.iconName} className="w-[18px] h-[18px]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(tool.id)}
                    aria-label={`Remove ${tool.name} from favorites`}
                    className="vyc-bounce-icon p-1 text-black dark:text-white hover:opacity-75"
                  >
                    <Heart className="w-4 h-4" fill="currentColor" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTool(tool)}
                  className="text-left min-w-0"
                >
                  <div className="text-sm font-semibold text-black dark:text-white truncate">{tool.name}</div>
                  <div className="mt-0.5 text-xs text-neutral-500">
                    {tool.offline ? 'Offline' : 'Live'}
                  </div>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

interface ExploreViewProps {
  selectedCategory: ToolCategoryId | 'all';
  onSelectCategory: (cat: ToolCategoryId | 'all') => void;
  canGoBack?: boolean;
  onBack?: () => void;
  favoriteIds: string[];
  onOpenTool: (tool: ToolDefinition) => void;
  onToggleFavorite: (id: string) => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  selectedCategory,
  onSelectCategory,
  canGoBack = false,
  onBack,
  favoriteIds,
  onOpenTool,
  onToggleFavorite,
}) => {
  const categoryFilterStateRef = useRef<
    Record<
      string,
      { filterText: string; browseMode: 'category' | 'az'; availability: 'all' | 'offline' | 'online' }
    >
  >({});
  const prevCategoryRef = useRef<string>(selectedCategory);
  const [filterText, setFilterText] = useState('');
  const [browseMode, setBrowseMode] = useState<'category' | 'az'>('category');
  const [availability, setAvailability] = useState<'all' | 'offline' | 'online'>('all');
  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const activeCategoryMeta =
    selectedCategory !== 'all' ? CATEGORY_MAP[selectedCategory] : undefined;

  useEffect(() => {
    const prevCat = prevCategoryRef.current;
    if (prevCat === selectedCategory) return;
    categoryFilterStateRef.current[prevCat] = { filterText, browseMode, availability };
    prevCategoryRef.current = selectedCategory;
    const restored = categoryFilterStateRef.current[selectedCategory];
    setFilterText(restored?.filterText ?? '');
    setBrowseMode(restored?.browseMode ?? 'category');
    setAvailability(restored?.availability ?? 'all');
  }, [selectedCategory, filterText, browseMode, availability]);

  const filteredTools = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return TOOLS_REGISTRY.filter((t) => {
      if (selectedCategory !== 'all' && t.category !== selectedCategory) return false;
      if (availability === 'offline' && !t.offline) return false;
      if (availability === 'online' && t.offline) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.toLowerCase().includes(q))
      );
    }).sort((a, b) => (browseMode === 'az' ? a.name.localeCompare(b.name) : 0));
  }, [selectedCategory, availability, filterText, browseMode]);

  return (
    <div className="space-y-6 pb-28">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          {canGoBack && onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to previous screen"
              className="vyc-bounce vyc-spatial-tile min-h-[44px] min-w-[44px] shrink-0 rounded-xl flex items-center justify-center text-black dark:text-white hover:bg-black/10 dark:hover:bg-white/14 transition-colors mt-0.5"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="min-w-0">
            {activeCategoryMeta && (
              <div className="text-xs font-mono text-neutral-500 dark:text-neutral-400 mb-1">
                Home · {activeCategoryMeta.name}
              </div>
            )}
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {activeCategoryMeta ? activeCategoryMeta.name : 'Explore All 130 Tools'}
            </h1>
            <p className="mt-1 text-sm text-neutral-500">
              {activeCategoryMeta
                ? `${activeCategoryMeta.count} tools in ${activeCategoryMeta.name}. Tap Back to return.`
                : 'Filter across all 13 categories, offline capability, or alphabetical order.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-black/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => setBrowseMode('category')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                browseMode === 'category' ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'
              }`}
            >
              Categories
            </button>
            <button
              type="button"
              onClick={() => setBrowseMode('az')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                browseMode === 'az' ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'
              }`}
            >
              A–Z
            </button>
          </div>

          <select
            value={availability}
            onChange={(e) => setAvailability(e.target.value as 'all' | 'offline' | 'online')}
            aria-label="Filter by availability"
            className="min-h-[38px] px-3 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-black/10 dark:border-white/10 text-xs"
          >
            <option value="all">All ({TOOLS_REGISTRY.length})</option>
            <option value="offline">Offline Ready</option>
            <option value="online">Live Online</option>
          </select>
        </div>
      </div>

      <input
        type="search"
        value={filterText}
        onChange={(e) => setFilterText(e.target.value)}
        placeholder="Filter tools within view..."
        className={MonoInputClass}
      />

      {/* Interactive category filter buttons */}
      <div className="flex items-center gap-2 overflow-x-auto vyc-no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className={`vyc-bounce px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 ${
            selectedCategory === 'all'
              ? 'bg-black text-white dark:bg-white dark:text-black'
              : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
          }`}
        >
          All · 130
        </button>
        {TOOL_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelectCategory(cat.id)}
            className={`vyc-bounce px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 ${
              selectedCategory === cat.id
                ? 'bg-black text-white dark:bg-white dark:text-black'
                : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
            }`}
          >
            {cat.name} · {cat.count}
          </button>
        ))}
      </div>

      <div className="text-xs font-mono text-neutral-500">
        Showing {filteredTools.length} tool{filteredTools.length === 1 ? '' : 's'}
      </div>

      {filteredTools.length === 0 ? (
        <div className={`${MonoSurface} text-center py-12 space-y-3`}>
          <p className="text-sm font-medium">No matching tools in this filter.</p>
          <button
            type="button"
            onClick={() => {
              setFilterText('');
              onSelectCategory('all');
              setAvailability('all');
            }}
            className={MonoButtonSecondary}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredTools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} isFavorite={favSet.has(tool.id)} onOpen={onOpenTool} onToggleFavorite={onToggleFavorite} />
          ))}
        </div>
      )}
    </div>
  );
};

interface FavoritesViewProps {
  favoriteIds: string[];
  onOpenTool: (tool: ToolDefinition) => void;
  onToggleFavorite: (id: string) => void;
  onGoExplore: () => void;
  canGoBack?: boolean;
  onBack?: () => void;
}

export const FavoritesView: React.FC<FavoritesViewProps> = ({
  favoriteIds,
  onOpenTool,
  onToggleFavorite,
  onGoExplore,
  canGoBack = false,
  onBack,
}) => {
  const tools = favoriteIds.map((id) => TOOL_MAP[id]).filter(Boolean);

  return (
    <div className="space-y-6 pb-28">
      <div className="flex items-start gap-3">
        {canGoBack && onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to previous screen"
            className="vyc-bounce vyc-spatial-tile min-h-[44px] min-w-[44px] shrink-0 rounded-xl flex items-center justify-center text-black dark:text-white hover:bg-black/10 dark:hover:bg-white/14 transition-colors mt-0.5"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Favorites</h1>
          <p className="mt-1 text-sm text-neutral-500">Your pinned shortcuts stored locally for instant access.</p>
        </div>
      </div>

      {tools.length === 0 ? (
        <div className={`${MonoSurface} text-center py-12 space-y-4`}>
          <p className="text-sm text-neutral-500">You have not pinned any favorite tools yet.</p>
          <button type="button" onClick={onGoExplore} className={MonoButtonPrimary}>
            Browse 130 Tools <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {tools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} isFavorite={true} onOpen={onOpenTool} onToggleFavorite={onToggleFavorite} />
          ))}
        </div>
      )}
    </div>
  );
};

interface HistoryViewProps {
  history: HistoryEntry[];
  onOpenToolById: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
  canGoBack?: boolean;
  onBack?: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  onOpenToolById,
  onDeleteItem,
  onClearAll,
  canGoBack = false,
  onBack,
}) => {
  return (
    <div className="space-y-6 pb-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-3">
          {canGoBack && onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to previous screen"
              className="vyc-bounce vyc-spatial-tile min-h-[44px] min-w-[44px] shrink-0 rounded-xl flex items-center justify-center text-black dark:text-white hover:bg-black/10 dark:hover:bg-white/14 transition-colors mt-0.5"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">History</h1>
            <p className="mt-1 text-sm text-neutral-500">
              Recent calculations and conversions. Sensitive passwords, tokens, and vault data are never recorded.
            </p>
          </div>
        </div>
        {history.length > 0 && (
          <button type="button" onClick={onClearAll} className={MonoButtonSecondary}>
            <Trash2 className="w-4 h-4" /> Clear History
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className={`${MonoSurface} text-center py-12 space-y-2`}>
          <Clock className="w-6 h-6 mx-auto text-neutral-500" />
          <p className="text-sm text-neutral-500">No tool history recorded yet.</p>
        </div>
      ) : (
        <div className={`${MonoSurface} divide-y divide-black/10 dark:divide-white/10 p-0 overflow-hidden`}>
          {history.map((item) => (
            <div key={item.id} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
              <button
                type="button"
                onClick={() => onOpenToolById(item.toolId)}
                className="flex-1 text-left min-w-0"
              >
                <div className="flex items-center gap-2 text-xs text-neutral-500">
                  <span className="font-medium text-black dark:text-white">{item.toolName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{new Date(item.timestamp).toLocaleString()}</span>
                </div>
                <div className="mt-1 font-mono text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 truncate">
                  {item.summary}
                </div>
              </button>
              <button
                type="button"
                onClick={() => onDeleteItem(item.id)}
                aria-label="Delete history entry"
                className="p-2 text-neutral-400 hover:text-black dark:hover:text-white"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface ProfileViewProps {
  prefs: UserPreferences;
  userProfile?: UserProfile;
  customWallpaperUrl?: string | null;
  onUpdateCustomWallpaper?: (dataUrl: string | null) => void;
  onOpenProfileMenu?: () => void;
  favoriteCount: number;
  historyCount: number;
  isVisualExperienceOpen: boolean;
  isPreviewFavorite: boolean;
  onSetVisualExperienceOpen: (open: boolean) => void;
  onTogglePreviewFavorite: () => void;
  onOpenSearch: () => void;
  onOpenImageLab: () => void;
  onUpdatePrefs: (next: UserPreferences) => void;
  latestRelease?: ReleaseInfo | null;
  isCheckingUpdate?: boolean;
  onCheckUpdatesNow?: () => void;
  onOpenUpdateModal?: (release: ReleaseInfo) => void;
  onWipeData: () => void;
  onOpenFeedback?: () => void;
  onBack?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  prefs,
  userProfile,
  customWallpaperUrl = null,
  onUpdateCustomWallpaper,
  onOpenProfileMenu,
  favoriteCount,
  historyCount,
  isVisualExperienceOpen,
  isPreviewFavorite,
  onSetVisualExperienceOpen,
  onTogglePreviewFavorite,
  onOpenSearch,
  onOpenImageLab,
  onUpdatePrefs,
  latestRelease,
  isCheckingUpdate = false,
  onCheckUpdatesNow,
  onOpenUpdateModal,
  onWipeData,
  onOpenFeedback,
  onBack,
}) => {
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [wallpaperBusy, setWallpaperBusy] = useState(false);
  const [soundId, setSoundId] = useState<NotificationSoundId>(DEFAULT_NOTIFICATION_SOUND);
  const [customAudio, setCustomAudio] = useState<CustomNotificationAudio | null>(() => getCustomAudioInfo());
  const [notifPrefsState, setNotifPrefsState] = useState<NotificationPreferences>({
    outsideAppEnabled: true,
    dailyReminderEnabled: false,
    quietHoursEnabled: false,
    quietHoursStart: '22:00',
    quietHoursEnd: '07:00',
    vibrationEnabled: true,
    priority: 'default',
    categories: {
      timers: true,
      focus: true,
      tasks: true,
      reminders: true,
      downloads: true,
      conversions: true,
    },
  });
  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return subscribeNotificationStatus((state) => {
      if (state.prefs?.soundId) {
        setSoundId(state.prefs.soundId);
      }
      if (state.prefs) {
        setNotifPrefsState(state.prefs);
      }
    });
  }, []);

  const handleWallpaperPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUpdateCustomWallpaper) return;
    setWallpaperBusy(true);
    try {
      const dataUrl = await resizeWallpaperFileToDataUrl(file);
      onUpdateCustomWallpaper(dataUrl);
      notify({
        type: 'success',
        title: 'Custom Background Updated',
        message: 'Your picture is now set as the app background.',
        source: 'Wallpaper',
      });
    } catch (err) {
      notify({
        type: 'error',
        title: 'Could Not Load Picture',
        message: err instanceof Error ? err.message : 'Please try another image file.',
        source: 'Wallpaper',
      });
    } finally {
      setWallpaperBusy(false);
    }
  };

  return (
    <>
      {isVisualExperienceOpen && (
        <VisualExperiencePanel
          settings={prefs.visualExperience}
          theme={prefs.theme}
          colorTheme={prefs.colorTheme}
          isPreviewFavorite={isPreviewFavorite}
          onUpdate={(visualExperience) => onUpdatePrefs({ ...prefs, visualExperience })}
          onSelectColorTheme={(colorTheme: ColorThemeId) => {
            onUpdatePrefs({
              ...prefs,
              colorTheme,
              theme: colorTheme === 'monochrome' ? prefs.theme : 'dark',
            });
            notify({
              type: 'info',
              title: `Theme: ${COLOR_THEMES[colorTheme].name}`,
              message: COLOR_THEMES[colorTheme].subtitle,
              source: 'Appearance',
            });
          }}
          onBack={() => onSetVisualExperienceOpen(false)}
          onTogglePreviewFavorite={onTogglePreviewFavorite}
          onOpenSearch={onOpenSearch}
          onOpenImageLab={onOpenImageLab}
          onToggleTheme={() =>
            onUpdatePrefs({
              ...prefs,
              colorTheme: prefs.theme === 'dark' ? 'monochrome' : prefs.colorTheme,
              theme: prefs.theme === 'dark' ? 'light' : 'dark',
            })
          }
        />
      )}

      <div className={isVisualExperienceOpen ? 'hidden' : 'max-w-3xl mx-auto space-y-6 pb-28'}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to previous screen"
                className="vyc-bounce vyc-spatial-tile min-h-[44px] min-w-[44px] shrink-0 rounded-xl flex items-center justify-center text-black dark:text-white hover:bg-black/10 dark:hover:bg-white/14 transition-colors mt-0.5"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Profile &amp; Settings</h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono border border-black/15 dark:border-white/20">
                  {APP_EDITION_NAME}
                </span>
              </div>
              <p className="mt-1 text-sm text-neutral-500">
                Manage themes, custom wallpaper, notification sounds, fonts, and privacy.
              </p>
            </div>
          </div>

          {onOpenProfileMenu && (
            <button
              type="button"
              onClick={onOpenProfileMenu}
              className="vyc-bounce inline-flex items-center gap-2.5 px-3 py-1.5 rounded-2xl border border-black/12 dark:border-white/14 bg-black/[0.03] dark:bg-white/[0.04] hover:border-black/30 dark:hover:border-white/30 shrink-0"
            >
              <span className="w-8 h-8 rounded-full overflow-hidden border border-black/15 dark:border-white/20 flex items-center justify-center bg-black/[0.05] dark:bg-white/[0.08]">
                {userProfile?.avatarDataUrl ? (
                  <img
                    src={userProfile.avatarDataUrl}
                    alt={userProfile.username || 'Profile'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-4 h-4 text-black dark:text-white" />
                )}
              </span>
              <span className="text-xs font-semibold text-black dark:text-white max-w-[110px] truncate">
                {userProfile?.username?.trim() || 'Edit Profile'}
              </span>
            </button>
          )}
        </div>

      {/* Visual Experience Settings Section */}
      <VisualExperienceEntryCard
        settings={prefs.visualExperience}
        onOpen={() => onSetVisualExperienceOpen(true)}
      />

      {/* Appearance & Themes */}
      <div className={`${MonoSurface} divide-y divide-black/10 dark:divide-white/10`}>
        <div className="pb-5">
          <ThemeSelectorGrid
            selectedTheme={prefs.colorTheme || 'monochrome'}
            animationsEnabled={prefs.visualExperience.animationsEnabled}
            onSelectTheme={(colorTheme: ColorThemeId) => {
              onUpdatePrefs({
                ...prefs,
                colorTheme,
                theme:
                  colorTheme === 'midnight-crimson' || colorTheme === 'aurora-blue'
                    ? 'dark'
                    : prefs.theme,
              });
              notify({
                type: 'info',
                title: `Theme: ${COLOR_THEMES[colorTheme].name}`,
                message: COLOR_THEMES[colorTheme].subtitle,
                source: 'Appearance',
              });
            }}
          />
        </div>

        <div className="py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold">Theme Mode</div>
            <div className="text-xs text-neutral-500">Choose Dark, Light, or follow System Default.</div>
          </div>
          <div className="inline-flex items-center p-1 rounded-xl border border-black/12 dark:border-white/14 bg-black/5 dark:bg-white/5 gap-1">
            <button
              type="button"
              onClick={() => onUpdatePrefs({ ...prefs, themeMode: 'system' })}
              className={`vyc-bounce inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold ${
                prefs.themeMode === 'system'
                  ? 'bg-black text-white dark:bg-white dark:text-black'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
              }`}
            >
              <span>System</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdatePrefs({ ...prefs, theme: 'dark', themeMode: 'dark' })}
              className={`vyc-bounce inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold ${
                prefs.themeMode !== 'system' && prefs.theme === 'dark'
                  ? 'bg-black text-white dark:bg-white dark:text-black'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Dark</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdatePrefs({
                  ...prefs,
                  theme: 'light',
                  themeMode: 'light',
                  colorTheme:
                    prefs.colorTheme === 'midnight-crimson' || prefs.colorTheme === 'aurora-blue'
                      ? 'monochrome'
                      : prefs.colorTheme,
                })
              }
              className={`vyc-bounce inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold ${
                prefs.themeMode !== 'system' && prefs.theme === 'light'
                  ? 'bg-black text-white dark:bg-white dark:text-black'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light</span>
            </button>
          </div>
        </div>

        {/* Theme-Based Dynamic Launcher Icon Control & Preview */}
        <div className="py-4 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold">Theme-Based Launcher Icon</div>
              <div className="text-xs text-neutral-500">
                Synchronize the Android home screen icon automatically with Dark (#000 / #FFF) &amp; Light (#FFF / #000) modes.
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-mono cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={prefs.syncLauncherIcon}
                onChange={(e) => onUpdatePrefs({ ...prefs, syncLauncherIcon: e.target.checked })}
              />
              <span>{prefs.syncLauncherIcon ? 'Synced' : 'Manual'}</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {(['dark', 'light'] as const).map((iconMode) => {
              const isCurrent = (prefs.theme === 'dark') === (iconMode === 'dark');
              return (
                <div
                  key={iconMode}
                  className={`p-3 rounded-xl border flex items-center gap-3 ${
                    isCurrent
                      ? 'border-black/35 dark:border-white/35 bg-black/[0.04] dark:bg-white/[0.06]'
                      : 'border-black/10 dark:border-white/10 opacity-75'
                  }`}
                >
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${
                      iconMode === 'dark'
                        ? 'bg-black border-white/20 text-white'
                        : 'bg-white border-black/15 text-black'
                    }`}
                  >
                    <svg viewBox="0 0 512 512" className="w-7 h-7" aria-hidden="true">
                      <line x1="512" y1="0" x2="336" y2="18" stroke="#E11D48" strokeWidth="14" strokeOpacity="0.85" />
                      <line x1="512" y1="0" x2="368" y2="112" stroke="#E11D48" strokeWidth="14" strokeOpacity="0.7" />
                      <line x1="512" y1="0" x2="450" y2="178" stroke="#E11D48" strokeWidth="14" strokeOpacity="0.85" />
                      <line x1="0" y1="512" x2="176" y2="494" stroke="#E11D48" strokeWidth="14" strokeOpacity="0.85" />
                      <line x1="0" y1="512" x2="144" y2="400" stroke="#E11D48" strokeWidth="14" strokeOpacity="0.7" />
                      <path
                        d="M132 152L236 368H276L380 152H328L256 308L184 152H132Z"
                        fill="currentColor"
                      />
                      <path
                        d="M220 152L256 232L292 152H220Z"
                        fill={iconMode === 'dark' ? '#A3A3A3' : '#525252'}
                      />
                    </svg>
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold capitalize">{iconMode} Icon</div>
                    <div className="text-[11px] text-neutral-500 truncate">
                      {isCurrent ? 'Active on theme' : 'Standby'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="py-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold">Save Tool History</div>
            <div className="text-xs text-neutral-500">Store non-sensitive calculations and conversions on this device.</div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-mono cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.saveHistory}
              onChange={(e) => onUpdatePrefs({ ...prefs, saveHistory: e.target.checked })}
            />
            <span>{prefs.saveHistory ? 'Enabled' : 'Paused'}</span>
          </label>
        </div>

        <div className="pt-4 grid grid-cols-3 gap-3 text-center">
          <div className="p-3 rounded-xl border border-black/10 dark:border-white/10">
            <div className="font-mono text-xl font-bold tabular-nums">130</div>
            <div className="text-xs text-neutral-500">Tools</div>
          </div>
          <div className="p-3 rounded-xl border border-black/10 dark:border-white/10">
            <div className="font-mono text-xl font-bold tabular-nums">{favoriteCount}</div>
            <div className="text-xs text-neutral-500">Favorites</div>
          </div>
          <div className="p-3 rounded-xl border border-black/10 dark:border-white/10">
            <div className="font-mono text-xl font-bold tabular-nums">{historyCount}</div>
            <div className="text-xs text-neutral-500">History Logs</div>
          </div>
        </div>
      </div>

      {/* Custom Background Wallpaper Section */}
      {onUpdateCustomWallpaper && (
        <div className={`${MonoSurface} space-y-4`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Image className="w-4 h-4" />
                <span>Custom Background Wallpaper</span>
              </h2>
              <p className="mt-1 text-xs text-neutral-500">
                Upload any picture from your device gallery to use as your full-screen Vyc Versa background.
              </p>
            </div>
            <span className="text-[11px] font-mono px-2.5 py-1 rounded-full border border-black/12 dark:border-white/14 shrink-0">
              {customWallpaperUrl ? 'Custom Photo Active' : 'Theme Default'}
            </span>
          </div>

          <input
            ref={wallpaperInputRef}
            type="file"
            accept="image/*"
            onChange={handleWallpaperPick}
            className="hidden"
          />

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="w-full sm:w-28 h-20 rounded-2xl overflow-hidden border border-black/14 dark:border-white/16 bg-black/10 dark:bg-white/5 flex items-center justify-center shrink-0">
              {customWallpaperUrl ? (
                <img
                  src={customWallpaperUrl}
                  alt="Custom background preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-[11px] font-mono text-neutral-500 text-center px-2">
                  No Photo Set
                </div>
              )}
            </div>

            <div className="flex-1 space-y-3 w-full">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={wallpaperBusy}
                  onClick={() => wallpaperInputRef.current?.click()}
                  className={MonoButtonPrimary}
                >
                  <Upload className="w-4 h-4" />
                  <span>{wallpaperBusy ? 'Optimizing...' : customWallpaperUrl ? 'Change Picture' : 'Upload Picture'}</span>
                </button>
                {customWallpaperUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateCustomWallpaper(null);
                      notify({
                        type: 'info',
                        title: 'Background Reset',
                        message: 'Restored active theme background.',
                        source: 'Wallpaper',
                      });
                    }}
                    className={MonoButtonSecondary}
                  >
                    <X className="w-4 h-4" />
                    <span>Remove Picture</span>
                  </button>
                )}
              </div>

              {customWallpaperUrl && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">Background Dim Overlay</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {prefs.customWallpaperDim ?? 38}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    step={5}
                    value={prefs.customWallpaperDim ?? 38}
                    onChange={(e) =>
                      onUpdatePrefs({
                        ...prefs,
                        customWallpaperDim: Number(e.target.value),
                      })
                    }
                    aria-label="Custom background dim level"
                    className="w-full cursor-pointer"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Fonts Section (Default Font, Dot Matrix, Cursive + Adjustable Font Size) */}
      <div className={`${MonoSurface} space-y-4`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Type className="w-4 h-4" />
              <span>Fonts</span>
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              Select Default Font, Dot Matrix, Cursive, or classic Vyc Versa fonts, and adjust global font size.
            </p>
          </div>
          <span className="text-[11px] font-mono px-2.5 py-1 rounded-full border border-black/12 dark:border-white/14 shrink-0">
            {FONT_OPTIONS.find((f) => f.id === (prefs.fontFamily || 'modern'))?.name || 'Default Font'}
          </span>
        </div>

        {/* Adjustable Font Size Slider & Quick Presets */}
        <div className="space-y-2.5 pt-2 border-t border-black/10 dark:border-white/10">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">Font Size</span>
            <span className="font-mono font-semibold tabular-nums">{prefs.dotMatrixScale}%</span>
          </div>
          <input
            type="range"
            min={85}
            max={135}
            step={5}
            value={prefs.dotMatrixScale}
            onChange={(e) =>
              onUpdatePrefs({
                ...prefs,
                dotMatrixScale: Number(e.target.value),
              })
            }
            aria-label="Global font size adjustment"
            className="w-full cursor-pointer"
          />
          <div className="flex flex-wrap gap-2">
            {[90, 100, 110, 120, 130].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => onUpdatePrefs({ ...prefs, dotMatrixScale: pct })}
                className={`vyc-bounce px-3 py-1 rounded-xl border text-xs font-mono ${
                  prefs.dotMatrixScale === pct
                    ? 'bg-black text-white dark:bg-white dark:text-black border-transparent'
                    : 'border-black/12 dark:border-white/14'
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>

        {/* Live Font & Size Preview */}
        <div
          className="rounded-2xl border border-black/12 dark:border-white/14 bg-black/[0.03] dark:bg-white/[0.04] p-4 space-y-1.5"
          style={{
            fontFamily:
              FONT_OPTIONS.find((f) => f.id === (prefs.fontFamily || 'modern'))?.previewFamily ||
              '"Plus Jakarta Sans", sans-serif',
            fontVariationSettings: prefs.fontFamily === 'dot-matrix' ? '"ROND" 100' : 'normal',
            fontSize: `${Math.round((15 * (prefs.dotMatrixScale || 105)) / 100)}px`,
            letterSpacing: prefs.fontFamily === 'dot-matrix' ? '0.03em' : 'normal',
          }}
        >
          <div className="font-bold">PREVIEW · Vyc Versa Ready</div>
          <div className="text-xs opacity-75">
            12:45 PM · 1,920 × 1,080 PX · 130+ Tools
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-black/10 dark:border-white/10">
          {FONT_OPTIONS.map((font) => {
            const active = (prefs.fontFamily || 'modern') === font.id;
            return (
              <button
                key={font.id}
                type="button"
                onClick={() => {
                  onUpdatePrefs({
                    ...prefs,
                    fontFamily: font.id,
                    dotMatrixEnabled: font.id === 'dot-matrix',
                  });
                  notify({
                    type: 'info',
                    title: 'Font Updated',
                    message: `Now using ${font.name} (${font.subtitle}).`,
                  });
                }}
                className={`vyc-bounce p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 ${
                  active
                    ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
                    : 'vyc-glass-card bg-white dark:bg-black/40 border-black/12 dark:border-white/14 hover:border-black/35 dark:hover:border-white/35'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    style={{
                      fontFamily: font.previewFamily,
                      fontVariationSettings: font.id === 'dot-matrix' ? '"ROND" 100' : 'normal',
                    }}
                    className={`w-10 h-10 rounded-lg flex items-center justify-center text-base font-bold shrink-0 ${
                      active
                        ? 'bg-white/15 dark:bg-black/15 text-white dark:text-black'
                        : 'bg-black/5 dark:bg-white/10 text-black dark:text-white'
                    }`}
                  >
                    Aa
                  </span>
                  <div className="min-w-0">
                    <div
                      style={{
                        fontFamily: font.previewFamily,
                        fontVariationSettings: font.id === 'dot-matrix' ? '"ROND" 100' : 'normal',
                      }}
                      className="text-sm font-semibold truncate"
                    >
                      {font.name}
                    </div>
                    <div className={`text-[11px] truncate ${active ? 'opacity-75' : 'text-neutral-500'}`}>
                      {font.subtitle}
                    </div>
                  </div>
                </div>
                {active && <Check className="w-4 h-4 shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* Custom Audio File Picker */}
        <div className="p-3.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.03] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold">Custom Notification Audio</div>
              <div className="text-[11px] text-neutral-500">
                {customAudio ? `Selected: ${customAudio.name}` : 'Pick any MP3, WAV, OGG, or M4A file (up to 5 MB)'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className={`${MonoButtonSecondary} cursor-pointer text-xs`}>
                Choose Audio
                <input
                  type="file"
                  accept="audio/*,.mp3,.wav,.ogg,.m4a"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    const res = await validateAndSaveCustomAudio(file);
                    if (!res.ok || !res.audio) {
                      notify({ type: 'error', title: 'Invalid Audio File', message: res.error, source: 'Audio' });
                      return;
                    }
                    setCustomAudio(res.audio);
                    setSoundId('custom');
                    setNotificationPreferences({ soundId: 'custom' });
                    playNotificationSound('custom', true);
                    notify({ type: 'success', title: 'Custom Audio Saved', message: res.audio.name, source: 'Audio' });
                  }}
                />
              </label>
              {customAudio && (
                <button
                  type="button"
                  onClick={() => {
                    clearCustomAudio();
                    setCustomAudio(null);
                    setSoundId(DEFAULT_NOTIFICATION_SOUND);
                    setNotificationPreferences({ soundId: DEFAULT_NOTIFICATION_SOUND });
                    notify({ type: 'info', title: 'Reset to Default Sound', source: 'Audio' });
                  }}
                  className={MonoButtonSecondary}
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Smart Notification Customization */}
        <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            Smart Notification Controls
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['timers', 'focus', 'tasks', 'reminders', 'downloads', 'conversions'] as NotificationCategoryKey[]).map((cat) => {
              const enabled = notifPrefsState.categories?.[cat] !== false;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    const nextCats = { ...notifPrefsState.categories, [cat]: !enabled };
                    setNotifPrefsState((p) => ({ ...p, categories: nextCats }));
                    setNotificationPreferences({ categories: nextCats });
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium capitalize border transition-colors ${
                    enabled
                      ? 'bg-[var(--vyc-accent)] text-white border-transparent'
                      : 'border-black/15 dark:border-white/15 opacity-55'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex items-center justify-between gap-2 p-3 rounded-xl border border-black/10 dark:border-white/10 text-xs">
              <span>Quiet Hours (Mute audio &amp; vibrate)</span>
              <input
                type="checkbox"
                checked={Boolean(notifPrefsState.quietHoursEnabled)}
                onChange={(e) => {
                  const val = e.target.checked;
                  setNotifPrefsState((p) => ({ ...p, quietHoursEnabled: val }));
                  setNotificationPreferences({ quietHoursEnabled: val });
                }}
              />
            </label>
            <label className="flex items-center justify-between gap-2 p-3 rounded-xl border border-black/10 dark:border-white/10 text-xs">
              <span>Haptic Vibration</span>
              <input
                type="checkbox"
                checked={notifPrefsState.vibrationEnabled !== false}
                onChange={(e) => {
                  const val = e.target.checked;
                  setNotifPrefsState((p) => ({ ...p, vibrationEnabled: val }));
                  setNotificationPreferences({ vibrationEnabled: val });
                }}
              />
            </label>
          </div>

          {notifPrefsState.quietHoursEnabled && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span>From</span>
              <input
                type="time"
                value={notifPrefsState.quietHoursStart || '22:00'}
                onChange={(e) => {
                  const v = e.target.value;
                  setNotifPrefsState((p) => ({ ...p, quietHoursStart: v }));
                  setNotificationPreferences({ quietHoursStart: v });
                }}
                className="px-2.5 py-1.5 rounded-lg border border-black/15 dark:border-white/15 bg-transparent"
              />
              <span>To</span>
              <input
                type="time"
                value={notifPrefsState.quietHoursEnd || '07:00'}
                onChange={(e) => {
                  const v = e.target.value;
                  setNotifPrefsState((p) => ({ ...p, quietHoursEnd: v }));
                  setNotificationPreferences({ quietHoursEnd: v });
                }}
                className="px-2.5 py-1.5 rounded-lg border border-black/15 dark:border-white/15 bg-transparent"
              />
            </div>
          )}
        </div>
      </div>

      {/* Notification Sounds Section */}
      <div className={`${MonoSurface} space-y-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Volume2 className="w-4 h-4" />
              <span>Notification Sounds</span>
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              Choose an alert chime for timers, downloads, conversions, and in-app reminders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playNotificationSound(soundId, true);
              notify({
                type: 'info',
                title: 'Notification Sound Active',
                message: `${NOTIFICATION_SOUND_OPTIONS.find((s) => s.id === soundId)?.name || 'Chime'} tested.`,
                source: 'Audio',
              });
            }}
            className={MonoButtonSecondary}
          >
            <Volume2 className="w-4 h-4" />
            <span>Test Sound</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-black/10 dark:border-white/10">
          {NOTIFICATION_SOUND_OPTIONS.map((opt) => {
            const active = soundId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSoundId(opt.id);
                  setNotificationPreferences({ soundId: opt.id });
                  playNotificationSound(opt.id, true);
                }}
                className={`vyc-bounce p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 ${
                  active
                    ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
                    : 'vyc-glass-card bg-white dark:bg-black/40 border-black/12 dark:border-white/14 hover:border-black/35 dark:hover:border-white/35'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{opt.name}</div>
                  <div className={`text-[11px] truncate ${active ? 'opacity-80' : 'text-neutral-500'}`}>
                    {opt.description}
                  </div>
                </div>
                {active && <Check className="w-4 h-4 shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* Custom Audio File Picker */}
        <div className="p-3.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.03] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold">Custom Notification Audio</div>
              <div className="text-[11px] text-neutral-500">
                {customAudio ? `Selected: ${customAudio.name}` : 'Pick any MP3, WAV, OGG, or M4A file (up to 5 MB)'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className={`${MonoButtonSecondary} cursor-pointer text-xs`}>
                Choose Audio
                <input
                  type="file"
                  accept="audio/*,.mp3,.wav,.ogg,.m4a"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    const res = await validateAndSaveCustomAudio(file);
                    if (!res.ok || !res.audio) {
                      notify({ type: 'error', title: 'Invalid Audio File', message: res.error, source: 'Audio' });
                      return;
                    }
                    setCustomAudio(res.audio);
                    setSoundId('custom');
                    setNotificationPreferences({ soundId: 'custom' });
                    playNotificationSound('custom', true);
                    notify({ type: 'success', title: 'Custom Audio Saved', message: res.audio.name, source: 'Audio' });
                  }}
                />
              </label>
              {customAudio && (
                <button
                  type="button"
                  onClick={() => {
                    clearCustomAudio();
                    setCustomAudio(null);
                    setSoundId(DEFAULT_NOTIFICATION_SOUND);
                    setNotificationPreferences({ soundId: DEFAULT_NOTIFICATION_SOUND });
                    notify({ type: 'info', title: 'Reset to Default Sound', source: 'Audio' });
                  }}
                  className={MonoButtonSecondary}
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Smart Notification Customization */}
        <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            Smart Notification Controls
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['timers', 'focus', 'tasks', 'reminders', 'downloads', 'conversions'] as NotificationCategoryKey[]).map((cat) => {
              const enabled = notifPrefsState.categories?.[cat] !== false;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    const nextCats = { ...notifPrefsState.categories, [cat]: !enabled };
                    setNotifPrefsState((p) => ({ ...p, categories: nextCats }));
                    setNotificationPreferences({ categories: nextCats });
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium capitalize border transition-colors ${
                    enabled
                      ? 'bg-[var(--vyc-accent)] text-white border-transparent'
                      : 'border-black/15 dark:border-white/15 opacity-55'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex items-center justify-between gap-2 p-3 rounded-xl border border-black/10 dark:border-white/10 text-xs">
              <span>Quiet Hours (Mute audio &amp; vibrate)</span>
              <input
                type="checkbox"
                checked={Boolean(notifPrefsState.quietHoursEnabled)}
                onChange={(e) => {
                  const val = e.target.checked;
                  setNotifPrefsState((p) => ({ ...p, quietHoursEnabled: val }));
                  setNotificationPreferences({ quietHoursEnabled: val });
                }}
              />
            </label>
            <label className="flex items-center justify-between gap-2 p-3 rounded-xl border border-black/10 dark:border-white/10 text-xs">
              <span>Haptic Vibration</span>
              <input
                type="checkbox"
                checked={notifPrefsState.vibrationEnabled !== false}
                onChange={(e) => {
                  const val = e.target.checked;
                  setNotifPrefsState((p) => ({ ...p, vibrationEnabled: val }));
                  setNotificationPreferences({ vibrationEnabled: val });
                }}
              />
            </label>
          </div>

          {notifPrefsState.quietHoursEnabled && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span>From</span>
              <input
                type="time"
                value={notifPrefsState.quietHoursStart || '22:00'}
                onChange={(e) => {
                  const v = e.target.value;
                  setNotifPrefsState((p) => ({ ...p, quietHoursStart: v }));
                  setNotificationPreferences({ quietHoursStart: v });
                }}
                className="px-2.5 py-1.5 rounded-lg border border-black/15 dark:border-white/15 bg-transparent"
              />
              <span>To</span>
              <input
                type="time"
                value={notifPrefsState.quietHoursEnd || '07:00'}
                onChange={(e) => {
                  const v = e.target.value;
                  setNotifPrefsState((p) => ({ ...p, quietHoursEnd: v }));
                  setNotificationPreferences({ quietHoursEnd: v });
                }}
                className="px-2.5 py-1.5 rounded-lg border border-black/15 dark:border-white/15 bg-transparent"
              />
            </div>
          )}
        </div>
      </div>

      {/* Vyc Versa 3.0 SQLite Backup, Origin Island 2.0 & Optional Sync */}
      <AccountAndBackupSection />

      {/* App Updates & GitHub Releases */}
      <div className={`${MonoSurface} space-y-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">App Updates (GitHub Releases)</h2>
            <p className="mt-1 text-xs text-neutral-500">
              Installed v{APP_VERSION} · {APP_EDITION_NAME} ·{' '}
              {latestRelease
                ? isUpdateAvailable(latestRelease.version, APP_VERSION)
                  ? `Latest available: v${latestRelease.version}`
                  : `Latest checked: v${latestRelease.version} (Up to date)`
                : 'Latest release not checked yet'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onCheckUpdatesNow && (
              <button
                type="button"
                disabled={isCheckingUpdate}
                onClick={onCheckUpdatesNow}
                className={MonoButtonSecondary}
              >
                {isCheckingUpdate ? 'Checking...' : 'Check Now'}
              </button>
            )}
            {latestRelease && isUpdateAvailable(latestRelease.version, APP_VERSION) && onOpenUpdateModal && (
              <button
                type="button"
                onClick={() => onOpenUpdateModal(latestRelease)}
                className={MonoButtonPrimary}
              >
                Update v{latestRelease.version}
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-black/10 dark:border-white/10">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold">Automatic Release Checking</div>
              <div className="text-xs text-neutral-500">
                Check GitHub Releases automatically on app launch &amp; periodic intervals.
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-mono cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={prefs.autoCheckUpdates}
                onChange={(e) => onUpdatePrefs({ ...prefs, autoCheckUpdates: e.target.checked })}
              />
              <span>{prefs.autoCheckUpdates ? 'On' : 'Off'}</span>
            </label>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold">Update Notifications</div>
              <div className="text-xs text-neutral-500">
                Notify inside the app when a newer Vyc Versa version is published.
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-mono cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={prefs.updateNotificationsEnabled}
                onChange={(e) =>
                  onUpdatePrefs({ ...prefs, updateNotificationsEnabled: e.target.checked })
                }
              />
              <span>{prefs.updateNotificationsEnabled ? 'On' : 'Off'}</span>
            </label>
          </div>
        </div>
      </div>

      {/* Feedback & Direct Support */}
      {onOpenFeedback && (
        <div className={`${MonoSurface} flex flex-wrap items-center justify-between gap-4`}>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <MessageSquare className="w-4 h-4" />
              <span>Feedback &amp; Support</span>
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              Send suggestions, ratings, or bug reports directly to {SUPPORT_EMAIL}.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenFeedback}
            className={MonoButtonSecondary}
          >
            <MessageSquare className="w-4 h-4" /> Send Feedback
          </button>
        </div>
      )}

      {/* Local Data Management */}
      <div className={`${MonoSurface} space-y-4`}>
        <div>
          <h2 className="text-base font-semibold">Local Data Controls</h2>
          <p className="mt-1 text-xs text-neutral-500">
            Export favorites, history, notes, tasks, and habits as JSON (encrypted Privacy Vault data is excluded).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => downloadText(storageService.exportAllData(), 'vyc-versa-backup.json', 'application/json')}
            className={MonoButtonSecondary}
          >
            <Download className="w-4 h-4" /> Export Local Data
          </button>

          {!confirmWipe ? (
            <button type="button" onClick={() => setConfirmWipe(true)} className={MonoButtonSecondary}>
              <Trash2 className="w-4 h-4" /> Delete All Local Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onWipeData();
                  setConfirmWipe(false);
                }}
                className={MonoButtonPrimary}
              >
                Confirm Wipe
              </button>
              <button type="button" onClick={() => setConfirmWipe(false)} className={MonoButtonSecondary}>
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
      </div>
    </>
  );
};
