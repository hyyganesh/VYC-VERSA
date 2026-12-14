import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence, motion } from 'motion/react';
import { FolderOpen, Sparkles, User, WifiOff } from 'lucide-react';
import { ExitConfirmModal } from './components/ExitConfirmModal';
import { FeedbackModal } from './components/FeedbackModal';
import { FloatingDock } from './components/FloatingDock';
import { GlassThemeToggle } from './components/GlassThemeToggle';
import { IntroductionExperience, ONBOARDING_COMPLETED_KEY } from './components/IntroductionExperience';
import { NotificationCenter } from './components/NotificationCenter';
import { NotificationCenterPanel } from './components/NotificationCenterPanel';
import { ProfileMenu } from './components/ProfileMenu';
import { FullScreenAiView } from './modules/ai/FullScreenAiView';
import { AuthModalScreen } from './modules/auth/AuthModalScreen';
import { FullScreenFilesView } from './modules/files/FullScreenFilesView';
import { QuickSearchModal } from './components/QuickSearchModal';
import { SpiderWebOverlay } from './components/SpiderWebOverlay';
import { UpdateModal } from './components/UpdateModal';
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
import { COLOR_THEMES } from './services/colorThemes';
import { syncLauncherIconTheme } from './services/launcherIcon';
import { storageService } from './services/storage';
import { dbClient } from './database/dbClient';
import {
  checkForGitHubUpdate,
  dismissReleaseVersion,
  getPersistedUpdateState,
  PersistedUpdateState,
  ReleaseInfo,
  shouldNotifyForRelease,
} from './services/updateChecker';
import { applyGlobalVisualTheme, VISUAL_PRESETS } from './services/visualPresets';
import { ToolRenderer } from './tools/ToolRenderer';
import { HistoryEntry, NavTab, ToolDefinition, UserPreferences, UserProfile, VisualPreset } from './types/tool';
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
  const [updateState, setUpdateState] = useState<PersistedUpdateState>(() =>
    getPersistedUpdateState()
  );
  const [updateModalRelease, setUpdateModalRelease] = useState<ReleaseInfo | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [isExitDialogOpen, setIsExitDialogOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scrollToTopSignal, setScrollToTopSignal] = useState<{ tab: NavTab; nonce: number } | null>(null);

  const [prefs, setPrefs] = useState<UserPreferences>(() => storageService.getPreferences());
  const [customWallpaperUrl, setCustomWallpaperUrl] = useState<string | null>(() =>
    storageService.getCustomWallpaper()
  );
  const [userProfile, setUserProfile] = useState<UserProfile>(() => storageService.getUserProfile());
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isAiScreenOpen, setIsAiScreenOpen] = useState(false);
  const [isFilesScreenOpen, setIsFilesScreenOpen] = useState(false);
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return !window.localStorage.getItem(ONBOARDING_COMPLETED_KEY);
    } catch {
      return false;
    }
  });
  const [focusUsernameSetup, setFocusUsernameSetup] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => storageService.getFavorites());
  const [recentIds, setRecentIds] = useState<string[]>(() => storageService.getRecents());
  const [history, setHistory] = useState<HistoryEntry[]>(() => storageService.getHistory());
  const [recentSearches, setRecentSearches] = useState<string[]>(() => storageService.getSearchHistory());

  const navStackRef = useRef<AppScreenRoute[]>(navStack);
  navStackRef.current = navStack;

  useEffect(() => {
    void dbClient.init().catch(() => {
      // Fall back gracefully to localStorage if SQLite WASM fails in restricted environments
    });
  }, []);

  useEffect(() => {
    const onOpenToolEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ toolId?: string }>).detail;
      if (detail?.toolId) {
        const found = getToolById(detail.toolId);
        if (found) {
          setNavStack((prev) => pushAppRoute(prev, { kind: 'tool', toolId: found.id, stage: 'input' }));
        }
      }
    };
    window.addEventListener('vyc:open-tool', onOpenToolEvent);
    return () => window.removeEventListener('vyc:open-tool', onOpenToolEvent);
  }, []);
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
    const applyTheme = () => {
      const root = document.documentElement;
      const isForcedDark =
        prefs.colorTheme === 'midnight-crimson' || prefs.colorTheme === 'aurora-blue';
      const systemDark =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      const resolvedTheme: 'dark' | 'light' = isForcedDark
        ? 'dark'
        : prefs.themeMode === 'system'
          ? systemDark
            ? 'dark'
            : 'light'
          : prefs.theme;

      if (resolvedTheme === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
      root.setAttribute('data-font', prefs.fontFamily || 'modern');
      root.setAttribute('data-dot-matrix', prefs.fontFamily === 'dot-matrix' ? 'on' : 'off');
      root.setAttribute('data-custom-wallpaper', customWallpaperUrl ? 'on' : 'off');
      root.style.setProperty(
        '--vyc-font-scale',
        (Math.max(85, Math.min(135, prefs.dotMatrixScale || 105)) / 100).toFixed(2)
      );
      applyGlobalVisualTheme(prefs.visualExperience, resolvedTheme, prefs.colorTheme || 'spider-man');

      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        const themeToken = COLOR_THEMES[prefs.colorTheme || 'spider-man'];
        const color =
          resolvedTheme === 'dark'
            ? themeToken?.mainBg || '#000000'
            : prefs.colorTheme === 'ocean-mist'
              ? '#F5F6EF'
              : prefs.colorTheme === 'dusty-rose'
                ? '#FBF0E9'
                : prefs.colorTheme === 'amber-spatial'
                  ? '#FDF6EE'
                  : '#FFFFFF';
        meta.setAttribute('content', color);
      }
      storageService.setPreferences(prefs);

      if (prefs.syncLauncherIcon) {
        void syncLauncherIconTheme(resolvedTheme);
      }
    };

    applyTheme();
    const mq =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    if (mq && prefs.themeMode === 'system') {
      mq.addEventListener('change', applyTheme);
      return () => mq.removeEventListener('change', applyTheme);
    }
  }, [prefs, customWallpaperUrl]);

  const runAutomaticUpdateCheck = useCallback(
    async (force = false, showUpToDateToast = false) => {
      if (!force && !prefs.autoCheckUpdates) return;
      setIsCheckingUpdate(true);
      try {
        const result = await checkForGitHubUpdate({ force });
        setUpdateState(result.state);
        if (result.status === 'update-available' && result.release) {
          const shouldAlert =
            force || (prefs.updateNotificationsEnabled && shouldNotifyForRelease(result.release, result.state));
          if (shouldAlert) {
            setUpdateModalRelease(result.release);
            if (prefs.updateNotificationsEnabled) {
              notify({
                type: 'info',
                title: `Update Available: v${result.release.version}`,
                message: 'A new official Vyc Versa release is ready to install.',
                source: 'Update',
              });
            }
          }
        } else if (showUpToDateToast) {
          if (result.status === 'offline' || result.status === 'error') {
            notify({
              type: 'info',
              title: 'Update Check Offline',
              message: 'Could not reach GitHub Releases right now. Check your connection.',
              source: 'Update',
            });
          } else {
            notify({
              type: 'success',
              title: 'Vyc Versa is Up to Date',
              message: 'You already have the latest published release installed.',
              source: 'Update',
            });
          }
        }
      } finally {
        setIsCheckingUpdate(false);
      }
    },
    [prefs.autoCheckUpdates, prefs.updateNotificationsEnabled]
  );

  useEffect(() => {
    void runAutomaticUpdateCheck(false, false);
    if (!Capacitor.isNativePlatform()) return;
    let cancelled = false;
    let handle: { remove: () => Promise<void> } | null = null;
    void CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive && !cancelled) {
        void runAutomaticUpdateCheck(false, false);
      }
    }).then((listener) => {
      if (cancelled) {
        void listener.remove();
      } else {
        handle = listener;
      }
    });
    return () => {
      cancelled = true;
      void handle?.remove();
    };
  }, [runAutomaticUpdateCheck]);

  const handleOpenUpdateDownload = useCallback((release: ReleaseInfo) => {
    const targetUrl = release.downloadUrl || release.releaseUrl;
    if (targetUrl) {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
    setUpdateModalRelease(null);
  }, []);

  const handleDismissUpdate = useCallback((release: ReleaseInfo) => {
    setUpdateState(dismissReleaseVersion(release.version));
    setUpdateModalRelease(null);
  }, []);

  const activeTool = activeToolId ? getToolById(activeToolId) : undefined;
  const mountedTool = mountedToolRoute ? getToolById(mountedToolRoute.toolId) : undefined;
  const isOverlayOpen = Boolean(activeTool) || isProfileRoute;

  const openTool = useCallback(
    (tool: ToolDefinition, fromQuery?: string) => {
      setIsDrawerOpen(false);
      setIsQuickSearchOpen(false);
      setIsExitDialogOpen(false);
      if (tool.id === 'vyc-ai-assistant') {
        setIsAiScreenOpen(true);
        return;
      }
      if (tool.id === 'phone-file-manager') {
        setIsFilesScreenOpen(true);
        return;
      }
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
    if (toolId === 'vyc-ai-assistant') {
      setIsDrawerOpen(false);
      setIsQuickSearchOpen(false);
      setIsExitDialogOpen(false);
      setIsAiScreenOpen(true);
      return;
    }
    if (toolId === 'phone-file-manager') {
      setIsDrawerOpen(false);
      setIsQuickSearchOpen(false);
      setIsExitDialogOpen(false);
      setIsFilesScreenOpen(true);
      return;
    }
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
    setPrefs((prev) => {
      const nextTheme = prev.theme === 'dark' ? 'light' : 'dark';
      const keepColorTheme =
        nextTheme === 'light' &&
        (prev.colorTheme === 'midnight-crimson' || prev.colorTheme === 'aurora-blue')
          ? 'midnight-blue'
          : prev.colorTheme;
      return {
        ...prev,
        theme: nextTheme,
        colorTheme: keepColorTheme,
      };
    });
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
    const nativeBridge = (
      window as unknown as { VycAppBridge?: { exitApp?: () => void } }
    ).VycAppBridge;
    if (nativeBridge && typeof nativeBridge.exitApp === 'function') {
      try {
        nativeBridge.exitApp();
        return;
      } catch {
        // Fall through to Capacitor App.exitApp
      }
    }
    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.exitApp().catch(() => {
        window.close();
      });
    } else {
      window.close();
    }
  }, []);

  const handleWipeData = () => {
    storageService.wipeAllLocalData();
    setCustomWallpaperUrl(null);
    setPrefs(storageService.getPreferences());
    setUserProfile(storageService.getUserProfile());
    setFavoriteIds(storageService.getFavorites());
    setRecentIds([]);
    setHistory([]);
    setRecentSearches([]);
    setNavStack(INITIAL_NAV_STACK);
  };

  const handleUpdateCustomWallpaper = useCallback((dataUrl: string | null) => {
    storageService.setCustomWallpaper(dataUrl);
    setCustomWallpaperUrl(dataUrl);
  }, []);

  const handleUpdateUserProfile = useCallback((next: UserProfile) => {
    setUserProfile(storageService.setUserProfile(next));
  }, []);

  const handleResetUserProfile = useCallback(() => {
    setUserProfile(storageService.clearUserProfile());
  }, []);

  const handleOpenProfileMenu = useCallback((setupUsername = false) => {
    setIsDrawerOpen(false);
    setFocusUsernameSetup(setupUsername);
    setIsProfileMenuOpen(true);
  }, []);

  const navContextValue = useMemo(
    () => ({ registerSubBackHandler, goBack: () => goBack(false), setToolStage }),
    [registerSubBackHandler, goBack, setToolStage]
  );

  const isIronMan = prefs.colorTheme === 'iron-man';
  const isSpiderMan = prefs.colorTheme === 'spider-man';
  const customDimOpacity = Math.max(0, Math.min(80, prefs.customWallpaperDim ?? 38)) / 100;

  return (
    <NavigationProvider value={navContextValue}>
    <div className="vyc-app-shell relative h-dvh flex flex-col overflow-hidden bg-white text-black dark:bg-black dark:text-white transition-colors duration-200">
      {/* Background Layer: User's Custom Uploaded Picture OR Built-In Iron Man Wallpaper */}
      {customWallpaperUrl ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-black select-none"
        >
          <img
            src={customWallpaperUrl}
            alt=""
            decoding="async"
            loading="eager"
            draggable={false}
            className="h-full w-full object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                prefs.theme === 'dark'
                  ? `rgba(0, 0, 0, ${customDimOpacity})`
                  : `rgba(255, 255, 255, ${Math.max(0.25, customDimOpacity * 0.85)})`,
            }}
          />
        </div>
      ) : isIronMan ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-black select-none"
        >
          <img
            src="/wallpapers/iron-man-bg.jpg"
            alt=""
            decoding="async"
            loading="eager"
            draggable={false}
            className="h-full w-full object-contain object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                prefs.theme === 'dark'
                  ? 'linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0.08) 28%, rgba(0,0,0,0.08) 65%, rgba(0,0,0,0.34) 100%), radial-gradient(circle at center, transparent 58%, rgba(0,0,0,0.42) 100%)'
                  : 'rgba(255,255,255,0.46)',
            }}
          />
        </div>
      ) : null}

      {/* Spider-Man Theme Webs Layered Above Backdrop Across the Interface */}
      {isSpiderMan && <SpiderWebOverlay isLight={prefs.theme === 'light'} />}

      <NotificationCenter animationsEnabled={prefs.visualExperience.animationsEnabled} />
      <NotificationCenterPanel
        open={isNotificationCenterOpen}
        animationsEnabled={prefs.visualExperience.animationsEnabled}
        onOpenTool={openToolById}
        onClose={() => setIsNotificationCenterOpen(false)}
      />

      {/* Premium Floating Liquid Glass Header — Floats Above Continuous Home Screen */}
      <header className="fixed top-0 inset-x-0 z-30 pointer-events-none pt-[calc(env(safe-area-inset-top)+10px)] px-3.5 sm:px-6 lg:px-8">
        <div className="relative max-w-7xl mx-auto h-14 sm:h-[60px] flex items-center justify-between">
          {/* LEFT: Floating Circular Liquid Glass Profile Button */}
          <motion.button
            type="button"
            whileTap={prefs.visualExperience.animationsEnabled ? { scale: 0.92 } : undefined}
            whileHover={prefs.visualExperience.animationsEnabled ? { scale: 1.05 } : undefined}
            transition={
              prefs.visualExperience.animationsEnabled
                ? { type: 'spring', stiffness: 420, damping: 24 }
                : { duration: 0 }
            }
            onClick={() => handleOpenProfileMenu(false)}
            aria-label={userProfile.username ? `${userProfile.username} profile menu` : 'Open profile menu'}
            title={userProfile.username || 'Profile & Account'}
            aria-expanded={isProfileMenuOpen}
            className={`vyc-spatial-toggle pointer-events-auto relative overflow-hidden w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center shrink-0 text-black dark:text-white border focus-visible:outline-none focus-visible:ring-2 ${
              isSpiderMan
                ? 'border-[#E11D48]/50 shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_0_18px_-4px_rgba(225,29,72,0.5),0_6px_20px_rgba(0,0,0,0.65)] focus-visible:ring-[#E11D48]'
                : isIronMan
                  ? 'border-[#F8181D]/45 shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_0_18px_-4px_rgba(248,24,29,0.5),0_6px_20px_rgba(0,0,0,0.62)] focus-visible:ring-[#F8181D]'
                  : 'border-black/16 dark:border-white/24 shadow-[inset_0_1px_1px_rgba(255,255,255,0.65),0_6px_18px_rgba(0,0,0,0.12)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_6px_20px_rgba(0,0,0,0.55)] focus-visible:ring-black dark:focus-visible:ring-white'
            }`}
          >
            {userProfile.avatarDataUrl ? (
              <img
                src={userProfile.avatarDataUrl}
                alt={userProfile.username ? `${userProfile.username} avatar` : 'Profile avatar'}
                className="relative z-10 w-full h-full object-cover"
              />
            ) : (
              <User className="relative z-10 w-[18px] h-[18px]" strokeWidth={2} />
            )}
          </motion.button>

          {/* CENTER: Enlarged Existing Floating Liquid-Glass VYCVERSA Bar */}
          <button
            type="button"
            onClick={() => handleSelectTab('home')}
            aria-label="VYCVERSA Home"
            style={{
              background: isSpiderMan
                ? prefs.theme === 'dark'
                  ? 'linear-gradient(155deg, rgba(225, 29, 72, 0.24) 0%, rgba(4, 6, 13, 0.72) 52%, rgba(37, 99, 235, 0.24) 100%)'
                  : 'linear-gradient(155deg, rgba(255, 255, 255, 0.90) 0%, rgba(240, 244, 255, 0.74) 55%, rgba(255, 240, 244, 0.86) 100%)'
                : isIronMan
                  ? prefs.theme === 'dark'
                    ? 'linear-gradient(155deg, rgba(18, 0, 2, 0.72) 0%, rgba(0, 0, 0, 0.56) 52%, rgba(64, 0, 0, 0.44) 100%)'
                    : 'linear-gradient(155deg, rgba(255, 255, 255, 0.88) 0%, rgba(255, 240, 240, 0.7) 55%, rgba(255, 255, 255, 0.84) 100%)'
                  : prefs.theme === 'dark'
                    ? 'linear-gradient(155deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.04) 55%, rgba(255,255,255,0.08) 100%)'
                    : 'linear-gradient(155deg, rgba(255,255,255,0.88) 0%, rgba(242,246,253,0.68) 55%, rgba(255,255,255,0.82) 100%)',
              borderColor: isSpiderMan
                ? prefs.theme === 'dark'
                  ? 'rgba(225, 29, 72, 0.60)'
                  : 'rgba(225, 29, 72, 0.44)'
                : isIronMan
                  ? prefs.theme === 'dark'
                    ? 'rgba(248, 24, 29, 0.62)'
                    : 'rgba(248, 24, 29, 0.45)'
                  : prefs.theme === 'dark'
                    ? 'rgba(255,255,255,0.28)'
                    : 'rgba(10,18,36,0.16)',
              boxShadow: isSpiderMan
                ? prefs.theme === 'dark'
                  ? 'inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -1px 0 rgba(37,99,235,0.44), 0 0 24px -6px rgba(225,29,72,0.52), 0 12px 28px -10px rgba(0,0,0,0.8)'
                  : 'inset 0 1px 0 rgba(255,255,255,0.96), inset 0 -1px 0 rgba(37,99,235,0.24), 0 0 18px -6px rgba(225,29,72,0.32), 0 10px 24px -10px rgba(0,0,0,0.18)'
                : isIronMan
                  ? prefs.theme === 'dark'
                    ? 'inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -1px 0 rgba(248,24,29,0.42), 0 0 24px -6px rgba(248,24,29,0.52), 0 12px 28px -10px rgba(0,0,0,0.8)'
                    : 'inset 0 1px 0 rgba(255,255,255,0.96), inset 0 -1px 0 rgba(248,24,29,0.22), 0 0 18px -6px rgba(248,24,29,0.32), 0 10px 24px -10px rgba(0,0,0,0.18)'
                  : prefs.theme === 'dark'
                    ? 'inset 0 1px 0 rgba(255,255,255,0.36), inset 0 -1px 0 rgba(255,255,255,0.1), 0 8px 22px -10px rgba(0,0,0,0.62)'
                    : 'inset 0 1px 0 rgba(255,255,255,0.96), inset 0 -1px 0 rgba(0,0,0,0.06), 0 8px 20px -10px rgba(6,12,26,0.18)',
            }}
            className="vyc-brand-pill vyc-bounce pointer-events-auto absolute left-1/2 -translate-x-1/2 inline-flex items-center justify-center min-w-[178px] sm:min-w-[236px] min-h-[48px] sm:min-h-[56px] px-7 sm:px-11 py-3 sm:py-3.5 rounded-full border backdrop-blur-2xl font-bold uppercase text-black dark:text-white whitespace-nowrap select-none overflow-hidden focus-visible:outline-none"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-3 top-0.5 h-2 rounded-full bg-gradient-to-b from-white/45 to-transparent dark:from-white/22"
            />
            {isSpiderMan && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-4 bottom-0.5 h-px rounded-full bg-gradient-to-r from-[#2563EB]/75 via-[#E11D48]/85 to-[#2563EB]/75"
                />
                <svg
                  viewBox="0 0 48 48"
                  fill="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-1 -top-1 w-9 h-9 opacity-40"
                >
                  <line x1="48" y1="0" x2="10" y2="8" stroke="#ffffff" strokeWidth="0.9" />
                  <line x1="48" y1="0" x2="18" y2="26" stroke="#E11D48" strokeWidth="1" />
                  <line x1="48" y1="0" x2="36" y2="38" stroke="#ffffff" strokeWidth="0.9" />
                  <path d="M22 4 Q28 16 26 20 Q34 26 38 30" stroke="#ffffff" strokeWidth="0.85" />
                </svg>
              </>
            )}
            {isIronMan && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 bottom-0.5 h-px rounded-full bg-gradient-to-r from-transparent via-[#F8181D]/75 to-transparent"
              />
            )}
            <span className="relative z-10">VYCVERSA</span>
          </button>

          {/* RIGHT: Separate Files Shortcut + AI Shortcut + Minimal Circular Glass Theme Toggle */}
          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
            <motion.button
              type="button"
              whileTap={prefs.visualExperience.animationsEnabled ? { scale: 0.9 } : undefined}
              whileHover={prefs.visualExperience.animationsEnabled ? { scale: 1.05 } : undefined}
              transition={
                prefs.visualExperience.animationsEnabled
                  ? { type: 'spring', stiffness: 420, damping: 24 }
                  : { duration: 0 }
              }
              onClick={() => setIsFilesScreenOpen(true)}
              aria-label="Open Vyc Files Manager"
              title="Vyc Files Manager"
              className="vyc-spatial-toggle w-10 h-10 sm:w-11 sm:h-11 rounded-full inline-flex items-center justify-center shrink-0 border border-black/15 dark:border-white/22 text-black dark:text-white bg-white/75 dark:bg-white/[0.08] backdrop-blur-2xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_4px_14px_rgba(0,0,0,0.12)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vyc-accent)]"
            >
              <FolderOpen className="w-[17px] h-[17px]" strokeWidth={2} />
            </motion.button>

            <motion.button
              type="button"
              whileTap={prefs.visualExperience.animationsEnabled ? { scale: 0.9 } : undefined}
              whileHover={prefs.visualExperience.animationsEnabled ? { scale: 1.05 } : undefined}
              transition={
                prefs.visualExperience.animationsEnabled
                  ? { type: 'spring', stiffness: 420, damping: 24 }
                  : { duration: 0 }
              }
              onClick={() => setIsAiScreenOpen(true)}
              aria-label="Open Vyc AI Assistant"
              title="Vyc AI Assistant"
              className="vyc-spatial-toggle w-10 h-10 sm:w-11 sm:h-11 rounded-full inline-flex items-center justify-center shrink-0 border border-sky-500/35 dark:border-cyan-400/35 text-sky-600 dark:text-cyan-300 bg-sky-500/10 dark:bg-sky-500/15 backdrop-blur-2xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_4px_16px_rgba(14,165,233,0.22)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <Sparkles className="w-[18px] h-[18px]" strokeWidth={2} />
            </motion.button>

            <GlassThemeToggle
              theme={prefs.theme}
              animationsEnabled={prefs.visualExperience.animationsEnabled}
              onToggle={handleToggleTheme}
            />
          </div>
        </div>
      </header>

      {/* Non-intrusive floating offline pill */}
      {!isOnline && (
        <div className="pointer-events-none fixed top-[calc(env(safe-area-inset-top)+74px)] left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full border border-black/15 dark:border-white/20 bg-neutral-900/90 text-white dark:bg-neutral-100/90 dark:text-black backdrop-blur-md text-[11px] flex items-center gap-1.5 shadow-md whitespace-nowrap">
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline Mode · Tools Ready</span>
        </div>
      )}

      {/* Main Content Canvas with Instagram-Style Horizontal Swipe Navigation */}
      <main className="relative z-10 flex-1 min-h-0 overflow-hidden">
        {/* Persistent 4-Screen Horizontal Swipe Pager (Home -> Explore -> Favorites -> History) */}
        <div
          aria-hidden={isOverlayOpen}
          className={`h-full w-full ${isOverlayOpen ? 'invisible pointer-events-none' : ''}`}
        >
          <SwipeTabPager
            activeTab={pagerTab}
            disabled={isOverlayOpen || isDrawerOpen || isProfileMenuOpen || isNotificationCenterOpen}
            onChangeTab={handleSwipeChangeTab}
            scrollToTopSignal={scrollToTopSignal}
            exploreRouteKey={`explore:${selectedCategory}`}
          >
            <HomeView
              username={userProfile.username}
              onOpenUsernameSetup={() => handleOpenProfileMenu(true)}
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
              className={`vyc-overlay-surface absolute inset-0 z-10 overflow-y-auto overscroll-y-contain bg-white dark:bg-black ${
                !activeTool ? 'invisible pointer-events-none' : ''
              }`}
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-[calc(env(safe-area-inset-top)+86px)]">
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
              className="vyc-overlay-surface absolute inset-0 z-20 overflow-y-auto overscroll-y-contain bg-white dark:bg-black"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-[calc(env(safe-area-inset-top)+86px)]">
                <ProfileView
                  prefs={prefs}
                  userProfile={userProfile}
                  customWallpaperUrl={customWallpaperUrl}
                  onUpdateCustomWallpaper={handleUpdateCustomWallpaper}
                  onOpenProfileMenu={() => handleOpenProfileMenu(false)}
                  favoriteCount={favoriteIds.length}
                  historyCount={history.length}
                  isVisualExperienceOpen={isVisualExperienceOpen}
                  isPreviewFavorite={favoriteIds.includes('image-cropper')}
                  onSetVisualExperienceOpen={handleOpenVisualExperience}
                  onTogglePreviewFavorite={() => toggleFavorite('image-cropper')}
                  onOpenSearch={() => setIsQuickSearchOpen(true)}
                  onOpenImageLab={() => openToolById('image-cropper')}
                  onUpdatePrefs={setPrefs}
                  latestRelease={updateState.latestRelease}
                  isCheckingUpdate={isCheckingUpdate}
                  onCheckUpdatesNow={() => void runAutomaticUpdateCheck(true, true)}
                  onOpenUpdateModal={(rel) => setUpdateModalRelease(rel)}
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

      {/* Signature Bottom Row ([Nav Dock] [+] + [Mini Search directly above +]) & Video-Style Expanded Search */}
      <FloatingDock
        activeTab={activeTab}
        activeToolId={activeToolId}
        isDrawerOpen={isDrawerOpen}
        animationsEnabled={prefs.visualExperience.animationsEnabled}
        searchQuery={searchQuery}
        recentSearches={recentSearches}
        favoriteIds={favoriteIds}
        onSearchQueryChange={setSearchQuery}
        onSelectSearchTool={openTool}
        onOpenSettings={() => pushRoute({ kind: 'profile', subView: 'main' })}
        onToggleFavorite={toggleFavorite}
        onClearRecentSearches={() => {
          storageService.clearSearchHistory();
          setRecentSearches([]);
        }}
        onToggleDrawer={handleToggleDrawer}
        onSelectTab={(tab) => handleSelectTab(tab, 'tap')}
        onOpenTool={openToolById}
        onSelectCategory={handleSelectCategory}
      />

      <UpdateModal
        open={Boolean(updateModalRelease)}
        release={updateModalRelease}
        animationsEnabled={prefs.visualExperience.animationsEnabled}
        onUpdateNow={handleOpenUpdateDownload}
        onDismiss={handleDismissUpdate}
      />

      <ExitConfirmModal
        open={isExitDialogOpen}
        animationsEnabled={prefs.visualExperience.animationsEnabled}
        onCancel={() => setIsExitDialogOpen(false)}
        onConfirmExit={handleConfirmExit}
      />

      <ProfileMenu
        open={isProfileMenuOpen}
        profile={userProfile}
        unreadNotifCount={unreadNotifCount}
        animationsEnabled={prefs.visualExperience.animationsEnabled}
        focusUsernameSetup={focusUsernameSetup}
        onClose={() => {
          setIsProfileMenuOpen(false);
          setFocusUsernameSetup(false);
        }}
        onUpdateProfile={handleUpdateUserProfile}
        onResetProfile={handleResetUserProfile}
        onOpenMyProfile={() => handleSelectTab('profile')}
        onOpenAccount={() => setIsAuthOpen(true)}
        onOpenNotifications={() => setIsNotificationCenterOpen(true)}
        onOpenAppSettings={() => handleOpenVisualExperience(true)}
      />

      <AuthModalScreen
        open={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
      />

      <FullScreenAiView
        open={isAiScreenOpen}
        isOnline={isOnline}
        userProfile={userProfile}
        animationsEnabled={prefs.visualExperience.animationsEnabled}
        onClose={() => setIsAiScreenOpen(false)}
        onOpenProfileMenu={() => handleOpenProfileMenu(false)}
        onOpenTool={openToolById}
        onOpenFiles={() => setIsFilesScreenOpen(true)}
        onOpenCategory={handleSelectCategory}
        onOpenSettings={() => pushRoute({ kind: 'profile', subView: 'main' })}
        onGoBack={() => goBack(false)}
        onGoHome={() => handleSelectTab('home')}
        onThemeChange={(update) => {
          setPrefs((prev) => ({
            ...prev,
            ...(update.theme ? { theme: update.theme, themeMode: update.theme } : {}),
            ...(update.colorTheme ? { colorTheme: update.colorTheme } : {}),
          }));
        }}
        onLogHistory={(summary) => {
          setHistory(
            storageService.addHistory({
              toolId: 'vyc-ai-assistant',
              toolName: 'Vyc AI Assistant',
              category: 'productivity',
              summary,
            })
          );
        }}
      />

      <FullScreenFilesView
        open={isFilesScreenOpen}
        animationsEnabled={prefs.visualExperience.animationsEnabled}
        onClose={() => setIsFilesScreenOpen(false)}
        onLogHistory={(summary) => {
          setHistory(
            storageService.addHistory({
              toolId: 'phone-file-manager',
              toolName: 'Vyc Files',
              category: 'file',
              summary,
            })
          );
        }}
      />

      <IntroductionExperience
        open={showIntro}
        animationsEnabled={prefs.visualExperience.animationsEnabled}
        onComplete={() => setShowIntro(false)}
        onOpenAuth={() => setIsAuthOpen(true)}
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
