import { Capacitor, PluginListenerHandle, registerPlugin } from '@capacitor/core';

export type NotificationChannelType = 'timers' | 'conversions' | 'downloads' | 'general';

export interface NotificationSystemStatus {
  isNative: boolean;
  granted: boolean;
  sdkInt?: number;
  scheduledCount: number;
  batteryOptimizationIgnored?: boolean;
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

export interface DeviceInfoPayload {
  manufacturer?: string;
  model?: string;
  osVersion?: string;
  sdkInt?: number;
}

export interface NativeTimerRecord {
  id: string;
  title: string;
  toolId?: string;
  status: 'running' | 'paused' | 'stopped' | 'completed';
  endTimestamp?: number;
  remainingMs?: number;
}

interface VycNotificationsPluginInterface {
  getStatus(): Promise<NotificationSystemStatus>;
  requestPermission(): Promise<{ granted: boolean }>;
  openAppNotificationSettings(): Promise<void>;
  openBatteryOptimizationSettings(): Promise<void>;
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
  getDeviceInfo(): Promise<DeviceInfoPayload>;
  startBackgroundTimer(options: {
    id: string;
    title: string;
    toolId: string;
    remainingMs: number;
  }): Promise<void>;
  pauseBackgroundTimer(options: { id: string; remainingMs: number }): Promise<void>;
  stopBackgroundTimer(options: { id: string }): Promise<void>;
  getActiveTimers(): Promise<{ timers: NativeTimerRecord[] }>;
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
      };
    }
    try {
      return await VycNotifications.getStatus();
    } catch {
      return { isNative: true, granted: false, scheduledCount: 0 };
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
    onTimerChanged?: () => void;
  }): Promise<() => void> {
    if (!isNativeAndroid()) return () => {};
    const handles: PluginListenerHandle[] = [];
    try {
      handles.push(await VycNotifications.addListener('systemNotificationDelivered', handlers.onDelivered));
      if (handlers.onTapped) {
        handles.push(await VycNotifications.addListener('notificationTapped', handlers.onTapped));
      }
      if (handlers.onTimerChanged) {
        handles.push(await VycNotifications.addListener('timerStateChanged', handlers.onTimerChanged));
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

  async getDeviceInfo(): Promise<DeviceInfoPayload> {
    if (!isNativeAndroid()) {
      const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
      return {
        manufacturer: 'Web',
        model: ua.slice(0, 60) || 'Browser',
        osVersion: typeof navigator !== 'undefined' ? navigator.platform || 'Web' : 'Web',
      };
    }
    try {
      return await VycNotifications.getDeviceInfo();
    } catch {
      return {};
    }
  },

  async startBackgroundTimer(options: {
    id: string;
    title: string;
    toolId: string;
    remainingMs: number;
  }): Promise<void> {
    if (!isNativeAndroid()) return;
    try {
      await VycNotifications.startBackgroundTimer(options);
    } catch {
      // Ignore
    }
  },

  async pauseBackgroundTimer(id: string, remainingMs: number): Promise<void> {
    if (!isNativeAndroid()) return;
    try {
      await VycNotifications.pauseBackgroundTimer({ id, remainingMs });
    } catch {
      // Ignore
    }
  },

  async stopBackgroundTimer(id: string): Promise<void> {
    if (!isNativeAndroid()) return;
    try {
      await VycNotifications.stopBackgroundTimer({ id });
    } catch {
      // Ignore
    }
  },

  async getActiveTimers(): Promise<NativeTimerRecord[]> {
    if (!isNativeAndroid()) return [];
    try {
      const res = await VycNotifications.getActiveTimers();
      return Array.isArray(res.timers) ? res.timers : [];
    } catch {
      return [];
    }
  },
};
