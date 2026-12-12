import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Edit3,
  File,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  Music,
  RefreshCw,
  Search,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface } from '../../components/ToolShell';
import { APP_STORAGE_FOLDERS, FileEntryItem, fileManagerPlatform } from '../../platform/fileManager';
import { notify, NotificationType } from '../../services/notifications';
import { blobToBase64 } from '../../services/storage';

function toast(title: string, type: NotificationType = 'info'): void {
  notify({ type, title, source: 'File Manager' });
}

interface FileManagerPanelProps {
  onLogHistory?: (summary: string) => void;
}

type ManagerTab = 'app' | 'phone';
type SortBy = 'name' | 'date' | 'size';
type TypeFilter = 'all' | 'folders' | 'images' | 'pdf' | 'audio' | 'docs';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function matchesFilter(entry: FileEntryItem, filter: TypeFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'folders') return entry.isDirectory;
  if (entry.isDirectory) return false;
  const mime = (entry.mimeType || '').toLowerCase();
  const name = entry.name.toLowerCase();
  if (filter === 'images') return mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/.test(name);
  if (filter === 'pdf') return mime === 'application/pdf' || name.endsWith('.pdf');
  if (filter === 'audio') return mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac)$/.test(name);
  return (
    mime.startsWith('text/') ||
    /\.(txt|md|json|csv|docx?|xlsx?|pptx?)$/.test(name)
  );
}

function EntryIcon({ entry }: { entry: FileEntryItem }) {
  if (entry.isDirectory) return <Folder className="w-5 h-5 shrink-0 text-[var(--vyc-accent)]" />;
  const mime = (entry.mimeType || '').toLowerCase();
  const name = entry.name.toLowerCase();
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/.test(name)) {
    return <ImageIcon className="w-5 h-5 shrink-0 text-sky-400" />;
  }
  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return <FileText className="w-5 h-5 shrink-0 text-rose-400" />;
  }
  if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a)$/.test(name)) {
    return <Music className="w-5 h-5 shrink-0 text-emerald-400" />;
  }
  return <File className="w-5 h-5 shrink-0 opacity-75" />;
}

export const FileManagerPanel: React.FC<FileManagerPanelProps> = ({ onLogHistory }) => {
  const isAndroid = fileManagerPlatform.isNativeAndroid();
  const [tab, setTab] = useState<ManagerTab>('app');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('name');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [loading, setLoading] = useState(false);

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
  const [phoneMode, setPhoneMode] = useState<'saf' | 'downloads'>('downloads');

  // Pending destructive confirmation
  const [confirmDelete, setConfirmDelete] = useState<FileEntryItem | null>(null);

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
          const items = await fileManagerPlatform.listMediaDownloads();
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
  }, [docStack, isAndroid, phoneMode, treeUri]);

  useEffect(() => {
    if (tab === 'app') {
      void loadAppFiles(appFolder);
    } else {
      void loadPhoneFiles();
    }
  }, [tab, appFolder, loadAppFiles, loadPhoneFiles]);

  const visibleEntries = useMemo(() => {
    const raw = tab === 'app' ? appEntries : phoneEntries;
    const q = search.trim().toLowerCase();
    return raw
      .filter((e) => (!q || e.name.toLowerCase().includes(q)) && matchesFilter(e, typeFilter))
      .sort((a, b) => {
        if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
        if (sortBy === 'date') return (b.modifiedAt || 0) - (a.modifiedAt || 0);
        if (sortBy === 'size') return (b.size || 0) - (a.size || 0);
        return a.name.localeCompare(b.name);
      });
  }, [tab, appEntries, phoneEntries, search, typeFilter, sortBy]);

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
      toast('Device folder connected.', 'success');
      return;
    }

    // Web File System Access API fallback (desktop Chromium browsers)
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
      // User cancelled picker
    }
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
    if (!confirmDelete) return;
    let ok = false;
    if (confirmDelete.source === 'app') {
      if (isAndroid && confirmDelete.path) {
        ok = await fileManagerPlatform.deleteAppEntry(confirmDelete.path);
      } else {
        setWebSandboxFiles((prev) => prev.filter((item) => item.id !== confirmDelete.id));
        ok = true;
      }
      if (ok) await loadAppFiles(appFolder);
    } else if (isAndroid && confirmDelete.uri) {
      ok = await fileManagerPlatform.deleteDeviceUri(confirmDelete.uri);
      if (ok) await loadPhoneFiles();
    }
    toast(ok ? `Deleted "${confirmDelete.name}"` : 'Could not delete item.', ok ? 'success' : 'error');
    if (ok) onLogHistory?.(`Deleted ${confirmDelete.name}`);
    setConfirmDelete(null);
  };

  const handleImportFromPhone = async (entry: FileEntryItem) => {
    if (!entry.uri) return;
    const ok = await fileManagerPlatform.importDeviceUriToApp(entry.uri, entry.name, 'Imported');
    if (ok) {
      toast(`Imported "${entry.name}" into Vyc Versa/Imported`, 'success');
      onLogHistory?.(`Imported ${entry.name} to Vyc Versa Files`);
    } else {
      toast('Import failed.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Mode Switcher */}
      <div className={`${MonoSurface} p-2 flex gap-2`}>
        <button
          type="button"
          onClick={() => setTab('app')}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
            tab === 'app'
              ? 'bg-[var(--vyc-accent)] text-white shadow-sm'
              : 'hover:bg-white/5 opacity-80'
          }`}
        >
          <HardDrive className="w-4 h-4" />
          Vyc Versa Files
        </button>
        <button
          type="button"
          onClick={() => setTab('phone')}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
            tab === 'phone'
              ? 'bg-[var(--vyc-accent)] text-white shadow-sm'
              : 'hover:bg-white/5 opacity-80'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          Phone Files
        </button>
      </div>

      {/* Toolbar: Search + Sort + Filter */}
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
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['all', 'folders', 'images', 'pdf', 'audio', 'docs'] as TypeFilter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setTypeFilter(f)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium capitalize border transition-colors ${
                typeFilter === f
                  ? 'bg-[var(--vyc-accent)] text-white border-transparent'
                  : 'border-white/10 opacity-75 hover:opacity-100'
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
              Upload File
              <input
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleUploadIntoApp(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
            <button type="button" className={MonoButtonSecondary} onClick={() => void loadAppFiles(appFolder)}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2 items-center pt-1">
            <button type="button" className={MonoButtonPrimary} onClick={() => void handlePickDeviceFolder()}>
              <FolderOpen className="w-3.5 h-3.5 inline mr-1.5" />
              Pick Device Folder
            </button>
            <button
              type="button"
              className={MonoButtonSecondary}
              onClick={() => {
                setPhoneMode('downloads');
                setDocStack([]);
              }}
            >
              <Download className="w-3.5 h-3.5 inline mr-1" />
              Downloads
            </button>
            {phoneMode === 'saf' && docStack.length > 1 && (
              <button type="button" className={MonoButtonSecondary} onClick={() => setDocStack((s) => s.slice(0, -1))}>
                <ArrowLeft className="w-3.5 h-3.5 inline mr-1" />
                Up
              </button>
            )}
            <button type="button" className={MonoButtonSecondary} onClick={() => void loadPhoneFiles()}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        )}

        {showNewFolder && tab === 'app' && (
          <div className="flex gap-2 pt-1">
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name..."
              className={MonoInputClass}
            />
            <button type="button" className={MonoButtonPrimary} onClick={() => void handleCreateFolder()}>Create</button>
          </div>
        )}
      </div>

      {/* Quick Folder Chips for Vyc Versa Storage */}
      {tab === 'app' && !appFolder && (
        <div className="grid grid-cols-3 gap-2">
          {APP_STORAGE_FOLDERS.map((folder) => (
            <button
              key={folder}
              type="button"
              onClick={() => setAppFolder(folder)}
              className="vyc-glass-card rounded-2xl p-3 text-left hover:border-[var(--vyc-accent)] transition-colors"
            >
              <Folder className="w-4 h-4 text-[var(--vyc-accent)] mb-1" />
              <div className="text-xs font-semibold truncate">{folder}</div>
            </button>
          ))}
        </div>
      )}

      {/* Rename Modal Inline */}
      {renameTarget && (
        <div className={`${MonoSurface} p-3.5 space-y-2 border-[var(--vyc-accent)]`}>
          <div className="text-xs font-semibold">Rename "{renameTarget.name}"</div>
          <div className="flex gap-2">
            <input
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className={MonoInputClass}
            />
            <button type="button" className={MonoButtonPrimary} onClick={() => void handleRenameSubmit()}>Save</button>
            <button type="button" className={MonoButtonSecondary} onClick={() => setRenameTarget(null)}>Cancel</button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Inline */}
      {confirmDelete && (
        <div className={`${MonoSurface} p-3.5 space-y-2 border-rose-500/40`}>
          <div className="text-xs font-semibold text-rose-400">
            Permanently delete "{confirmDelete.name}"?
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleDeleteConfirmed()}
              className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold"
            >
              Confirm Delete
            </button>
            <button type="button" className={MonoButtonSecondary} onClick={() => setConfirmDelete(null)}>Cancel</button>
          </div>
        </div>
      )}

      {/* Entry List */}
      <div className={`${MonoSurface} p-3 space-y-2`}>
        {loading ? (
          <div className="py-8 text-center text-xs opacity-65">Loading files...</div>
        ) : visibleEntries.length === 0 ? (
          <div className="py-8 text-center text-xs opacity-65 space-y-1">
            <div>
              {tab === 'phone' && !isAndroid
                ? 'Tap "Pick Device Folder" to browse a local folder on desktop, or open on Android for Downloads & SAF storage.'
                : 'No files or folders match your current view.'}
            </div>
          </div>
        ) : (
          visibleEntries.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"
            >
              <button
                type="button"
                className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                onClick={() => {
                  if (entry.isDirectory) {
                    if (tab === 'app') {
                      setAppFolder(entry.path || entry.name);
                    } else if (entry.docId) {
                      setDocStack((s) => [...s, { docId: entry.docId, label: entry.name }]);
                    }
                  } else if (tab === 'app' && entry.path && isAndroid) {
                    void fileManagerPlatform.openAppFile(entry.path, entry.mimeType);
                  }
                }}
              >
                <EntryIcon entry={entry} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{entry.name}</div>
                  <div className="text-[11px] opacity-60">
                    {entry.isDirectory ? 'Folder' : formatBytes(entry.size)}
                    {entry.modifiedAt ? ` • ${new Date(entry.modifiedAt).toLocaleDateString()}` : ''}
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                {tab === 'phone' && !entry.isDirectory && entry.uri && (
                  <button
                    type="button"
                    title="Import to Vyc Versa"
                    onClick={() => void handleImportFromPhone(entry)}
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
                  <button
                    type="button"
                    title="Delete"
                    onClick={() => setConfirmDelete(entry)}
                    className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
