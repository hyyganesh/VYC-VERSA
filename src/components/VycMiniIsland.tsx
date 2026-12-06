import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Pause,
  Play,
  Square,
  Timer,
} from 'lucide-react';
import {
  activityManager,
  ActivitySnapshot,
  formatActivityMs,
} from '../services/activityManager';
import { useSubBackHandler } from '../services/navigationStack';

interface VycMiniIslandProps {
  animationsEnabled?: boolean;
  onOpenTool: (toolId: string) => void;
}

export const VycMiniIsland: React.FC<VycMiniIslandProps> = ({
  animationsEnabled = true,
  onOpenTool,
}) => {
  const [snapshot, setSnapshot] = useState<ActivitySnapshot>(() => activityManager.getSnapshot());
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    return activityManager.subscribe(setSnapshot);
  }, []);

  useSubBackHandler('vyc-mini-island-expanded', expanded, () => {
    setExpanded(false);
    return true;
  });

  const activeList = snapshot.activities;
  const visible = activeList.length > 0;

  useEffect(() => {
    if (!visible && expanded) {
      setExpanded(false);
    }
  }, [visible, expanded]);

  if (!visible) return null;

  const primary =
    activeList.find((a) => a.id === snapshot.selectedActivityId) || activeList[0];
  if (!primary) return null;

  const isRunning = primary.status === 'running';
  const isPaused = primary.status === 'paused';
  const isCompleted = primary.status === 'completed';
  const total = Math.max(1, primary.durationMs);
  const pct =
    primary.durationMs > 0
      ? Math.max(0, Math.min(100, Math.round(((total - primary.remainingMs) / total) * 100)))
      : 100;

  const latestPrevious = snapshot.previousActivities.find((p) => p.id !== primary.id) || snapshot.previousActivities[0];

  return (
    <div
      data-no-swipe="true"
      className="fixed top-[calc(70px+env(safe-area-inset-top,0px))] left-1/2 -translate-x-1/2 z-40 px-3 w-full max-w-[390px] flex justify-center pointer-events-none"
    >
      <motion.div
        layout={animationsEnabled}
        initial={animationsEnabled ? { opacity: 0, y: -14, scale: 0.9 } : { opacity: 1 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={animationsEnabled ? { opacity: 0, y: -12, scale: 0.9 } : { opacity: 0 }}
        transition={
          animationsEnabled
            ? { type: 'spring', stiffness: 460, damping: 28 }
            : { duration: 0 }
        }
        className={`pointer-events-auto vyc-spatial-dock text-black dark:text-white overflow-hidden transition-shadow ${
          expanded ? 'w-full rounded-[28px] p-4' : 'rounded-full px-3.5 py-2'
        }`}
      >
        {/* Collapsed Compact Pill */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setExpanded((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setExpanded((v) => !v);
            }
          }}
          aria-expanded={expanded}
          aria-label="Toggle VycVersa Mini Island"
          className="flex items-center justify-between gap-2.5 cursor-pointer select-none"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-full vyc-spatial-tile flex items-center justify-center shrink-0 relative">
              {isCompleted ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-black dark:text-white" />
              ) : (
                <Timer className="w-3.5 h-3.5 text-black dark:text-white" />
              )}
              {isRunning && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-black dark:bg-white animate-pulse" />
              )}
            </span>

            <div className="min-w-0">
              <div className="text-xs font-semibold truncate max-w-[140px] sm:max-w-[175px]">
                {primary.taskName}
              </div>
              {expanded && (
                <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
                  {isCompleted
                    ? 'Completed'
                    : isPaused
                      ? 'Paused'
                      : 'Running in background'}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-xs font-bold tabular-nums px-2 py-0.5 rounded-full bg-black text-white dark:bg-white dark:text-black">
              {isCompleted ? 'Done' : formatActivityMs(primary.remainingMs)}
            </span>
            {activeList.length > 1 && !expanded && (
              <span className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400">
                +{activeList.length - 1}
              </span>
            )}
            <span className="text-neutral-500 dark:text-neutral-400">
              {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </span>
          </div>
        </div>

        {/* Expanded Interactive View */}
        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              initial={animationsEnabled ? { opacity: 0, height: 0 } : { opacity: 1 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={animationsEnabled ? { opacity: 0, height: 0 } : { opacity: 0 }}
              transition={{ duration: animationsEnabled ? 0.18 : 0 }}
              className="mt-3 pt-3 border-t border-black/10 dark:border-white/10 space-y-3 overflow-hidden"
            >
              {/* Switcher if multiple active activities */}
              {activeList.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto vyc-no-scrollbar pb-0.5">
                  {activeList.map((act) => {
                    const selected = act.id === primary.id;
                    return (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => activityManager.selectActivity(act.id)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors ${
                          selected
                            ? 'bg-black text-white dark:bg-white dark:text-black'
                            : 'vyc-spatial-tile text-neutral-600 dark:text-neutral-300'
                        }`}
                      >
                        {act.taskName} · {act.status === 'completed' ? 'Done' : formatActivityMs(act.remainingMs)}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Progress Bar */}
              {primary.durationMs > 0 && (
                <div className="space-y-1">
                  <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-black dark:bg-white transition-all duration-300"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500 dark:text-neutral-400">
                    <span>{pct}% elapsed</span>
                    <span>Total {formatActivityMs(primary.durationMs)}</span>
                  </div>
                </div>
              )}

              {/* Previous activity summary */}
              {latestPrevious && (
                <div className="rounded-xl vyc-spatial-tile px-3 py-1.5 text-[11px] text-neutral-600 dark:text-neutral-300 flex items-center justify-between gap-2">
                  <span className="truncate">
                    Prev: {latestPrevious.previousValueSummary || latestPrevious.taskName}
                  </span>
                  <span className="font-mono text-[10px] opacity-75 shrink-0">
                    {latestPrevious.status}
                  </span>
                </div>
              )}

              {/* Controls: Pause / Resume, Stop, Open Task */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(isRunning || isPaused) && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          isRunning
                            ? activityManager.pauseActivity(primary.id)
                            : activityManager.resumeActivity(primary.id)
                        }
                        className="min-h-[34px] px-3 rounded-full bg-black text-white dark:bg-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{isRunning ? 'Pause' : 'Resume'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => activityManager.stopActivity(primary.id)}
                        className="min-h-[34px] px-3 rounded-full vyc-spatial-tile text-xs font-medium text-black dark:text-white inline-flex items-center gap-1"
                      >
                        <Square className="w-3 h-3" />
                        <span>Stop</span>
                      </button>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setExpanded(false);
                    onOpenTool(primary.toolId);
                  }}
                  className="min-h-[34px] px-3 rounded-full vyc-spatial-pill text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5"
                >
                  <span>Open</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
