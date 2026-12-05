import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, PanInfo, useMotionValue, useTransform } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { AppNotification, dismissNotificationItem, subscribeNotifications } from '../services/notifications';

interface SwipeableToastItem extends AppNotification {
  exitX?: number;
}

interface SwipeableNotificationCardProps {
  item: SwipeableToastItem;
  animationsEnabled: boolean;
  onDismiss: (id: string, exitX?: number) => void;
}

const SWIPE_DISTANCE_THRESHOLD = 75;
const SWIPE_VELOCITY_THRESHOLD = 380;

const SwipeableNotificationCard: React.FC<SwipeableNotificationCardProps> = ({
  item,
  animationsEnabled,
  onDismiss,
}) => {
  const dragX = useMotionValue(0);
  const dragOpacity = useTransform(dragX, [-170, 0, 170], [0.22, 1, 0.22]);
  const timerRef = useRef<number | null>(null);
  const isInteractingRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    clearTimer();
    const ms = item.duration ?? 3800;
    timerRef.current = window.setTimeout(() => {
      if (!isInteractingRef.current) {
        onDismiss(item.id, 0);
      }
    }, ms);
  }, [clearTimer, item.duration, item.id, onDismiss]);

  useEffect(() => {
    startTimer();
    return clearTimer;
  }, [clearTimer, startTimer]);

  const handleDragStart = () => {
    isInteractingRef.current = true;
    clearTimer();
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    isInteractingRef.current = false;
    const swipedRight =
      info.offset.x > SWIPE_DISTANCE_THRESHOLD || info.velocity.x > SWIPE_VELOCITY_THRESHOLD;
    const swipedLeft =
      info.offset.x < -SWIPE_DISTANCE_THRESHOLD || info.velocity.x < -SWIPE_VELOCITY_THRESHOLD;

    if (swipedRight) {
      onDismiss(item.id, 280);
      return;
    }
    if (swipedLeft) {
      onDismiss(item.id, -280);
      return;
    }
    startTimer();
  };

  const Icon =
    item.type === 'success' ? CheckCircle2 : item.type === 'error' ? AlertCircle : Info;
  const badgeLabel =
    item.type === 'success' ? 'Done' : item.type === 'error' ? 'Failed' : item.source || 'Live';

  return (
    <motion.div
      layout={animationsEnabled}
      data-no-swipe="true"
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.68}
      dragMomentum={false}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onMouseEnter={handleDragStart}
      onMouseLeave={() => {
        isInteractingRef.current = false;
        startTimer();
      }}
      style={{ x: dragX, opacity: dragOpacity, touchAction: 'pan-y' }}
      initial={animationsEnabled ? { opacity: 0, y: -18, scale: 0.92 } : { opacity: 1 }}
      animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
      exit={
        animationsEnabled
          ? item.exitX
            ? { opacity: 0, x: item.exitX, scale: 0.94, transition: { duration: 0.18 } }
            : { opacity: 0, y: -14, scale: 0.94, transition: { duration: 0.16 } }
          : { opacity: 0, transition: { duration: 0 } }
      }
      transition={
        animationsEnabled ? { type: 'spring', stiffness: 460, damping: 28 } : { duration: 0 }
      }
      role={item.type === 'error' ? 'alert' : 'status'}
      className="pointer-events-auto vyc-spatial-dock rounded-2xl px-4 py-3 flex items-start gap-3 text-black dark:text-white cursor-grab active:cursor-grabbing select-none"
    >
      <span
        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 overflow-hidden ${
          item.type === 'error'
            ? 'bg-black text-white dark:bg-white dark:text-black'
            : 'vyc-spatial-tile text-black dark:text-white'
        }`}
      >
        {item.appIcon ? (
          <img
            src={item.appIcon}
            alt={item.appName || 'App'}
            className="w-6 h-6 object-contain rounded-md"
            draggable={false}
          />
        ) : (
          <Icon className="w-4 h-4" strokeWidth={2} />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold truncate">{item.title}</span>
          <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 shrink-0">
            · {item.appName && item.origin === 'android' ? item.appName : badgeLabel}
          </span>
        </div>
        {item.message && (
          <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-300 leading-snug break-words">
            {item.message}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDismiss(item.id, 0);
        }}
        aria-label="Dismiss notification"
        className="min-h-[32px] min-w-[32px] -mr-1 -mt-0.5 rounded-lg flex items-center justify-center text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </motion.div>
  );
};

interface NotificationCenterProps {
  animationsEnabled?: boolean;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  animationsEnabled = true,
}) => {
  const [items, setItems] = useState<SwipeableToastItem[]>([]);

  useEffect(() => {
    return subscribeNotifications((item) => {
      setItems((prev) => [item, ...prev].slice(0, 3));
    });
  }, []);

  const dismiss = useCallback((id: string, exitX = 0) => {
    if (exitX !== 0) {
      dismissNotificationItem(id);
    }
    setItems((prev) => {
      if (exitX !== 0) {
        // Attach exit direction before removal on next frame so AnimatePresence animates along swipe direction
        const updated = prev.map((x) => (x.id === id ? { ...x, exitX } : x));
        window.setTimeout(() => {
          setItems((curr) => curr.filter((x) => x.id !== id));
        }, 0);
        return updated;
      }
      return prev.filter((x) => x.id !== id);
    });
  }, []);

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      data-no-swipe="true"
      className="fixed top-[calc(72px+env(safe-area-inset-top,0px))] left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4 pointer-events-none flex flex-col gap-2"
    >
      <AnimatePresence initial={false}>
        {items.map((item) => (
          <SwipeableNotificationCard
            key={item.id}
            item={item}
            animationsEnabled={animationsEnabled}
            onDismiss={dismiss}
          />
        ))}
      </AnimatePresence>
    </div>
  );
};
