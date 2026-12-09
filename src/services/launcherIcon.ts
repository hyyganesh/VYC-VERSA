import { Capacitor, registerPlugin } from '@capacitor/core';

export type LauncherIconMode = 'dark' | 'light';

export interface LauncherIconStatus {
  supported: boolean;
  changed?: boolean;
  mode: LauncherIconMode;
}

interface VycIconPluginInterface {
  getLauncherIconMode(): Promise<LauncherIconStatus>;
  setLauncherIconMode(options: { mode: LauncherIconMode }): Promise<LauncherIconStatus>;
}

const VycIcon = registerPlugin<VycIconPluginInterface>('VycIcon');

export async function getLauncherIconStatus(): Promise<LauncherIconStatus> {
  if (!Capacitor.isNativePlatform()) {
    return { supported: false, mode: 'dark' };
  }
  try {
    return await VycIcon.getLauncherIconMode();
  } catch {
    return { supported: false, mode: 'dark' };
  }
}

export async function syncLauncherIconTheme(
  mode: LauncherIconMode
): Promise<LauncherIconStatus> {
  if (!Capacitor.isNativePlatform()) {
    return { supported: false, changed: false, mode };
  }
  try {
    return await VycIcon.setLauncherIconMode({ mode });
  } catch {
    return { supported: false, changed: false, mode: 'dark' };
  }
}
