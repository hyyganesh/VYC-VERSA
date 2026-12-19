import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  Check,
  Download,
  Folder,
  FolderPlus,
  Loader2,
  Paperclip,
  Send,
  Share2,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { APP_VERSION, getFeedbackApiUrl, SUPPORT_EMAIL } from '../services/appInfo';
import { nativeNotifications } from '../services/nativeNotifications';
import { ToolResultSummary } from '../services/navigationStack';
import { getResultBlobEntry, notify } from '../services/notifications';
import { downloadBlob, shareContent } from '../services/storage';
import {
  toolWorkspaceActions,
  WorkspaceFolder,
  WorkspaceItemState,
} from '../services/toolWorkspaceActions';
import { ToolDefinition } from '../types/tool';

interface ToolMiniActionBarProps {
  tool: ToolDefinition;
  resultSummary?: ToolResultSummary;
  animated?: boolean;
  canUndo?: boolean;
  onUndo?: () => void;
  onRestoreFromDelete?: () => void;
  onDeleteOutput?: () => void;
}

const SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 26,
  mass: 0.65,
};

function readFileAsDataUrl(file: File): Promise<string | undefined> {
  if (file.size > 512 * 1024) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(file);
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * WWDC25-inspired twin frosted Liquid Glass mini action pills shown on every tool:
 *  - Left pill:  Archive · Attach · Folder · Delete
 *  - Right pill: Undo · Send
 * Every action persists real state in toolWorkspaceActions and updates UI immediately.
 */
export const ToolMiniActionBar: React.FC<ToolMiniActionBarProps> = ({
  tool,
  resultSummary,
  animated = true,
  canUndo = false,
  onUndo,
  onRestoreFromDelete,
  onDeleteOutput,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [wsItem, setWsItem] = useState<WorkspaceItemState>(() =>
    toolWorkspaceActions.getItem(tool.id, tool.name, tool.description)
  );
  const [folders, setFolders] = useState<WorkspaceFolder[]>(() =>
    toolWorkspaceActions.getFolders()
  );
  const [undoCount, setUndoCount] = useState<number>(
    () => toolWorkspaceActions.getUndoStack(tool.id).length
  );

  // Modals
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [sendModalOpen, setSendModalOpen] = useState(false);

  // Folder creation state
  const [newFolderName, setNewFolderName] = useState('');
  const [folderError, setFolderError] = useState<string | null>(null);

  // Send modal state
  const [sendMode, setSendMode] = useState<'share' | 'email'>('share');
  const [sendRecipient, setSendRecipient] = useState(SUPPORT_EMAIL);
  const [sendMessage, setSendMessage] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isAttaching, setIsAttaching] = useState(false);

  const syncFromStore = () => {
    setWsItem(toolWorkspaceActions.getItem(tool.id, tool.name, tool.description));
    setFolders(toolWorkspaceActions.getFolders());
    setUndoCount(toolWorkspaceActions.getUndoStack(tool.id).length);
  };

  useEffect(() => {
    syncFromStore();
    setConfirmDeleteOpen(false);
    setFolderModalOpen(false);
    setSendModalOpen(false);
  }, [tool.id]);

  const currentSummaryText =
    resultSummary?.message || resultSummary?.summary || tool.description;

  // 1. ARCHIVE
  const handleArchive = () => {
    const res = toolWorkspaceActions.archiveItem(tool.id, tool.name, currentSummaryText);
    syncFromStore();
    notify({
      type: res.archived ? 'success' : 'info',
      title: res.archived ? 'Moved to Archive' : 'Restored from Archive',
      message: res.archived
        ? `${tool.name} moved to Archive. Tap Undo to reverse.`
        : `${tool.name} returned to active workspace.`,
    });
  };

  // 2. ATTACH (Device File Picker)
  const handleOpenAttachPicker = () => {
    fileInputRef.current?.click();
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setIsAttaching(true);
    try {
      const selected = Array.from(fileList);
      const prepared = await Promise.all(
        selected.map(async (f) => ({
          name: f.name,
          size: f.size,
          type: f.type || 'application/octet-stream',
          dataUrl: await readFileAsDataUrl(f),
        }))
      );
      const res = toolWorkspaceActions.attachFiles(
        tool.id,
        prepared,
        tool.name,
        currentSummaryText
      );
      syncFromStore();
      notify({
        type: 'success',
        title: `${res.addedCount} File${res.addedCount === 1 ? '' : 's'} Attached`,
        message: prepared.map((p) => p.name).join(', '),
      });
    } catch {
      notify({
        type: 'error',
        title: 'Attachment Failed',
        message: 'Could not read the selected file(s).',
      });
    } finally {
      setIsAttaching(false);
      e.target.value = '';
    }
  };

  const handleRemoveAttachment = (attachmentId: string) => {
    toolWorkspaceActions.removeAttachment(tool.id, attachmentId);
    syncFromStore();
    notify({
      type: 'info',
      title: 'Attachment Removed',
      message: 'Tap Undo to restore the attachment.',
    });
  };

  // 3. DELETE (with confirmation)
  const handleConfirmDelete = () => {
    setConfirmDeleteOpen(false);
    toolWorkspaceActions.deleteItem(tool.id, tool.name, currentSummaryText);
    onDeleteOutput?.();
    syncFromStore();
    notify({
      type: 'info',
      title: 'Deleted',
      message: `${tool.name} output deleted. Tap Undo to restore.`,
    });
  };

  // 4. FOLDER (Move + Create + Save to Device)
  const handleSelectFolder = (folderId: string) => {
    const res = toolWorkspaceActions.moveToFolder(
      tool.id,
      folderId,
      tool.name,
      currentSummaryText
    );
    if (!res.ok) {
      setFolderError(res.error || 'Could not move to folder.');
      return;
    }
    syncFromStore();
    setFolderModalOpen(false);
    notify({
      type: 'success',
      title: 'Moved to Folder',
      message: `Saved inside "${res.folderName}".`,
    });
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    setFolderError(null);
    const res = toolWorkspaceActions.createFolder(newFolderName);
    if (!res.ok || !res.folder) {
      setFolderError(res.error || 'Invalid folder name.');
      return;
    }
    setNewFolderName('');
    handleSelectFolder(res.folder.id);
  };

  const handleSaveOutputToDevice = async () => {
    try {
      if (resultSummary?.resultBlobKey) {
        const entry = getResultBlobEntry(resultSummary.resultBlobKey);
        if (entry) {
          downloadBlob(entry.blob, entry.fileName);
          notify({
            type: 'success',
            title: 'Saved to Device',
            message: `${entry.fileName} downloaded.`,
          });
          return;
        }
      }
      if (resultSummary?.fileUri) {
        await nativeNotifications.openDownloadedFile(
          resultSummary.fileUri,
          resultSummary.fileMime
        );
        return;
      }

      const timestamp = new Date().toISOString();
      const lines = [
        `Vyc Versa — ${tool.name}`,
        `Folder: ${folders.find((f) => f.id === wsItem.folderId)?.name || 'Inbox'}`,
        `Saved: ${timestamp}`,
        '',
        resultSummary?.title ? `Result: ${resultSummary.title}` : `Tool: ${tool.name}`,
        currentSummaryText,
        wsItem.attachments.length > 0
          ? `Attachments: ${wsItem.attachments.map((a) => `${a.name} (${formatBytes(a.size)})`).join(', ')}`
          : '',
      ].filter(Boolean);

      const safeSlug = tool.id.replace(/[^a-z0-9-_]/gi, '-').toLowerCase();
      const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
      downloadBlob(blob, `vyc-versa-${safeSlug}.txt`);
      notify({
        type: 'success',
        title: 'File Saved',
        message: `vyc-versa-${safeSlug}.txt downloaded to your device.`,
      });
    } catch {
      notify({
        type: 'error',
        title: 'Save Failed',
        message: 'Could not save the current output right now.',
      });
    }
  };

  // 5. UNDO (Reverses Archive, Delete, Folder Move, Attach, or Output Clear)
  const handleUndo = () => {
    const wsUndo = toolWorkspaceActions.undoLastAction(tool.id);
    if (wsUndo.ok) {
      if (wsUndo.undoneAction === 'delete') {
        onRestoreFromDelete?.();
      }
      syncFromStore();
      notify({
        type: 'success',
        title: 'Undone',
        message: `Reverted: ${wsUndo.label || 'Previous action'}.`,
      });
      return;
    }
    if (canUndo && onUndo) {
      onUndo();
      return;
    }
    const active = document.activeElement as HTMLElement | null;
    if (
      active &&
      (active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.isContentEditable)
    ) {
      const ok = document.execCommand?.('undo');
      if (ok) {
        notify({ type: 'info', title: 'Undone', message: 'Reverted your last edit.' });
        return;
      }
    }
    notify({
      type: 'info',
      title: 'Nothing to Undo',
      message: 'No recent actions to reverse.',
    });
  };

  // 6. SEND (Opens Send/Share sheet with validation, loading state, duplicate guard & real dispatch)
  const handleOpenSend = () => {
    const defaultText = [
      resultSummary?.title || `${tool.name} — Vyc Versa`,
      currentSummaryText,
      wsItem.attachments.length > 0
        ? `Attached files: ${wsItem.attachments.map((a) => a.name).join(', ')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
    setSendMessage(defaultText);
    setSendError(null);
    setSendModalOpen(true);
  };

  const handleExecuteSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSending) return;
    setSendError(null);

    const trimmedMsg = sendMessage.trim();
    if (!trimmedMsg) {
      setSendError('Please enter a message or output to send.');
      return;
    }

    if (sendMode === 'email') {
      const trimmedEmail = sendRecipient.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        setSendError('Please enter a valid recipient email address.');
        return;
      }
    }

    setIsSending(true);
    try {
      if (sendMode === 'share') {
        const shareTitle = resultSummary?.title || `${tool.name} — Vyc Versa`;
        const res = await shareContent(shareTitle, trimmedMsg);
        if (res === 'failed') {
          setSendError('Native share and clipboard are unavailable on this browser.');
          return;
        }
        toolWorkspaceActions.markSent(tool.id, tool.name, trimmedMsg);
        syncFromStore();
        setSendModalOpen(false);
        notify({
          type: 'success',
          title: res === 'shared' ? 'Sent via Share Sheet' : 'Copied to Share',
          message:
            res === 'shared'
              ? `${tool.name} output shared successfully.`
              : 'Output copied to clipboard so you can paste & send anywhere.',
        });
      } else {
        const endpoint = getFeedbackApiUrl();
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: 'Tool Output',
            subject: `[${tool.name}] Shared Output`,
            message: `${trimmedMsg}\n\nRecipient: ${sendRecipient.trim()}\nFolder: ${activeFolder?.name || 'Inbox'}`,
            contactEmail: sendRecipient.trim(),
            appVersion: APP_VERSION,
            platform: 'web-app',
            submittedAt: new Date().toISOString(),
          }),
        });
        if (!response.ok) {
          const text = await response.text().catch(() => '');
          throw new Error(text || `Send failed with HTTP ${response.status}`);
        }
        toolWorkspaceActions.markSent(tool.id, tool.name, trimmedMsg);
        syncFromStore();
        setSendModalOpen(false);
        notify({
          type: 'success',
          title: 'Sent Successfully',
          message: `Dispatched to ${sendRecipient.trim()}.`,
        });
      }
    } catch (err) {
      setSendError(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to send. Please check your connection and try again.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const activeFolder = folders.find((f) => f.id === wsItem.folderId) || folders[0];
  const hasUndoAvailable = undoCount > 0 || canUndo;
  const iconColorStyle = { color: 'var(--vyc-accent, #0ea5e9)' };

  return (
    <>
      {/* Real Device File Picker Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFilesSelected}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {confirmDeleteOpen && (
          <motion.div
            key="mini-bar-delete-backdrop"
            initial={animated ? { opacity: 0 } : { opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={animated ? { opacity: 0 } : { opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setConfirmDeleteOpen(false)}
            className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="vyc-delete-output-title"
          >
            <motion.div
              initial={animated ? { opacity: 0, scale: 0.92, y: 12 } : { opacity: 1 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={animated ? { opacity: 0, scale: 0.94, y: 8 } : { opacity: 0 }}
              transition={animated ? SPRING : { duration: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="vyc-lg-surface vyc-glass-card w-full max-w-[300px] rounded-[26px] p-5 text-center space-y-4"
            >
              <div className="w-11 h-11 mx-auto rounded-full bg-rose-500/14 text-rose-500 flex items-center justify-center border border-rose-500/25">
                <Trash2 className="w-5 h-5" strokeWidth={2} />
              </div>
              <div className="space-y-1">
                <h3 id="vyc-delete-output-title" className="text-sm font-bold text-[var(--vyc-ink)]">
                  Delete current item?
                </h3>
                <p className="text-xs text-[var(--vyc-ink-muted)] leading-relaxed">
                  Deletes the active output &amp; attachments for {tool.name}. You can restore it with Undo.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(false)}
                  className="vyc-lg-pill min-h-[40px] px-3 text-xs font-semibold text-[var(--vyc-ink)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="min-h-[40px] px-3 rounded-full bg-rose-500 text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(244,63,94,0.55)] active:scale-95 transition-transform"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Folder & Save Manager Modal */}
      <AnimatePresence>
        {folderModalOpen && (
          <motion.div
            key="mini-bar-folder-backdrop"
            initial={animated ? { opacity: 0 } : { opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={animated ? { opacity: 0 } : { opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setFolderModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="vyc-folder-modal-title"
          >
            <motion.div
              initial={animated ? { opacity: 0, scale: 0.92, y: 12 } : { opacity: 1 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={animated ? { opacity: 0, scale: 0.94, y: 8 } : { opacity: 0 }}
              transition={animated ? SPRING : { duration: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="vyc-lg-surface vyc-glass-card w-full max-w-[340px] rounded-[26px] p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Folder className="w-4 h-4" style={iconColorStyle} />
                  <h3 id="vyc-folder-modal-title" className="text-sm font-bold text-[var(--vyc-ink)]">
                    Move to Folder &amp; Save
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setFolderModalOpen(false)}
                  aria-label="Close folder dialog"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--vyc-ink-muted)] hover:text-[var(--vyc-ink)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                {folders.map((folder) => {
                  const selected = wsItem.folderId === folder.id;
                  return (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => handleSelectFolder(folder.id)}
                      className={`vyc-lg-pill px-3 py-2 text-xs font-semibold flex items-center justify-between gap-1.5 transition-all ${
                        selected
                          ? 'ring-2 ring-[var(--vyc-accent,#0ea5e9)] text-[var(--vyc-ink)]'
                          : 'text-[var(--vyc-ink-muted)] hover:text-[var(--vyc-ink)]'
                      }`}
                    >
                      <span className="truncate">{folder.name}</span>
                      {selected && <Check className="w-3.5 h-3.5 shrink-0" style={iconColorStyle} />}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleCreateFolder} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => {
                    setNewFolderName(e.target.value);
                    setFolderError(null);
                  }}
                  placeholder="New folder name..."
                  aria-label="New folder name"
                  className="vyc-lg-pill flex-1 min-w-0 h-9 px-3 text-xs text-[var(--vyc-ink)] placeholder:text-[var(--vyc-ink-muted)] focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Create folder"
                  className="vyc-dock-plus-fab h-9 px-3 rounded-full inline-flex items-center gap-1 text-xs font-semibold shrink-0"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>
              {folderError && <p className="text-[11px] text-rose-500">{folderError}</p>}

              {wsItem.attachments.length > 0 && (
                <div className="pt-2 border-t border-black/10 dark:border-white/10 space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--vyc-ink-muted)]">
                    Attached Files ({wsItem.attachments.length})
                  </div>
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {wsItem.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-[11px]"
                      >
                        <span className="truncate text-[var(--vyc-ink)]">
                          {att.name} ({formatBytes(att.size)})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveAttachment(att.id)}
                          aria-label={`Remove ${att.name}`}
                          className="text-rose-500 hover:opacity-80 shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleSaveOutputToDevice}
                className="w-full vyc-lg-pill h-10 px-4 flex items-center justify-center gap-2 text-xs font-semibold text-[var(--vyc-ink)]"
              >
                <Download className="w-3.5 h-3.5" style={iconColorStyle} />
                <span>Save Output to Device</span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Send / Share Modal */}
      <AnimatePresence>
        {sendModalOpen && (
          <motion.div
            key="mini-bar-send-backdrop"
            initial={animated ? { opacity: 0 } : { opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={animated ? { opacity: 0 } : { opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => !isSending && setSendModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="vyc-send-modal-title"
          >
            <motion.div
              initial={animated ? { opacity: 0, scale: 0.92, y: 12 } : { opacity: 1 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={animated ? { opacity: 0, scale: 0.94, y: 8 } : { opacity: 0 }}
              transition={animated ? SPRING : { duration: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="vyc-lg-surface vyc-glass-card w-full max-w-[350px] rounded-[26px] p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Send className="w-4 h-4" style={iconColorStyle} />
                  <h3 id="vyc-send-modal-title" className="text-sm font-bold text-[var(--vyc-ink)]">
                    Send Output
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={isSending}
                  onClick={() => setSendModalOpen(false)}
                  aria-label="Close send dialog"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--vyc-ink-muted)] hover:text-[var(--vyc-ink)] disabled:opacity-40"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.06]">
                <button
                  type="button"
                  onClick={() => {
                    setSendMode('share');
                    setSendError(null);
                  }}
                  className={`py-1.5 rounded-full text-[11px] font-semibold transition-colors ${
                    sendMode === 'share'
                      ? 'bg-white dark:bg-white/15 text-[var(--vyc-ink)] shadow-sm'
                      : 'text-[var(--vyc-ink-muted)]'
                  }`}
                >
                  Share Sheet
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSendMode('email');
                    setSendError(null);
                  }}
                  className={`py-1.5 rounded-full text-[11px] font-semibold transition-colors ${
                    sendMode === 'email'
                      ? 'bg-white dark:bg-white/15 text-[var(--vyc-ink)] shadow-sm'
                      : 'text-[var(--vyc-ink-muted)]'
                  }`}
                >
                  Send via Email
                </button>
              </div>

              <form onSubmit={handleExecuteSend} className="space-y-3">
                {sendMode === 'email' && (
                  <input
                    type="email"
                    value={sendRecipient}
                    onChange={(e) => setSendRecipient(e.target.value)}
                    placeholder="Recipient email..."
                    aria-label="Recipient email"
                    className="vyc-lg-pill w-full h-9 px-3 text-xs text-[var(--vyc-ink)] placeholder:text-[var(--vyc-ink-muted)] focus:outline-none"
                  />
                )}

                <textarea
                  rows={4}
                  value={sendMessage}
                  onChange={(e) => setSendMessage(e.target.value)}
                  placeholder="Enter output or notes to send..."
                  aria-label="Message content"
                  className="w-full rounded-2xl p-3 text-xs bg-white/75 dark:bg-white/[0.07] border border-black/10 dark:border-white/15 text-[var(--vyc-ink)] placeholder:text-[var(--vyc-ink-muted)] focus:outline-none resize-none"
                />

                {sendError && <p className="text-[11px] text-rose-500">{sendError}</p>}

                <button
                  type="submit"
                  disabled={isSending}
                  className="vyc-dock-plus-fab w-full h-10 rounded-full inline-flex items-center justify-center gap-2 text-xs font-semibold disabled:opacity-60"
                >
                  {isSending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      {sendMode === 'share' ? (
                        <Share2 className="w-3.5 h-3.5" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>{sendMode === 'share' ? 'Share Now' : 'Send Now'}</span>
                    </>
                  )}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Twin Frosted Liquid Glass Mini Action Pills */}
      <motion.div
        initial={animated ? { opacity: 0, y: 14, scale: 0.94 } : { opacity: 1 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={animated ? { opacity: 0, y: 10, scale: 0.94 } : { opacity: 0 }}
        transition={animated ? SPRING : { duration: 0 }}
        className="fixed inset-x-0 bottom-[calc(88px+env(safe-area-inset-bottom,0px))] z-30 pointer-events-none pl-4 pr-[86px] sm:px-6"
        aria-label="Tool quick actions"
      >
        <div className="max-w-4xl mx-auto flex flex-col gap-1.5">
          {/* Live Status Chip (shown when archived, attached, or filed outside Inbox) */}
          {(wsItem.archived || wsItem.attachments.length > 0 || wsItem.folderId !== 'inbox') && (
            <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
              {wsItem.folderId !== 'inbox' && activeFolder && (
                <button
                  type="button"
                  onClick={() => setFolderModalOpen(true)}
                  className="vyc-tool-mini-pill px-2.5 py-1 text-[10px] font-semibold text-[var(--vyc-ink)] inline-flex items-center gap-1"
                >
                  <Folder className="w-3 h-3" style={iconColorStyle} />
                  <span>{activeFolder.name}</span>
                </button>
              )}
              {wsItem.archived && (
                <button
                  type="button"
                  onClick={handleArchive}
                  className="vyc-tool-mini-pill px-2.5 py-1 text-[10px] font-semibold text-[var(--vyc-ink)] inline-flex items-center gap-1"
                >
                  <Archive className="w-3 h-3" style={iconColorStyle} />
                  <span>Archived (Tap to restore)</span>
                </button>
              )}
              {wsItem.attachments.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFolderModalOpen(true)}
                  className="vyc-tool-mini-pill px-2.5 py-1 text-[10px] font-semibold text-[var(--vyc-ink)] inline-flex items-center gap-1"
                >
                  <Paperclip className="w-3 h-3" style={iconColorStyle} />
                  <span>
                    {wsItem.attachments.length} file{wsItem.attachments.length === 1 ? '' : 's'}
                  </span>
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            {/* Left Pill: Archive · Attach · Folder · Delete */}
            <div className="vyc-tool-mini-pill pointer-events-auto h-[42px] px-1.5 flex items-center gap-0.5">
              <motion.button
                type="button"
                whileHover={animated ? { scale: 1.08 } : undefined}
                whileTap={animated ? { scale: 0.86 } : undefined}
                transition={SPRING}
                onClick={handleArchive}
                aria-label={wsItem.archived ? 'Restore from archive' : 'Archive current item'}
                aria-pressed={wsItem.archived}
                title={wsItem.archived ? 'Unarchive' : 'Archive'}
                style={iconColorStyle}
                className={`touch-manipulation cursor-pointer w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/[0.04] dark:hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vyc-accent,#0ea5e9)] ${
                  wsItem.archived ? 'bg-black/[0.06] dark:bg-white/[0.12]' : ''
                }`}
              >
                <Archive className="w-[17px] h-[17px]" strokeWidth={1.95} />
              </motion.button>

              <motion.button
                type="button"
                whileHover={animated ? { scale: 1.08 } : undefined}
                whileTap={animated ? { scale: 0.86 } : undefined}
                transition={SPRING}
                onClick={handleOpenAttachPicker}
                disabled={isAttaching}
                aria-label="Attach files"
                title="Attach file"
                style={iconColorStyle}
                className="touch-manipulation cursor-pointer relative w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/[0.04] dark:hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vyc-accent,#0ea5e9)]"
              >
                {isAttaching ? (
                  <Loader2 className="w-[17px] h-[17px] animate-spin" />
                ) : (
                  <Paperclip className="w-[17px] h-[17px]" strokeWidth={1.95} />
                )}
                {wsItem.attachments.length > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[var(--vyc-accent,#0ea5e9)]" />
                )}
              </motion.button>

              <motion.button
                type="button"
                whileHover={animated ? { scale: 1.08 } : undefined}
                whileTap={animated ? { scale: 0.86 } : undefined}
                transition={SPRING}
                onClick={() => {
                  setFolderError(null);
                  setFolderModalOpen(true);
                }}
                aria-label="Open folders and save options"
                title="Folders & Save"
                style={iconColorStyle}
                className="touch-manipulation cursor-pointer w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/[0.04] dark:hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vyc-accent,#0ea5e9)]"
              >
                <Folder className="w-[17px] h-[17px]" strokeWidth={1.95} />
              </motion.button>

              <motion.button
                type="button"
                whileHover={animated ? { scale: 1.08 } : undefined}
                whileTap={animated ? { scale: 0.86 } : undefined}
                transition={SPRING}
                onClick={() => setConfirmDeleteOpen(true)}
                aria-label="Delete current item"
                title="Delete"
                className="touch-manipulation cursor-pointer w-9 h-9 rounded-full flex items-center justify-center text-rose-500 hover:bg-rose-500/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
              >
                <Trash2 className="w-[17px] h-[17px]" strokeWidth={1.95} />
              </motion.button>
            </div>

            {/* Right Pill: Undo · Send */}
            <div className="vyc-tool-mini-pill pointer-events-auto h-[42px] px-1.5 flex items-center gap-0.5">
              <motion.button
                type="button"
                whileHover={animated ? { scale: 1.08 } : undefined}
                whileTap={animated ? { scale: 0.86 } : undefined}
                transition={SPRING}
                onClick={handleUndo}
                aria-label="Undo last action"
                title="Undo"
                style={iconColorStyle}
                className={`touch-manipulation cursor-pointer w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/[0.04] dark:hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vyc-accent,#0ea5e9)] ${
                  hasUndoAvailable ? 'opacity-100' : 'opacity-55'
                }`}
              >
                <Undo2 className="w-[17px] h-[17px]" strokeWidth={1.95} />
              </motion.button>

              <motion.button
                type="button"
                whileHover={animated ? { scale: 1.08 } : undefined}
                whileTap={animated ? { scale: 0.86 } : undefined}
                transition={SPRING}
                onClick={handleOpenSend}
                aria-label="Send or share output"
                title="Send"
                style={iconColorStyle}
                className="touch-manipulation cursor-pointer w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/[0.04] dark:hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vyc-accent,#0ea5e9)]"
              >
                <Send className="w-[17px] h-[17px]" strokeWidth={1.95} />
              </motion.button>
            </div>
          </div>
        </div>
      </motion.div>
    </>
  );
};
