import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, Moon, Sun, User, WifiOff } from 'lucide-react';
import { ExitConfirmModal } from './components/ExitConfirmModal';
import { FeedbackModal } from './components/FeedbackModal';
import { FloatingDock } from './components/FloatingDock';
import { NotificationCenter } from './components/NotificationCenter';
import { NotificationCenterPanel } from './components/NotificationCenterPanel';
import { QuickSearchModal } from './components/QuickSearchModal';
import { SWIPE_TABS, SwipeTabPager } from './components/SwipeTabPager';
import { ToolErrorBoundary } from './components/ToolErrorBoundary';
import { ToolShell } from './components/ToolShell';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { CATEGORY_MAP, getToolById } from './registry/toolsRegistry';
import {
  AppScreenRoute,
  buildDeepLinkStack,
  deriveExploreCategory,
  deserializeNavStack,
  ExploreCategoryFilter,
  INITIAL_NAV_STACK,
  NAV_STACK_STORAGE_KEY,
  NavigationProvider,
  popAppRoute,
  pushAppRoute,
  routeKey,
  serializeNavStack,
  SubBackHandler,
  SwipeNavTab,
  ToolLevelStage,
  ToolResultSummary,
  transitionToolStage,
} from './services/navigationStack';
import {
  cancelProcessingRun,
  initRealtimeNotificationBridge,
  notify,
  setActiveToolContext,
  subscribeNotificationFeed,
  subscribeNotificationTap,
  subscribeToolLifecycle,
} from './services/notifications';
import { nativeNotifications } from './services/nativeNotifications';
import { storageService } from './services/storage';
import { applyGlobalVisualTheme, VISUAL_PRESETS } from './services/visualPresets';
import { ToolRenderer } from './tools/ToolRenderer';
import { HistoryEntry, NavTab, ToolDefinition, UserPreferences, VisualPreset } from './types/tool';
import { ExploreView, FavoritesView, HistoryView, HomeView, ProfileView } from './views/MainViews';

function readInitialNavStack(): AppScreenRoute[] {
  if (typeof window === 'undefined') return INITIAL_NAV_STACK;
  const raw =
    window.sessionStorage?.getItem(NAV_STACK_STORAGE_KEY) ||
    window.localStorage?.getItem(NAV_STACK_STORAGE_KEY);
  return deserializeNavStack(
    raw,
    (id) => Boolean(getToolById(id)),
    (cat) => Boolean(CATEGORY_MAP[cat as keyof typeof CATEGORY_MAP])
  );
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [navStack, setNavStack] = useState<AppScreenRoute[]>(readInitialNavStack);
  const selectedCategory = useMemo(() => deriveExploreCategory(navStack), [navStack]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
  const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [isExitDialogOpen, setIsExitDialogOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scrollToTopSignal, setScrollToTopSignal] = useState<{ tab: NavTab; nonce: number } | null>(null);

  const [prefs, setPrefs] = useState<UserPreferences>(() => storageService.getPreferences());
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => storageService.getFavorites());
  const [recentIds, setRecentIds] = useState<string[]>(() => storageService.getRecents());
  const [history, setHistory] = useState<HistoryEntry[]>(() => storageService.getHistory());
  const [recentSearches, setRecentSearches] = useState<string[]>(() => storageService.getSearchHistory());

  const navStackRef = useRef<AppScreenRoute[]>(navStack);
  navStackRef.current = navStack;
  const isDrawerOpenRef = useRef(isDrawerOpen);
  isDrawerOpenRef.current = isDrawerOpen;
  const isQuickSearchOpenRef = useRef(isQuickSearchOpen);
  isQuickSearchOpenRef.current = isQuickSearchOpen;
  const isExitDialogOpenRef = useRef(isExitDialogOpen);
  isExitDialogOpenRef.current = isExitDialogOpen;

  const overlayScrollRef = useRef<HTMLDivElement | null>(null);
  const profileOverlayScrollRef = useRef<HTMLDivElement | null>(null);
  const scrollPositionsRef = useRef<Map<string, number>>(new Map());
  const subBackHandlersRef = useRef<Array<{ id: string; handler: SubBackHandler }>>([]);
  const lastBackTimeRef = useRef<number>(0);
  const prevOnlineRef = useRef<boolean>(isOnline);

  useEffect(() => {
    const serialized = serializeNavStack(navStack);
    try {
      window.sessionStorage?.setItem(NAV_STACK_STORAGE_KEY, serialized);
      window.localStorage?.setItem(NAV_STACK_STORAGE_KEY, serialized);
    } catch {
      // Ignore storage quota restrictions
    }
  }, [navStack]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        try {
          const serialized = serializeNavStack(navStackRef.current);
          window.sessionStorage?.setItem(NAV_STACK_STORAGE_KEY, serialized);
          window.localStorage?.setItem(NAV_STACK_STORAGE_KEY, serialized);
        } catch {
          // Ignore storage quota restrictions
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    const unsubFeed = subscribeNotificationFeed((items) => setUnreadNotifCount(items.length));
    const cleanupBridge = initRealtimeNotificationBridge();
    return () => {
      unsubFeed();
      cleanupBridge();
    };
  }, []);

  useEffect(() => {
    if (prevOnlineRef.current === isOnline) return;
    prevOnlineRef.current = isOnline;
    notify({
      type: isOnline ? 'success' : 'info',
      title: isOnline ? 'Back Online' : 'Offline Mode Active',
      message: isOnline
        ? 'Live network tools and currency rates are active.'
        : 'All 120+ offline tools remain ready on your device.',
      source: 'Network',
    });
  }, [isOnline]);

  const currentRoute = navStack[navStack.length - 1] ?? INITIAL_NAV_STACK[0];
  const mountedToolRoute = useMemo<Extract<AppScreenRoute, { kind: 'tool' }> | null>(() => {
    for (let i = navStack.length - 1; i >= 0; i--) {
      const r = navStack[i];
      if (r.kind === 'tool') return r;
    }
    return null;
  }, [navStack]);
  const activeToolId = currentRoute.kind === 'tool' ? currentRoute.toolId : null;
  useEffect(() => {
    setActiveToolContext(activeToolId);
  }, [activeToolId]);
  const isProfileRoute = currentRoute.kind === 'profile';
  const isVisualExperienceOpen =
    currentRoute.kind === 'profile' && currentRoute.subView === 'visual-experience';

  const lastTabInStack = useMemo<SwipeNavTab>(() => {
    for (let i = navStack.length - 1; i >= 0; i--) {
      const r = navStack[i];
      if (r.kind === 'tab') return r.tab;
    }
    return 'home';
  }, [navStack]);

  const activeTab: NavTab = currentRoute.kind === 'profile' ? 'profile' : lastTabInStack;
  const pagerTab: SwipeNavTab = lastTabInStack;

  const saveCurrentOverlayScroll = useCallback((stack: AppScreenRoute[]) => {
    const top = stack[stack.length - 1];
    if (!top || top.kind === 'tab') return;
    const container =
      top.kind === 'profile' ? profileOverlayScrollRef.current : overlayScrollRef.current;
    const scrollTop = container?.scrollTop ?? 0;
    scrollPositionsRef.current.set(`${stack.length - 1}:${routeKey(top)}`, scrollTop);
  }, []);

  const restoreOverlayScroll = useCallback((route: AppScreenRoute, index: number) => {
    if (route.kind === 'tab') return;
    const saved = scrollPositionsRef.current.get(`${index}:${routeKey(route)}`) ?? 0;
    requestAnimationFrame(() => {
      const container =
        route.kind === 'profile' ? profileOverlayScrollRef.current : overlayScrollRef.current;
      container?.scrollTo({ top: saved, behavior: 'auto' });
    });
  }, []);

  const pushRoute = useCallback(
    (nextRoute: AppScreenRoute) => {
      setNavStack((prev) => {
        const next = pushAppRoute(prev, nextRoute);
        if (next === prev) return prev;
        saveCurrentOverlayScroll(prev);
        return next;
      });
    },
    [saveCurrentOverlayScroll]
  );

  const setToolStage = useCallback(
    (
      stage: ToolLevelStage,
      extra?: {
        processingTitle?: string;
        processingMessage?: string;
        result?: ToolResultSummary;
      }
    ) => {
      setNavStack((prev) => {
        const top = prev[prev.length - 1];
        if (!top || top.kind !== 'tool') return prev;
        saveCurrentOverlayScroll(prev);
        return transitionToolStage(prev, top.toolId, stage, extra);
      });
    },
    [saveCurrentOverlayScroll]
  );

  useEffect(() => {
    return subscribeToolLifecycle((event) => {
      if (event.type === 'processing_start') {
        setNavStack((prev) => {
          const top = prev[prev.length - 1];
          if (!top || top.kind !== 'tool' || top.toolId !== event.toolId) return prev;
          saveCurrentOverlayScroll(prev);
          return transitionToolStage(prev, event.toolId, 'processing', {
            runId: event.runId,
            processingTitle: event.title,
            processingMessage: event.message,
          });
        });
        return;
      }
      if (event.type === 'result_ready') {
        setNavStack((prev) => {
          const top = prev[prev.length - 1];
          if (!top || top.kind !== 'tool' || top.toolId !== event.toolId) return prev;
          saveCurrentOverlayScroll(prev);
          return transitionToolStage(prev, event.toolId, 'result', {
            result: event.result,
          });
        });
        return;
      }
      if (event.type === 'processing_end') {
        setNavStack((prev) => {
          const top = prev[prev.length - 1];
          if (
            top?.kind === 'tool' &&
            top.toolId === event.toolId &&
            top.stage === 'processing'
          ) {
            return popAppRoute(prev).nextStack;
          }
          return prev;
        });
      }
    });
  }, [saveCurrentOverlayScroll]);

  const registerSubBackHandler = useCallback((id: string, handler: SubBackHandler) => {
    subBackHandlersRef.current = [
      ...subBackHandlersRef.current.filter((entry) => entry.id !== id),
      { id, handler },
    ];
    return () => {
      subBackHandlersRef.current = subBackHandlersRef.current.filter((entry) => entry.id !== id);
    };
  }, []);

  const goBack = useCallback(
    (fromHardwareOrGesture = false) => {
      if (fromHardwareOrGesture) {
        const now = Date.now();
        if (now - lastBackTimeRef.current < 45) return;
        lastBackTimeRef.current = now;
      }

      if (isExitDialogOpenRef.current) {
        setIsExitDialogOpen(false);
        return;
      }

      if (isQuickSearchOpenRef.current) {
        setIsQuickSearchOpen(false);
        return;
      }

      if (isDrawerOpenRef.current) {
        setIsDrawerOpen(false);
        return;
      }

      const handlers = subBackHandlersRef.current;
      for (let i = handlers.length - 1; i >= 0; i--) {
        if (handlers[i].handler()) {
          return;
        }
      }

      const stack = navStackRef.current;
      const popped = popAppRoute(stack);
      if (!popped.shouldConfirmExit) {
        if (popped.poppedRoute?.kind === 'tool' && popped.poppedRoute.stage === 'processing') {
          cancelProcessingRun(popped.poppedRoute.runId);
        }
        if (popped.poppedRoute) {
          scrollPositionsRef.current.delete(`${stack.length - 1}:${routeKey(popped.poppedRoute)}`);
        }
        const parentRoute = popped.nextStack[popped.nextStack.length - 1];
        setNavStack(popped.nextStack);
        if (parentRoute) {
          restoreOverlayScroll(parentRoute, popped.nextStack.length - 1);
        }
        return;
      }

      // Root Home screen: show Exit Confirmation instead of closing immediately
      setIsExitDialogOpen(true);
    },
    [restoreOverlayScroll]
  );

  // Native Android hardware & gesture back via OnBackPressedDispatcher bridge + browser popstate fallback
  useEffect(() => {
    // Always listen for the native bridge event. Registering it unconditionally
    // also covers WebView builds where platform detection is delayed or wrapped.
    const onNativeBack = () => goBack(true);
    window.addEventListener('vycNativeBack', onNativeBack);

    if (Capacitor.isNativePlatform()) {
      return () => window.removeEventListener('vycNativeBack', onNativeBack);
    }

    try {
      window.history.replaceState({ vycRoot: true }, '');
      window.history.pushState({ vycSentinel: true }, '');
    } catch {
      // Ignore restricted history APIs
    }

    const onPopState = () => {
      goBack(true);
      try {
        window.history.pushState({ vycSentinel: true }, '');
      } catch {
        // Ignore restricted history APIs
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('vycNativeBack', onNativeBack);
    };
  }, [goBack]);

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
  const mountedTool = mountedToolRoute ? getToolById(mountedToolRoute.toolId) : undefined;
  const isOverlayOpen = Boolean(activeTool) || isProfileRoute;

  const openTool = useCallback(
    (tool: ToolDefinition, fromQuery?: string) => {
      setIsDrawerOpen(false);
      setIsQuickSearchOpen(false);
      setIsExitDialogOpen(false);
      setRecentIds(storageService.addRecent(tool.id));
      if (fromQuery && fromQuery.trim()) {
        setRecentSearches(storageService.addSearchQuery(fromQuery));
      }
      pushRoute({ kind: 'tool', toolId: tool.id, stage: 'input' });
      requestAnimationFrame(() => {
        overlayScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      });
    },
    [pushRoute]
  );

  const openToolById = useCallback(
    (toolId: string) => {
      const tool = getToolById(toolId);
      if (tool) openTool(tool);
    },
    [openTool]
  );

  const openToolFromDeepLink = useCallback((toolId: string) => {
    const tool = getToolById(toolId);
    if (!tool) return;
    setIsDrawerOpen(false);
    setIsQuickSearchOpen(false);
    setIsExitDialogOpen(false);
    setRecentIds(storageService.addRecent(tool.id));
    setNavStack((prev) => buildDeepLinkStack(prev, tool.id, tool.category));
    requestAnimationFrame(() => {
      overlayScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    });
  }, []);

  useEffect(() => {
    return subscribeNotificationTap((payload) => {
      if (payload.action === 'open_download') {
        if (payload.toolId) openToolFromDeepLink(payload.toolId);
        void nativeNotifications.openDownloadedFile(payload.fileUri, payload.fileMime);
        return;
      }
      if (payload.action === 'open_tool' && payload.toolId) {
        openToolFromDeepLink(payload.toolId);
        return;
      }
      if (payload.action === 'open_notifications') {
        setIsNotificationCenterOpen(true);
      }
    });
  }, [openToolFromDeepLink]);

  const toggleFavorite = useCallback((toolId: string) => {
    const toolName = getToolById(toolId)?.name ?? 'Tool';
    setFavoriteIds((prev) => {
      const removing = prev.includes(toolId);
      const next = removing ? prev.filter((id) => id !== toolId) : [toolId, ...prev];
      storageService.setFavorites(next);
      notify({
        type: removing ? 'info' : 'success',
        title: removing ? 'Removed from Favorites' : 'Saved to Favorites',
        message: toolName,
        source: 'Favorites',
      });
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
      setIsDrawerOpen(false);
      setIsExitDialogOpen(false);

      const top = navStackRef.current[navStackRef.current.length - 1];

      if (tab === 'profile') {
        if (top?.kind === 'profile' && top.subView === 'main') {
          if (source === 'tap') {
            profileOverlayScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
          }
          return;
        }
        if (top?.kind === 'profile' && top.subView === 'visual-experience') {
          goBack(false);
          return;
        }
        pushRoute({ kind: 'profile', subView: 'main' });
        requestAnimationFrame(() => {
          profileOverlayScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
        });
        return;
      }

      const swipeTab = tab as SwipeNavTab;
      if (top?.kind === 'tab' && top.tab === swipeTab) {
        if (source === 'tap') {
          setScrollToTopSignal({ tab: swipeTab, nonce: Date.now() });
        }
        return;
      }

      if (swipeTab === 'home') {
        // Treat Home as a normal navigation destination so Back returns to the
        // previous screen instead of discarding nested navigation history.
        pushRoute({ kind: 'tab', tab: 'home' });
        return;
      }

      if (swipeTab === 'explore') {
        const currentExploreCat = deriveExploreCategory(navStackRef.current);
        pushRoute({ kind: 'tab', tab: 'explore', category: currentExploreCat });
        return;
      }

      pushRoute({ kind: 'tab', tab: swipeTab });
    },
    [goBack, pushRoute]
  );

  const handleOpenVisualExperience = useCallback(
    (open: boolean) => {
      setIsDrawerOpen(false);
      if (open) {
        pushRoute({ kind: 'profile', subView: 'visual-experience' });
        requestAnimationFrame(() => {
          profileOverlayScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
        });
      } else {
        const top = navStackRef.current[navStackRef.current.length - 1];
        if (top?.kind === 'profile' && top.subView === 'visual-experience') {
          goBack(false);
        }
      }
    },
    [goBack, pushRoute]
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
      source: 'Visual',
    });
  }, []);

  const handleCyclePreset = useCallback(() => {
    const order: VisualPreset[] = ['realistic', 'natural', 'soft'];
    setPrefs((prev) => {
      const idx = order.indexOf(prev.visualExperience.preset);
      const next = order[(idx + 1) % order.length];
      notify({
        type: 'info',
        title: `Visual Mode: ${VISUAL_PRESETS[next].label}`,
        message: VISUAL_PRESETS[next].shortTag,
        source: 'Visual',
      });
      return {
        ...prev,
        visualExperience: {
          ...prev.visualExperience,
          preset: next,
        },
      };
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

  const handleToggleDrawer = useCallback((open: boolean) => {
    setIsDrawerOpen(open);
  }, []);

  const handleSelectCategory = useCallback(
    (cat: ExploreCategoryFilter) => {
      setIsDrawerOpen(false);
      setIsExitDialogOpen(false);
      pushRoute({ kind: 'tab', tab: 'explore', category: cat });
    },
    [pushRoute]
  );

  const handleCloseTool = useCallback(() => {
    goBack(false);
  }, [goBack]);

  const handleConfirmExit = useCallback(() => {
    setIsExitDialogOpen(false);
    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.exitApp();
    } else {
      window.close();
    }
  }, []);

  const handleWipeData = () => {
    storageService.wipeAllLocalData();
    setPrefs(storageService.getPreferences());
    setFavoriteIds(storageService.getFavorites());
    setRecentIds([]);
    setHistory([]);
    setRecentSearches([]);
    setNavStack(INITIAL_NAV_STACK);
  };

  const navContextValue = useMemo(
    () => ({ registerSubBackHandler, goBack: () => goBack(false), setToolStage }),
    [registerSubBackHandler, goBack, setToolStage]
  );

  return (
    <NavigationProvider value={navContextValue}>
    <div className="h-dvh flex flex-col overflow-hidden bg-white text-black dark:bg-black dark:text-white transition-colors duration-150">
      <NotificationCenter animationsEnabled={prefs.visualExperience.animationsEnabled} />
      <NotificationCenterPanel
        open={isNotificationCenterOpen}
        animationsEnabled={prefs.visualExperience.animationsEnabled}
        onOpenTool={openToolById}
        onClose={() => setIsNotificationCenterOpen(false)}
      />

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

          {/* Zone 3: Circular Glass Round Actions (Notifications, Theme Switch & Profile) */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsNotificationCenterOpen(true)}
              aria-label="Notification Center"
              title="Notification Center"
              className="vyc-spatial-toggle vyc-bounce-icon relative w-11 h-11 rounded-full flex items-center justify-center text-black dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white hover:scale-105"
            >
              <Bell className="relative z-10 w-[19px] h-[19px]" strokeWidth={2} />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 z-20 min-w-[18px] h-[18px] px-1 rounded-full bg-black text-white dark:bg-white dark:text-black text-[10px] font-mono font-bold flex items-center justify-center border border-white/60 dark:border-black/40 shadow-sm">
                  {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                </span>
              )}
            </button>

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
            exploreRouteKey={`explore:${selectedCategory}`}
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
              onSelectCategory={handleSelectCategory}
              canGoBack={navStack.length > 1}
              onBack={() => goBack(false)}
              favoriteIds={favoriteIds}
              onOpenTool={openTool}
              onToggleFavorite={toggleFavorite}
            />
            <FavoritesView
              favoriteIds={favoriteIds}
              onOpenTool={openTool}
              onToggleFavorite={toggleFavorite}
              onGoExplore={() => handleSelectTab('explore')}
              canGoBack={navStack.length > 1}
              onBack={() => goBack(false)}
            />
            <HistoryView
              history={history}
              onOpenToolById={openToolById}
              onDeleteItem={(id) => setHistory(storageService.deleteHistoryItem(id))}
              onClearAll={() => {
                storageService.clearHistory();
                setHistory([]);
              }}
              canGoBack={navStack.length > 1}
              onBack={() => goBack(false)}
            />
          </SwipeTabPager>
        </div>

        {/* Active Tool Level Overlay (stays mounted underneath Tabs/Settings/Processing/Result so Back preserves inputs) */}
        <AnimatePresence>
          {mountedTool && mountedToolRoute && (
            <motion.div
              key={`tool-overlay-${mountedTool.id}`}
              ref={overlayScrollRef}
              aria-hidden={!activeTool}
              initial={
                prefs.visualExperience.animationsEnabled
                  ? { opacity: 0, x: 24 }
                  : { opacity: 1 }
              }
              animate={{ opacity: 1, x: 0 }}
              exit={
                prefs.visualExperience.animationsEnabled
                  ? { opacity: 0, x: 20 }
                  : { opacity: 0 }
              }
              transition={
                prefs.visualExperience.animationsEnabled
                  ? { type: 'spring', stiffness: 420, damping: 34 }
                  : { duration: 0 }
              }
              style={{ WebkitOverflowScrolling: 'touch' }}
              className={`absolute inset-0 z-10 overflow-y-auto overscroll-y-contain bg-white dark:bg-black ${
                !activeTool ? 'invisible pointer-events-none' : ''
              }`}
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
                <ToolShell
                  tool={mountedTool}
                  isFavorite={favoriteIds.includes(mountedTool.id)}
                  isOnline={isOnline}
                  stage={mountedToolRoute.stage ?? 'input'}
                  processingTitle={mountedToolRoute.processingTitle}
                  processingMessage={mountedToolRoute.processingMessage}
                  resultSummary={mountedToolRoute.result}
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
                  <ToolErrorBoundary key={mountedTool.id} toolName={mountedTool.name}>
                    <ToolRenderer
                      key={mountedTool.id}
                      tool={mountedTool}
                      onLogHistory={handleLogHistory}
                      isOnline={isOnline}
                    />
                  </ToolErrorBoundary>
                </ToolShell>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Profile / Settings Level Overlay */}
        <AnimatePresence>
          {isProfileRoute && (
            <motion.div
              key="profile-overlay"
              ref={profileOverlayScrollRef}
              initial={
                prefs.visualExperience.animationsEnabled
                  ? { opacity: 0, x: 24 }
                  : { opacity: 1 }
              }
              animate={{ opacity: 1, x: 0 }}
              exit={
                prefs.visualExperience.animationsEnabled
                  ? { opacity: 0, x: 20 }
                  : { opacity: 0 }
              }
              transition={
                prefs.visualExperience.animationsEnabled
                  ? { type: 'spring', stiffness: 420, damping: 34 }
                  : { duration: 0 }
              }
              style={{ WebkitOverflowScrolling: 'touch' }}
              className="absolute inset-0 z-20 overflow-y-auto overscroll-y-contain bg-white dark:bg-black"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
                <ProfileView
                  prefs={prefs}
                  favoriteCount={favoriteIds.length}
                  historyCount={history.length}
                  isVisualExperienceOpen={isVisualExperienceOpen}
                  isPreviewFavorite={favoriteIds.includes('image-cropper')}
                  onSetVisualExperienceOpen={handleOpenVisualExperience}
                  onTogglePreviewFavorite={() => toggleFavorite('image-cropper')}
                  onOpenSearch={() => setIsQuickSearchOpen(true)}
                  onOpenImageLab={() => openToolById('image-cropper')}
                  onUpdatePrefs={setPrefs}
                  onWipeData={handleWipeData}
                  onOpenFeedback={() => setIsFeedbackOpen(true)}
                  onBack={() => goBack(false)}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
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

      <ExitConfirmModal
        open={isExitDialogOpen}
        animationsEnabled={prefs.visualExperience.animationsEnabled}
        onCancel={() => setIsExitDialogOpen(false)}
        onConfirmExit={handleConfirmExit}
      />

      <FeedbackModal
        open={isFeedbackOpen}
        animationsEnabled={prefs.visualExperience.animationsEnabled}
        onClose={() => setIsFeedbackOpen(false)}
      />
    </div>
    </NavigationProvider>
  );
}
