import { Capacitor, PluginListenerHandle, registerPlugin } from '@capacitor/core';

export interface NotificationSystemStatus {
  isNative: boolean;
  granted: boolean;
  sdkInt?: number;
  scheduledCount: number;
}

export interface DeliveredBackgroundNotification {
  id: string;
  title: string;
  message: string;
  source: string;
  timestamp: number;
}

interface VycNotificationsPluginInterface {
  getStatus(): Promise<NotificationSystemStatus>;
  requestPermission(): Promise<{ granted: boolean }>;
  openAppNotificationSettings(): Promise<void>;
  showNotification(options: {
    id: string;
    title: string;
    message?: string;
    source?: string;
  }): Promise<{ shown: boolean }>;
  scheduleNotification(options: {
    id: string;
    title: string;
    message?: string;
    source?: string;
    triggerAtMs: number;
    repeatDaily?: boolean;
  }): Promise<{ scheduled: boolean }>;
  cancelScheduledNotification(options: { id: string }): Promise<void>;
  dismissSystemNotification(options: { id: string }): Promise<void>;
  clearAllSystemNotifications(): Promise<void>;
  consumeDeliveredBackgroundNotifications(): Promise<{
    items: DeliveredBackgroundNotification[];
  }>;
  addListener(
    eventName: 'systemNotificationDelivered',
    listenerFunc: (item: DeliveredBackgroundNotification) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'openNotificationCenter',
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
      // Ignore if unable to launch settings
    }
  },

  async showSystemNotification(options: {
    id: string;
    title: string;
    message?: string;
    source?: string;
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
            tag: options.id,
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
    onOpenCenter?: () => void;
  }): Promise<() => void> {
    if (!isNativeAndroid()) return () => {};
    const handles: PluginListenerHandle[] = [];
    try {
      handles.push(await VycNotifications.addListener('systemNotificationDelivered', handlers.onDelivered));
      if (handlers.onOpenCenter) {
        handles.push(await VycNotifications.addListener('openNotificationCenter', handlers.onOpenCenter));
      }
    } catch {
      // Ignore listener failure
    }
    return () => {
      handles.forEach((h) => {
        void h.remove();
      });
    };
  },
};
