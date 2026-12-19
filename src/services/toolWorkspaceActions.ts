export interface WorkspaceFolder {
  id: string;
  name: string;
  createdAt: number;
}

export interface WorkspaceAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  dataUrl?: string;
  attachedAt: number;
}

export interface WorkspaceItemState {
  id: string;
  toolId: string;
  title: string;
  summaryText: string;
  folderId: string;
  archived: boolean;
  deleted: boolean;
  attachments: WorkspaceAttachment[];
  lastSentAt?: number;
  updatedAt: number;
}

export type WorkspaceUndoActionType =
  | 'archive'
  | 'delete'
  | 'move-folder'
  | 'attach'
  | 'detach';

export interface WorkspaceUndoEntry {
  id: string;
  toolId: string;
  actionType: WorkspaceUndoActionType;
  label: string;
  previousState: WorkspaceItemState;
  createdAt: number;
}

interface WorkspaceStoreData {
  folders: WorkspaceFolder[];
  items: Record<string, WorkspaceItemState>;
  undoStack: WorkspaceUndoEntry[];
}

const STORAGE_KEY = 'vyc_versa_workspace_actions_v1';
const MAX_UNDO_ENTRIES = 25;

const DEFAULT_FOLDERS: WorkspaceFolder[] = [
  { id: 'inbox', name: 'Inbox', createdAt: 1 },
  { id: 'work', name: 'Work', createdAt: 2 },
  { id: 'personal', name: 'Personal', createdAt: 3 },
  { id: 'exports', name: 'Exports', createdAt: 4 },
];

function createDefaultItem(toolId: string, title: string, summaryText = ''): WorkspaceItemState {
  return {
    id: `ws-${toolId}`,
    toolId,
    title,
    summaryText,
    folderId: 'inbox',
    archived: false,
    deleted: false,
    attachments: [],
    updatedAt: Date.now(),
  };
}

function cloneItem(item: WorkspaceItemState): WorkspaceItemState {
  return {
    ...item,
    attachments: item.attachments.map((att) => ({ ...att })),
  };
}

function readStore(): WorkspaceStoreData {
  try {
    if (typeof localStorage === 'undefined') {
      return { folders: [...DEFAULT_FOLDERS], items: {}, undoStack: [] };
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { folders: [...DEFAULT_FOLDERS], items: {}, undoStack: [] };
    }
    const parsed = JSON.parse(raw) as Partial<WorkspaceStoreData>;
    const folders =
      Array.isArray(parsed.folders) && parsed.folders.length > 0
        ? parsed.folders
        : [...DEFAULT_FOLDERS];
    const items =
      parsed.items && typeof parsed.items === 'object' ? parsed.items : {};
    const undoStack = Array.isArray(parsed.undoStack) ? parsed.undoStack : [];
    return { folders, items, undoStack };
  } catch {
    return { folders: [...DEFAULT_FOLDERS], items: {}, undoStack: [] };
  }
}

function writeStore(data: WorkspaceStoreData): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export const toolWorkspaceActions = {
  getFolders(): WorkspaceFolder[] {
    return readStore().folders;
  },

  createFolder(name: string): { ok: boolean; folder?: WorkspaceFolder; error?: string } {
    const trimmed = name.trim();
    if (!trimmed) {
      return { ok: false, error: 'Please enter a folder name.' };
    }
    const store = readStore();
    const duplicate = store.folders.find(
      (f) => f.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: `Folder "${duplicate.name}" already exists.` };
    }
    const folder: WorkspaceFolder = {
      id: `folder-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed.slice(0, 32),
      createdAt: Date.now(),
    };
    store.folders.push(folder);
    writeStore(store);
    return { ok: true, folder };
  },

  getItem(toolId: string, fallbackTitle: string, fallbackSummary = ''): WorkspaceItemState {
    const store = readStore();
    const existing = store.items[toolId];
    if (existing) return cloneItem(existing);
    return createDefaultItem(toolId, fallbackTitle, fallbackSummary);
  },

  getArchivedItems(): WorkspaceItemState[] {
    const store = readStore();
    return Object.values(store.items)
      .filter((item) => item.archived && !item.deleted)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },

  getUndoStack(toolId?: string): WorkspaceUndoEntry[] {
    const store = readStore();
    return toolId
      ? store.undoStack.filter((e) => e.toolId === toolId)
      : store.undoStack;
  },

  archiveItem(
    toolId: string,
    title: string,
    summaryText = ''
  ): { item: WorkspaceItemState; archived: boolean } {
    const store = readStore();
    const current = store.items[toolId]
      ? cloneItem(store.items[toolId])
      : createDefaultItem(toolId, title, summaryText);

    const prev = cloneItem(current);
    const nextArchived = !current.archived;
    current.archived = nextArchived;
    current.deleted = false;
    current.title = title || current.title;
    current.summaryText = summaryText || current.summaryText;
    current.updatedAt = Date.now();

    store.items[toolId] = current;
    store.undoStack.push({
      id: `undo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      toolId,
      actionType: 'archive',
      label: nextArchived ? 'Archived item' : 'Unarchived item',
      previousState: prev,
      createdAt: Date.now(),
    });
    if (store.undoStack.length > MAX_UNDO_ENTRIES) {
      store.undoStack = store.undoStack.slice(-MAX_UNDO_ENTRIES);
    }
    writeStore(store);
    return { item: cloneItem(current), archived: nextArchived };
  },

  deleteItem(
    toolId: string,
    title: string,
    summaryText = ''
  ): { item: WorkspaceItemState } {
    const store = readStore();
    const current = store.items[toolId]
      ? cloneItem(store.items[toolId])
      : createDefaultItem(toolId, title, summaryText);

    const prev = cloneItem(current);
    current.deleted = true;
    current.archived = false;
    current.attachments = [];
    current.updatedAt = Date.now();

    store.items[toolId] = current;
    store.undoStack.push({
      id: `undo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      toolId,
      actionType: 'delete',
      label: 'Deleted item',
      previousState: prev,
      createdAt: Date.now(),
    });
    if (store.undoStack.length > MAX_UNDO_ENTRIES) {
      store.undoStack = store.undoStack.slice(-MAX_UNDO_ENTRIES);
    }
    writeStore(store);
    return { item: cloneItem(current) };
  },

  moveToFolder(
    toolId: string,
    folderId: string,
    title: string,
    summaryText = ''
  ): { ok: boolean; item?: WorkspaceItemState; folderName?: string; error?: string } {
    const store = readStore();
    const targetFolder = store.folders.find((f) => f.id === folderId);
    if (!targetFolder) {
      return { ok: false, error: 'Selected folder does not exist.' };
    }
    const current = store.items[toolId]
      ? cloneItem(store.items[toolId])
      : createDefaultItem(toolId, title, summaryText);

    const prev = cloneItem(current);
    current.folderId = targetFolder.id;
    current.deleted = false;
    current.title = title || current.title;
    current.summaryText = summaryText || current.summaryText;
    current.updatedAt = Date.now();

    store.items[toolId] = current;
    store.undoStack.push({
      id: `undo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      toolId,
      actionType: 'move-folder',
      label: `Moved to ${targetFolder.name}`,
      previousState: prev,
      createdAt: Date.now(),
    });
    if (store.undoStack.length > MAX_UNDO_ENTRIES) {
      store.undoStack = store.undoStack.slice(-MAX_UNDO_ENTRIES);
    }
    writeStore(store);
    return { ok: true, item: cloneItem(current), folderName: targetFolder.name };
  },

  attachFiles(
    toolId: string,
    files: Array<{ name: string; size: number; type: string; dataUrl?: string }>,
    title: string,
    summaryText = ''
  ): { item: WorkspaceItemState; addedCount: number } {
    const store = readStore();
    const current = store.items[toolId]
      ? cloneItem(store.items[toolId])
      : createDefaultItem(toolId, title, summaryText);

    const prev = cloneItem(current);
    const added: WorkspaceAttachment[] = files.map((file, index) => ({
      id: `att-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      size: file.size,
      type: file.type || 'application/octet-stream',
      dataUrl: file.dataUrl,
      attachedAt: Date.now(),
    }));

    current.attachments = [...current.attachments, ...added];
    current.deleted = false;
    current.updatedAt = Date.now();

    store.items[toolId] = current;
    store.undoStack.push({
      id: `undo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      toolId,
      actionType: 'attach',
      label: `Attached ${added.length} file(s)`,
      previousState: prev,
      createdAt: Date.now(),
    });
    if (store.undoStack.length > MAX_UNDO_ENTRIES) {
      store.undoStack = store.undoStack.slice(-MAX_UNDO_ENTRIES);
    }
    writeStore(store);
    return { item: cloneItem(current), addedCount: added.length };
  },

  removeAttachment(toolId: string, attachmentId: string): WorkspaceItemState {
    const store = readStore();
    const current = store.items[toolId]
      ? cloneItem(store.items[toolId])
      : createDefaultItem(toolId, toolId);

    const prev = cloneItem(current);
    current.attachments = current.attachments.filter((a) => a.id !== attachmentId);
    current.updatedAt = Date.now();

    store.items[toolId] = current;
    store.undoStack.push({
      id: `undo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      toolId,
      actionType: 'detach',
      label: 'Removed attachment',
      previousState: prev,
      createdAt: Date.now(),
    });
    if (store.undoStack.length > MAX_UNDO_ENTRIES) {
      store.undoStack = store.undoStack.slice(-MAX_UNDO_ENTRIES);
    }
    writeStore(store);
    return cloneItem(current);
  },

  markSent(toolId: string, title: string, summaryText = ''): WorkspaceItemState {
    const store = readStore();
    const current = store.items[toolId]
      ? cloneItem(store.items[toolId])
      : createDefaultItem(toolId, title, summaryText);
    current.lastSentAt = Date.now();
    current.updatedAt = Date.now();
    store.items[toolId] = current;
    writeStore(store);
    return cloneItem(current);
  },

  undoLastAction(toolId: string): {
    ok: boolean;
    restoredItem?: WorkspaceItemState;
    undoneAction?: WorkspaceUndoActionType;
    label?: string;
  } {
    const store = readStore();
    const idx = [...store.undoStack]
      .reverse()
      .findIndex((entry) => entry.toolId === toolId);
    if (idx === -1) {
      return { ok: false };
    }
    const realIdx = store.undoStack.length - 1 - idx;
    const [entry] = store.undoStack.splice(realIdx, 1);
    const restored = cloneItem(entry.previousState);
    restored.updatedAt = Date.now();
    store.items[toolId] = restored;
    writeStore(store);
    return {
      ok: true,
      restoredItem: cloneItem(restored),
      undoneAction: entry.actionType,
      label: entry.label,
    };
  },

  clearAllForTests(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  },
};
