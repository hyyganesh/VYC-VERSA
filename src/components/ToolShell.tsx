import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  RotateCcw,
  Share2,
  WifiOff,
} from 'lucide-react';
import { CATEGORY_MAP } from '../registry/toolsRegistry';
import { nativeNotifications } from '../services/nativeNotifications';
import { ToolLevelStage, ToolResultSummary } from '../services/navigationStack';
import { getResultBlobEntry, notify } from '../services/notifications';
import { copyToClipboard, downloadBlob, shareContent } from '../services/storage';
import { ToolDefinition, VisualExperienceSettings, VisualPreset } from '../types/tool';
import { FloatingGlassToolbar } from './FloatingGlassToolbar';
import { ToolMiniActionBar } from './ToolMiniActionBar';
import { ToolIcon } from './ToolIcon';

interface ToolShellProps {
  tool: ToolDefinition;
  isFavorite: boolean;
  isOnline: boolean;
  stage?: ToolLevelStage;
  processingTitle?: string;
  processingMessage?: string;
  resultSummary?: ToolResultSummary;
  onBack: () => void;
  onToggleFavorite: (toolId: string) => void;
  visualSettings?: VisualExperienceSettings;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  onSelectPreset?: (preset: VisualPreset) => void;
  onOpenVisualSettings?: () => void;
  onOpenSearch?: () => void;
  onOpenImageLab?: () => void;
  children: React.ReactNode;
}

const TAP_SPRING = { type: 'spring' as const, stiffness: 520, damping: 18 };

export const ToolShell: React.FC<ToolShellProps> = ({
  tool,
  isFavorite,
  isOnline,
  stage = 'input',
  processingTitle,
  processingMessage,
  resultSummary,
  onBack,
  onToggleFavorite,
  visualSettings,
  theme = 'dark',
  onToggleTheme,
  onSelectPreset,
  onOpenVisualSettings,
  onOpenSearch,
  onOpenImageLab,
  children,
}) => {
  const category = CATEGORY_MAP[tool.category];
  const showFloatingToolbar = Boolean(visualSettings?.floatingControlsEnabled);
  const animated = Boolean(visualSettings?.animationsEnabled ?? true);
  const [outputResetKey, setOutputResetKey] = useState(0);
  const [outputCleared, setOutputCleared] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<{
    resultSummary?: ToolResultSummary;
    outputCleared: boolean;
  } | null>(null);

  useEffect(() => {
    setOutputCleared(false);
    setUndoSnapshot(null);
  }, [tool.id, resultSummary]);

  const effectiveResultSummary = outputCleared ? undefined : resultSummary;

  const handleMiniDelete = () => {
    setUndoSnapshot({ resultSummary, outputCleared });
    setOutputCleared(true);
    setOutputResetKey((prev) => prev + 1);
  };

  const handleMiniUndo = () => {
    if (undoSnapshot) {
      setOutputCleared(undoSnapshot.outputCleared);
      setUndoSnapshot(null);
      notify({
        type: 'success',
        title: 'Restored',
        message: 'Previous tool state restored.',
      });
      return;
    }
    notify({
      type: 'info',
      title: 'Nothing to Undo',
      message: 'No previous output state saved yet.',
    });
  };
  const levelLabel =
    stage === 'processing'
      ? 'Level 5 · Processing'
      : stage === 'result'
        ? 'Level 6 · Result'
        : 'Level 3–4 · Input & Config';

  return (
    <div className={`max-w-4xl mx-auto ${showFloatingToolbar ? 'pb-48' : 'pb-40'}`}>
      {/* Hierarchical Level Breadcrumb */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
        <div className="flex items-center gap-1 min-w-0 truncate">
          <span>Home</span>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <span className="truncate">{category?.shortName || category?.name}</span>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <span className="text-black dark:text-white font-semibold truncate">{tool.name}</span>
          {stage !== 'input' && (
            <>
              <ChevronRight className="w-3 h-3 shrink-0" />
              <span className="text-black dark:text-white font-semibold capitalize">{stage}</span>
            </>
          )}
        </div>
        <span className="px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 shrink-0">
          {levelLabel}
        </span>
      </div>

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

      <AnimatePresence mode="wait">
        {stage === 'processing' && (
          <motion.div
            key="tool-stage-processing"
            initial={animated ? { opacity: 0, x: 18 } : { opacity: 1 }}
            animate={{ opacity: 1, x: 0 }}
            exit={animated ? { opacity: 0, x: -16 } : { opacity: 0 }}
            transition={animated ? { duration: 0.18 } : { duration: 0 }}
            className="mt-6 rounded-2xl border border-black/12 dark:border-white/15 bg-neutral-50/90 dark:bg-neutral-950/90 p-6 sm:p-8 text-center space-y-5"
          >
            <div className="w-14 h-14 mx-auto rounded-2xl vyc-spatial-tile flex items-center justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-black dark:text-white" />
            </div>
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500">
                Processing Task
              </div>
              <h2 className="text-xl font-bold text-black dark:text-white">
                {processingTitle || `Processing ${tool.name}...`}
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md mx-auto">
                {processingMessage || 'Working locally on your device. Press Back anytime to return to inputs safely.'}
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={onBack}
                className="vyc-bounce inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-black/15 dark:border-white/15 text-xs font-semibold text-black dark:text-white"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to {tool.name}</span>
              </button>
            </div>
          </motion.div>
        )}

        {stage === 'result' && resultSummary && !outputCleared && (
          <motion.div
            key="tool-stage-result"
            initial={animated ? { opacity: 0, x: 18 } : { opacity: 1 }}
            animate={{ opacity: 1, x: 0 }}
            exit={animated ? { opacity: 0, x: -16 } : { opacity: 0 }}
            transition={animated ? { duration: 0.18 } : { duration: 0 }}
            className="mt-6 rounded-2xl border border-black/12 dark:border-white/15 bg-neutral-50/90 dark:bg-neutral-950/90 p-6 sm:p-8 space-y-5"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-black text-white dark:bg-white dark:text-black flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500">
                  Completed Result
                </div>
                <h2 className="text-xl font-bold text-black dark:text-white">
                  {resultSummary.title}
                </h2>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  {resultSummary.message}
                </p>
              </div>
            </div>

            {(resultSummary.fileName || resultSummary.displayPath || resultSummary.summary) && (
              <div className="rounded-xl border border-black/10 dark:border-white/12 bg-white/80 dark:bg-black/40 p-4 flex items-center gap-3">
                <FileText className="w-5 h-5 shrink-0 text-black dark:text-white" />
                <div className="min-w-0 flex-1">
                  {resultSummary.fileName && (
                    <div className="text-sm font-semibold text-black dark:text-white truncate">
                      {resultSummary.fileName}
                    </div>
                  )}
                  <div className="text-xs font-mono text-neutral-500 truncate">
                    {[resultSummary.sizeLabel, resultSummary.displayPath, resultSummary.summary]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </div>
              </div>
            )}

            {resultSummary.previewKind === 'image' && resultSummary.previewUrl && (
              <div className="rounded-xl border border-black/10 dark:border-white/12 bg-black/5 dark:bg-white/5 p-3 flex justify-center">
                <img
                  src={resultSummary.previewUrl}
                  alt={resultSummary.fileName || `${tool.name} result preview`}
                  className="max-h-64 rounded-lg object-contain"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onBack}
                className="vyc-bounce inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-black text-white dark:bg-white dark:text-black text-sm font-semibold"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to {tool.name}</span>
              </button>

              {resultSummary.resultBlobKey && getResultBlobEntry(resultSummary.resultBlobKey) && (
                <button
                  type="button"
                  onClick={() => {
                    const entry = resultSummary.resultBlobKey
                      ? getResultBlobEntry(resultSummary.resultBlobKey)
                      : undefined;
                    if (entry) {
                      downloadBlob(entry.blob, entry.fileName);
                    }
                  }}
                  className="vyc-bounce inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-black/15 dark:border-white/15 text-sm font-medium text-black dark:text-white"
                >
                  <Download className="w-4 h-4" />
                  <span>Download</span>
                </button>
              )}

              {resultSummary.fileUri && (
                <button
                  type="button"
                  onClick={() =>
                    void nativeNotifications.openDownloadedFile(
                      resultSummary.fileUri,
                      resultSummary.fileMime
                    )
                  }
                  className="vyc-bounce inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-black/15 dark:border-white/15 text-sm font-medium text-black dark:text-white"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Open File</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div key={outputResetKey} className={stage === 'input' || outputCleared ? 'mt-6' : 'hidden'}>
        {children}
      </div>

      <ToolMiniActionBar
        tool={tool}
        resultSummary={effectiveResultSummary}
        animated={animated}
        canUndo={Boolean(undoSnapshot)}
        onUndo={handleMiniUndo}
        onRestoreFromDelete={() => {
          setOutputCleared(false);
          setUndoSnapshot(null);
        }}
        onDeleteOutput={handleMiniDelete}
      />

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
            className="fixed right-[19px] sm:right-6 bottom-[calc(154px+env(safe-area-inset-bottom,0px))] z-30 pointer-events-none"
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
  'vyc-lg-pill w-full min-h-[44px] px-4 py-2.5 text-[var(--vyc-ink)] placeholder:text-[var(--vyc-ink-muted)] text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400/45 transition-all';

export const MonoButtonPrimary =
  'inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-[#3291ff] text-white border border-white/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_22px_-10px_rgba(50,145,255,0.48)] text-sm font-semibold hover:brightness-105 active:scale-[0.97] disabled:opacity-35 transition-all whitespace-nowrap shrink-0';

export const MonoButtonSecondary =
  'vyc-lg-pill inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-[var(--vyc-ink)] text-sm font-medium hover:brightness-105 active:scale-[0.97] disabled:opacity-35 transition-all whitespace-nowrap shrink-0';

export const MonoSurface =
  'vyc-lg-surface vyc-glass-card rounded-[28px] p-5';
