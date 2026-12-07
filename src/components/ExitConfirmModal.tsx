import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LogOut, X } from 'lucide-react';

interface ExitConfirmModalProps {
  open: boolean;
  animationsEnabled: boolean;
  onCancel: () => void;
  onConfirmExit: () => void;
}

export const ExitConfirmModal: React.FC<ExitConfirmModalProps> = ({
  open,
  animationsEnabled,
  onCancel,
  onConfirmExit,
}) => {
  const transition = animationsEnabled
    ? { type: 'spring' as const, stiffness: 460, damping: 28 }
    : { duration: 0 };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="exit-confirm-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={animationsEnabled ? { duration: 0.14 } : { duration: 0 }}
          onClick={onCancel}
          className="fixed inset-0 z-[60] flex items-center justify-center px-5 bg-black/60 backdrop-blur-sm"
        >
          <motion.div
            initial={animationsEnabled ? { opacity: 0, scale: 0.94, y: 10 } : { opacity: 1 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={animationsEnabled ? { opacity: 0, scale: 0.95, y: 8 } : { opacity: 0 }}
            transition={transition}
            onClick={(e) => e.stopPropagation()}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="exit-dialog-title"
            aria-describedby="exit-dialog-desc"
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#0E0E0E] border border-black/15 dark:border-white/18 p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="vyc-spatial-tile w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-black dark:text-white">
                  <LogOut className="w-4 h-4" />
                </span>
                <div>
                  <h2 id="exit-dialog-title" className="text-base font-bold text-black dark:text-white">
                    Do you want to exit Vyc Versa?
                  </h2>
                  <p id="exit-dialog-desc" className="mt-0.5 text-xs text-neutral-500">
                    Press Cancel to keep the application open.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCancel}
                aria-label="Cancel exit"
                className="min-w-[34px] min-h-[34px] rounded-xl flex items-center justify-center text-neutral-500 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={onCancel}
                className="vyc-bounce min-h-[44px] rounded-2xl border border-black/15 dark:border-white/16 text-sm font-semibold text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/8"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirmExit}
                className="vyc-bounce min-h-[44px] rounded-2xl bg-black text-white dark:bg-white dark:text-black text-sm font-semibold hover:opacity-90"
              >
                Exit App
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
