import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, HardDrive } from 'lucide-react';
import { useSubBackHandler } from '../../services/navigationStack';
import { FileManagerPanel } from './FileManagerPanel';

interface FullScreenFilesViewProps {
  open: boolean;
  animationsEnabled?: boolean;
  onClose: () => void;
  onLogHistory?: (summary: string) => void;
}

export const FullScreenFilesView: React.FC<FullScreenFilesViewProps> = ({
  open,
  animationsEnabled = true,
  onClose,
  onLogHistory,
}) => {
  useSubBackHandler('fullscreen-vyc-files', open, () => {
    if (!open) return false;
    onClose();
    return true;
  });

  if (!open) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={animationsEnabled ? { opacity: 0, x: 22 } : { opacity: 1 }}
        animate={{ opacity: 1, x: 0 }}
        exit={animationsEnabled ? { opacity: 0, x: 22 } : { opacity: 0 }}
        transition={animationsEnabled ? { duration: 0.22 } : { duration: 0 }}
        className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-[#060C14] text-black dark:text-white overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label="Vyc Files Manager"
      >
        <header className="pt-[calc(env(safe-area-inset-top)+10px)] px-4 pb-3 flex items-center justify-between gap-3 border-b border-black/10 dark:border-white/10 backdrop-blur-xl bg-white/80 dark:bg-black/40">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to Vyc Versa"
              className="w-10 h-10 rounded-full flex items-center justify-center bg-black/[0.06] dark:bg-white/10 border border-black/10 dark:border-white/15"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-base font-bold flex items-center gap-1.5">
                <HardDrive className="w-4 h-4 text-[var(--vyc-accent)]" />
                <span>VYC FILES</span>
              </h1>
              <p className="text-[11px] opacity-65">Device &amp; App File Management</p>
            </div>
          </div>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 max-w-4xl w-full mx-auto pb-[calc(env(safe-area-inset-bottom)+20px)]">
          <FileManagerPanel onLogHistory={onLogHistory} />
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
