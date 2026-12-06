import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Bookmark, Check, Copy, RotateCcw, Share2, WifiOff } from 'lucide-react';
import { CATEGORY_MAP } from '../registry/toolsRegistry';
import { notify } from '../services/notifications';
import { copyToClipboard, shareContent } from '../services/storage';
import { ToolDefinition, VisualExperienceSettings, VisualPreset } from '../types/tool';
import { FloatingGlassToolbar } from './FloatingGlassToolbar';
import { ToolIcon } from './ToolIcon';

interface ToolShellProps {
  tool: ToolDefinition;
  isFavorite: boolean;
  isOnline: boolean;
  onBack: () => void;
  onToggleFavorite: (toolId: string) => void;
  visualSettings?: VisualExperienceSettings;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  onSelectPreset?: (preset: VisualPreset) => void;
  onOpenVisualSettings?: () => void;
  onOpenSearch?: () => void;
  onOpenImageLab?: () => void;
  onOpenTool?: (toolId: string) => void;
  children: React.ReactNode;
}

const TAP_SPRING = { type: 'spring' as const, stiffness: 520, damping: 18 };

export const ToolShell: React.FC<ToolShellProps> = ({
  tool,
  isFavorite,
  isOnline,
  onBack,
  onToggleFavorite,
  visualSettings,
  theme = 'dark',
  onToggleTheme,
  onSelectPreset,
  onOpenVisualSettings,
  onOpenSearch,
  onOpenImageLab,
  onOpenTool,
  children,
}) => {
  const category = CATEGORY_MAP[tool.category];
  const showFloatingToolbar = Boolean(visualSettings?.floatingControlsEnabled);

  return (
    <div className={`max-w-4xl mx-auto ${showFloatingToolbar ? 'pb-40' : 'pb-28'}`}>
      <div className="flex items-start justify-between gap-4 pb-6 border-b border-black/10 dark:border-white/10">
        <div className="flex items-start gap-3 min-w-0">
          <motion.button
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.86 }}
            transition={TAP_SPRING}
            onClick={onBack}
            aria-label="Back"
            className="vyc-spatial-tile min-h-[44px] min-w-[44px] shrink-0 rounded-xl flex items-center justify-center text-black dark:text-white hover:bg-black/10 dark:hover:bg-white/14 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </motion.button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
              <span>{category?.name}</span>
              <span aria-hidden="true">·</span>
              <span>{tool.offline ? 'Offline ready' : 'Live network'}</span>
              {tool.sensitive && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Private session</span>
                </>
              )}
            </div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-black dark:text-white flex items-center gap-2.5">
              <span className="vyc-spatial-tile inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0">
                <ToolIcon name={tool.iconName} className="w-4 h-4" />
              </span>
              <span className="truncate">{tool.name}</span>
            </h1>
            <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-400 max-w-2xl">
              {tool.description}
            </p>
          </div>
        </div>

        <motion.button
          type="button"
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.84 }}
          transition={TAP_SPRING}
          onClick={() => onToggleFavorite(tool.id)}
          aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          className={`min-h-[44px] min-w-[44px] shrink-0 rounded-xl border flex items-center justify-center transition-colors ${
            isFavorite
              ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
              : 'vyc-spatial-tile text-neutral-600 dark:text-neutral-300 hover:bg-black/10 dark:hover:bg-white/14'
          }`}
        >
          <Bookmark className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
        </motion.button>
      </div>

      {!tool.offline && !isOnline && (
        <div className="mt-5 p-4 rounded-2xl border border-black/15 dark:border-white/15 bg-neutral-100 dark:bg-neutral-900 flex items-center gap-3 text-sm text-neutral-700 dark:text-neutral-300">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>You are currently offline. Live network requests require an active connection.</span>
        </div>
      )}

      <div className="mt-6">{children}</div>

      <AnimatePresence>
        {showFloatingToolbar && visualSettings && (
          <motion.div
            key="tool-floating-glass-toolbar"
            initial={
              visualSettings.animationsEnabled
                ? { opacity: 0, x: 14, scale: 0.94 }
                : { opacity: 1 }
            }
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={
              visualSettings.animationsEnabled
                ? { opacity: 0, x: 12, scale: 0.94 }
                : { opacity: 0 }
            }
            transition={
              visualSettings.animationsEnabled
                ? { type: 'spring', stiffness: 460, damping: 26 }
                : { duration: 0 }
            }
            className="fixed right-[19px] sm:right-6 bottom-[calc(94px+env(safe-area-inset-bottom,0px))] z-30 pointer-events-none"
          >
            <div className="pointer-events-auto">
              <FloatingGlassToolbar
                compact
                settings={visualSettings}
                isFavorite={isFavorite}
                onToggleFavorite={() => onToggleFavorite(tool.id)}
                onEdit={() => onOpenVisualSettings?.()}
                onSearch={() => onOpenSearch?.()}
                onSelectPreset={onSelectPreset}
                onOpenVisualSettings={onOpenVisualSettings}
                onOpenImageLab={onOpenImageLab}
                onOpenTool={onOpenTool}
                onToggleTheme={onToggleTheme}
                theme={theme}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface ActionBarProps {
  copyText?: string;
  shareTitle?: string;
  onReset?: () => void;
  extra?: React.ReactNode;
}

export const ResultActionBar: React.FC<ActionBarProps> = ({
  copyText,
  shareTitle = 'Vyc Versa Result',
  onReset,
  extra,
}) => {
  const [copied, setCopied] = useState(false);
  const [sharedMsg, setSharedMsg] = useState<string | null>(null);

  const handleCopy = async () => {
    if (!copyText) return;
    const ok = await copyToClipboard(copyText);
    if (ok) {
      setCopied(true);
      notify({ type: 'success', title: 'Copied to Clipboard', message: shareTitle });
      setTimeout(() => setCopied(false), 1600);
    } else {
      notify({ type: 'error', title: 'Copy Failed', message: 'Clipboard access was blocked by the browser.' });
    }
  };

  const handleShare = async () => {
    if (!copyText) return;
    const res = await shareContent(shareTitle, copyText);
    setSharedMsg(res === 'shared' ? 'Shared' : res === 'copied' ? 'Copied to share' : 'Unavailable');
    if (res === 'shared') {
      notify({ type: 'success', title: 'Shared Successfully', message: shareTitle });
    } else if (res === 'copied') {
      notify({ type: 'info', title: 'Copied for Sharing', message: 'Result copied to your clipboard.' });
    } else {
      notify({ type: 'error', title: 'Share Unavailable', message: 'Unable to open share sheet on this device.' });
    }
    setTimeout(() => setSharedMsg(null), 1600);
  };

  return (
    <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-black/10 dark:border-white/10">
      {copyText !== undefined && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          transition={TAP_SPRING}
          onClick={handleCopy}
          disabled={!copyText}
          className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-medium disabled:opacity-35 hover:opacity-85 transition-opacity whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </motion.button>
      )}
      {copyText !== undefined && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          transition={TAP_SPRING}
          onClick={handleShare}
          disabled={!copyText}
          className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl border border-black/15 dark:border-white/15 text-black dark:text-white text-xs font-medium disabled:opacity-35 hover:bg-black/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{sharedMsg || 'Share'}</span>
        </motion.button>
      )}
      {extra}
      {onReset && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          transition={TAP_SPRING}
          onClick={onReset}
          className="ml-auto inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-black/12 dark:border-white/12 text-neutral-600 dark:text-neutral-400 text-xs font-medium hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </motion.button>
      )}
    </div>
  );
};

export const MonoInputClass =
  'w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-black/12 dark:border-white/14 text-black dark:text-white placeholder:text-neutral-500 text-sm focus:outline-none focus:border-black dark:focus:border-white transition-colors';

export const MonoButtonPrimary =
  'inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-black text-white dark:bg-white dark:text-black text-sm font-medium hover:opacity-85 active:scale-[0.98] disabled:opacity-35 transition-all whitespace-nowrap shrink-0';

export const MonoButtonSecondary =
  'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-black/15 dark:border-white/15 text-black dark:text-white text-sm font-medium hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] disabled:opacity-35 transition-all whitespace-nowrap shrink-0';

export const MonoSurface =
  'vyc-glass-card rounded-2xl bg-neutral-50 dark:bg-[#0D0D0D] border border-black/10 dark:border-white/10 p-5';
