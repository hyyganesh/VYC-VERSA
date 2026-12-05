import {
  DeliveredBackgroundNotification,
  nativeNotifications,
  NotificationSystemStatus,
} from './nativeNotifications';

export type NotificationType = 'success' | 'error' | 'info';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message?: string;
  duration?: number;
  createdAt: number;
  source?: string;
  systemAlso?: boolean;
}

export interface NotificationPreferences {
  outsideAppEnabled: boolean;
  dailyReminderEnabled: boolean;
}

export interface NotificationCenterState extends NotificationSystemStatus {
  prefs: NotificationPreferences;
}

type Listener = (item: AppNotification) => void;
type FeedListener = (items: AppNotification[]) => void;
type StatusListener = (state: NotificationCenterState) => void;

const FEED_STORAGE_KEY = 'vyc_versa_notification_feed_v1';
const PREFS_STORAGE_KEY = 'vyc_versa_notification_prefs_v1';
const DAILY_REMINDER_ID = 'vyc_daily_reminder';
const MAX_FEED_ITEMS = 50;

const listeners = new Set<Listener>();
const feedListeners = new Set<FeedListener>();
const statusListeners = new Set<StatusListener>();

function loadPersistedFeed(): AppNotification[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FEED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_FEED_ITEMS) : [];
  } catch {
    return [];
  }
}

function savePersistedFeed(items: AppNotification[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FEED_STORAGE_KEY, JSON.stringify(items.slice(0, MAX_FEED_ITEMS)));
  } catch {
    // Ignore storage errors
  }
}

function loadNotificationPrefs(): NotificationPreferences {
  if (typeof window === 'undefined') {
    return { outsideAppEnabled: true, dailyReminderEnabled: false };
  }
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { outsideAppEnabled: true, dailyReminderEnabled: false };
    const parsed = JSON.parse(raw) as Partial<NotificationPreferences>;
    return {
      outsideAppEnabled: typeof parsed.outsideAppEnabled === 'boolean' ? parsed.outsideAppEnabled : true,
      dailyReminderEnabled: typeof parsed.dailyReminderEnabled === 'boolean' ? parsed.dailyReminderEnabled : false,
    };
  } catch {
    return { outsideAppEnabled: true, dailyReminderEnabled: false };
  }
}

function saveNotificationPrefs(prefs: NotificationPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}

let recentFeed: AppNotification[] = loadPersistedFeed();
let notifPrefs: NotificationPreferences = loadNotificationPrefs();
let systemStatus: NotificationSystemStatus = {
  isNative: nativeNotifications.isNativeAndroid(),
  granted: false,
  scheduledCount: 0,
};
let bridgeInitialized = false;
let isAppActive = typeof document !== 'undefined' ? document.visibilityState === 'visible' : true;

function emitFeed(): void {
  savePersistedFeed(recentFeed);
  const snapshot = [...recentFeed];
  feedListeners.forEach((fn) => fn(snapshot));
}

function emitStatus(): void {
  const snapshot: NotificationCenterState = {
    ...systemStatus,
    prefs: { ...notifPrefs },
  };
  statusListeners.forEach((fn) => fn(snapshot));
}

function appendBackgroundRecords(records: DeliveredBackgroundNotification[]): void {
  if (!records.length) return;
  let changed = false;
  for (const rec of records) {
    if (recentFeed.some((item) => item.id === rec.id)) continue;
    recentFeed = [
      {
        id: rec.id,
        type: 'info' as NotificationType,
        title: rec.title,
        message: rec.message || undefined,
        createdAt: rec.timestamp || Date.now(),
        source: rec.source || 'Vyc Versa',
      },
      ...recentFeed,
    ].slice(0, MAX_FEED_ITEMS);
    changed = true;
  }
  if (changed) {
    emitFeed();
  }
}

export function getNotificationFeed(): AppNotification[] {
  return [...recentFeed];
}

export function dismissNotificationItem(id: string): void {
  recentFeed = recentFeed.filter((item) => item.id !== id);
  emitFeed();
  void nativeNotifications.dismissSystemNotification(id);
}

export function clearNotificationFeed(): void {
  recentFeed = [];
  emitFeed();
  void nativeNotifications.clearAllSystemNotifications();
}

export function subscribeNotifications(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function subscribeNotificationFeed(listener: FeedListener): () => void {
  feedListeners.add(listener);
  listener([...recentFeed]);
  return () => {
    feedListeners.delete(listener);
  };
}

export function subscribeNotificationStatus(listener: StatusListener): () => void {
  statusListeners.add(listener);
  listener({ ...systemStatus, prefs: { ...notifPrefs } });
  return () => {
    statusListeners.delete(listener);
  };
}

export async function refreshNotificationStatus(): Promise<NotificationCenterState> {
  const [status, delivered] = await Promise.all([
    nativeNotifications.getStatus(),
    nativeNotifications.consumeDeliveredBackgroundNotifications(),
  ]);
  systemStatus = status;
  appendBackgroundRecords(delivered);
  emitStatus();
  return { ...systemStatus, prefs: { ...notifPrefs } };
}

export async function requestSystemNotificationPermission(): Promise<boolean> {
  const granted = await nativeNotifications.requestPermission();
  await refreshNotificationStatus();
  return granted;
}

export function setNotificationPreferences(partial: Partial<NotificationPreferences>): void {
  notifPrefs = { ...notifPrefs, ...partial };
  saveNotificationPrefs(notifPrefs);

  if (typeof partial.dailyReminderEnabled === 'boolean') {
    if (partial.dailyReminderEnabled) {
      const nextNineAm = new Date();
      nextNineAm.setHours(9, 0, 0, 0);
      if (nextNineAm.getTime() <= Date.now()) {
        nextNineAm.setDate(nextNineAm.getDate() + 1);
      }
      void nativeNotifications
        .scheduleNotification({
          id: DAILY_REMINDER_ID,
          title: 'Vyc Versa Daily Workspace',
          message: 'Your offline tools, converters, and notes are ready whenever you need them.',
          source: 'Daily Reminder',
          triggerAtMs: nextNineAm.getTime(),
          repeatDaily: true,
        })
        .then(() => refreshNotificationStatus());
    } else {
      void nativeNotifications
        .cancelScheduledNotification(DAILY_REMINDER_ID)
        .then(() => refreshNotificationStatus());
    }
  }

  emitStatus();
}

export async function scheduleBackgroundNotification(options: {
  id: string;
  title: string;
  message?: string;
  source?: string;
  delayMs: number;
}): Promise<boolean> {
  if (!notifPrefs.outsideAppEnabled) return false;
  const ok = await nativeNotifications.scheduleNotification({
    id: options.id,
    title: options.title,
    message: options.message,
    source: options.source,
    triggerAtMs: Date.now() + Math.max(1000, options.delayMs),
    repeatDaily: false,
  });
  await refreshNotificationStatus();
  return ok;
}

export async function cancelBackgroundNotification(id: string): Promise<void> {
  await nativeNotifications.cancelScheduledNotification(id);
  await refreshNotificationStatus();
}

export function notify(input: Omit<AppNotification, 'id' | 'createdAt'>): AppNotification {
  const item: AppNotification = {
    ...input,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    duration: input.duration ?? (input.type === 'error' ? 5200 : 3800),
    createdAt: Date.now(),
  };
  recentFeed = [item, ...recentFeed].slice(0, MAX_FEED_ITEMS);
  emitFeed();
  listeners.forEach((fn) => fn(item));

  const userOutsideApp = !isAppActive || (typeof document !== 'undefined' && document.visibilityState !== 'visible');
  if (notifPrefs.outsideAppEnabled && (userOutsideApp || input.systemAlso)) {
    void nativeNotifications.showSystemNotification({
      id: item.id,
      title: item.title,
      message: item.message,
      source: item.source,
    });
  }

  return item;
}

export function initRealtimeNotificationBridge(): () => void {
  if (bridgeInitialized) return () => {};
  bridgeInitialized = true;

  void refreshNotificationStatus();

  const onVisibilityOrFocus = () => {
    isAppActive = typeof document !== 'undefined' ? document.visibilityState === 'visible' : true;
    if (isAppActive) {
      void refreshNotificationStatus();
    }
  };
  const onBlur = () => {
    isAppActive = false;
  };

  window.addEventListener('focus', onVisibilityOrFocus);
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibilityOrFocus);

  let cleanupNative: (() => void) | null = null;
  let active = true;
  void nativeNotifications
    .subscribeSystemEvents({
      onDelivered: (rec) => {
        if (!active) return;
        appendBackgroundRecords([rec]);
        void refreshNotificationStatus();
      },
    })
    .then((fn) => {
      if (!active) {
        fn();
      } else {
        cleanupNative = fn;
      }
    });

  return () => {
    active = false;
    bridgeInitialized = false;
    window.removeEventListener('focus', onVisibilityOrFocus);
    window.removeEventListener('blur', onBlur);
    document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    cleanupNative?.();
    cleanupNative = null;
  };
}
