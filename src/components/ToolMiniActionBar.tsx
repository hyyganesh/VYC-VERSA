import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Folder, Send, Trash2, Undo2 } from 'lucide-react';
import { notify } from '../services/notifications';
import { ToolResultSummary } from '../services/navigationStack';
import { getResultBlobEntry } from '../services/notifications';
import { nativeNotifications } from '../services/nativeNotifications';
import { downloadBlob, shareContent } from '../services/storage';
import { ToolDefinition } from '../types/tool';

interface ToolMiniActionBarProps {
  tool: ToolDefinition;
  resultSummary?: ToolResultSummary;
  animated?: boolean;
  canUndo?: boolean;
  onUndo?: () => void;
  onDeleteOutput?: () => void;
}

const SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 26,
  mass: 0.65,
};

/**
 * WWDC25-inspired twin frosted Liquid Glass mini action pills shown on every tool:
 *  - Left pill:  File (Save/Download) · Delete (with confirmation)
 *  - Right pill: Undo (Restore previous state) · Share (Native share sheet)
 * All icons dynamically follow the selected theme's primary accent color (--vyc-accent).
 */
export const ToolMiniActionBar: React.FC<ToolMiniActionBarProps> = ({
  tool,
  resultSummary,
  animated = true,
  canUndo = false,
  onUndo,
  onDeleteOutput,
}) => {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const handleSaveFile = async () => {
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

      // Export a lightweight snapshot of the active tool result or workspace note
      const timestamp = new Date().toISOString();
      const lines = [
        `Vyc Versa — ${tool.name}`,
        `Saved: ${timestamp}`,
        '',
        resultSummary?.title ? `Result: ${resultSummary.title}` : `Tool: ${tool.name}`,
        resultSummary?.message || tool.description,
        resultSummary?.summary ? `Summary: ${resultSummary.summary}` : '',
        resultSummary?.fileName ? `File: ${resultSummary.fileName}` : '',
      ].filter(Boolean);

      const safeSlug = tool.id.replace(/[^a-z0-9-_]/gi, '-').toLowerCase();
      const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
      downloadBlob(blob, `vyc-versa-${safeSlug}.txt`);
      notify({
        type: 'success',
        title: 'Output Saved',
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

  const handleConfirmDelete = () => {
    setConfirmDeleteOpen(false);
    onDeleteOutput?.();
    notify({
      type: 'info',
      title: 'Output Cleared',
      message: 'Tap Undo to restore the previous output state.',
    });
  };

  const handleUndo = () => {
    if (canUndo && onUndo) {
      onUndo();
      return;
    }
    // Fall back to native undo when focused inside an editable input/textarea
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
    if (onUndo) {
      onUndo();
    } else {
      notify({ type: 'info', title: 'Nothing to Undo', message: 'No previous state available.' });
    }
  };

  const handleShare = async () => {
    const shareTitle = resultSummary?.title || `${tool.name} — Vyc Versa`;
    const shareText = [
      shareTitle,
      resultSummary?.message || tool.description,
      resultSummary?.summary ? `Summary: ${resultSummary.summary}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const res = await shareContent(shareTitle, shareText);
    if (res === 'shared') {
      notify({ type: 'success', title: 'Shared', message: shareTitle });
    } else if (res === 'copied') {
      notify({
        type: 'info',
        title: 'Copied for Sharing',
        message: 'Output copied to your clipboard.',
      });
    } else {
      notify({
        type: 'error',
        title: 'Share Unavailable',
        message: 'Unable to open the share sheet on this device.',
      });
    }
  };

  const iconColorStyle = { color: 'var(--vyc-accent, #0ea5e9)' };

  return (
    <>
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
                <h3
                  id="vyc-delete-output-title"
                  className="text-sm font-bold text-[var(--vyc-ink)]"
                >
                  Delete current output?
                </h3>
                <p className="text-xs text-[var(--vyc-ink-muted)] leading-relaxed">
                  Clears the active result for {tool.name}. You can restore it with Undo.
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

      {/* Twin Frosted Liquid Glass Mini Action Pills (WWDC25 Reference 1 & 3) */}
      <motion.div
        initial={animated ? { opacity: 0, y: 14, scale: 0.94 } : { opacity: 1 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={animated ? { opacity: 0, y: 10, scale: 0.94 } : { opacity: 0 }}
        transition={animated ? SPRING : { duration: 0 }}
        className="fixed inset-x-0 bottom-[calc(88px+env(safe-area-inset-bottom,0px))] z-30 pointer-events-none pl-4 pr-[86px] sm:px-6"
        aria-label="Tool quick actions"
      >
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          {/* Left Pill: File (Save/Download) · Delete */}
          <div className="vyc-tool-mini-pill pointer-events-auto h-[42px] px-1.5 flex items-center gap-0.5">
            <motion.button
              type="button"
              whileHover={animated ? { scale: 1.08 } : undefined}
              whileTap={animated ? { scale: 0.86 } : undefined}
              transition={SPRING}
              onClick={handleSaveFile}
              aria-label="Save or download output"
              title="Save file"
              style={iconColorStyle}
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/[0.04] dark:hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vyc-accent,#0ea5e9)]"
            >
              <Folder className="w-[18px] h-[18px]" strokeWidth={1.9} />
            </motion.button>
            <motion.button
              type="button"
              whileHover={animated ? { scale: 1.08 } : undefined}
              whileTap={animated ? { scale: 0.86 } : undefined}
              transition={SPRING}
              onClick={() => setConfirmDeleteOpen(true)}
              aria-label="Delete current output"
              title="Delete output"
              style={iconColorStyle}
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-rose-500/10 hover:!text-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            >
              <Trash2 className="w-[18px] h-[18px]" strokeWidth={1.9} />
            </motion.button>
          </div>

          {/* Right Pill: Undo · Share */}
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
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/[0.04] dark:hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vyc-accent,#0ea5e9)]"
            >
              <Undo2 className="w-[18px] h-[18px]" strokeWidth={1.9} />
            </motion.button>
            <motion.button
              type="button"
              whileHover={animated ? { scale: 1.08 } : undefined}
              whileTap={animated ? { scale: 0.86 } : undefined}
              transition={SPRING}
              onClick={handleShare}
              aria-label="Share current output"
              title="Share"
              style={iconColorStyle}
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/[0.04] dark:hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vyc-accent,#0ea5e9)]"
            >
              <Send className="w-[18px] h-[18px]" strokeWidth={1.9} />
            </motion.button>
          </div>
        </div>
      </motion.div>
    </>
  );
};
