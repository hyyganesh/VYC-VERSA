import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, PanInfo, useMotionValue, useTransform } from 'motion/react';
import {
  AlertCircle,
  Bell,
  BellOff,
  CheckCircle2,
  Info,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppNotification,
  clearNotificationFeed,
  dismissNotificationItem,
  NotificationBridgeStatus,
  refreshSystemNotifications,
  subscribeNotificationFeed,
  subscribeNotificationStatus,
} from '../services/notifications';
import { nativeSystem } from '../services/nativeSystem';
import { useSubBackHandler } from '../services/navigationStack';

interface NotificationCenterPanelProps {
  open: boolean;
  animationsEnabled?: boolean;
  onClose: () => void;
}

const SWIPE_THRESHOLD = 85;
const VELOCITY_THRESHOLD = 420;

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

interface StackedNotificationCardProps {
  item: AppNotification;
  animationsEnabled: boolean;
  exitDirection: number;
  onSwipeDismiss: (id: string, dir: number) => void;
}

const StackedNotificationCard: React.FC<StackedNotificationCardProps> = ({
  item,
  animationsEnabled,
  exitDirection,
  onSwipeDismiss,
}) => {
  const x = useMotionValue(0);
  const opacity = useTransform(x, [-180, 0, 180], [0.18, 1, 0.18]);
  const scale = useTransform(x, [-180, 0, 180], [0.95, 1, 0.95]);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x > SWIPE_THRESHOLD || info.velocity.x > VELOCITY_THRESHOLD) {
      onSwipeDismiss(item.id, 340);
      return;
    }
    if (info.offset.x < -SWIPE_THRESHOLD || info.velocity.x < -VELOCITY_THRESHOLD) {
      onSwipeDismiss(item.id, -340);
    }
  };

  const FallbackIcon =
    item.type === 'success' ? CheckCircle2 : item.type === 'error' ? AlertCircle : Info;

  return (
    <motion.div
      layout={animationsEnabled}
      data-no-swipe="true"
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.72}
      dragMomentum={false}
      onDragEnd={handleDragEnd}
      style={{ x, opacity, scale, touchAction: 'pan-y' }}
      initial={animationsEnabled ? { opacity: 0, y: 12, scale: 0.96 } : { opacity: 1 }}
      animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
      exit={
        animationsEnabled
          ? {
              opacity: 0,
              x: exitDirection || 0,
              y: exitDirection ? 0 : -10,
              scale: 0.93,
              transition: { duration: 0.2 },
            }
          : { opacity: 0, transition: { duration: 0 } }
      }
      transition={
        animationsEnabled
          ? { type: 'spring', stiffness: 430, damping: 30 }
          : { duration: 0 }
      }
      className="vyc-spatial-card rounded-2xl p-3.5 flex items-start gap-3 cursor-grab active:cursor-grabbing select-none"
    >
      <div className="w-10 h-10 rounded-xl vyc-spatial-tile flex items-center justify-center shrink-0 overflow-hidden">
        {item.appIcon ? (
          <img
            src={item.appIcon}
            alt={item.appName || 'App'}
            className="w-7 h-7 object-contain rounded-lg"
            draggable={false}
          />
        ) : (
          <FallbackIcon className="w-4.5 h-4.5 text-black dark:text-white" strokeWidth={1.9} />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400 truncate">
            {item.appName || item.source || 'Vyc Versa'}
          </span>
          <span className="text-[11px] font-mono text-neutral-400 dark:text-neutral-500 shrink-0">
            {formatRelativeTime(item.createdAt)}
          </span>
        </div>

        <h4 className="text-sm font-semibold text-black dark:text-white mt-0.5 leading-snug break-words">
          {item.title}
        </h4>

        {item.message && (
          <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-1 leading-relaxed line-clamp-3 break-words">
            {item.message}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSwipeDismiss(item.id, 260);
        }}
        aria-label="Dismiss notification"
        className="w-7 h-7 rounded-lg flex items-center justify-center text-neutral-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </motion.div>
  );
};

export const NotificationCenterPanel: React.FC<NotificationCenterPanelProps> = ({
  open,
  animationsEnabled = true,
  onClose,
}) => {
  const [feed, setFeed] = useState<AppNotification[]>([]);
  const [status, setStatus] = useState<NotificationBridgeStatus>({
    isNative: nativeSystem.isNativeAndroid(),
    notificationAccess: false,
    listenerConnected: false,
  });
  const [exitDirs, setExitDirs] = useState<Record<string, number>>({});
  const [refreshing, setRefreshing] = useState(false);

  useSubBackHandler('notification-center-panel', open, () => {
    onClose();
    return true;
  });

  useEffect(() => {
    const unsubFeed = subscribeNotificationFeed(setFeed);
    const unsubStatus = subscribeNotificationStatus(setStatus);
    return () => {
      unsubFeed();
      unsubStatus();
    };
  }, []);

  useEffect(() => {
    if (open) {
      void refreshSystemNotifications();
    }
  }, [open]);

  const handleDismiss = useCallback((id: string, dir: number) => {
    setExitDirs((prev) => ({ ...prev, [id]: dir }));
    window.setTimeout(() => {
      dismissNotificationItem(id);
      setExitDirs((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }, 0);
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshSystemNotifications();
    window.setTimeout(() => setRefreshing(false), 350);
  };

  const groupedSummary = useMemo(() => {
    const systemCount = feed.filter((n) => n.origin === 'android').length;
    const appCount = feed.length - systemCount;
    return { systemCount, appCount };
  }, [feed]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={animationsEnabled ? { opacity: 0 } : { opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={animationsEnabled ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: animationsEnabled ? 0.18 : 0 }}
          onClick={onClose}
          data-no-swipe="true"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-start sm:items-center justify-center p-3 sm:p-5 overflow-y-auto"
          style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
        >
          <motion.div
            initial={animationsEnabled ? { opacity: 0, y: -18, scale: 0.97 } : { opacity: 1 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={animationsEnabled ? { opacity: 0, y: -14, scale: 0.97 } : { opacity: 0 }}
            transition={
              animationsEnabled
                ? { type: 'spring', stiffness: 380, damping: 28 }
                : { duration: 0 }
            }
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg vyc-spatial-dock rounded-3xl overflow-hidden flex flex-col max-h-[84vh]"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-2xl vyc-spatial-tile flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4 text-black dark:text-white" strokeWidth={2} />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-black dark:text-white truncate">
                    Notification Center
                  </h2>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {feed.length === 0
                      ? 'All caught up'
                      : `${feed.length} active · Swipe left or right to dismiss`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {status.isNative && (
                  <button
                    type="button"
                    onClick={handleRefresh}
                    aria-label="Sync notifications"
                    title="Sync device notifications"
                    className="min-h-[36px] min-w-[36px] rounded-full vyc-spatial-pill flex items-center justify-center text-black dark:text-white"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  </button>
                )}
                {feed.length > 0 && (
                  <button
                    type="button"
                    onClick={() => clearNotificationFeed()}
                    className="min-h-[36px] px-3 rounded-full vyc-spatial-pill flex items-center gap-1.5 text-xs font-medium text-black dark:text-white"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear All</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Notification Center"
                  className="min-h-[36px] min-w-[36px] rounded-full vyc-spatial-pill flex items-center justify-center text-black dark:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Native Permission Banner */}
            {status.isNative && !status.notificationAccess && (
              <div className="mx-4 mt-4 rounded-2xl vyc-spatial-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl vyc-spatial-tile flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4 text-black dark:text-white" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-black dark:text-white">
                      Enable Android Notification Access
                    </p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 leading-relaxed">
                      Grant Vyc Versa permission in Android Settings to mirror and dismiss live app notifications in real time.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void nativeSystem.openNotificationAccessSettings()}
                  className="min-h-[38px] px-4 rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0"
                >
                  <Settings className="w-3.5 h-3.5" />
                  Grant Access
                </button>
              </div>
            )}

            {/* Status Strip */}
            <div className="px-5 pt-3 pb-1 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
              <span>
                {status.isNative
                  ? status.notificationAccess
                    ? status.listenerConnected
                      ? 'Live Android Listener Active'
                      : 'Android Permission Granted · Reconnecting...'
                    : 'Showing Vyc Versa Tool Alerts'
                  : 'Real-Time App Feed (Android Notification Listener available on APK)'}
              </span>
              {feed.length > 0 && (
                <span className="font-mono">
                  {groupedSummary.systemCount > 0
                    ? `${groupedSummary.systemCount} sys · ${groupedSummary.appCount} app`
                    : `${groupedSummary.appCount} alert${groupedSummary.appCount === 1 ? '' : 's'}`}
                </span>
              )}
            </div>

            {/* Stacked Notification List */}
            <div className="p-4 space-y-2.5 overflow-y-auto flex-1">
              {feed.length === 0 ? (
                <div className="py-12 px-4 text-center flex flex-col items-center">
                  <span className="w-12 h-12 rounded-2xl vyc-spatial-tile flex items-center justify-center mb-3">
                    <BellOff className="w-5 h-5 text-neutral-500" />
                  </span>
                  <p className="text-sm font-semibold text-black dark:text-white">
                    No active notifications
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-xs">
                    Real-time alerts from Vyc Versa tools and granted Android apps will stack here automatically.
                  </p>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {feed.map((item) => (
                    <StackedNotificationCard
                      key={item.id}
                      item={item}
                      animationsEnabled={animationsEnabled}
                      exitDirection={exitDirs[item.id] ?? 0}
                      onSwipeDismiss={handleDismiss}
                    />
                  ))}
                </AnimatePresence>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
