import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Moon, Sun, User, WifiOff } from 'lucide-react';
import { FloatingDock } from './components/FloatingDock';
import { NotificationCenter } from './components/NotificationCenter';
import { QuickSearchModal } from './components/QuickSearchModal';
import { SWIPE_TABS, SwipeTabPager } from './components/SwipeTabPager';
import { ToolErrorBoundary } from './components/ToolErrorBoundary';
import { ToolShell } from './components/ToolShell';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { getToolById } from './registry/toolsRegistry';
import { notify } from './services/notifications';
import { storageService } from './services/storage';
import { applyGlobalVisualTheme, VISUAL_PRESETS } from './services/visualPresets';
import { ToolRenderer } from './tools/ToolRenderer';
import { HistoryEntry, NavTab, ToolCategoryId, ToolDefinition, UserPreferences, VisualPreset } from './types/tool';
import { ExploreView, FavoritesView, HistoryView, HomeView, ProfileView } from './views/MainViews';

interface VycHistoryState {
  vycNav: true;
  tab: NavTab;
  toolId: string | null;
  drawer: boolean;
  visualExperience?: boolean;
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [lastDockTab, setLastDockTab] = useState<NavTab>('home');
  const [activeToolId, setActiveToolId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<ToolCategoryId | 'all'>('all');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isVisualExperienceOpen, setIsVisualExperienceOpen] = useState(false);
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scrollToTopSignal, setScrollToTopSignal] = useState<{ tab: NavTab; nonce: number } | null>(null);

  const [prefs, setPrefs] = useState<UserPreferences>(() => storageService.getPreferences());
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => storageService.getFavorites());
  const [recentIds, setRecentIds] = useState<string[]>(() => storageService.getRecents());
  const [history, setHistory] = useState<HistoryEntry[]>(() => storageService.getHistory());
  const [recentSearches, setRecentSearches] = useState<string[]>(() => storageService.getSearchHistory());

  const activeTabRef = useRef<NavTab>(activeTab);
  activeTabRef.current = activeTab;
  const activeToolIdRef = useRef<string | null>(activeToolId);
  activeToolIdRef.current = activeToolId;
  const overlayScrollRef = useRef<HTMLDivElement | null>(null);

  const pushNavHistory = useCallback(
    (tab: NavTab, toolId: string | null, drawer: boolean, visualExperience = false) => {
      try {
        const current = window.history.state as Partial<VycHistoryState> | null;
        if (
          current?.vycNav &&
          current.tab === tab &&
          current.toolId === toolId &&
          current.drawer === drawer &&
          Boolean(current.visualExperience) === visualExperience
        ) {
          return;
        }
        const nextState: VycHistoryState = {
          vycNav: true,
          tab,
          toolId,
          drawer,
          visualExperience,
        };
        window.history.pushState(nextState, '');
      } catch {
        // Ignore restricted history APIs
      }
    },
    []
  );

  // Android / browser hardware back-button support
  useEffect(() => {
    try {
      if (!window.history.state?.vycNav) {
        const initialState: VycHistoryState = {
          vycNav: true,
          tab: 'home',
          toolId: null,
          drawer: false,
          visualExperience: false,
        };
        window.history.replaceState(initialState, '');
      }
    } catch {
      // Ignore restricted history APIs
    }

    const onPopState = (e: PopStateEvent) => {
      const state = e.state as Partial<VycHistoryState> | null;
      if (state?.vycNav) {
        const nextTab = state.tab ?? 'home';
        setIsDrawerOpen(Boolean(state.drawer));
        setActiveToolId(state.toolId ?? null);
        setActiveTab(nextTab);
        setIsVisualExperienceOpen(Boolean(state.visualExperience));
        if (SWIPE_TABS.includes(nextTab)) {
          setLastDockTab(nextTab);
        }
      } else {
        setIsDrawerOpen(false);
        setActiveToolId(null);
        setActiveTab('home');
        setLastDockTab('home');
        setIsVisualExperienceOpen(false);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-font', prefs.fontFamily || 'modern');
    applyGlobalVisualTheme(prefs.visualExperience, prefs.theme);

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', prefs.theme === 'dark' ? '#000000' : '#FFFFFF');
    storageService.setPreferences(prefs);
  }, [prefs]);

  const activeTool = activeToolId ? getToolById(activeToolId) : undefined;
  const isOverlayOpen = Boolean(activeTool) || activeTab === 'profile';

  const openTool = useCallback(
    (tool: ToolDefinition, fromQuery?: string) => {
      setActiveToolId(tool.id);
      setIsDrawerOpen(false);
      setRecentIds(storageService.addRecent(tool.id));
      if (fromQuery && fromQuery.trim()) {
        setRecentSearches(storageService.addSearchQuery(fromQuery));
      }
      pushNavHistory(activeTabRef.current, tool.id, false);
      overlayScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    },
    [pushNavHistory]
  );

  const openToolById = useCallback(
    (toolId: string) => {
      const tool = getToolById(toolId);
      if (tool) openTool(tool);
    },
    [openTool]
  );

  const toggleFavorite = useCallback((toolId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(toolId) ? prev.filter((id) => id !== toolId) : [toolId, ...prev];
      storageService.setFavorites(next);
      return next;
    });
  }, []);

  const handleLogHistory = useCallback(
    (summary: string) => {
      if (!activeTool || activeTool.sensitive) return;
      const updated = storageService.addHistory({
        toolId: activeTool.id,
        toolName: activeTool.name,
        category: activeTool.category,
        summary,
      });
      setHistory(updated);
    },
    [activeTool]
  );

  const handleSelectTab = useCallback(
    (tab: NavTab, source: 'tap' | 'swipe' = 'tap') => {
      const wasSameTab = !activeToolIdRef.current && activeTabRef.current === tab;
      setActiveToolId(null);
      setActiveTab(tab);
      setIsDrawerOpen(false);
      if (tab !== 'profile') {
        setIsVisualExperienceOpen(false);
      }
      if (SWIPE_TABS.includes(tab)) {
        setLastDockTab(tab);
      }

      if (wasSameTab && source === 'tap') {
        if (SWIPE_TABS.includes(tab)) {
          setScrollToTopSignal({ tab, nonce: Date.now() });
        } else {
          if (tab === 'profile' && isVisualExperienceOpen) {
            setIsVisualExperienceOpen(false);
            pushNavHistory('profile', null, false, false);
          }
          overlayScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }

      if (tab === 'profile') {
        overlayScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      }
      pushNavHistory(tab, null, false, false);
    },
    [isVisualExperienceOpen, pushNavHistory]
  );

  const handleOpenVisualExperience = useCallback(
    (open: boolean) => {
      setActiveToolId(null);
      setActiveTab('profile');
      setIsDrawerOpen(false);
      setIsVisualExperienceOpen(open);
      overlayScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      pushNavHistory('profile', null, false, open);
    },
    [pushNavHistory]
  );

  const handleSelectPreset = useCallback((preset: VisualPreset) => {
    setPrefs((prev) => ({
      ...prev,
      visualExperience: {
        ...prev.visualExperience,
        preset,
      },
    }));
    notify({
      type: 'info',
      title: `Preset: ${VISUAL_PRESETS[preset].label}`,
      message: VISUAL_PRESETS[preset].shortTag,
    });
  }, []);

  const handleToggleTheme = useCallback(() => {
    setPrefs((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const handleSwipeChangeTab = useCallback(
    (tab: NavTab) => {
      handleSelectTab(tab, 'swipe');
    },
    [handleSelectTab]
  );

  const handleToggleDrawer = useCallback(
    (open: boolean) => {
      setIsDrawerOpen(open);
      if (open) {
        pushNavHistory(activeTabRef.current, activeToolIdRef.current, true);
      }
    },
    [pushNavHistory]
  );

  const handleSelectCategory = useCallback(
    (cat: ToolCategoryId) => {
      setSelectedCategory(cat);
      setActiveToolId(null);
      setActiveTab('explore');
      setLastDockTab('explore');
      setIsDrawerOpen(false);
      setScrollToTopSignal({ tab: 'explore', nonce: Date.now() });
      pushNavHistory('explore', null, false);
    },
    [pushNavHistory]
  );

  const handleCloseTool = useCallback(() => {
    setActiveToolId(null);
    pushNavHistory(activeTabRef.current, null, false);
  }, [pushNavHistory]);

  const handleWipeData = () => {
    storageService.wipeAllLocalData();
    setPrefs(storageService.getPreferences());
    setFavoriteIds(storageService.getFavorites());
    setRecentIds([]);
    setHistory([]);
    setRecentSearches([]);
    setIsVisualExperienceOpen(false);
  };

  const pagerTab = SWIPE_TABS.includes(activeTab) ? activeTab : lastDockTab;

  return (
    <div className="h-dvh flex flex-col overflow-hidden bg-white text-black dark:bg-black dark:text-white transition-colors duration-150">
      <NotificationCenter />

      {/* Strict 3-Zone Monochrome Top Bar */}
      <header className="vyc-glass-header shrink-0 z-30 pt-[env(safe-area-inset-top)] bg-white/90 dark:bg-black/90 border-b border-black/10 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleSelectTab('home')}
            className="font-display text-lg font-bold tracking-tight text-black dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-none"
          >
            Vyc Versa
          </button>

          {/* Zone 2: 4 Clean Single-Line Navigation Links */}
          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-7 text-sm font-medium">
            {([
              { id: 'home', label: 'Home' },
              { id: 'explore', label: 'Explore' },
              { id: 'favorites', label: 'Favorites' },
              { id: 'history', label: 'History' },
            ] as const).map((item) => {
              const isActive = !activeTool && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                    isActive
                      ? 'text-black dark:text-white border-black dark:border-white'
                      : 'text-neutral-500 border-transparent hover:text-black dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Circular Glass Round Actions (Theme Switch & Profile) */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                setPrefs((prev) => ({
                  ...prev,
                  theme: prev.theme === 'dark' ? 'light' : 'dark',
                }))
              }
              aria-label={prefs.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={prefs.theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
              className="vyc-spatial-toggle vyc-bounce-icon w-11 h-11 rounded-full flex items-center justify-center text-black dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white hover:scale-105"
            >
              {prefs.theme === 'dark' ? (
                <Sun className="relative z-10 w-[19px] h-[19px]" strokeWidth={2} />
              ) : (
                <Moon className="relative z-10 w-[19px] h-[19px]" strokeWidth={2} />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('profile')}
              aria-label="Profile"
              title="Profile"
              aria-current={!activeTool && activeTab === 'profile' ? 'page' : undefined}
              className={`vyc-bounce-icon relative overflow-hidden w-11 h-11 rounded-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white hover:scale-105 ${
                !activeTool && activeTab === 'profile'
                  ? 'bg-black text-white dark:bg-white dark:text-black border border-black/20 dark:border-white/40 shadow-[0_12px_28px_-8px_rgba(0,0,0,0.55)]'
                  : 'vyc-spatial-toggle text-black dark:text-white'
              }`}
            >
              <User className="relative z-10 w-[19px] h-[19px]" strokeWidth={2} />
            </button>
          </div>
        </div>
      </header>

      {/* Non-intrusive offline notice */}
      {!isOnline && (
        <div className="shrink-0 bg-neutral-900 text-white dark:bg-neutral-100 dark:text-black text-xs py-2 px-4 text-center flex items-center justify-center gap-2">
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline Mode — All local tools and cached rates remain available.</span>
        </div>
      )}

      {/* Main Content Canvas with Instagram-Style Horizontal Swipe Navigation */}
      <main className="relative flex-1 min-h-0 overflow-hidden">
        {/* Persistent 4-Screen Horizontal Swipe Pager (Home -> Explore -> Favorites -> History) */}
        <div
          aria-hidden={isOverlayOpen}
          className={`h-full w-full ${isOverlayOpen ? 'invisible pointer-events-none' : ''}`}
        >
          <SwipeTabPager
            activeTab={pagerTab}
            disabled={isOverlayOpen || isDrawerOpen}
            onChangeTab={handleSwipeChangeTab}
            scrollToTopSignal={scrollToTopSignal}
          >
            <HomeView
              searchQuery={searchQuery}
              onSearchQueryChange={setSearchQuery}
              recentSearches={recentSearches}
              onClearRecentSearches={() => {
                storageService.clearSearchHistory();
                setRecentSearches([]);
              }}
              favoriteIds={favoriteIds}
              recentIds={recentIds}
              onOpenTool={openTool}
              onToggleFavorite={toggleFavorite}
              onSelectCategory={handleSelectCategory}
              onGoExplore={() => handleSelectTab('explore')}
              onGoFavorites={() => handleSelectTab('favorites')}
            />
            <ExploreView
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              favoriteIds={favoriteIds}
              onOpenTool={openTool}
              onToggleFavorite={toggleFavorite}
            />
            <FavoritesView
              favoriteIds={favoriteIds}
              onOpenTool={openTool}
              onToggleFavorite={toggleFavorite}
              onGoExplore={() => handleSelectTab('explore')}
            />
            <HistoryView
              history={history}
              onOpenToolById={openToolById}
              onDeleteItem={(id) => setHistory(storageService.deleteHistoryItem(id))}
              onClearAll={() => {
                storageService.clearHistory();
                setHistory([]);
              }}
            />
          </SwipeTabPager>
        </div>

        {/* Active Tool or Profile Overlay (preserves all 4 tab screens & their scroll states underneath) */}
        {isOverlayOpen && (
          <div
            ref={overlayScrollRef}
            style={{ WebkitOverflowScrolling: 'touch' }}
            className="absolute inset-0 z-10 overflow-y-auto overscroll-y-contain bg-white dark:bg-black"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
              {activeTool ? (
                <ToolShell
                  tool={activeTool}
                  isFavorite={favoriteIds.includes(activeTool.id)}
                  isOnline={isOnline}
                  onBack={handleCloseTool}
                  onToggleFavorite={toggleFavorite}
                  visualSettings={prefs.visualExperience}
                  theme={prefs.theme}
                  onToggleTheme={handleToggleTheme}
                  onSelectPreset={handleSelectPreset}
                  onOpenVisualSettings={() => handleOpenVisualExperience(true)}
                  onOpenSearch={() => setIsQuickSearchOpen(true)}
                  onOpenImageLab={() => openToolById('image-cropper')}
                >
                  <ToolErrorBoundary key={activeTool.id} toolName={activeTool.name}>
                    <ToolRenderer
                      key={activeTool.id}
                      tool={activeTool}
                      onLogHistory={handleLogHistory}
                      isOnline={isOnline}
                    />
                  </ToolErrorBoundary>
                </ToolShell>
              ) : (
                <ProfileView
                  prefs={prefs}
                  favoriteCount={favoriteIds.length}
                  historyCount={history.length}
                  isVisualExperienceOpen={isVisualExperienceOpen}
                  isPreviewFavorite={favoriteIds.includes('image-cropper')}
                  onSetVisualExperienceOpen={handleOpenVisualExperience}
                  onTogglePreviewFavorite={() => {
                    const willFav = !favoriteIds.includes('image-cropper');
                    toggleFavorite('image-cropper');
                    notify({
                      type: 'success',
                      title: willFav ? 'Added to Favorites' : 'Removed from Favorites',
                      message: 'Image Cropper shortcut updated in Favorites.',
                    });
                  }}
                  onOpenSearch={() => setIsQuickSearchOpen(true)}
                  onOpenImageLab={() => openToolById('image-cropper')}
                  onUpdatePrefs={setPrefs}
                  onWipeData={handleWipeData}
                />
              )}
            </div>
          </div>
        )}
      </main>

      <QuickSearchModal
        open={isQuickSearchOpen}
        favoriteIds={favoriteIds}
        animationsEnabled={prefs.visualExperience.animationsEnabled}
        onClose={() => setIsQuickSearchOpen(false)}
        onSelectTool={openTool}
        onToggleFavorite={toggleFavorite}
      />

      {/* Signature Floating Monochrome Liquid-Glass Morphing Dock */}
      <FloatingDock
        activeTab={activeTab}
        activeToolId={activeToolId}
        isDrawerOpen={isDrawerOpen}
        animationsEnabled={prefs.visualExperience.animationsEnabled}
        onToggleDrawer={handleToggleDrawer}
        onSelectTab={(tab) => handleSelectTab(tab, 'tap')}
        onOpenTool={openToolById}
        onSelectCategory={handleSelectCategory}
      />
    </div>
  );
}
