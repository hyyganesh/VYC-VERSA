import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, PanInfo, useMotionValue, useTransform } from 'motion/react';
import {
  AlertCircle,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  ExternalLink,
  Info,
  Settings,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppNotification,
  clearNotificationFeed,
  dismissNotificationItem,
  NotificationCenterState,
  notify,
  refreshNotificationStatus,
  requestSystemNotificationPermission,
  scheduleBackgroundNotification,
  setNotificationPreferences,
  subscribeNotificationFeed,
  subscribeNotificationStatus,
} from '../services/notifications';
import { nativeNotifications } from '../services/nativeNotifications';
import { useSubBackHandler } from '../services/navigationStack';

interface NotificationCenterPanelProps {
  open: boolean;
  animationsEnabled?: boolean;
  onOpenTool?: (toolId: string) => void;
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
  onTapItem?: (item: AppNotification) => void;
}

const StackedNotificationCard: React.FC<StackedNotificationCardProps> = ({
  item,
  animationsEnabled,
  exitDirection,
  onSwipeDismiss,
  onTapItem,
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

  const Icon =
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
      onClick={() => onTapItem?.(item)}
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
      <div className="w-10 h-10 rounded-xl vyc-spatial-tile flex items-center justify-center shrink-0">
        <Icon className="w-4.5 h-4.5 text-black dark:text-white" strokeWidth={1.9} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400 truncate">
            {item.source || 'Vyc Versa'}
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

        {(item.fileUri || item.toolId) && (
          <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-black dark:text-white opacity-80">
            <ExternalLink className="w-3 h-3" />
            <span>{item.fileUri ? 'Open downloaded file' : 'Open tool screen'}</span>
          </div>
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
  onOpenTool,
  onClose,
}) => {
  const [feed, setFeed] = useState<AppNotification[]>([]);
  const [state, setState] = useState<NotificationCenterState>({
    isNative: nativeNotifications.isNativeAndroid(),
    granted: false,
    scheduledCount: 0,
    prefs: { outsideAppEnabled: true, dailyReminderEnabled: false },
  });
  const [exitDirs, setExitDirs] = useState<Record<string, number>>({});
  const [testScheduled, setTestScheduled] = useState(false);

  useSubBackHandler('notification-center-panel', open, () => {
    onClose();
    return true;
  });

  useEffect(() => {
    const unsubFeed = subscribeNotificationFeed(setFeed);
    const unsubStatus = subscribeNotificationStatus(setState);
    return () => {
      unsubFeed();
      unsubStatus();
    };
  }, []);

  useEffect(() => {
    if (open) {
      void refreshNotificationStatus();
    }
  }, [open]);

  useSubBackHandler('notification-center-panel', open, () => {
    onClose();
    return true;
  });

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

  const handleEnablePermission = async () => {
    const ok = await requestSystemNotificationPermission();
    if (!ok && state.isNative) {
      await nativeNotifications.openAppNotificationSettings();
    } else if (ok) {
      notify({
        type: 'success',
        title: 'Notifications Enabled',
        message: 'Vyc Versa can now notify you even when you are outside the app.',
        source: 'System',
        systemAlso: true,
      });
    }
  };

  const handleScheduleTestOutsideNotification = async () => {
    if (!state.granted) {
      const ok = await requestSystemNotificationPermission();
      if (!ok) {
        if (state.isNative) await nativeNotifications.openAppNotificationSettings();
        return;
      }
    }

    if (state.isNative) {
      setTestScheduled(true);
      await scheduleBackgroundNotification({
        id: `test-outside-${Date.now()}`,
        title: 'Vyc Versa Background Alert',
        message: 'Real-time notifications work normally even while you are outside the app.',
        source: 'Test Alert',
        delayMs: 5000,
      });
      notify({
        type: 'info',
        title: 'Scheduled for 5 Seconds',
        message: 'Minimize or close Vyc Versa now to receive the Android notification.',
        source: 'Notification Center',
      });
      window.setTimeout(() => setTestScheduled(false), 5000);
    } else {
      notify({
        type: 'info',
        title: 'Vyc Versa Alert',
        message: 'Notifications are active and ready.',
        source: 'Notification Center',
        systemAlso: true,
      });
    }
  };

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
            className="w-full max-w-lg vyc-spatial-dock rounded-3xl overflow-hidden flex flex-col max-h-[85vh]"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-2xl vyc-spatial-tile flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4 text-black dark:text-white" strokeWidth={2} />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-black dark:text-white truncate">
                    Notifications
                  </h2>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {feed.length === 0
                      ? 'All caught up'
                      : `${feed.length} notification${feed.length === 1 ? '' : 's'} · Swipe left or right to dismiss`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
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
                  aria-label="Close Notifications"
                  className="min-h-[36px] min-w-[36px] rounded-full vyc-spatial-pill flex items-center justify-center text-black dark:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Permission Banner if not granted */}
            {!state.granted && (
              <div className="mx-4 mt-4 rounded-2xl vyc-spatial-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl vyc-spatial-tile flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4 text-black dark:text-white" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-black dark:text-white">
                      Turn On App Notifications
                    </p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 leading-relaxed">
                      Allow Vyc Versa to send normal system notifications so timers, exports, and reminders alert you even when you are not in the app.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleEnablePermission()}
                  className="min-h-[38px] px-4 rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  Allow
                </button>
              </div>
            )}

            {/* User Notification Controls */}
            <div className="mx-4 mt-3 rounded-2xl vyc-spatial-card p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-black dark:text-white">
                    Notify Outside App
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Send standard status-bar notifications when Vyc Versa is closed or minimized
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={state.prefs.outsideAppEnabled}
                  onClick={() =>
                    setNotificationPreferences({
                      outsideAppEnabled: !state.prefs.outsideAppEnabled,
                    })
                  }
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                    state.prefs.outsideAppEnabled
                      ? 'bg-black dark:bg-white justify-end'
                      : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full shadow-sm ${
                      state.prefs.outsideAppEnabled
                        ? 'bg-white dark:bg-black'
                        : 'bg-white dark:bg-neutral-300'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-black/10 dark:border-white/10">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-black dark:text-white">
                    Daily Check-In Reminder
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Daily 9:00 AM background notification even when app is closed
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={state.prefs.dailyReminderEnabled}
                  onClick={() =>
                    setNotificationPreferences({
                      dailyReminderEnabled: !state.prefs.dailyReminderEnabled,
                    })
                  }
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                    state.prefs.dailyReminderEnabled
                      ? 'bg-black dark:bg-white justify-end'
                      : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full shadow-sm ${
                      state.prefs.dailyReminderEnabled
                        ? 'bg-white dark:bg-black'
                        : 'bg-white dark:bg-neutral-300'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/10 dark:border-white/10">
                <button
                  type="button"
                  disabled={testScheduled}
                  onClick={() => void handleScheduleTestOutsideNotification()}
                  className="min-h-[34px] px-3 rounded-xl vyc-spatial-tile text-[11px] font-semibold text-black dark:text-white flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Clock className="w-3.5 h-3.5" />
                  {testScheduled ? 'Alert scheduled in 5s...' : 'Test Background Notification (5s)'}
                </button>
                {state.isNative && (
                  <div className="flex items-center gap-1.5">
                    {state.batteryOptimizationIgnored === false && (
                      <button
                        type="button"
                        onClick={() => void nativeNotifications.openBatteryOptimizationSettings()}
                        className="min-h-[34px] px-2.5 rounded-xl vyc-spatial-tile text-[11px] font-medium text-neutral-700 dark:text-neutral-200"
                      >
                        Battery
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void nativeNotifications.openAppNotificationSettings()}
                      className="min-h-[34px] px-2.5 rounded-xl vyc-spatial-tile text-[11px] font-medium text-neutral-600 dark:text-neutral-300 flex items-center gap-1"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      Settings
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Feed */}
            <div className="p-4 space-y-2.5 overflow-y-auto flex-1">
              {feed.length === 0 ? (
                <div className="py-10 px-4 text-center flex flex-col items-center">
                  <span className="w-12 h-12 rounded-2xl vyc-spatial-tile flex items-center justify-center mb-3">
                    <BellOff className="w-5 h-5 text-neutral-500" />
                  </span>
                  <p className="text-sm font-semibold text-black dark:text-white">
                    No notifications yet
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-xs">
                    Completed conversions, exports, timers, and background alerts will appear here in real time.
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
                      onTapItem={(tapped) => {
                        if (tapped.fileUri) {
                          void nativeNotifications.openDownloadedFile(tapped.fileUri, tapped.fileMime);
                          return;
                        }
                        if (tapped.toolId && onOpenTool) {
                          onClose();
                          onOpenTool(tapped.toolId);
                        }
                      }}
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
