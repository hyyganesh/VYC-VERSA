import {
  nativeSystem,
  NativeNotificationRecord,
  NativePermissionStatus,
} from './nativeSystem';

export type NotificationType = 'success' | 'error' | 'info';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message?: string;
  duration?: number;
  createdAt: number;
  source?: string;
  origin?: 'app' | 'android';
  nativeKey?: string;
  packageName?: string;
  appName?: string;
  appIcon?: string;
  ongoing?: boolean;
}

export interface NotificationBridgeStatus {
  isNative: boolean;
  notificationAccess: boolean;
  listenerConnected: boolean;
}

type Listener = (item: AppNotification) => void;
type FeedListener = (items: AppNotification[]) => void;
type StatusListener = (status: NotificationBridgeStatus) => void;

const DISMISSED_KEYS_STORAGE = 'vyc_versa_dismissed_notif_keys';
const MAX_FEED_ITEMS = 60;

const listeners = new Set<Listener>();
const feedListeners = new Set<FeedListener>();
const statusListeners = new Set<StatusListener>();

let recentFeed: AppNotification[] = [];
let bridgeInitialized = false;
let bridgeCleanup: (() => void) | null = null;
let bridgeStatus: NotificationBridgeStatus = {
  isNative: nativeSystem.isNativeAndroid(),
  notificationAccess: false,
  listenerConnected: false,
};

function loadDismissedKeys(): Set<string> {
  try {
    const raw = window.localStorage.getItem(DISMISSED_KEYS_STORAGE);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function saveDismissedKeys(keys: Set<string>): void {
  try {
    const trimmed = Array.from(keys).slice(-200);
    window.localStorage.setItem(DISMISSED_KEYS_STORAGE, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

const dismissedNativeKeys = typeof window !== 'undefined' ? loadDismissedKeys() : new Set<string>();

function emitFeed(): void {
  const snapshot = [...recentFeed];
  feedListeners.forEach((fn) => fn(snapshot));
}

function emitStatus(): void {
  const snapshot = { ...bridgeStatus };
  statusListeners.forEach((fn) => fn(snapshot));
}

function nativeToAppNotification(rec: NativeNotificationRecord): AppNotification {
  return {
    id: `native:${rec.key}`,
    type: 'info',
    title: rec.title || rec.appName,
    message: rec.message || undefined,
    duration: 4600,
    createdAt: rec.timestamp || Date.now(),
    source: rec.appName,
    origin: 'android',
    nativeKey: rec.key,
    packageName: rec.packageName,
    appName: rec.appName,
    appIcon: rec.appIcon || undefined,
    ongoing: rec.ongoing,
  };
}

export function getNotificationFeed(): AppNotification[] {
  return [...recentFeed];
}

export function getNotificationBridgeStatus(): NotificationBridgeStatus {
  return { ...bridgeStatus };
}

export function dismissNotificationItem(id: string): void {
  const target = recentFeed.find((item) => item.id === id);
  if (target?.nativeKey) {
    dismissedNativeKeys.add(target.nativeKey);
    saveDismissedKeys(dismissedNativeKeys);
    void nativeSystem.dismissNotification(target.nativeKey);
  }
  recentFeed = recentFeed.filter((item) => item.id !== id);
  emitFeed();
}

export function clearNotificationFeed(): void {
  recentFeed.forEach((item) => {
    if (item.nativeKey) {
      dismissedNativeKeys.add(item.nativeKey);
    }
  });
  saveDismissedKeys(dismissedNativeKeys);
  void nativeSystem.clearAllNotifications();
  recentFeed = [];
  emitFeed();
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
  listener({ ...bridgeStatus });
  return () => {
    statusListeners.delete(listener);
  };
}

export function notify(input: Omit<AppNotification, 'id' | 'createdAt'>): AppNotification {
  const item: AppNotification = {
    origin: 'app',
    appName: input.source || 'Vyc Versa',
    ...input,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    duration: input.duration ?? (input.type === 'error' ? 5200 : 3800),
    createdAt: Date.now(),
  };
  recentFeed = [item, ...recentFeed].slice(0, MAX_FEED_ITEMS);
  emitFeed();
  listeners.forEach((fn) => fn(item));
  return item;
}

export async function refreshSystemNotifications(): Promise<void> {
  if (!nativeSystem.isNativeAndroid()) {
    bridgeStatus = {
      isNative: false,
      notificationAccess: false,
      listenerConnected: false,
    };
    emitStatus();
    return;
  }

  const perms: NativePermissionStatus = await nativeSystem.getPermissionsStatus();
  bridgeStatus = {
    isNative: true,
    notificationAccess: perms.notificationAccess,
    listenerConnected: perms.listenerConnected,
  };
  emitStatus();

  if (!perms.notificationAccess) return;

  const active = await nativeSystem.getActiveNotifications();
  bridgeStatus = {
    isNative: true,
    notificationAccess: active.granted,
    listenerConnected: active.connected,
  };
  emitStatus();

  const incoming = (active.notifications || [])
    .filter((rec) => !dismissedNativeKeys.has(rec.key))
    .map(nativeToAppNotification);

  const appItems = recentFeed.filter((item) => item.origin !== 'android');
  const merged = [...incoming, ...appItems]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, MAX_FEED_ITEMS);

  recentFeed = merged;
  emitFeed();
}

export function initRealtimeNotificationBridge(): () => void {
  if (bridgeInitialized) {
    return () => {};
  }
  bridgeInitialized = true;

  void refreshSystemNotifications();

  let active = true;
  void nativeSystem
    .subscribeNotificationEvents({
      onPosted: (rec) => {
        if (!active) return;
        dismissedNativeKeys.delete(rec.key);
        saveDismissedKeys(dismissedNativeKeys);
        const mapped = nativeToAppNotification(rec);
        const existed = recentFeed.some((x) => x.id === mapped.id);
        recentFeed = [mapped, ...recentFeed.filter((x) => x.id !== mapped.id)]
          .sort((a, b) => b.createdAt - a.createdAt)
          .slice(0, MAX_FEED_ITEMS);
        emitFeed();
        if (!existed) {
          listeners.forEach((fn) => fn(mapped));
        }
      },
      onRemoved: (key) => {
        if (!active) return;
        dismissedNativeKeys.add(key);
        saveDismissedKeys(dismissedNativeKeys);
        const before = recentFeed.length;
        recentFeed = recentFeed.filter((x) => x.nativeKey !== key);
        if (recentFeed.length !== before) {
          emitFeed();
        }
      },
      onListenerChanged: (connected) => {
        if (!active) return;
        bridgeStatus = { ...bridgeStatus, listenerConnected: connected };
        emitStatus();
        if (connected) {
          void refreshSystemNotifications();
        }
      },
    })
    .then((cleanup) => {
      if (!active) {
        cleanup();
      } else {
        bridgeCleanup = cleanup;
      }
    });

  const handleResume = () => {
    void refreshSystemNotifications();
  };
  window.addEventListener('focus', handleResume);
  document.addEventListener('visibilitychange', handleResume);

  return () => {
    active = false;
    bridgeInitialized = false;
    window.removeEventListener('focus', handleResume);
    document.removeEventListener('visibilitychange', handleResume);
    bridgeCleanup?.();
    bridgeCleanup = null;
  };
}
