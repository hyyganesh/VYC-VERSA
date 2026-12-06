import React, { createContext, useContext, useEffect, useRef } from 'react';
import { NavTab } from '../types/tool';

export type SwipeNavTab = Exclude<NavTab, 'profile'>;

export type AppScreenRoute =
  | { kind: 'tab'; tab: SwipeNavTab }
  | { kind: 'profile'; subView: 'main' | 'visual-experience' }
  | { kind: 'tool'; toolId: string };

export function routesEqual(a: AppScreenRoute | undefined, b: AppScreenRoute | undefined): boolean {
  if (!a || !b || a.kind !== b.kind) return false;
  if (a.kind === 'tab' && b.kind === 'tab') return a.tab === b.tab;
  if (a.kind === 'profile' && b.kind === 'profile') return a.subView === b.subView;
  if (a.kind === 'tool' && b.kind === 'tool') return a.toolId === b.toolId;
  return false;
}

export function routeKey(route: AppScreenRoute): string {
  if (route.kind === 'tab') return `tab:${route.tab}`;
  if (route.kind === 'profile') return `profile:${route.subView}`;
  return `tool:${route.toolId}`;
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
