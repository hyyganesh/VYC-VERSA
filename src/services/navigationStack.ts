import React, { createContext, useContext, useEffect, useRef } from 'react';
import { NavTab, ToolCategoryId } from '../types/tool';

export type SwipeNavTab = Exclude<NavTab, 'profile'>;
export type ExploreCategoryFilter = ToolCategoryId | 'all';
export type ToolLevelStage = 'input' | 'processing' | 'result';

export interface ToolResultSummary {
  title: string;
  message: string;
  fileName?: string;
  fileUri?: string;
  fileMime?: string;
  sizeLabel?: string;
  displayPath?: string;
  summary?: string;
  previewUrl?: string;
  previewKind?: 'image';
  resultBlobKey?: string;
}

export type AppScreenRoute =
  | { kind: 'tab'; tab: SwipeNavTab; category?: ExploreCategoryFilter }
  | { kind: 'profile'; subView: 'main' | 'visual-experience' }
  | {
      kind: 'tool';
      toolId: string;
      stage?: ToolLevelStage;
      runId?: number;
      processingTitle?: string;
      processingMessage?: string;
      result?: ToolResultSummary;
    };

export const INITIAL_NAV_STACK: AppScreenRoute[] = [{ kind: 'tab', tab: 'home' }];
export const NAV_STACK_STORAGE_KEY = 'vyc_versa_nav_stack_v1';

export function routesEqual(a: AppScreenRoute | undefined, b: AppScreenRoute | undefined): boolean {
  if (!a || !b || a.kind !== b.kind) return false;
  if (a.kind === 'tab' && b.kind === 'tab') {
    if (a.tab !== b.tab) return false;
    if (a.tab === 'explore') {
      return (a.category ?? 'all') === (b.category ?? 'all');
    }
    return true;
  }
  if (a.kind === 'profile' && b.kind === 'profile') return a.subView === b.subView;
  if (a.kind === 'tool' && b.kind === 'tool') {
    return a.toolId === b.toolId && (a.stage ?? 'input') === (b.stage ?? 'input');
  }
  return false;
}

export function routeKey(route: AppScreenRoute): string {
  if (route.kind === 'tab') {
    return route.tab === 'explore'
      ? `tab:explore:${route.category ?? 'all'}`
      : `tab:${route.tab}`;
  }
  if (route.kind === 'profile') return `profile:${route.subView}`;
  return `tool:${route.toolId}:${route.stage ?? 'input'}`;
}

export function deriveExploreCategory(stack: AppScreenRoute[]): ExploreCategoryFilter {
  for (let i = stack.length - 1; i >= 0; i--) {
    const r = stack[i];
    if (r.kind === 'tab' && r.tab === 'explore') {
      return r.category ?? 'all';
    }
  }
  return 'all';
}

export function pushAppRoute(stack: AppScreenRoute[], nextRoute: AppScreenRoute): AppScreenRoute[] {
  const normalized: AppScreenRoute =
    nextRoute.kind === 'tool' && !nextRoute.stage
      ? { ...nextRoute, stage: 'input' }
      : nextRoute;
  const top = stack[stack.length - 1];
  if (routesEqual(top, normalized)) return stack;
  // Prevent oscillating 2-step tab loops (e.g. Explore -> Favorites -> Explore pushes duplicate loop)
  if (stack.length >= 2) {
    const prev = stack[stack.length - 2];
    if (prev && prev.kind === 'tab' && normalized.kind === 'tab' && routesEqual(prev, normalized)) {
      return stack.slice(0, -1);
    }
  }
  return [...stack, normalized];
}

export function transitionToolStage(
  stack: AppScreenRoute[],
  toolId: string,
  stage: ToolLevelStage,
  extra?: {
    runId?: number;
    processingTitle?: string;
    processingMessage?: string;
    result?: ToolResultSummary;
  }
): AppScreenRoute[] {
  const cleaned =
    stage === 'result'
      ? stack.filter(
          (r, idx) =>
            !(
              idx === stack.length - 1 &&
              r.kind === 'tool' &&
              r.toolId === toolId &&
              r.stage === 'processing'
            )
        )
      : stack;

  const nextRoute: AppScreenRoute = {
    kind: 'tool',
    toolId,
    stage,
    runId: extra?.runId,
    processingTitle: extra?.processingTitle,
    processingMessage: extra?.processingMessage,
    result: extra?.result,
  };

  const top = cleaned[cleaned.length - 1];
  if (top && top.kind === 'tool' && top.toolId === toolId && (top.stage ?? 'input') === stage) {
    return [...cleaned.slice(0, -1), nextRoute];
  }
  return [...cleaned, nextRoute];
}

export function popAppRoute(stack: AppScreenRoute[]): {
  nextStack: AppScreenRoute[];
  poppedRoute: AppScreenRoute | null;
  shouldConfirmExit: boolean;
} {
  if (stack.length <= 1) {
    return { nextStack: stack, poppedRoute: null, shouldConfirmExit: true };
  }

  const poppedRoute = stack[stack.length - 1] ?? null;
  let nextStack = stack.slice(0, -1);

  // When leaving Result (Level 6), never stop on an obsolete Processing screen (Level 5)
  if (poppedRoute?.kind === 'tool' && poppedRoute.stage === 'result') {
    while (
      nextStack.length > 1 &&
      nextStack[nextStack.length - 1]?.kind === 'tool' &&
      (nextStack[nextStack.length - 1] as Extract<AppScreenRoute, { kind: 'tool' }>).toolId ===
        poppedRoute.toolId &&
      (nextStack[nextStack.length - 1] as Extract<AppScreenRoute, { kind: 'tool' }>).stage ===
        'processing'
    ) {
      nextStack = nextStack.slice(0, -1);
    }
  }

  if (nextStack.length === 0) {
    nextStack = INITIAL_NAV_STACK;
  }

  return {
    nextStack,
    poppedRoute,
    shouldConfirmExit: false,
  };
}

export function buildDeepLinkStack(
  currentStack: AppScreenRoute[],
  toolId: string,
  toolCategory?: ToolCategoryId
): AppScreenRoute[] {
  let base = currentStack.length > 0 ? currentStack : INITIAL_NAV_STACK;
  if (base.length === 1 && base[0]?.kind === 'tab' && base[0].tab === 'home' && toolCategory) {
    base = pushAppRoute(base, { kind: 'tab', tab: 'explore', category: toolCategory });
  }
  return pushAppRoute(base, { kind: 'tool', toolId, stage: 'input' });
}

export function sanitizeStackForPersistence(stack: AppScreenRoute[]): AppScreenRoute[] {
  const filtered = stack.filter((r) => !(r.kind === 'tool' && r.stage === 'processing'));
  return filtered.length > 0 ? filtered : INITIAL_NAV_STACK;
}

export function serializeNavStack(stack: AppScreenRoute[]): string {
  return JSON.stringify(sanitizeStackForPersistence(stack));
}

export function deserializeNavStack(
  raw: string | null | undefined,
  isValidToolId: (id: string) => boolean,
  isValidCategory: (cat: string) => boolean
): AppScreenRoute[] {
  if (!raw) return INITIAL_NAV_STACK;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_NAV_STACK;
    const result: AppScreenRoute[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue;
      const r = entry as Record<string, unknown>;
      if (r.kind === 'tab') {
        const tab = r.tab;
        if (tab === 'home' || tab === 'explore' || tab === 'favorites' || tab === 'history') {
          if (tab === 'explore') {
            const cat = typeof r.category === 'string' && (r.category === 'all' || isValidCategory(r.category))
              ? (r.category as ExploreCategoryFilter)
              : 'all';
            result.push({ kind: 'tab', tab: 'explore', category: cat });
          } else {
            result.push({ kind: 'tab', tab });
          }
        }
      } else if (r.kind === 'profile') {
        const subView = r.subView === 'visual-experience' ? 'visual-experience' : 'main';
        result.push({ kind: 'profile', subView });
      } else if (r.kind === 'tool' && typeof r.toolId === 'string' && isValidToolId(r.toolId)) {
        const stage: ToolLevelStage = r.stage === 'result' ? 'result' : 'input';
        const route: AppScreenRoute = {
          kind: 'tool',
          toolId: r.toolId,
          stage,
        };
        if (stage === 'result' && r.result && typeof r.result === 'object') {
          route.result = r.result as ToolResultSummary;
        }
        result.push(route);
      }
    }
    if (result.length === 0 || result[0].kind !== 'tab' || result[0].tab !== 'home') {
      return INITIAL_NAV_STACK;
    }
    return result;
  } catch {
    return INITIAL_NAV_STACK;
  }
}

export type SubBackHandler = () => boolean;

interface NavigationContextValue {
  registerSubBackHandler: (id: string, handler: SubBackHandler) => () => void;
  goBack: () => void;
  setToolStage: (
    stage: ToolLevelStage,
    extra?: {
      processingTitle?: string;
      processingMessage?: string;
      result?: ToolResultSummary;
    }
  ) => void;
}

const NavigationContext = createContext<NavigationContextValue>({
  registerSubBackHandler: () => () => {},
  goBack: () => {},
  setToolStage: () => {},
});

export const NavigationProvider = NavigationContext.Provider;

export function useNavigation() {
  return useContext(NavigationContext);
}

/**
 * Registers a nested screen back handler (e.g. File Manager subfolder/details)
 * so Android hardware Back, Android gesture Back, and UI Back buttons step back
 * one nested level before exiting the active tool.
 */
export function useSubBackHandler(id: string, active: boolean, handler: SubBackHandler) {
  const { registerSubBackHandler } = useNavigation();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!active) return;
    return registerSubBackHandler(id, () => handlerRef.current());
  }, [active, id, registerSubBackHandler]);
}
