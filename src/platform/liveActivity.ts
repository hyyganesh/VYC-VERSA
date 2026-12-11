import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  getNativeActiveTimers,
  pauseNativeBackgroundTimer,
  startNativeBackgroundTimer,
  stopNativeBackgroundTimer,
} from '../services/notifications';
import { nativeNotifications } from '../services/nativeNotifications';

export interface LiveActivityCapabilities {
  platform: 'android' | 'ios' | 'web';
  manufacturer: string;
  sdkInt: number;
  supportsOngoingNotification: boolean;
  supportsDynamicIsland: boolean;
  isVivoOriginOsDevice: boolean;
  supportsAndroidLiveUpdates: boolean;
  note: string;
}

export interface LiveActivitySessionInput {
  id: string;
  title: string;
  toolId: string;
  remainingMs: number;
  totalMs?: number;
}

interface VycLiveActivityPluginInterface {
  getCapabilities(): Promise<{
    manufacturer?: string;
    sdkInt?: number;
    isVivoOriginOsDevice?: boolean;
    supportsAndroidLiveUpdates?: boolean;
    supportsDynamicIsland?: boolean;
  }>;
  refreshWidgets(): Promise<{ updated: number }>;
  startLiveActivity?(options: LiveActivitySessionInput): Promise<{ active: boolean }>;
  updateLiveActivity?(options: LiveActivitySessionInput & { status: 'running' | 'paused' }): Promise<{ ok: boolean }>;
  stopLiveActivity?(options: { id: string }): Promise<{ ok: boolean }>;
}

const VycLiveActivity = registerPlugin<VycLiveActivityPluginInterface>('VycLiveActivity');

export const liveActivity = {
  async getCapabilities(): Promise<LiveActivityCapabilities> {
    const platform = Capacitor.getPlatform() as 'android' | 'ios' | 'web';
    if (!Capacitor.isNativePlatform()) {
      return {
        platform: 'web',
        manufacturer: 'Browser',
        sdkInt: 0,
        supportsOngoingNotification: typeof Notification !== 'undefined',
        supportsDynamicIsland: false,
        isVivoOriginOsDevice: false,
        supportsAndroidLiveUpdates: false,
        note: 'Web notifications active; native Live Activities & widgets run on Android/iOS builds.',
      };
    }

    try {
      const caps = await VycLiveActivity.getCapabilities();
      const dev = await nativeNotifications.getDeviceInfo();
      const manufacturer = caps.manufacturer || dev.manufacturer || 'Unknown';
      const sdkInt = Number(caps.sdkInt ?? dev.sdkInt ?? 0);
      const isVivo = Boolean(caps.isVivoOriginOsDevice);
      const isAndroid = platform === 'android';
      return {
        platform,
        manufacturer,
        sdkInt,
        supportsOngoingNotification: isAndroid,
        supportsDynamicIsland: Boolean(caps.supportsDynamicIsland),
        isVivoOriginOsDevice: isVivo,
        supportsAndroidLiveUpdates: Boolean(caps.supportsAndroidLiveUpdates),
        note: isAndroid
          ? isVivo
            ? 'Vivo/OriginOS device detected: using Android foreground chronometer & ongoing notification controls.'
            : 'Using Android foreground chronometer notification with Pause/Resume/Stop controls.'
          : 'Using iOS ActivityKit Live Activities & Dynamic Island.',
      };
    } catch {
      return {
        platform,
        manufacturer: 'Unknown',
        sdkInt: 0,
        supportsOngoingNotification: platform === 'android',
        supportsDynamicIsland: platform === 'ios',
        isVivoOriginOsDevice: false,
        supportsAndroidLiveUpdates: false,
        note: 'Standard native session notifications active.',
      };
    }
  },

  async startSession(session: LiveActivitySessionInput): Promise<void> {
    if (Capacitor.getPlatform() === 'ios' && VycLiveActivity.startLiveActivity) {
      await VycLiveActivity.startLiveActivity(session).catch(() => {});
    } else {
      await startNativeBackgroundTimer({
        id: session.id,
        title: session.title,
        toolId: session.toolId,
        remainingMs: session.remainingMs,
      });
    }
    await this.refreshWidgets();
  },

  async pauseSession(id: string, remainingMs: number): Promise<void> {
    if (Capacitor.getPlatform() === 'ios' && VycLiveActivity.updateLiveActivity) {
      await VycLiveActivity.updateLiveActivity({
        id,
        title: 'Timer Paused',
        toolId: 'countdown-timer',
        remainingMs,
        status: 'paused',
      }).catch(() => {});
    } else {
      await pauseNativeBackgroundTimer(id, remainingMs);
    }
    await this.refreshWidgets();
  },

  async stopSession(id: string): Promise<void> {
    if (Capacitor.getPlatform() === 'ios' && VycLiveActivity.stopLiveActivity) {
      await VycLiveActivity.stopLiveActivity({ id }).catch(() => {});
    } else {
      await stopNativeBackgroundTimer(id);
    }
    await this.refreshWidgets();
  },

  async getActiveSessions() {
    return getNativeActiveTimers();
  },

  async refreshWidgets(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    try {
      await VycLiveActivity.refreshWidgets();
    } catch {
      // Ignore if widgets are unavailable
    }
  },
};
