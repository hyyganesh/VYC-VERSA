import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue } from 'motion/react';
import { NavTab } from '../types/tool';

export const SWIPE_TABS: readonly NavTab[] = ['home', 'explore', 'favorites', 'history'] as const;

interface SwipeTabPagerProps {
  activeTab: NavTab;
  disabled?: boolean;
  onChangeTab: (tab: NavTab) => void;
  scrollToTopSignal?: { tab: NavTab; nonce: number } | null;
  exploreRouteKey?: string;
  children: React.ReactNode[];
}

// Instagram-style critically damped spring for fluid horizontal page snapping
const PAGE_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 38,
  mass: 0.82,
};

const INTERACTIVE_SKIP_SELECTOR = 'input, textarea, select, [contenteditable="true"], [data-no-swipe="true"]';

function isInteractiveSwipeSkipTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest(INTERACTIVE_SKIP_SELECTOR));
}

/**
 * Checks whether an ancestor inside the swipe container is a horizontal
 * scroll region (e.g. Quick Actions, Recently Used, Favorites carousels,
 * Category chips) that can still scroll in the gesture direction.
 */
function canAncestorScrollHorizontally(
  target: EventTarget | null,
  root: HTMLElement | null,
  deltaX: number
): boolean {
  if (!(target instanceof HTMLElement)) return false;
  let el: HTMLElement | null = target;

  while (el && el !== root) {
    if (el.scrollWidth > el.clientWidth + 2) {
      const style = window.getComputedStyle(el);
      const overflowX = style.overflowX;
      if (overflowX === 'auto' || overflowX === 'scroll') {
        const atLeftEdge = el.scrollLeft <= 1;
        const atRightEdge = el.scrollLeft >= el.scrollWidth - el.clientWidth - 1;
        // Swiping right (deltaX > 0) scrolls carousel left; swiping left (deltaX < 0) scrolls carousel right.
        if (deltaX > 0 && !atLeftEdge) return true;
        if (deltaX < 0 && !atRightEdge) return true;
      }
    }
    el = el.parentElement;
  }
  return false;
}

export const SwipeTabPager: React.FC<SwipeTabPagerProps> = ({
  activeTab,
  disabled = false,
  onChangeTab,
  scrollToTopSignal,
  exploreRouteKey,
  children,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const paneRefs = useRef<Array<HTMLDivElement | null>>([]);
  const exploreScrollMapRef = useRef<Map<string, number>>(new Map());
  const prevExploreRouteKeyRef = useRef<string | undefined>(exploreRouteKey);
  const [containerWidth, setContainerWidth] = useState<number>(0);

  const tabIndex = SWIPE_TABS.indexOf(activeTab);
  const activeIndex = tabIndex >= 0 ? tabIndex : 0;
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;

  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  const onChangeTabRef = useRef(onChangeTab);
  onChangeTabRef.current = onChangeTab;

  const widthRef = useRef(0);
  const x = useMotionValue(0);
  const animControlsRef = useRef<ReturnType<typeof animate> | null>(null);
  const hasInitializedRef = useRef(false);
  const suppressClickRef = useRef(false);
  const lastGestureCommittedRef = useRef(false);

  // Active gesture state (kept in refs for zero React re-renders during 60/120fps drag)
  const gestureRef = useRef<{
    active: boolean;
    source: 'touch' | 'mouse' | null;
    touchId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastTime: number;
    velocityX: number; // px/ms
    baseX: number;
    axis: 'none' | 'horizontal' | 'vertical';
    startTarget: EventTarget | null;
    hasMovedHorizontally: boolean;
  }>({
    active: false,
    source: null,
    touchId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
    baseX: 0,
    axis: 'none',
    startTarget: null,
    hasMovedHorizontally: false,
  });

  const stopAnimation = useCallback(() => {
    if (animControlsRef.current) {
      animControlsRef.current.stop();
      animControlsRef.current = null;
    }
  }, []);

  const animateToIndex = useCallback(
    (targetIndex: number, initialVelocityPxPerSec = 0) => {
      const width = widthRef.current;
      if (width <= 0) return;
      const targetX = -targetIndex * width;
      stopAnimation();
      const clampedVelocity = Math.max(-2800, Math.min(2800, initialVelocityPxPerSec));
      animControlsRef.current = animate(x, targetX, {
        ...PAGE_SPRING,
        velocity: clampedVelocity,
      });
    },
    [stopAnimation, x]
  );

  // Measure container width and keep track aligned on resize/orientation change
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const nextWidth = el.clientWidth;
      if (nextWidth <= 0) return;
      widthRef.current = nextWidth;
      setContainerWidth(nextWidth);
      stopAnimation();
      x.set(-activeIndexRef.current * nextWidth);
      hasInitializedRef.current = true;
    };

    updateWidth();

    const ro = new ResizeObserver(() => {
      const nextWidth = el.clientWidth;
      if (nextWidth > 0 && nextWidth !== widthRef.current) {
        widthRef.current = nextWidth;
        setContainerWidth(nextWidth);
        if (!gestureRef.current.active) {
          stopAnimation();
          x.set(-activeIndexRef.current * nextWidth);
        }
      }
    });
    ro.observe(el);

    return () => ro.disconnect();
  }, [stopAnimation, x]);

  // Animate smoothly whenever activeTab changes (from FloatingDock tap, header link, or back button)
  useEffect(() => {
    if (!hasInitializedRef.current || widthRef.current <= 0) return;
    if (lastGestureCommittedRef.current) {
      lastGestureCommittedRef.current = false;
      return;
    }
    animateToIndex(activeIndex, 0);
  }, [activeIndex, animateToIndex]);

  // Smooth scroll-to-top when tapping the already-active tab icon (Instagram behavior)
  useEffect(() => {
    if (!scrollToTopSignal) return;
    const idx = SWIPE_TABS.indexOf(scrollToTopSignal.tab);
    if (idx < 0) return;
    const pane = paneRefs.current[idx];
    if (pane) {
      pane.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [scrollToTopSignal]);

  // Preserve and restore scroll position per Explore category route key
  useLayoutEffect(() => {
    const prevKey = prevExploreRouteKeyRef.current;
    if (prevKey === exploreRouteKey) return;
    const explorePane = paneRefs.current[SWIPE_TABS.indexOf('explore')];
    if (explorePane && prevKey) {
      exploreScrollMapRef.current.set(prevKey, explorePane.scrollTop);
    }
    prevExploreRouteKeyRef.current = exploreRouteKey;
    if (explorePane && exploreRouteKey) {
      const saved = exploreScrollMapRef.current.get(exploreRouteKey) ?? 0;
      explorePane.scrollTo({ top: saved, behavior: 'auto' });
    }
  }, [exploreRouteKey]);

  // Core gesture handlers (native Touch for Android/iOS + Mouse drag for desktop)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const beginGesture = (
      clientX: number,
      clientY: number,
      source: 'touch' | 'mouse',
      touchId: number | null,
      target: EventTarget | null
    ) => {
      if (disabledRef.current || widthRef.current <= 0) return;
      if (isInteractiveSwipeSkipTarget(target)) return;

      stopAnimation();
      const now = performance.now();
      gestureRef.current = {
        active: true,
        source,
        touchId,
        startX: clientX,
        startY: clientY,
        lastX: clientX,
        lastTime: now,
        velocityX: 0,
        baseX: -activeIndexRef.current * widthRef.current,
        axis: 'none',
        startTarget: target,
        hasMovedHorizontally: false,
      };
    };

    const moveGesture = (clientX: number, clientY: number, preventNativeScroll: () => void) => {
      const g = gestureRef.current;
      if (!g.active || disabledRef.current) return;

      const dx = clientX - g.startX;
      const dy = clientY - g.startY;
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);

      if (g.axis === 'none') {
        const deadzone = g.source === 'touch' ? 8 : 10;
        if (absDx < deadzone && absDy < deadzone) return;

        // Require clear horizontal intent (ratio > 1.15) so vertical scrolling never stutters
        if (absDx > absDy * 1.15) {
          if (canAncestorScrollHorizontally(g.startTarget, el, dx)) {
            g.axis = 'vertical';
            return;
          }
          g.axis = 'horizontal';
          g.hasMovedHorizontally = true;
        } else {
          g.axis = 'vertical';
          return;
        }
      }

      if (g.axis !== 'horizontal') return;

      preventNativeScroll();

      const now = performance.now();
      const dt = Math.max(now - g.lastTime, 1);
      const instantVx = (clientX - g.lastX) / dt;
      // Exponential smoothing for responsive flick velocity without spike jitter
      g.velocityX = g.velocityX * 0.45 + instantVx * 0.55;
      g.lastX = clientX;
      g.lastTime = now;

      const width = widthRef.current;
      const currentIdx = activeIndexRef.current;
      const maxIdx = SWIPE_TABS.length - 1;

      // Rubber-band edge resistance when pulling past the first or last tab
      let effectiveDx = dx;
      if ((currentIdx === 0 && dx > 0) || (currentIdx === maxIdx && dx < 0)) {
        effectiveDx = dx * 0.24;
      }

      x.set(g.baseX + effectiveDx);
    };

    const finishGesture = (cancelled: boolean) => {
      const g = gestureRef.current;
      if (!g.active) return;

      const wasHorizontal = g.axis === 'horizontal';
      const dx = g.lastX - g.startX;
      const vx = g.velocityX;
      const width = widthRef.current;
      const currentIdx = activeIndexRef.current;
      const maxIdx = SWIPE_TABS.length - 1;

      g.active = false;
      g.source = null;
      g.touchId = null;
      g.axis = 'none';

      if (!wasHorizontal || width <= 0) return;

      // Prevent synthetic click right after releasing a horizontal swipe
      if (Math.abs(dx) > 10) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 60);
      }

      let nextIdx = currentIdx;

      if (!cancelled) {
        const distanceThreshold = width * 0.24;
        const velocityThreshold = 0.42; // px/ms
        const minFlickDistance = 28;

        // Strictly single-step transition per gesture (prevents multi-tab jumps)
        if (dx < -distanceThreshold || (vx < -velocityThreshold && dx < -minFlickDistance)) {
          nextIdx = Math.min(maxIdx, currentIdx + 1);
        } else if (dx > distanceThreshold || (vx > velocityThreshold && dx > minFlickDistance)) {
          nextIdx = Math.max(0, currentIdx - 1);
        }
      }

      if (nextIdx !== currentIdx) {
        lastGestureCommittedRef.current = true;
        animateToIndex(nextIdx, vx * 1000);
        onChangeTabRef.current(SWIPE_TABS[nextIdx]);
      } else {
        animateToIndex(currentIdx, vx * 450);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        if (gestureRef.current.active) finishGesture(true);
        return;
      }
      const touch = e.touches[0];
      beginGesture(touch.clientX, touch.clientY, 'touch', touch.identifier, e.target);
    };

    const onTouchMove = (e: TouchEvent) => {
      const g = gestureRef.current;
      if (!g.active || g.source !== 'touch') return;
      const touch = Array.from(e.touches).find((t) => t.identifier === g.touchId);
      if (!touch) return;
      moveGesture(touch.clientX, touch.clientY, () => {
        if (e.cancelable) e.preventDefault();
      });
    };

    const onTouchEnd = (e: TouchEvent) => {
      const g = gestureRef.current;
      if (!g.active || g.source !== 'touch') return;
      const ended = Array.from(e.changedTouches).some((t) => t.identifier === g.touchId);
      if (ended) finishGesture(false);
    };

    const onTouchCancel = () => {
      if (gestureRef.current.active && gestureRef.current.source === 'touch') {
        finishGesture(true);
      }
    };

    // Desktop mouse horizontal swipe support
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      beginGesture(e.clientX, e.clientY, 'mouse', null, e.target);
    };

    const onMouseMove = (e: MouseEvent) => {
      const g = gestureRef.current;
      if (!g.active || g.source !== 'mouse') return;
      if ((e.buttons & 1) === 0) {
        finishGesture(false);
        return;
      }
      moveGesture(e.clientX, e.clientY, () => {
        e.preventDefault();
      });
    };

    const onMouseUp = () => {
      if (gestureRef.current.active && gestureRef.current.source === 'mouse') {
        finishGesture(false);
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchCancel, { passive: true });
    el.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchCancel);
      el.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      stopAnimation();
    };
  }, [animateToIndex, stopAnimation, x]);

  const handleClickCapture = useCallback((e: React.MouseEvent) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  return (
    <div
      ref={containerRef}
      onClickCapture={handleClickCapture}
      style={{ touchAction: 'pan-y' }}
      className="relative w-full h-full overflow-hidden select-none"
    >
      <motion.div
        style={{
          x,
          width: containerWidth > 0 ? containerWidth * children.length : `${children.length * 100}%`,
          willChange: 'transform',
        }}
        className="flex h-full"
      >
        {children.map((child, idx) => {
          const isCurrent = idx === activeIndex;
          return (
            <div
              key={SWIPE_TABS[idx] ?? idx}
              ref={(node) => {
                paneRefs.current[idx] = node;
              }}
              aria-hidden={!isCurrent || disabled}
              style={{
                width: containerWidth > 0 ? containerWidth : `${100 / children.length}%`,
                WebkitOverflowScrolling: 'touch',
              }}
              className="h-full shrink-0 overflow-y-auto overflow-x-hidden overscroll-y-contain select-text"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-[calc(env(safe-area-inset-top)+76px)] pb-10">
                {child}
              </div>
            </div>
          );
        })}
      </motion.div>
    </div>
  );
};
