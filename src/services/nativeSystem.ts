import { Capacitor, registerPlugin, PluginListenerHandle } from '@capacitor/core';

export interface NativePermissionStatus {
  isNative: boolean;
  notificationAccess: boolean;
  listenerConnected: boolean;
  usageAccess: boolean;
  bluetoothPermission: boolean;
  locationPermission: boolean;
}

export interface NativeNotificationRecord {
  key: string;
  packageName: string;
  appName: string;
  appIcon: string;
  title: string;
  message: string;
  timestamp: number;
  ongoing?: boolean;
}

export interface BatteryTelemetry {
  supported: boolean;
  level?: number;
  charging?: boolean;
  source?: string;
  temperatureC?: number;
}

export interface StorageTelemetry {
  supported: boolean;
  totalBytes?: number;
  availableBytes?: number;
  usedBytes?: number;
}

export interface RamTelemetry {
  supported: boolean;
  totalBytes?: number;
  availableBytes?: number;
  usedBytes?: number;
  lowMemory?: boolean;
  approxBrowserMemory?: boolean;
}

export interface WifiTelemetry {
  supported: boolean;
  enabled?: boolean;
  connected?: boolean;
  ssid?: string;
  linkSpeedMbps?: number;
  rssi?: number;
  frequencyMhz?: number;
  connectionType?: string;
}

export interface BluetoothTelemetry {
  supported: boolean;
  permissionGranted?: boolean;
  enabled?: boolean;
  name?: string;
  pairedCount?: number;
}

export interface MediaTelemetry {
  supported: boolean;
  permissionGranted?: boolean;
  active: boolean;
  playing?: boolean;
  title?: string;
  artist?: string;
  album?: string;
  packageName?: string;
}

export interface ScreenTimeAppEntry {
  name: string;
  ms: number;
}

export interface ScreenTimeTelemetry {
  supported: boolean;
  permissionGranted?: boolean;
  totalMsToday?: number;
  topApps?: ScreenTimeAppEntry[];
}

export interface SystemTelemetry {
  battery: BatteryTelemetry;
  storage: StorageTelemetry;
  ram: RamTelemetry;
  wifi: WifiTelemetry;
  bluetooth: BluetoothTelemetry;
  media: MediaTelemetry;
  screenTime: ScreenTimeTelemetry;
  notificationAccess: boolean;
  usageAccess: boolean;
  isNative: boolean;
}

interface VycSystemPluginInterface {
  getPermissionsStatus(): Promise<NativePermissionStatus>;
  openNotificationAccessSettings(): Promise<void>;
  openUsageAccessSettings(): Promise<void>;
  openBluetoothSettings(): Promise<void>;
  requestBluetoothPermission(): Promise<{ granted: boolean }>;
  requestLocationPermission(): Promise<{ granted: boolean }>;
  getActiveNotifications(): Promise<{
    granted: boolean;
    connected: boolean;
    notifications: NativeNotificationRecord[];
  }>;
  dismissNotification(options: { key: string }): Promise<{ dismissed: boolean }>;
  clearAllNotifications(): Promise<void>;
  getSystemTelemetry(): Promise<Omit<SystemTelemetry, 'isNative'>>;
  mediaControl(options: { action: 'playPause' | 'next' | 'previous' }): Promise<void>;
  addListener(
    eventName: 'notificationPosted',
    listenerFunc: (notification: NativeNotificationRecord) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'notificationRemoved',
    listenerFunc: (data: { key: string }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'notificationListenerChanged',
    listenerFunc: (data: { connected: boolean }) => void
  ): Promise<PluginListenerHandle>;
}

const VycSystem = registerPlugin<VycSystemPluginInterface>('VycSystem');

export const isNativeAndroid = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

async function getWebFallbackTelemetry(): Promise<SystemTelemetry> {
  let battery: BatteryTelemetry = { supported: false };
  try {
    const navAny = navigator as Navigator & {
      getBattery?: () => Promise<{ level: number; charging: boolean }>;
    };
    if (typeof navAny.getBattery === 'function') {
      const b = await navAny.getBattery();
      battery = {
        supported: true,
        level: Math.round(b.level * 100),
        charging: b.charging,
        source: b.charging ? 'AC / USB' : 'Battery',
      };
    }
  } catch {
    battery = { supported: false };
  }

  let storage: StorageTelemetry = { supported: false };
  try {
    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      if (typeof est.quota === 'number' && est.quota > 0) {
        const used = est.usage ?? 0;
        storage = {
          supported: true,
          totalBytes: est.quota,
          usedBytes: used,
          availableBytes: Math.max(0, est.quota - used),
        };
      }
    }
  } catch {
    storage = { supported: false };
  }

  const navMem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const ram: RamTelemetry =
    typeof navMem === 'number' && navMem > 0
      ? {
          supported: true,
          totalBytes: navMem * 1024 * 1024 * 1024,
          approxBrowserMemory: true,
        }
      : { supported: false };

  const conn = (
    navigator as Navigator & {
      connection?: { effectiveType?: string; downlink?: number; type?: string };
    }
  ).connection;

  const wifi: WifiTelemetry = {
    supported: true,
    enabled: navigator.onLine,
    connected: navigator.onLine,
    connectionType: conn?.type || conn?.effectiveType || (navigator.onLine ? 'Online' : 'Offline'),
    linkSpeedMbps: typeof conn?.downlink === 'number' ? Math.round(conn.downlink) : undefined,
  };

  return {
    battery,
    storage,
    ram,
    wifi,
    bluetooth: { supported: false },
    media: { supported: false, active: false },
    screenTime: { supported: false },
    notificationAccess: false,
    usageAccess: false,
    isNative: false,
  };
}

export const nativeSystem = {
  isNativeAndroid,

  async getPermissionsStatus(): Promise<NativePermissionStatus> {
    if (!isNativeAndroid()) {
      return {
        isNative: false,
        notificationAccess: false,
        listenerConnected: false,
        usageAccess: false,
        bluetoothPermission: false,
        locationPermission: false,
      };
    }
    try {
      return await VycSystem.getPermissionsStatus();
    } catch {
      return {
        isNative: true,
        notificationAccess: false,
        listenerConnected: false,
        usageAccess: false,
        bluetoothPermission: false,
        locationPermission: false,
      };
    }
  },

  async openNotificationAccessSettings(): Promise<void> {
    if (!isNativeAndroid()) return;
    await VycSystem.openNotificationAccessSettings();
  },

  async openUsageAccessSettings(): Promise<void> {
    if (!isNativeAndroid()) return;
    await VycSystem.openUsageAccessSettings();
  },

  async openBluetoothSettings(): Promise<void> {
    if (!isNativeAndroid()) return;
    await VycSystem.openBluetoothSettings();
  },

  async requestBluetoothPermission(): Promise<boolean> {
    if (!isNativeAndroid()) return false;
    try {
      const res = await VycSystem.requestBluetoothPermission();
      return Boolean(res.granted);
    } catch {
      return false;
    }
  },

  async requestLocationPermission(): Promise<boolean> {
    if (!isNativeAndroid()) return false;
    try {
      const res = await VycSystem.requestLocationPermission();
      return Boolean(res.granted);
    } catch {
      return false;
    }
  },

  async getActiveNotifications() {
    if (!isNativeAndroid()) {
      return { granted: false, connected: false, notifications: [] as NativeNotificationRecord[] };
    }
    try {
      return await VycSystem.getActiveNotifications();
    } catch {
      return { granted: false, connected: false, notifications: [] as NativeNotificationRecord[] };
    }
  },

  async dismissNotification(key: string): Promise<boolean> {
    if (!isNativeAndroid()) return false;
    try {
      const res = await VycSystem.dismissNotification({ key });
      return Boolean(res.dismissed);
    } catch {
      return false;
    }
  },

  async clearAllNotifications(): Promise<void> {
    if (!isNativeAndroid()) return;
    try {
      await VycSystem.clearAllNotifications();
    } catch {
      // Ignore if listener is not active
    }
  },

  async getSystemTelemetry(): Promise<SystemTelemetry> {
    if (!isNativeAndroid()) {
      return getWebFallbackTelemetry();
    }
    try {
      const res = await VycSystem.getSystemTelemetry();
      return { ...res, isNative: true };
    } catch {
      return getWebFallbackTelemetry();
    }
  },

  async mediaControl(action: 'playPause' | 'next' | 'previous'): Promise<boolean> {
    if (!isNativeAndroid()) return false;
    try {
      await VycSystem.mediaControl({ action });
      return true;
    } catch {
      return false;
    }
  },

  async subscribeNotificationEvents(handlers: {
    onPosted: (n: NativeNotificationRecord) => void;
    onRemoved: (key: string) => void;
    onListenerChanged?: (connected: boolean) => void;
  }): Promise<() => void> {
    if (!isNativeAndroid()) return () => {};
    const handles: PluginListenerHandle[] = [];
    try {
      handles.push(await VycSystem.addListener('notificationPosted', handlers.onPosted));
      handles.push(await VycSystem.addListener('notificationRemoved', (d) => handlers.onRemoved(d.key)));
      if (handlers.onListenerChanged) {
        handles.push(
          await VycSystem.addListener('notificationListenerChanged', (d) =>
            handlers.onListenerChanged?.(d.connected)
          )
        );
      }
    } catch {
      // Listener registration failed
    }
    return () => {
      handles.forEach((h) => {
        void h.remove();
      });
    };
  },
};
