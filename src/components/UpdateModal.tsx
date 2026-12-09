import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Download, Sparkles, X } from 'lucide-react';
import { APP_VERSION } from '../services/appInfo';
import { useSubBackHandler } from '../services/navigationStack';
import { ReleaseInfo } from '../services/updateChecker';

interface UpdateModalProps {
  open: boolean;
  release: ReleaseInfo | null;
  animationsEnabled?: boolean;
  onUpdateNow: (release: ReleaseInfo) => void;
  onDismiss: (release: ReleaseInfo) => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  open,
  release,
  animationsEnabled = true,
  onUpdateNow,
  onDismiss,
}) => {
  useSubBackHandler('app-update-modal', open && Boolean(release), () => {
    if (release) onDismiss(release);
    return true;
  });

  if (!release) return null;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 dark:bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="App Update Available"
          onClick={() => onDismiss(release)}
        >
          <motion.div
            initial={animationsEnabled ? { opacity: 0, y: 16, scale: 0.95 } : { opacity: 1 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={animationsEnabled ? { opacity: 0, y: 12, scale: 0.96 } : { opacity: 0 }}
            transition={
              animationsEnabled
                ? { type: 'spring', stiffness: 420, damping: 28 }
                : { duration: 0 }
            }
            onClick={(e) => e.stopPropagation()}
            className="vyc-glass-card relative w-full max-w-md rounded-3xl border border-black/15 dark:border-white/18 bg-white dark:bg-[#060C1A] p-6 text-black dark:text-white shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="vyc-spatial-tile w-11 h-11 rounded-2xl flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    New Release Available
                  </div>
                  <h2 className="text-lg font-bold tracking-tight truncate">
                    Vyc Versa v{release.version}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(release)}
                aria-label="Dismiss update notification"
                className="vyc-bounce w-8 h-8 rounded-full flex items-center justify-center border border-black/12 dark:border-white/14 text-neutral-500 hover:text-black dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl border border-black/10 dark:border-white/12 bg-black/[0.03] dark:bg-white/[0.04] text-xs">
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">Installed: </span>
                <span className="font-mono font-semibold">v{APP_VERSION}</span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">Latest: </span>
                <span className="font-mono font-bold">v{release.version}</span>
              </div>
            </div>

            <div className="rounded-2xl border border-black/10 dark:border-white/12 bg-black/[0.03] dark:bg-white/[0.03] p-3.5 max-h-44 overflow-y-auto space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Release Notes
              </div>
              <p className="text-xs leading-relaxed whitespace-pre-line text-neutral-700 dark:text-neutral-300">
                {release.notes}
              </p>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onUpdateNow(release)}
                className="vyc-bounce flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-black text-white dark:bg-white dark:text-black text-sm font-semibold"
              >
                <Download className="w-4 h-4" />
                <span>Update APK</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDismiss(release)}
                className="vyc-bounce px-4 py-3 rounded-2xl border border-black/14 dark:border-white/16 text-xs font-semibold text-neutral-600 dark:text-neutral-300"
              >
                Later
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
