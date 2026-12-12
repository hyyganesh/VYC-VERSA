import { Capacitor, registerPlugin } from '@capacitor/core';

export interface FileEntryItem {
  id: string;
  name: string;
  path?: string;
  uri?: string;
  docId?: string;
  isDirectory: boolean;
  size: number;
  modifiedAt: number;
  mimeType: string;
  source: 'app' | 'phone';
}

interface VycFileManagerPluginInterface {
  listAppFiles(opts: { folder?: string }): Promise<{ entries: Array<Omit<FileEntryItem, 'id' | 'source'>>; rootPath: string }>;
  createAppFolder(opts: { folder?: string; name: string }): Promise<{ ok: boolean }>;
  renameAppEntry(opts: { path: string; newName: string }): Promise<{ ok: boolean }>;
  deleteAppEntry(opts: { path: string }): Promise<{ ok: boolean }>;
  saveAppFile(opts: { folder?: string; name: string; base64: string }): Promise<{ ok: boolean; path: string; size: number }>;
  openAppFile(opts: { path: string; mimeType: string }): Promise<{ ok: boolean }>;
  pickDeviceFolder(): Promise<{ cancelled: boolean; treeUri?: string }>;
  listDeviceTree(opts: { treeUri: string; docId?: string }): Promise<{ entries: Array<Omit<FileEntryItem, 'id' | 'source'>>; docId: string }>;
  importDeviceUriToApp(opts: { uri: string; name: string; targetFolder?: string }): Promise<{ ok: boolean; path: string }>;
  deleteDeviceUri(opts: { uri: string }): Promise<{ ok: boolean }>;
  listMediaDownloads(): Promise<{ entries: Array<Omit<FileEntryItem, 'id' | 'source'>> }>;
}

const VycFileManager = registerPlugin<VycFileManagerPluginInterface>('VycFileManager');

export const APP_STORAGE_FOLDERS = ['Imported', 'Exports', 'PDFs', 'Images', 'AI_Docs', 'Backups'] as const;

export const fileManagerPlatform = {
  isNativeAndroid(): boolean {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  },

  async listAppFiles(folder = ''): Promise<FileEntryItem[]> {
    if (!this.isNativeAndroid()) return [];
    const res = await VycFileManager.listAppFiles({ folder });
    return (res.entries || []).map((e) => ({
      ...e,
      id: `app:${e.path || e.name}`,
      source: 'app',
    }));
  },

  async createAppFolder(folder: string, name: string): Promise<boolean> {
    if (!this.isNativeAndroid()) return false;
    const res = await VycFileManager.createAppFolder({ folder, name });
    return Boolean(res.ok);
  },

  async renameAppEntry(path: string, newName: string): Promise<boolean> {
    if (!this.isNativeAndroid()) return false;
    const res = await VycFileManager.renameAppEntry({ path, newName });
    return Boolean(res.ok);
  },

  async deleteAppEntry(path: string): Promise<boolean> {
    if (!this.isNativeAndroid()) return false;
    const res = await VycFileManager.deleteAppEntry({ path });
    return Boolean(res.ok);
  },

  async openAppFile(path: string, mimeType: string): Promise<void> {
    if (!this.isNativeAndroid()) return;
    await VycFileManager.openAppFile({ path, mimeType });
  },

  async pickDeviceFolder(): Promise<string | null> {
    if (!this.isNativeAndroid()) return null;
    const res = await VycFileManager.pickDeviceFolder();
    if (res.cancelled || !res.treeUri) return null;
    return res.treeUri;
  },

  async listDeviceTree(treeUri: string, docId?: string): Promise<FileEntryItem[]> {
    if (!this.isNativeAndroid()) return [];
    const res = await VycFileManager.listDeviceTree({ treeUri, docId });
    return (res.entries || []).map((e) => ({
      ...e,
      id: `phone:${e.uri || e.name}`,
      source: 'phone',
    }));
  },

  async importDeviceUriToApp(uri: string, name: string, targetFolder = 'Imported'): Promise<boolean> {
    if (!this.isNativeAndroid()) return false;
    const res = await VycFileManager.importDeviceUriToApp({ uri, name, targetFolder });
    return Boolean(res.ok);
  },

  async deleteDeviceUri(uri: string): Promise<boolean> {
    if (!this.isNativeAndroid()) return false;
    const res = await VycFileManager.deleteDeviceUri({ uri });
    return Boolean(res.ok);
  },

  async saveAppFile(folder: string, name: string, base64: string): Promise<{ ok: boolean; path?: string; size?: number }> {
    if (!this.isNativeAndroid()) return { ok: false };
    return VycFileManager.saveAppFile({ folder, name, base64 });
  },

  async listMediaDownloads(): Promise<FileEntryItem[]> {
    if (!this.isNativeAndroid()) return [];
    const res = await VycFileManager.listMediaDownloads();
    return (res.entries || []).map((e) => ({
      ...e,
      id: `media:${e.uri || e.name}`,
      source: 'phone',
    }));
  },
};
