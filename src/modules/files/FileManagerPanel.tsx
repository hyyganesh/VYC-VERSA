import React, { useCallback, useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  Archive,
  ArrowLeft,
  CheckSquare,
  Copy,
  Download,
  Edit3,
  Eye,
  File,
  FileText,
  Film,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Music,
  RefreshCw,
  Search,
  Share2,
  Smartphone,
  Square,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface } from '../../components/ToolShell';
import {
  APP_STORAGE_FOLDERS,
  FileEntryItem,
  fileManagerPlatform,
  MediaCategoryType,
  StorageStatsInfo,
} from '../../platform/fileManager';
import { useSubBackHandler } from '../../services/navigationStack';
import { notify, NotificationType } from '../../services/notifications';
import { blobToBase64 } from '../../services/storage';

interface FileManagerPanelProps {
  onLogHistory?: (summary: string) => void;
}

type ManagerTab = 'app' | 'phone';
type SortBy = 'name' | 'date' | 'size';
type ViewMode = 'list' | 'grid';
type TypeFilter = 'all' | 'favorites' | 'recent' | 'images' | 'videos' | 'audio' | 'documents' | 'pdf' | 'downloads' | 'archives' | 'folders';

function toast(title: string, type: NotificationType = 'info'): void {
  notify({ type, title, source: 'Vyc Files' });
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function getExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(idx + 1).toUpperCase() : 'FILE';
}

function matchesFilter(entry: FileEntryItem, filter: TypeFilter): boolean {
  if (filter === 'all' || filter === 'recent' || filter === 'downloads') return true;
  if (filter === 'folders') return entry.isDirectory;
  if (entry.isDirectory) return false;
  const mime = (entry.mimeType || '').toLowerCase();
  const name = entry.name.toLowerCase();
  if (filter === 'images') return mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/.test(name);
  if (filter === 'videos') return mime.startsWith('video/') || /\.(mp4|mov|mkv|webm|avi)$/.test(name);
  if (filter === 'audio') return mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac)$/.test(name);
  if (filter === 'pdf') return mime === 'application/pdf' || name.endsWith('.pdf');
  if (filter === 'archives') return mime.includes('zip') || /\.(zip|rar|7z|tar|gz)$/.test(name);
  return mime.startsWith('text/') || mime === 'application/pdf' || /\.(txt|md|json|csv|pdf|docx?|xlsx?)$/.test(name);
}

function EntryIcon({ entry }: { entry: FileEntryItem }) {
  if (entry.isDirectory) return <Folder className="w-5 h-5 shrink-0 text-[var(--vyc-accent)]" />;
  const mime = (entry.mimeType || '').toLowerCase();
  const name = entry.name.toLowerCase();
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/.test(name)) {
    return <ImageIcon className="w-5 h-5 shrink-0 text-sky-400" />;
  }
  if (mime.startsWith('video/') || /\.(mp4|mov|mkv|webm)$/.test(name)) {
    return <Film className="w-5 h-5 shrink-0 text-purple-400" />;
  }
  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return <FileText className="w-5 h-5 shrink-0 text-rose-400" />;
  }
  if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a)$/.test(name)) {
    return <Music className="w-5 h-5 shrink-0 text-emerald-400" />;
  }
  if (mime.includes('zip') || name.endsWith('.zip')) {
    return <Archive className="w-5 h-5 shrink-0 text-amber-400" />;
  }
  return <File className="w-5 h-5 shrink-0 opacity-75" />;
}

export const FileManagerPanel: React.FC<FileManagerPanelProps> = ({ onLogHistory }) => {
  const isAndroid = fileManagerPlatform.isNativeAndroid();
  const [tab, setTab] = useState<ManagerTab>('app');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('name');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [loading, setLoading] = useState(false);
  const [storageStats, setStorageStats] = useState<StorageStatsInfo | null>(null);

  // Vyc Versa App Storage state
  const [appFolder, setAppFolder] = useState<string>('');
  const [appEntries, setAppEntries] = useState<FileEntryItem[]>([]);
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [renameTarget, setRenameTarget] = useState<FileEntryItem | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [webSandboxFiles, setWebSandboxFiles] = useState<FileEntryItem[]>([]);

  // Phone Storage state (SAF + MediaStore)
  const [treeUri, setTreeUri] = useState<string>(() => localStorage.getItem('vyc_saf_tree_uri') || '');
  const [docStack, setDocStack] = useState<Array<{ docId?: string; label: string }>>([]);
  const [phoneEntries, setPhoneEntries] = useState<FileEntryItem[]>([]);
  const [phoneMode, setPhoneMode] = useState<'saf' | 'media'>('media');

  // Selection & Batch Ops
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [favoriteFileIds, setFavoriteFileIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem('vyc_favorite_files_v1');
      return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
    } catch {
      return new Set();
    }
  });
  const [batchTargetFolder, setBatchTargetFolder] = useState<string>('Imported');
  const [confirmDelete, setConfirmDelete] = useState<FileEntryItem[] | null>(null);

  // Preview & Details Modal
  const [previewEntry, setPreviewEntry] = useState<FileEntryItem | null>(null);
  const [previewText, setPreviewText] = useState<string>('');
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');

  // Independent nested Back navigation inside Vyc Files
  useSubBackHandler(
    'vyc-files-internal',
    Boolean(previewEntry || appFolder || (tab === 'phone' && docStack.length > 1)),
    () => {
      if (previewEntry) {
        setPreviewEntry(null);
        return true;
      }
      if (tab === 'app' && appFolder) {
        const parts = appFolder.split('/').filter(Boolean);
        parts.pop();
        setAppFolder(parts.join('/'));
        return true;
      }
      if (tab === 'phone' && docStack.length > 1) {
        setDocStack((s) => s.slice(0, -1));
        return true;
      }
      return false;
    }
  );

  // Consume optional AI Command Center intent (e.g. "Find my PDF files", "Find large files")
  useEffect(() => {
    const raw = localStorage.getItem('vyc_files_nav_intent_v1');
    if (!raw) return;
    localStorage.removeItem('vyc_files_nav_intent_v1');
    try {
      const intent = JSON.parse(raw) as { category?: TypeFilter; sort?: SortBy; search?: string };
      if (intent.category) {
        setTypeFilter(intent.category);
        if (isAndroid && ['recent', 'images', 'videos', 'audio', 'documents', 'downloads', 'archives', 'pdf'].includes(intent.category)) {
          setTab('phone');
          setPhoneMode('media');
        }
      }
      if (intent.sort) setSortBy(intent.sort);
      if (intent.search) setSearch(intent.search);
    } catch {
      // ignore invalid intent JSON
    }
  }, [isAndroid]);

  useEffect(() => {
    void fileManagerPlatform.getStorageStats().then((s) => setStorageStats(s));
  }, []);

  const loadAppFiles = useCallback(async (folder: string) => {
    setLoading(true);
    try {
      if (isAndroid) {
        const items = await fileManagerPlatform.listAppFiles(folder);
        setAppEntries(items);
      } else {
        const folderEntries: FileEntryItem[] =
          folder === ''
            ? APP_STORAGE_FOLDERS.map((f) => ({
                id: `web-dir:${f}`,
                name: f,
                path: f,
                isDirectory: true,
                size: 0,
                modifiedAt: Date.now(),
                mimeType: 'inode/directory',
                source: 'app',
              }))
            : webSandboxFiles.filter((w) => (w.path || '').startsWith(`${folder}/`));
        setAppEntries(folderEntries);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to read app files.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isAndroid, webSandboxFiles]);

  const loadPhoneFiles = useCallback(async () => {
    setLoading(true);
    try {
      if (isAndroid) {
        if (phoneMode === 'saf' && treeUri) {
          const currentDoc = docStack[docStack.length - 1]?.docId;
          const items = await fileManagerPlatform.listDeviceTree(treeUri, currentDoc);
          setPhoneEntries(items);
        } else {
          const catMap: Record<TypeFilter, MediaCategoryType> = {
            all: 'recent',
            favorites: 'recent',
            recent: 'recent',
            images: 'images',
            videos: 'videos',
            audio: 'audio',
            documents: 'documents',
            pdf: 'documents',
            downloads: 'downloads',
            archives: 'archives',
            folders: 'recent',
          };
          const items = await fileManagerPlatform.listMediaCategory(catMap[typeFilter] || 'recent');
          setPhoneEntries(items);
        }
      } else {
        setPhoneEntries([]);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to access device storage.', 'error');
    } finally {
      setLoading(false);
    }
  }, [docStack, isAndroid, phoneMode, treeUri, typeFilter]);

  useEffect(() => {
    setSelectedIds(new Set());
    if (tab === 'app') {
      void loadAppFiles(appFolder);
    } else {
      void loadPhoneFiles();
    }
  }, [tab, appFolder, loadAppFiles, loadPhoneFiles]);

  // Real-time synchronization when returning from external file edits
  useEffect(() => {
    const syncOnResume = () => {
      if (document.visibilityState === 'visible') {
        void fileManagerPlatform.getStorageStats().then((s) => setStorageStats(s));
        if (tab === 'app') void loadAppFiles(appFolder);
        else void loadPhoneFiles();
      }
    };
    window.addEventListener('focus', syncOnResume);
    document.addEventListener('visibilitychange', syncOnResume);
    return () => {
      window.removeEventListener('focus', syncOnResume);
      document.removeEventListener('visibilitychange', syncOnResume);
    };
  }, [tab, appFolder, loadAppFiles, loadPhoneFiles]);

  const toggleFavoriteFile = (id: string) => {
    setFavoriteFileIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem('vyc_favorite_files_v1', JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const visibleEntries = useMemo(() => {
    const raw = tab === 'app' ? appEntries : phoneEntries;
    const q = search.trim().toLowerCase();
    return raw
      .filter((e) => {
        if (q && !e.name.toLowerCase().includes(q)) return false;
        if (typeFilter === 'favorites') return favoriteFileIds.has(e.id);
        return matchesFilter(e, typeFilter);
      })
      .sort((a, b) => {
        if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
        if (sortBy === 'date') return (b.modifiedAt || 0) - (a.modifiedAt || 0);
        if (sortBy === 'size') return (b.size || 0) - (a.size || 0);
        return a.name.localeCompare(b.name);
      });
  }, [tab, appEntries, phoneEntries, search, typeFilter, sortBy, favoriteFileIds]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedEntries = useMemo(
    () => visibleEntries.filter((e) => selectedIds.has(e.id)),
    [visibleEntries, selectedIds]
  );

  const handleOpenPreview = async (entry: FileEntryItem) => {
    setPreviewEntry(entry);
    setPreviewText('');
    setPreviewDataUrl('');
    if (isAndroid && entry.source === 'app' && entry.path) {
      try {
        const mime = (entry.mimeType || '').toLowerCase();
        const lower = entry.name.toLowerCase();
        if (mime.startsWith('image/') || mime.startsWith('text/') || lower.endsWith('.json') || lower.endsWith('.md') || lower.endsWith('.txt') || lower.endsWith('.csv')) {
          const b64 = await fileManagerPlatform.readAppFileBase64(entry.path);
          if (b64) {
            if (mime.startsWith('image/')) {
              setPreviewDataUrl(`data:${mime};base64,${b64}`);
            } else {
              setPreviewText(atob(b64).slice(0, 8000));
            }
          }
        }
      } catch {
        // Fallback to metadata + external viewer button
      }
    }
  };

  const handleExtractZip = async (entry: FileEntryItem) => {
    if (!isAndroid || !entry.path) {
      toast('ZIP extraction from Vyc Files works on saved app files.', 'info');
      return;
    }
    try {
      const b64 = await fileManagerPlatform.readAppFileBase64(entry.path);
      if (!b64) {
        toast('Unable to read archive.', 'error');
        return;
      }
      const zip = await JSZip.loadAsync(b64, { base64: true });
      const targetDir = `Imported/${entry.name.replace(/\.zip$/i, '')}`;
      await fileManagerPlatform.createAppFolder('', targetDir);
      let count = 0;
      for (const [relName, obj] of Object.entries(zip.files)) {
        if (obj.dir) continue;
        const fileB64 = await obj.async('base64');
        const cleanName = relName.split('/').pop() || relName;
        const res = await fileManagerPlatform.saveAppFile(targetDir, cleanName, fileB64);
        if (res.ok) count += 1;
      }
      toast(`Extracted ${count} file(s) to Vyc Versa/${targetDir}`, 'success');
      onLogHistory?.(`Extracted ${entry.name} (${count} files)`);
      await loadAppFiles(appFolder);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to extract ZIP.', 'error');
    }
  };

  const handleCreateFolder = async () => {
    const trimmed = newFolderName.trim().replace(/[\\/]/g, '');
    if (!trimmed) return;
    if (isAndroid) {
      const ok = await fileManagerPlatform.createAppFolder(appFolder, trimmed);
      if (!ok) {
        toast('Could not create folder.', 'error');
        return;
      }
    } else {
      setWebSandboxFiles((prev) => [
        ...prev,
        {
          id: `web-dir:${Date.now()}`,
          name: trimmed,
          path: appFolder ? `${appFolder}/${trimmed}` : trimmed,
          isDirectory: true,
          size: 0,
          modifiedAt: Date.now(),
          mimeType: 'inode/directory',
          source: 'app',
        },
      ]);
    }
    setNewFolderName('');
    setShowNewFolder(false);
    toast(`Created folder "${trimmed}"`, 'success');
    onLogHistory?.(`Created folder ${trimmed}`);
    await loadAppFiles(appFolder);
  };

  const handleUploadIntoApp = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const target = appFolder || 'Imported';
    let savedCount = 0;
    for (const f of Array.from(fileList)) {
      if (isAndroid) {
        const b64 = await blobToBase64(f);
        const res = await fileManagerPlatform.saveAppFile(target, f.name, b64);
        if (res.ok) savedCount += 1;
      } else {
        setWebSandboxFiles((prev) => [
          ...prev,
          {
            id: `web:${Date.now()}-${f.name}`,
            name: f.name,
            path: `${target}/${f.name}`,
            isDirectory: false,
            size: f.size,
            modifiedAt: f.lastModified || Date.now(),
            mimeType: f.type || 'application/octet-stream',
            source: 'app',
          },
        ]);
        savedCount += 1;
      }
    }
    if (savedCount > 0) {
      toast(`Saved ${savedCount} file(s) to ${target}`, 'success');
      onLogHistory?.(`Uploaded ${savedCount} file(s) to Vyc Versa/${target}`);
      await loadAppFiles(appFolder);
    }
  };

  const handlePickDeviceFolder = async () => {
    if (isAndroid) {
      const uri = await fileManagerPlatform.pickDeviceFolder();
      if (!uri) return;
      localStorage.setItem('vyc_saf_tree_uri', uri);
      setTreeUri(uri);
      setDocStack([{ label: 'Selected Folder' }]);
      setPhoneMode('saf');
      toast('Device folder connected via SAF.', 'success');
      return;
    }

    const win = window as unknown as {
      showDirectoryPicker?: () => Promise<{
        name: string;
        values: () => AsyncIterable<{ kind: 'file' | 'directory'; name: string; getFile?: () => Promise<File> }>;
      }>;
    };
    if (!win.showDirectoryPicker) {
      toast('Device folder browsing uses Android SAF on mobile or File System Access API on desktop Chrome.', 'info');
      return;
    }
    try {
      const handle = await win.showDirectoryPicker();
      const collected: FileEntryItem[] = [];
      for await (const entry of handle.values()) {
        let size = 0;
        let modifiedAt = Date.now();
        let mimeType = entry.kind === 'directory' ? 'inode/directory' : 'application/octet-stream';
        if (entry.kind === 'file' && entry.getFile) {
          const f = await entry.getFile();
          size = f.size;
          modifiedAt = f.lastModified;
          mimeType = f.type || mimeType;
        }
        collected.push({
          id: `web-fs:${entry.name}`,
          name: entry.name,
          isDirectory: entry.kind === 'directory',
          size,
          modifiedAt,
          mimeType,
          source: 'phone',
        });
      }
      setPhoneEntries(collected);
      toast(`Loaded ${collected.length} item(s) from "${handle.name}"`, 'success');
    } catch {
      // cancelled
    }
  };

  const handleBatchCopyOrMove = async (op: 'copy' | 'move') => {
    if (!isAndroid || selectedEntries.length === 0) return;
    let okCount = 0;
    for (const item of selectedEntries) {
      if (item.source === 'app' && item.path && !item.isDirectory) {
        const ok =
          op === 'copy'
            ? await fileManagerPlatform.copyAppEntry(item.path, batchTargetFolder)
            : await fileManagerPlatform.moveAppEntry(item.path, batchTargetFolder);
        if (ok) okCount += 1;
      } else if (item.source === 'phone' && item.uri && !item.isDirectory) {
        const ok = await fileManagerPlatform.importDeviceUriToApp(item.uri, item.name, batchTargetFolder);
        if (ok) okCount += 1;
      }
    }
    setSelectedIds(new Set());
    toast(`${op === 'copy' ? 'Copied' : 'Moved'} ${okCount} item(s) to ${batchTargetFolder}`, okCount > 0 ? 'success' : 'error');
    if (tab === 'app') await loadAppFiles(appFolder);
  };

  const handleRenameSubmit = async () => {
    if (!renameTarget || !renameTarget.path) return;
    const next = renameValue.trim();
    if (!next) return;
    const ok = await fileManagerPlatform.renameAppEntry(renameTarget.path, next);
    if (ok) {
      toast(`Renamed to ${next}`, 'success');
      setRenameTarget(null);
      setRenameValue('');
      await loadAppFiles(appFolder);
    } else {
      toast('Rename failed.', 'error');
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!confirmDelete || confirmDelete.length === 0) return;
    let deletedCount = 0;
    for (const item of confirmDelete) {
      let ok = false;
      if (item.source === 'app') {
        if (isAndroid && item.path) ok = await fileManagerPlatform.deleteAppEntry(item.path);
        else {
          setWebSandboxFiles((prev) => prev.filter((w) => w.id !== item.id));
          ok = true;
        }
      } else if (isAndroid && item.uri) {
        ok = await fileManagerPlatform.deleteDeviceUri(item.uri);
      }
      if (ok) deletedCount += 1;
    }
    setSelectedIds(new Set());
    setConfirmDelete(null);
    toast(`Deleted ${deletedCount} item(s).`, deletedCount > 0 ? 'success' : 'error');
    if (tab === 'app') await loadAppFiles(appFolder);
    else await loadPhoneFiles();
  };

  return (
    <div className="space-y-4">
      {/* Real Storage Dashboard */}
      {storageStats && (
        <div className={`${MonoSurface} p-3.5 space-y-2`}>
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-[var(--vyc-accent)]" /> Vyc Files Storage Overview
            </span>
            <span className="opacity-70">
              {formatBytes(storageStats.freeBytes)} free of {formatBytes(storageStats.totalBytes)}
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[var(--vyc-accent)] rounded-full transition-all"
              style={{
                width: `${Math.min(100, Math.round((storageStats.usedBytes / Math.max(1, storageStats.totalBytes)) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Top Mode Switcher */}
      <div className={`${MonoSurface} p-2 flex gap-2`}>
        <button
          type="button"
          onClick={() => setTab('app')}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
            tab === 'app' ? 'bg-[var(--vyc-accent)] text-white shadow-sm' : 'hover:bg-white/5 opacity-80'
          }`}
        >
          <HardDrive className="w-4 h-4" />
          Vyc Versa Files
        </button>
        <button
          type="button"
          onClick={() => setTab('phone')}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
            tab === 'phone' ? 'bg-[var(--vyc-accent)] text-white shadow-sm' : 'hover:bg-white/5 opacity-80'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          Phone Files (SAF &amp; Media)
        </button>
      </div>

      {/* Toolbar: Search + Sort + Grid/List + Category Chips */}
      <div className={`${MonoSurface} p-3.5 space-y-3`}>
        <div className="flex gap-2 items-center">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-55" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'app' ? 'Search Vyc Versa files...' : 'Search phone files...'}
              className={`${MonoInputClass} pl-9`}
            />
          </div>
          <select
            aria-label="Sort files"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortBy)}
            className="rounded-xl px-2.5 py-2.5 text-xs bg-white/5 border border-white/10 outline-none"
          >
            <option value="name">Name</option>
            <option value="date">Newest</option>
            <option value="size">Size</option>
          </select>
          <button
            type="button"
            aria-label="Toggle grid or list view"
            onClick={() => setViewMode((v) => (v === 'list' ? 'grid' : 'list'))}
            className="p-2.5 rounded-xl bg-white/5 border border-white/10"
          >
            {viewMode === 'list' ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['all', 'favorites', 'recent', 'images', 'videos', 'audio', 'documents', 'pdf', 'downloads', 'archives', 'folders'] as TypeFilter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setTypeFilter(f)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium capitalize border transition-colors ${
                typeFilter === f ? 'bg-[var(--vyc-accent)] text-white border-transparent' : 'border-white/10 opacity-75 hover:opacity-100'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Context Action Row */}
        {tab === 'app' ? (
          <div className="flex flex-wrap gap-2 items-center pt-1">
            {appFolder && (
              <button
                type="button"
                className={MonoButtonSecondary}
                onClick={() => {
                  const parts = appFolder.split('/').filter(Boolean);
                  parts.pop();
                  setAppFolder(parts.join('/'));
                }}
              >
                <ArrowLeft className="w-3.5 h-3.5 inline mr-1" />
                Back ({appFolder})
              </button>
            )}
            <button type="button" className={MonoButtonSecondary} onClick={() => setShowNewFolder((v) => !v)}>
              <FolderPlus className="w-3.5 h-3.5 inline mr-1" />
              New Folder
            </button>
            <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--vyc-accent)] text-white">
              <Upload className="w-3.5 h-3.5" />
              Upload
              <input type="file" multiple className="hidden" onChange={(e) => { void handleUploadIntoApp(e.target.files); e.target.value = ''; }} />
            </label>
            <button
              type="button"
              className={MonoButtonSecondary}
              onClick={() => {
                if (selectedIds.size === visibleEntries.length) setSelectedIds(new Set());
                else setSelectedIds(new Set(visibleEntries.map((e) => e.id)));
              }}
            >
              {selectedIds.size === visibleEntries.length && visibleEntries.length > 0 ? 'Deselect All' : 'Select All'}
            </button>
            <button type="button" className={MonoButtonSecondary} onClick={() => void loadAppFiles(appFolder)}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2 items-center pt-1">
            <button type="button" className={MonoButtonPrimary} onClick={() => void handlePickDeviceFolder()}>
              <FolderOpen className="w-3.5 h-3.5 inline mr-1.5" />
              Pick Folder (SAF)
            </button>
            <button
              type="button"
              className={MonoButtonSecondary}
              onClick={() => {
                setPhoneMode('media');
                setDocStack([]);
              }}
            >
              Media Collections
            </button>
            {treeUri && (
              <button
                type="button"
                className={MonoButtonSecondary}
                onClick={() => {
                  localStorage.removeItem('vyc_saf_tree_uri');
                  setTreeUri('');
                  setPhoneMode('media');
                  toast('Revoked saved folder access.', 'info');
                }}
              >
                Revoke Folder
              </button>
            )}
            <button type="button" className={MonoButtonSecondary} onClick={() => void loadPhoneFiles()}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        )}

        {showNewFolder && tab === 'app' && (
          <div className="flex gap-2 pt-1">
            <input type="text" value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} placeholder="Folder name..." className={MonoInputClass} />
            <button type="button" className={MonoButtonPrimary} onClick={() => void handleCreateFolder()}>Create</button>
          </div>
        )}
      </div>

      {/* Multi-Select Batch Operations Toolbar */}
      {selectedEntries.length > 0 && (
        <div className={`${MonoSurface} p-3 flex flex-wrap items-center justify-between gap-2 border-[var(--vyc-accent)]`}>
          <span className="text-xs font-semibold">{selectedEntries.length} selected</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              aria-label="Target folder"
              value={batchTargetFolder}
              onChange={(e) => setBatchTargetFolder(e.target.value)}
              className="rounded-lg px-2 py-1 text-xs bg-white/5 border border-white/15"
            >
              {APP_STORAGE_FOLDERS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
            <button type="button" onClick={() => void handleBatchCopyOrMove('copy')} className="px-2.5 py-1.5 rounded-lg bg-white/10 text-xs flex items-center gap-1">
              <Copy className="w-3.5 h-3.5" /> Copy
            </button>
            {tab === 'app' && (
              <button type="button" onClick={() => void handleBatchCopyOrMove('move')} className="px-2.5 py-1.5 rounded-lg bg-white/10 text-xs flex items-center gap-1">
                <FolderInput className="w-3.5 h-3.5" /> Move
              </button>
            )}
            <button type="button" onClick={() => setConfirmDelete(selectedEntries)} className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs flex items-center gap-1">
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
        </div>
      )}

      {/* Quick Folder Chips for Vyc Versa Storage */}
      {tab === 'app' && !appFolder && (
        <div className="grid grid-cols-3 gap-2">
          {APP_STORAGE_FOLDERS.map((folder) => (
            <button key={folder} type="button" onClick={() => setAppFolder(folder)} className="vyc-glass-card rounded-2xl p-3 text-left hover:border-[var(--vyc-accent)] transition-colors">
              <Folder className="w-4 h-4 text-[var(--vyc-accent)] mb-1" />
              <div className="text-xs font-semibold truncate">{folder}</div>
            </button>
          ))}
        </div>
      )}

      {renameTarget && (
        <div className={`${MonoSurface} p-3.5 space-y-2 border-[var(--vyc-accent)]`}>
          <div className="text-xs font-semibold">Rename "{renameTarget.name}"</div>
          <div className="flex gap-2">
            <input type="text" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} className={MonoInputClass} />
            <button type="button" className={MonoButtonPrimary} onClick={() => void handleRenameSubmit()}>Save</button>
            <button type="button" className={MonoButtonSecondary} onClick={() => setRenameTarget(null)}>Cancel</button>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className={`${MonoSurface} p-3.5 space-y-2 border-rose-500/40`}>
          <div className="text-xs font-semibold text-rose-400">
            Permanently delete {confirmDelete.length} item(s)?
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => void handleDeleteConfirmed()} className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold">
              Confirm Delete
            </button>
            <button type="button" className={MonoButtonSecondary} onClick={() => setConfirmDelete(null)}>Cancel</button>
          </div>
        </div>
      )}

      {/* File Preview & Metadata Sheet */}
      {previewEntry && (
        <div className={`${MonoSurface} p-4 space-y-3 border-[var(--vyc-accent)]`}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">{previewEntry.name}</div>
              <div className="text-[11px] opacity-65">
                {getExtension(previewEntry.name)} · {formatBytes(previewEntry.size)} · {previewEntry.mimeType}
              </div>
            </div>
            <button type="button" onClick={() => setPreviewEntry(null)} aria-label="Close preview" className="p-1.5 rounded-lg hover:bg-white/10">
              <X className="w-4 h-4" />
            </button>
          </div>

          {previewDataUrl && (
            <img src={previewDataUrl} alt={previewEntry.name} className="max-h-64 rounded-xl object-contain mx-auto border border-white/10" />
          )}
          {previewText && (
            <pre className="p-3 rounded-xl bg-black/40 text-xs overflow-auto max-h-56 whitespace-pre-wrap border border-white/10">
              {previewText}
            </pre>
          )}

          <div className="flex flex-wrap gap-2">
            {isAndroid && previewEntry.path && (
              <>
                <button type="button" className={MonoButtonPrimary} onClick={() => void fileManagerPlatform.openAppFile(previewEntry.path!, previewEntry.mimeType)}>
                  Open Externally
                </button>
                <button type="button" className={MonoButtonSecondary} onClick={() => void fileManagerPlatform.shareAppFile(previewEntry.path!, previewEntry.mimeType)}>
                  <Share2 className="w-3.5 h-3.5 inline mr-1" /> Share
                </button>
              </>
            )}
            {previewEntry.name.toLowerCase().endsWith('.zip') && previewEntry.path && (
              <button type="button" className={MonoButtonSecondary} onClick={() => void handleExtractZip(previewEntry)}>
                <Archive className="w-3.5 h-3.5 inline mr-1" /> Extract ZIP
              </button>
            )}
          </div>
        </div>
      )}

      {/* Entry List / Grid */}
      <div className={`${MonoSurface} p-3 ${viewMode === 'grid' ? 'grid grid-cols-2 sm:grid-cols-3 gap-2.5' : 'space-y-2'}`}>
        {loading ? (
          <div className="py-8 text-center text-xs opacity-65 col-span-full">Loading files...</div>
        ) : visibleEntries.length === 0 ? (
          <div className="py-8 text-center text-xs opacity-65 col-span-full">
            {tab === 'phone' && !isAndroid
              ? 'Tap "Pick Folder (SAF)" to browse a local folder on desktop, or open on Android for MediaStore & SAF access.'
              : 'No files or folders match your current view.'}
          </div>
        ) : (
          visibleEntries.map((entry) => {
            const isSelected = selectedIds.has(entry.id);
            return (
              <div
                key={entry.id}
                className={`flex ${viewMode === 'grid' ? 'flex-col justify-between p-3' : 'items-center justify-between p-2.5'} gap-2 rounded-xl transition-colors ${
                  isSelected ? 'bg-[var(--vyc-accent)]/20 border border-[var(--vyc-accent)]/50' : 'bg-white/5 hover:bg-white/10'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <button type="button" onClick={() => toggleSelect(entry.id)} aria-label={`Select ${entry.name}`} className="shrink-0 opacity-75 hover:opacity-100">
                    {isSelected ? <CheckSquare className="w-4 h-4 text-[var(--vyc-accent)]" /> : <Square className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    onClick={() => {
                      if (entry.isDirectory) {
                        if (tab === 'app') setAppFolder(entry.path || entry.name);
                        else if (entry.docId) setDocStack((s) => [...s, { docId: entry.docId, label: entry.name }]);
                      } else {
                        void handleOpenPreview(entry);
                      }
                    }}
                  >
                    <EntryIcon entry={entry} />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{entry.name}</div>
                      <div className="text-[11px] opacity-60">
                        {entry.isDirectory ? 'Folder' : `${getExtension(entry.name)} • ${formatBytes(entry.size)}`}
                      </div>
                    </div>
                  </button>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    title="Favorite"
                    onClick={() => toggleFavoriteFile(entry.id)}
                    className={`p-1.5 rounded-lg hover:bg-white/10 ${favoriteFileIds.has(entry.id) ? 'text-amber-400' : 'opacity-50 hover:opacity-100'}`}
                  >
                    <Star className="w-4 h-4" fill={favoriteFileIds.has(entry.id) ? 'currentColor' : 'none'} />
                  </button>
                  {!entry.isDirectory && (
                    <button type="button" title="Preview" onClick={() => void handleOpenPreview(entry)} className="p-1.5 rounded-lg hover:bg-white/10 opacity-75 hover:opacity-100">
                      <Eye className="w-4 h-4" />
                    </button>
                  )}
                  {tab === 'phone' && !entry.isDirectory && entry.uri && (
                    <button
                      type="button"
                      title="Import to Vyc Versa"
                      onClick={async () => {
                        const ok = await fileManagerPlatform.importDeviceUriToApp(entry.uri!, entry.name, 'Imported');
                        toast(ok ? `Imported "${entry.name}"` : 'Import failed.', ok ? 'success' : 'error');
                      }}
                      className="p-1.5 rounded-lg hover:bg-white/10 text-[var(--vyc-accent)]"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  )}
                  {tab === 'app' && entry.path && isAndroid && (
                    <button
                      type="button"
                      title="Rename"
                      onClick={() => {
                        setRenameTarget(entry);
                        setRenameValue(entry.name);
                      }}
                      className="p-1.5 rounded-lg hover:bg-white/10 opacity-75 hover:opacity-100"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}
                  {(entry.path || entry.uri || !isAndroid) && (
                    <button type="button" title="Delete" onClick={() => setConfirmDelete([entry])} className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
