import React, { createContext, useContext, useEffect, useRef } from 'react';
import { NavTab, ToolCategoryId } from '../types/tool';

export type SwipeNavTab = Exclude<NavTab, 'profile'>;
export type ExploreCategoryFilter = ToolCategoryId | 'all';

export type AppScreenRoute =
  | { kind: 'tab'; tab: SwipeNavTab; category?: ExploreCategoryFilter }
  | { kind: 'profile'; subView: 'main' | 'visual-experience' }
  | { kind: 'tool'; toolId: string };

export const INITIAL_NAV_STACK: AppScreenRoute[] = [{ kind: 'tab', tab: 'home' }];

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
  if (a.kind === 'tool' && b.kind === 'tool') return a.toolId === b.toolId;
  return false;
}

export function routeKey(route: AppScreenRoute): string {
  if (route.kind === 'tab') {
    return route.tab === 'explore'
      ? `tab:explore:${route.category ?? 'all'}`
      : `tab:${route.tab}`;
  }
  if (route.kind === 'profile') return `profile:${route.subView}`;
  return `tool:${route.toolId}`;
}

export function pushAppRoute(stack: AppScreenRoute[], nextRoute: AppScreenRoute): AppScreenRoute[] {
  const top = stack[stack.length - 1];
  if (routesEqual(top, nextRoute)) return stack;
  return [...stack, nextRoute];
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
  return {
    nextStack: stack.slice(0, -1),
    poppedRoute,
    shouldConfirmExit: false,
  };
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

export type SubBackHandler = () => boolean;

interface NavigationContextValue {
  registerSubBackHandler: (id: string, handler: SubBackHandler) => () => void;
  goBack: () => void;
}

const NavigationContext = createContext<NavigationContextValue>({
  registerSubBackHandler: () => () => {},
  goBack: () => {},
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
