import { Capacitor, PluginListenerHandle, registerPlugin } from '@capacitor/core';

export type NotificationChannelType = 'timers' | 'conversions' | 'downloads' | 'general';

export interface NotificationSystemStatus {
  isNative: boolean;
  granted: boolean;
  sdkInt?: number;
  scheduledCount: number;
  batteryOptimizationIgnored?: boolean;
  overlayPermission?: boolean;
  overlayEnabled?: boolean;
}

export interface DeviceInfoPayload {
  manufacturer: string;
  model: string;
  osVersion: string;
  sdkInt?: number;
}

export interface LiveIslandCapabilities {
  platform: 'android' | 'ios' | 'web';
  manufacturer: string;
  brand?: string;
  model?: string;
  osVersion?: string;
  sdkInt?: number;
  isVivo?: boolean;
  supportsOriginIsland?: boolean;
  supportsLiveUpdates: boolean;
  supportsFloatingOverlay: boolean;
  supportsIosLiveActivities?: boolean;
  overlayGranted: boolean;
  overlayEnabled: boolean;
  notificationsGranted: boolean;
  activeMode:
    | 'vivo-origin-island'
    | 'android-live-updates'
    | 'external-floating-island'
    | 'ongoing-chronometer-notification'
    | 'ios-live-activities'
    | 'web-notification';
}

export interface NativeTimerRecord {
  id: string;
  title: string;
  type: string;
  toolId: string;
  startTimestamp: number;
  endTimestamp: number;
  durationMs: number;
  remainingMs: number;
  status: 'running' | 'paused' | 'completed' | 'stopped';
  completedAt?: number;
}

export interface DeliveredBackgroundNotification {
  id: string;
  title: string;
  message: string;
  source: string;
  channelType?: NotificationChannelType;
  toolId?: string;
  timestamp: number;
}

export interface NotificationTapPayload {
  action?: 'open_tool' | 'open_download' | 'open_notifications';
  toolId?: string;
  fileUri?: string;
  fileMime?: string;
  fileName?: string;
}

interface VycNotificationsPluginInterface {
  getStatus(): Promise<NotificationSystemStatus>;
  getDeviceInfo(): Promise<DeviceInfoPayload>;
  getCapabilities(): Promise<LiveIslandCapabilities>;
  requestPermission(): Promise<{ granted: boolean }>;
  openAppNotificationSettings(): Promise<void>;
  openBatteryOptimizationSettings(): Promise<void>;
  hasOverlayPermission(): Promise<{ granted: boolean }>;
  requestOverlayPermission(): Promise<{ granted: boolean; opened?: boolean }>;
  setOverlayEnabled(options: { enabled: boolean }): Promise<{ enabled: boolean; overlayPermission: boolean }>;
  syncTimerActivity(options: {
    id: string;
    title: string;
    type: string;
    toolId: string;
    startTimestamp: number;
    endTimestamp: number;
    durationMs: number;
    remainingMs: number;
    status: string;
  }): Promise<void>;
  getNativeTimers(): Promise<{ timers: NativeTimerRecord[] }>;
  showNotification(options: {
    id: string;
    title: string;
    message?: string;
    source?: string;
    channel?: NotificationChannelType;
    toolId?: string;
    fileUri?: string;
    fileMime?: string;
    fileName?: string;
    dedupKey?: string;
  }): Promise<{ shown: boolean }>;
  scheduleNotification(options: {
    id: string;
    title: string;
    message?: string;
    source?: string;
    channel?: NotificationChannelType;
    toolId?: string;
    triggerAtMs: number;
    repeatDaily?: boolean;
  }): Promise<{ scheduled: boolean }>;
  cancelScheduledNotification(options: { id: string }): Promise<void>;
  dismissSystemNotification(options: { id: string }): Promise<void>;
  clearAllSystemNotifications(): Promise<void>;
  startForegroundTask(options: { title: string; message: string; progress?: number }): Promise<void>;
  stopForegroundTask(): Promise<void>;
  openDownloadedFile(options: { fileUri?: string; fileMime?: string }): Promise<void>;
  consumePendingTapAction(): Promise<NotificationTapPayload>;
  consumeDeliveredBackgroundNotifications(): Promise<{
    items: DeliveredBackgroundNotification[];
  }>;
  addListener(
    eventName: 'systemNotificationDelivered',
    listenerFunc: (item: DeliveredBackgroundNotification) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'notificationTapped',
    listenerFunc: (payload: NotificationTapPayload) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'timerStateChanged',
    listenerFunc: () => void
  ): Promise<PluginListenerHandle>;
}

const VycNotifications = registerPlugin<VycNotificationsPluginInterface>('VycNotifications');

export const isNativeAndroid = () =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const nativeNotifications = {
  isNativeAndroid,

  async getStatus(): Promise<NotificationSystemStatus> {
    if (!isNativeAndroid()) {
      const supported = typeof window !== 'undefined' && 'Notification' in window;
      const granted = supported && window.Notification.permission === 'granted';
      return {
        isNative: false,
        granted,
        scheduledCount: 0,
        batteryOptimizationIgnored: true,
        overlayPermission: false,
        overlayEnabled: false,
      };
    }
    try {
      return await VycNotifications.getStatus();
    } catch {
      return { isNative: true, granted: false, scheduledCount: 0 };
    }
  },

  async getDeviceInfo(): Promise<DeviceInfoPayload> {
    if (!isNativeAndroid()) {
      const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'Web Browser';
      return {
        manufacturer: Capacitor.getPlatform() === 'ios' ? 'Apple' : 'Web',
        model: ua.slice(0, 96),
        osVersion: typeof navigator !== 'undefined' ? navigator.platform || 'Web' : 'Web',
      };
    }
    try {
      return await VycNotifications.getDeviceInfo();
    } catch {
      return { manufacturer: 'Android', model: 'Unknown', osVersion: 'Android' };
    }
  },

  async getCapabilities(): Promise<LiveIslandCapabilities> {
    const platform = Capacitor.getPlatform();
    if (platform === 'ios') {
      return {
        platform: 'ios',
        manufacturer: 'Apple',
        supportsLiveUpdates: false,
        supportsFloatingOverlay: false,
        supportsIosLiveActivities: true,
        overlayGranted: false,
        overlayEnabled: false,
        notificationsGranted: false,
        activeMode: 'ios-live-activities',
      };
    }
    if (!isNativeAndroid()) {
      const granted =
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted';
      return {
        platform: 'web',
        manufacturer: 'Web',
        supportsLiveUpdates: false,
        supportsFloatingOverlay: false,
        overlayGranted: false,
        overlayEnabled: false,
        notificationsGranted: granted,
        activeMode: 'web-notification',
      };
    }
    try {
      return await VycNotifications.getCapabilities();
    } catch {
      return {
        platform: 'android',
        manufacturer: 'Android',
        supportsLiveUpdates: false,
        supportsFloatingOverlay: true,
        overlayGranted: false,
        overlayEnabled: false,
        notificationsGranted: false,
        activeMode: 'ongoing-chronometer-notification',
      };
    }
  },

  async requestPermission(): Promise<boolean> {
    if (!isNativeAndroid()) {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        if (window.Notification.permission === 'granted') return true;
        if (window.Notification.permission === 'denied') return false;
        const res = await window.Notification.requestPermission();
        return res === 'granted';
      }
      return false;
    }
    try {
      const res = await VycNotifications.requestPermission();
      return Boolean(res.granted);
    } catch {
      return false;
    }
  },

  async openAppNotificationSettings(): Promise<void> {
    if (!isNativeAndroid()) return;
    try {
      await VycNotifications.openAppNotificationSettings();
    } catch {
      // Ignore
    }
  },

  async openBatteryOptimizationSettings(): Promise<void> {
    if (!isNativeAndroid()) return;
    try {
      await VycNotifications.openBatteryOptimizationSettings();
    } catch {
      // Ignore
    }
  },

  async hasOverlayPermission(): Promise<boolean> {
    if (!isNativeAndroid()) return false;
    try {
      const res = await VycNotifications.hasOverlayPermission();
      return Boolean(res.granted);
    } catch {
      return false;
    }
  },

  async requestOverlayPermission(): Promise<{ granted: boolean; opened?: boolean }> {
    if (!isNativeAndroid()) return { granted: false };
    try {
      return await VycNotifications.requestOverlayPermission();
    } catch {
      return { granted: false };
    }
  },

  async setOverlayEnabled(enabled: boolean): Promise<{ enabled: boolean; overlayPermission: boolean }> {
    if (!isNativeAndroid()) return { enabled: false, overlayPermission: false };
    try {
      return await VycNotifications.setOverlayEnabled({ enabled });
    } catch {
      return { enabled: false, overlayPermission: false };
    }
  },

  async syncTimerActivity(record: NativeTimerRecord): Promise<void> {
    if (!isNativeAndroid()) return;
    try {
      await VycNotifications.syncTimerActivity({
        id: record.id,
        title: record.title,
        type: record.type,
        toolId: record.toolId,
        startTimestamp: record.startTimestamp,
        endTimestamp: record.endTimestamp,
        durationMs: record.durationMs,
        remainingMs: record.remainingMs,
        status: record.status,
      });
    } catch {
      // Ignore
    }
  },

  async getNativeTimers(): Promise<NativeTimerRecord[]> {
    if (!isNativeAndroid()) return [];
    try {
      const res = await VycNotifications.getNativeTimers();
      return Array.isArray(res.timers) ? res.timers : [];
    } catch {
      return [];
    }
  },

  async showSystemNotification(options: {
    id: string;
    title: string;
    message?: string;
    source?: string;
    channel?: NotificationChannelType;
    toolId?: string;
    fileUri?: string;
    fileMime?: string;
    fileName?: string;
    dedupKey?: string;
  }): Promise<boolean> {
    if (!isNativeAndroid()) {
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification(options.title, {
            body: options.message || options.source || 'Vyc Versa',
            tag: options.dedupKey || options.id,
          });
          return true;
        } catch {
          return false;
        }
      }
      return false;
    }
    try {
      const res = await VycNotifications.showNotification(options);
      return Boolean(res.shown);
    } catch {
      return false;
    }
  },

  async scheduleNotification(options: {
    id: string;
    title: string;
    message?: string;
    source?: string;
    channel?: NotificationChannelType;
    toolId?: string;
    triggerAtMs: number;
    repeatDaily?: boolean;
  }): Promise<boolean> {
    if (!isNativeAndroid()) return false;
    try {
      const res = await VycNotifications.scheduleNotification(options);
      return Boolean(res.scheduled);
    } catch {
      return false;
    }
  },

  async cancelScheduledNotification(id: string): Promise<void> {
    if (!isNativeAndroid()) return;
    try {
      await VycNotifications.cancelScheduledNotification({ id });
    } catch {
      // Ignore
    }
  },

  async dismissSystemNotification(id: string): Promise<void> {
    if (!isNativeAndroid()) return;
    try {
      await VycNotifications.dismissSystemNotification({ id });
    } catch {
      // Ignore
    }
  },

  async clearAllSystemNotifications(): Promise<void> {
    if (!isNativeAndroid()) return;
    try {
      await VycNotifications.clearAllSystemNotifications();
    } catch {
      // Ignore
    }
  },

  async startForegroundTask(title: string, message: string, progress = -1): Promise<void> {
    if (!isNativeAndroid()) return;
    try {
      await VycNotifications.startForegroundTask({ title, message, progress });
    } catch {
      // Ignore
    }
  },

  async stopForegroundTask(): Promise<void> {
    if (!isNativeAndroid()) return;
    try {
      await VycNotifications.stopForegroundTask();
    } catch {
      // Ignore
    }
  },

  async openDownloadedFile(fileUri?: string, fileMime?: string): Promise<void> {
    if (!isNativeAndroid()) return;
    try {
      await VycNotifications.openDownloadedFile({ fileUri, fileMime });
    } catch {
      // Ignore
    }
  },

  async consumePendingTapAction(): Promise<NotificationTapPayload | null> {
    if (!isNativeAndroid()) return null;
    try {
      const res = await VycNotifications.consumePendingTapAction();
      return res && res.action ? res : null;
    } catch {
      return null;
    }
  },

  async consumeDeliveredBackgroundNotifications(): Promise<DeliveredBackgroundNotification[]> {
    if (!isNativeAndroid()) return [];
    try {
      const res = await VycNotifications.consumeDeliveredBackgroundNotifications();
      return Array.isArray(res.items) ? res.items : [];
    } catch {
      return [];
    }
  },

  async subscribeSystemEvents(handlers: {
    onDelivered: (item: DeliveredBackgroundNotification) => void;
    onTapped?: (payload: NotificationTapPayload) => void;
    onTimerStateChanged?: () => void;
  }): Promise<() => void> {
    if (!isNativeAndroid()) return () => {};
    const handles: PluginListenerHandle[] = [];
    try {
      handles.push(await VycNotifications.addListener('systemNotificationDelivered', handlers.onDelivered));
      if (handlers.onTapped) {
        handles.push(await VycNotifications.addListener('notificationTapped', handlers.onTapped));
      }
      if (handlers.onTimerStateChanged) {
        handles.push(await VycNotifications.addListener('timerStateChanged', handlers.onTimerStateChanged));
      }
    } catch {
      // Ignore
    }
    return () => {
      handles.forEach((h) => {
        void h.remove();
      });
    };
  },
};
