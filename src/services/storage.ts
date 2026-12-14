import { Capacitor } from '@capacitor/core';
import {
  HabitItem,
  HistoryEntry,
  NoteItem,
  PlannerEvent,
  TodoItem,
  UserPreferences,
  UserProfile,
  VisualExperienceSettings,
} from '../types/tool';

import { isValidColorTheme } from './colorThemes';
import { notify, notifyDownloadCompleted } from './notifications';

const KEYS = {
  FAVORITES: 'vyc_versa_favorites',
  RECENTS: 'vyc_versa_recents',
  HISTORY: 'vyc_versa_history',
  SEARCH_HISTORY: 'vyc_versa_search_history',
  PREFS: 'vyc_versa_prefs',
  THEME: 'vyc_versa_theme',
  FONT: 'vyc_versa_font',
  DOT_MATRIX: 'vyc_versa_dot_matrix',
  DOT_MATRIX_SCALE: 'vyc_versa_dot_matrix_scale',
  TODOS: 'vyc_versa_todos',
  NOTES: 'vyc_versa_notes',
  HABITS: 'vyc_versa_habits',
  EVENTS: 'vyc_versa_events',
  VAULT: 'vyc_versa_privacy_vault',
  CURRENCY_CACHE: 'vyc_versa_currency_cache',
  USER_PROFILE: 'vyc_versa_user_profile',
  COLOR_THEME: 'vyc_versa_color_theme',
  IRON_MAN_MIGRATED: 'vyc_versa_ironman_v2216',
  SPIDER_MAN_MIGRATED: 'vyc_versa_spiderman_v2217',
  CUSTOM_WALLPAPER: 'vyc_versa_custom_wallpaper',
} as const;

export const DEFAULT_VISUAL_EXPERIENCE: VisualExperienceSettings = {
  floatingControlsEnabled: true,
  preset: 'realistic',
  transparency: 68,
  blurIntensity: 20,
  animationsEnabled: true,
};

const DEFAULT_PREFS: UserPreferences = {
  theme: 'dark',
  colorTheme: 'spider-man',
  customWallpaperDim: 38,
  fontFamily: 'modern',
  dotMatrixEnabled: false,
  dotMatrixScale: 105,
  syncLauncherIcon: true,
  autoCheckUpdates: true,
  updateNotificationsEnabled: true,
  haptics: true,
  saveHistory: true,
  compactCards: false,
  visualExperience: DEFAULT_VISUAL_EXPERIENCE,
};

function safeGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSet(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota exceeded or unavailable
  }
}

export const storageService = {
  getFavorites: (): string[] => safeGet<string[]>(KEYS.FAVORITES, ['standard-calculator', 'length-converter', 'qr-code-generator', 'json-formatter', 'stopwatch', 'password-generator']),
  setFavorites: (ids: string[]) => safeSet(KEYS.FAVORITES, ids),

  getRecents: (): string[] => safeGet<string[]>(KEYS.RECENTS, []),
  addRecent: (toolId: string): string[] => {
    const current = storageService.getRecents().filter((id) => id !== toolId);
    const updated = [toolId, ...current].slice(0, 12);
    safeSet(KEYS.RECENTS, updated);
    return updated;
  },

  getHistory: (): HistoryEntry[] => safeGet<HistoryEntry[]>(KEYS.HISTORY, []),
  addHistory: (entry: Omit<HistoryEntry, 'id' | 'timestamp'>): HistoryEntry[] => {
    const prefs = storageService.getPreferences();
    if (!prefs.saveHistory) return storageService.getHistory();
    const current = storageService.getHistory();
    const next: HistoryEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
    };
    const updated = [next, ...current].slice(0, 120);
    safeSet(KEYS.HISTORY, updated);
    return updated;
  },
  clearHistory: (): void => safeSet(KEYS.HISTORY, []),
  deleteHistoryItem: (id: string): HistoryEntry[] => {
    const updated = storageService.getHistory().filter((h) => h.id !== id);
    safeSet(KEYS.HISTORY, updated);
    return updated;
  },

  getSearchHistory: (): string[] => safeGet<string[]>(KEYS.SEARCH_HISTORY, []),
  addSearchQuery: (query: string): string[] => {
    const q = query.trim();
    if (q.length < 2) return storageService.getSearchHistory();
    const existing = storageService.getSearchHistory().filter((item) => item.toLowerCase() !== q.toLowerCase());
    const updated = [q, ...existing].slice(0, 8);
    safeSet(KEYS.SEARCH_HISTORY, updated);
    return updated;
  },
  clearSearchHistory: (): void => safeSet(KEYS.SEARCH_HISTORY, []),

  getPreferences: (): UserPreferences => {
    const saved = safeGet<Partial<UserPreferences>>(KEYS.PREFS, {});
    let colorTheme = isValidColorTheme(saved.colorTheme)
      ? saved.colorTheme
      : DEFAULT_PREFS.colorTheme;
    let theme = saved.theme === 'light' || saved.theme === 'dark' ? saved.theme : DEFAULT_PREFS.theme;
    try {
      const hasSpiderMig = localStorage.getItem(KEYS.SPIDER_MAN_MIGRATED) === '1';
      if (!hasSpiderMig) {
        if (!saved.colorTheme || saved.colorTheme === 'midnight-blue' || saved.colorTheme === 'iron-man') {
          colorTheme = 'spider-man';
          theme = 'dark';
        }
        localStorage.setItem(KEYS.IRON_MAN_MIGRATED, '1');
        localStorage.setItem(KEYS.SPIDER_MAN_MIGRATED, '1');
      }
    } catch {
      // ignore
    }
    const rawDim = typeof saved.customWallpaperDim === 'number' ? saved.customWallpaperDim : 38;
    const customWallpaperDim = Math.max(0, Math.min(80, Math.round(rawDim)));
    const rawScale = typeof saved.dotMatrixScale === 'number' ? saved.dotMatrixScale : 105;
    const dotMatrixScale = Math.max(85, Math.min(135, Math.round(rawScale)));
    const validFonts: readonly string[] = ['modern', 'dot-matrix', 'cursive', 'system', 'geometric', 'editorial', 'mono'];
    const fontFamily =
      saved.fontFamily && validFonts.includes(saved.fontFamily)
        ? saved.fontFamily
        : saved.dotMatrixEnabled
          ? 'dot-matrix'
          : DEFAULT_PREFS.fontFamily;
    const dotMatrixEnabled = fontFamily === 'dot-matrix';
    return {
      ...DEFAULT_PREFS,
      ...saved,
      theme,
      colorTheme,
      customWallpaperDim,
      dotMatrixEnabled,
      dotMatrixScale,
      fontFamily,
      visualExperience: {
        ...DEFAULT_VISUAL_EXPERIENCE,
        ...(saved.visualExperience || {}),
      },
    };
  },
  getDefaultVisualExperience: (): VisualExperienceSettings => ({ ...DEFAULT_VISUAL_EXPERIENCE }),
  setPreferences: (prefs: UserPreferences) => {
    safeSet(KEYS.PREFS, prefs);
    try {
      localStorage.setItem(KEYS.THEME, prefs.theme);
      localStorage.setItem(KEYS.FONT, prefs.fontFamily);
      localStorage.setItem(KEYS.COLOR_THEME, prefs.colorTheme);
      localStorage.setItem(KEYS.DOT_MATRIX, prefs.dotMatrixEnabled ? 'on' : 'off');
      localStorage.setItem(KEYS.DOT_MATRIX_SCALE, String(prefs.dotMatrixScale));
    } catch {
      // ignore
    }
  },

  getTodos: (): TodoItem[] => safeGet<TodoItem[]>(KEYS.TODOS, []),
  setTodos: (todos: TodoItem[]) => safeSet(KEYS.TODOS, todos),

  getNotes: (): NoteItem[] => safeGet<NoteItem[]>(KEYS.NOTES, []),
  setNotes: (notes: NoteItem[]) => safeSet(KEYS.NOTES, notes),

  getHabits: (): HabitItem[] => safeGet<HabitItem[]>(KEYS.HABITS, []),
  setHabits: (habits: HabitItem[]) => safeSet(KEYS.HABITS, habits),

  getEvents: (): PlannerEvent[] => safeGet<PlannerEvent[]>(KEYS.EVENTS, []),
  setEvents: (events: PlannerEvent[]) => safeSet(KEYS.EVENTS, events),

  getCurrencyCache: (): { base: string; updatedAt: string; rates: Record<string, number> } | null =>
    safeGet(KEYS.CURRENCY_CACHE, null),
  setCurrencyCache: (data: { base: string; updatedAt: string; rates: Record<string, number> }) =>
    safeSet(KEYS.CURRENCY_CACHE, data),

  getUserProfile: (): UserProfile => {
    const saved = safeGet<Partial<UserProfile>>(KEYS.USER_PROFILE, {});
    return {
      username: typeof saved.username === 'string' ? saved.username : '',
      avatarDataUrl: typeof saved.avatarDataUrl === 'string' ? saved.avatarDataUrl : undefined,
      updatedAt: typeof saved.updatedAt === 'number' ? saved.updatedAt : undefined,
    };
  },
  setUserProfile: (profile: UserProfile): UserProfile => {
    const normalized: UserProfile = {
      username: profile.username.trim(),
      avatarDataUrl: profile.avatarDataUrl || undefined,
      updatedAt: Date.now(),
    };
    safeSet(KEYS.USER_PROFILE, normalized);
    return normalized;
  },
  clearUserProfile: (): UserProfile => {
    const empty: UserProfile = { username: '', avatarDataUrl: undefined, updatedAt: Date.now() };
    try {
      localStorage.removeItem(KEYS.USER_PROFILE);
    } catch {
      // ignore
    }
    return empty;
  },

  getCustomWallpaper: (): string | null => {
    try {
      const raw = localStorage.getItem(KEYS.CUSTOM_WALLPAPER);
      return raw && raw.startsWith('data:image/') ? raw : null;
    } catch {
      return null;
    }
  },
  setCustomWallpaper: (dataUrl: string | null): void => {
    try {
      if (dataUrl && dataUrl.startsWith('data:image/')) {
        localStorage.setItem(KEYS.CUSTOM_WALLPAPER, dataUrl);
      } else {
        localStorage.removeItem(KEYS.CUSTOM_WALLPAPER);
      }
    } catch {
      // Storage quota exceeded or unavailable
    }
  },

  exportAllData: (): string => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'Vyc Versa',
      favorites: storageService.getFavorites(),
      recents: storageService.getRecents(),
      history: storageService.getHistory(),
      preferences: storageService.getPreferences(),
      todos: storageService.getTodos(),
      notes: storageService.getNotes(),
      habits: storageService.getHabits(),
      events: storageService.getEvents(),
      userProfile: storageService.getUserProfile(),
    };
    return JSON.stringify(payload, null, 2);
  },

  wipeAllLocalData: (): void => {
    const extraKeys = [
      'vyc_versa_nav_stack_v1',
      'vyc_versa_notification_feed_v1',
      'vyc_versa_notification_prefs_v1',
      'vyc_versa_task_records_v1',
      'vyc_versa_notif_dedup_v1',
      'vyc_versa_update_state',
      'vyc_versa_countries_cache',
      'vyc_countdown_timer_v1',
      'vyc_pomodoro_timer_v1',
    ];
    const dynamicKeys: string[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('vyc_')) {
          dynamicKeys.push(key);
        }
      }
    } catch {
      // ignore key enumeration errors in restricted environments
    }
    const allKeys = new Set<string>([...Object.values(KEYS), ...extraKeys, ...dynamicKeys]);
    allKeys.forEach((k) => {
      try {
        localStorage.removeItem(k);
      } catch {
        // ignore
      }
    });
  },
};

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

export async function shareContent(title: string, text: string): Promise<'shared' | 'copied' | 'failed'> {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch {
      // Fall back to clipboard
    }
  }
  const copied = await copyToClipboard(text);
  return copied ? 'copied' : 'failed';
}

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode file for saving.'));
    reader.readAsDataURL(blob);
  });
}

export interface VerifiedSaveResult {
  ok: boolean;
  displayPath?: string;
  fileUri?: string;
  error?: string;
}

export async function saveBlobVerified(
  blob: Blob,
  filename: string,
  target: 'downloads' | 'pictures' = 'downloads',
  suppressNotify = false
): Promise<VerifiedSaveResult> {
  if (!blob || blob.size === 0) {
    return { ok: false, error: `Generated file "${filename}" was empty.` };
  }

  const win = window as unknown as {
    VycDownloadBridge?: {
      saveFile: (b64: string, name: string, mime: string) => string;
      saveImageToPictures?: (b64: string, name: string, mime: string) => string;
    };
  };

  if (Capacitor.isNativePlatform() && win.VycDownloadBridge) {
    try {
      const b64 = await blobToBase64(blob);
      const res =
        target === 'pictures' && win.VycDownloadBridge.saveImageToPictures
          ? win.VycDownloadBridge.saveImageToPictures(b64, filename, blob.type || 'image/png')
          : win.VycDownloadBridge.saveFile(b64, filename, blob.type || 'application/octet-stream');

      if (res.startsWith('OK:')) {
        const payload = res.slice(3);
        const sepIdx = payload.indexOf('|');
        const fileUri = sepIdx >= 0 ? payload.slice(0, sepIdx) : undefined;
        const displayPath = sepIdx >= 0 ? payload.slice(sepIdx + 1) : payload;
        if (!suppressNotify) {
          notifyDownloadCompleted({
            fileName: filename,
            sizeLabel: humanSize(blob.size),
            displayPath,
            fileUri,
            fileMime: blob.type || 'application/octet-stream',
          });
        }
        return { ok: true, displayPath, fileUri };
      }
      return {
        ok: false,
        error: res.replace(/^ERROR:/, '') || `Could not save ${filename}.`,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : `Could not save ${filename}.`,
      };
    }
  }

  // Web browser / PWA fallback
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  if (!suppressNotify) {
    notifyDownloadCompleted({
      fileName: filename,
      sizeLabel: humanSize(blob.size),
      displayPath: `Downloads/${filename}`,
      fileMime: blob.type || 'application/octet-stream',
    });
  }
  return { ok: true, displayPath: `Downloads/${filename}` };
}

export function downloadBlob(blob: Blob, filename: string): void {
  try {
    if (!blob || blob.size === 0) {
      notify({
        type: 'error',
        title: 'Download Failed',
        message: `Generated file "${filename}" was empty.`,
        source: 'Downloads',
        channel: 'downloads',
        systemAlso: true,
      });
      return;
    }

    const win = window as unknown as {
      VycDownloadBridge?: {
        saveFile: (b64: string, name: string, mime: string) => string;
        saveImageToPictures?: (b64: string, name: string, mime: string) => string;
      };
    };

    if (Capacitor.isNativePlatform() && win.VycDownloadBridge) {
      const mime = blob.type || 'application/octet-stream';
      const isRasterImage =
        mime.startsWith('image/') && !mime.includes('svg') && Boolean(win.VycDownloadBridge.saveImageToPictures);
      void blobToBase64(blob)
        .then((b64) => {
          const res = isRasterImage
            ? win.VycDownloadBridge!.saveImageToPictures!(b64, filename, mime)
            : win.VycDownloadBridge!.saveFile(b64, filename, mime);
          if (res.startsWith('OK:')) {
            const payload = res.slice(3);
            const sepIdx = payload.indexOf('|');
            const fileUri = sepIdx >= 0 ? payload.slice(0, sepIdx) : undefined;
            const displayPath = sepIdx >= 0 ? payload.slice(sepIdx + 1) : payload;
            notifyDownloadCompleted({
              fileName: filename,
              sizeLabel: humanSize(blob.size),
              displayPath,
              fileUri,
              fileMime: blob.type || 'application/octet-stream',
            });
          } else {
            notify({
              type: 'error',
              title: 'Save Failed',
              message: res.replace(/^ERROR:/, '') || `Could not save ${filename}.`,
              source: 'Downloads',
              channel: 'downloads',
              systemAlso: true,
            });
          }
        })
        .catch((err) => {
          notify({
            type: 'error',
            title: 'Save Failed',
            message: err instanceof Error ? err.message : `Could not save ${filename}.`,
            source: 'Downloads',
            channel: 'downloads',
            systemAlso: true,
          });
        });
      return;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notifyDownloadCompleted({
      fileName: filename,
      sizeLabel: humanSize(blob.size),
      fileMime: blob.type || 'application/octet-stream',
    });
  } catch (err) {
    notify({
      type: 'error',
      title: 'Download Failed',
      message: err instanceof Error ? err.message : `Could not save ${filename}.`,
      source: 'Downloads',
      channel: 'downloads',
      systemAlso: true,
    });
  }
}

export function downloadText(content: string, filename: string, mime = 'text/plain;charset=utf-8'): void {
  if (!content) {
    notify({
      type: 'error',
      title: 'Download Failed',
      message: 'There is no content to download yet.',
      source: 'Downloads',
      channel: 'downloads',
      systemAlso: true,
    });
    return;
  }
  downloadBlob(new Blob([content], { type: mime }), filename);
}
