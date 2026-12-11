import { Capacitor, registerPlugin } from '@capacitor/core';

interface VycSecureStoragePluginInterface {
  set(options: { key: string; value: string }): Promise<{ ok: boolean }>;
  get(options: { key: string }): Promise<{ value: string | null }>;
  remove(options: { key: string }): Promise<{ ok: boolean }>;
  clear(): Promise<{ ok: boolean }>;
  keys(): Promise<{ keys: string[] }>;
  isHardwareBacked(): Promise<{ supported: boolean }>;
}

const VycSecureStorage = registerPlugin<VycSecureStoragePluginInterface>('VycSecureStorage');

const WEB_FALLBACK_PREFIX = 'vyc_sec_web_';
const memoryFallback = new Map<string, string>();

export const secureStorage = {
  async setItem(key: string, value: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      await VycSecureStorage.set({ key, value });
      return;
    }
    memoryFallback.set(key, value);
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(`${WEB_FALLBACK_PREFIX}${key}`, value);
      }
    } catch {
      // ignore quota/private mode errors
    }
  },

  async getItem(key: string): Promise<string | null> {
    if (Capacitor.isNativePlatform()) {
      const res = await VycSecureStorage.get({ key });
      return res.value ?? null;
    }
    if (memoryFallback.has(key)) {
      return memoryFallback.get(key) ?? null;
    }
    try {
      if (typeof sessionStorage !== 'undefined') {
        return sessionStorage.getItem(`${WEB_FALLBACK_PREFIX}${key}`);
      }
    } catch {
      // ignore
    }
    return null;
  },

  async removeItem(key: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      await VycSecureStorage.remove({ key });
      return;
    }
    memoryFallback.delete(key);
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(`${WEB_FALLBACK_PREFIX}${key}`);
      }
    } catch {
      // ignore
    }
  },

  async clear(): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      await VycSecureStorage.clear();
      return;
    }
    memoryFallback.clear();
    try {
      if (typeof sessionStorage !== 'undefined') {
        for (let i = sessionStorage.length - 1; i >= 0; i--) {
          const k = sessionStorage.key(i);
          if (k && k.startsWith(WEB_FALLBACK_PREFIX)) {
            sessionStorage.removeItem(k);
          }
        }
      }
    } catch {
      // ignore
    }
  },

  async isHardwareBacked(): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) return false;
    try {
      const res = await VycSecureStorage.isHardwareBacked();
      return Boolean(res.supported);
    } catch {
      return false;
    }
  },
};
