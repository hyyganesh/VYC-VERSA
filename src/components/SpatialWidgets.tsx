import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  Battery,
  Bell,
  Clock,
  Copy,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  StickyNote,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  AppNotification,
  clearNotificationFeed,
  notify,
  subscribeNotificationFeed,
} from '../services/notifications';
import { copyToClipboard } from '../services/storage';
import { VISUAL_PRESETS } from '../services/visualPresets';
import { VisualPreset } from '../types/tool';

interface SpatialWidgetsProps {
  visualPreset: VisualPreset;
  animationsEnabled: boolean;
  onCyclePreset: () => void;
  onOpenVisualSettings: () => void;
  onOpenNotesTool: () => void;
}

const FOCUS_PRESETS_MIN = [5, 15, 25] as const;
const QUICK_NOTE_KEY = 'vyc_versa_quick_note';

function formatClock(now: Date): { time: string; date: string } {
  const time = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const date = now.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return { time, date };
}

function formatCountdown(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatRelativeTime(ts: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

export const SpatialWidgetsSection: React.FC<SpatialWidgetsProps> = ({
  visualPreset,
  animationsEnabled,
  onCyclePreset,
  onOpenVisualSettings,
  onOpenNotesTool,
}) => {
  const isOnline = useOnlineStatus();
  const [now, setNow] = useState<Date>(() => new Date());

  // Focus Timer Widget State
  const [focusMinutes, setFocusMinutes] = useState<number>(15);
  const [remainingSec, setRemainingSec] = useState<number>(15 * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  // Real-Time Notification Feed State
  const [feed, setFeed] = useState<AppNotification[]>([]);

  // Device Telemetry State (Battery + Network Info where supported)
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [batteryCharging, setBatteryCharging] = useState<boolean>(false);

  // Quick Scratchpad State
  const [quickNote, setQuickNote] = useState<string>(() => {
    try {
      return localStorage.getItem(QUICK_NOTE_KEY) ?? '';
    } catch {
      return '';
    }
  });

  // 1-second real-time clock & countdown ticker
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          notify({
            type: 'success',
            title: 'Focus Timer Complete',
            message: `${focusMinutes}-minute focus session finished.`,
            source: 'Timer',
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusMinutes, timerRunning]);

  useEffect(() => {
    return subscribeNotificationFeed(setFeed);
  }, []);

  useEffect(() => {
    let mounted = true;
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener: (ev: string, fn: () => void) => void;
        removeEventListener: (ev: string, fn: () => void) => void;
      }>;
    };
    if (!nav.getBattery) return;

    let batteryObj: Awaited<ReturnType<NonNullable<typeof nav.getBattery>>> | null = null;
    const updateBattery = () => {
      if (!mounted || !batteryObj) return;
      setBatteryLevel(Math.round(batteryObj.level * 100));
      setBatteryCharging(batteryObj.charging);
    };

    nav
      .getBattery()
      .then((bat) => {
        if (!mounted) return;
        batteryObj = bat;
        updateBattery();
        bat.addEventListener('levelchange', updateBattery);
        bat.addEventListener('chargingchange', updateBattery);
      })
      .catch(() => {
        // Battery API unavailable
      });

    return () => {
      mounted = false;
      if (batteryObj) {
        batteryObj.removeEventListener('levelchange', updateBattery);
        batteryObj.removeEventListener('chargingchange', updateBattery);
      }
    };
  }, []);

  const handleSelectDuration = (mins: number) => {
    setTimerRunning(false);
    setFocusMinutes(mins);
    setRemainingSec(mins * 60);
  };

  const handleToggleTimer = () => {
    if (remainingSec === 0) {
      setRemainingSec(focusMinutes * 60);
    }
    const nextState = !timerRunning;
    setTimerRunning(nextState);
    if (nextState) {
      notify({
        type: 'info',
        title: 'Focus Timer Started',
        message: `${focusMinutes}m session running · Swipe notifications to dismiss.`,
        source: 'Timer',
      });
    }
  };

  const handleSaveQuickNote = (val: string) => {
    setQuickNote(val);
    try {
      localStorage.setItem(QUICK_NOTE_KEY, val);
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleCopyQuickNote = async () => {
    if (!quickNote.trim()) {
      notify({
        type: 'info',
        title: 'Scratchpad Empty',
        message: 'Type a quick note first before copying.',
        source: 'Widget',
      });
      return;
    }
    const ok = await copyToClipboard(quickNote);
    notify({
      type: ok ? 'success' : 'error',
      title: ok ? 'Note Copied' : 'Copy Failed',
      message: ok ? 'Saved scratchpad text to your clipboard.' : 'Clipboard access blocked.',
      source: 'Widget',
    });
  };

  const handleTriggerLiveNotification = () => {
    notify({
      type: 'info',
      title: 'Real-Time Spatial Alert',
      message: `Live at ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} — swipe left or right to dismiss.`,
      source: 'Live',
    });
  };

  const clock = useMemo(() => formatClock(now), [now]);
  const timerProgress =
    focusMinutes > 0 ? Math.max(0, Math.min(100, ((focusMinutes * 60 - remainingSec) / (focusMinutes * 60)) * 100)) : 0;
  const presetMeta = VISUAL_PRESETS[visualPreset] ?? VISUAL_PRESETS.realistic;
  const nowMs = now.getTime();

  const effectiveConnection = (() => {
    const conn = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
    return conn?.effectiveType ? conn.effectiveType.toUpperCase() : null;
  })();

  const tapScale = animationsEnabled ? { scale: 0.95 } : undefined;

  return (
    <section className="space-y-3.5" aria-label="Spatial glass widgets">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold tracking-tight text-black dark:text-white">
            Spatial Widgets
          </h2>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-neutral-500">
            <span className="w-1.5 h-1.5 rounded-full bg-black dark:bg-white animate-pulse" />
            Live
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenVisualSettings}
          className="text-xs font-medium text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
        >
          Tune Glass →
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* Widget 1: Live Clock & Focus Timer */}
        <div className="vyc-spatial-dock rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-4 text-black dark:text-white">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <Clock className="w-3.5 h-3.5" />
                <span>{clock.date}</span>
              </div>
              <div className="mt-1 font-mono text-2xl sm:text-[26px] font-bold tracking-tight tabular-nums">
                {clock.time}
              </div>
            </div>

            <div className="flex items-center gap-1">
              {FOCUS_PRESETS_MIN.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleSelectDuration(m)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors ${
                    focusMinutes === m
                      ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
                      : 'vyc-spatial-tile text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="font-mono text-sm font-semibold tabular-nums">
                Focus · {formatCountdown(remainingSec)}
              </div>
              <div className="flex items-center gap-1.5">
                <motion.button
                  type="button"
                  whileTap={tapScale}
                  onClick={handleToggleTimer}
                  aria-label={timerRunning ? 'Pause focus timer' : 'Start focus timer'}
                  className="vyc-spatial-tile min-h-[36px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-semibold hover:bg-black/10 dark:hover:bg-white/15"
                >
                  {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{timerRunning ? 'Pause' : 'Start'}</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={tapScale}
                  onClick={() => {
                    setTimerRunning(false);
                    setRemainingSec(focusMinutes * 60);
                  }}
                  aria-label="Reset focus timer"
                  className="vyc-spatial-tile min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-neutral-500 hover:text-black dark:hover:text-white"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            </div>
            <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/12 overflow-hidden">
              <div
                className="h-full bg-black dark:bg-white transition-all duration-300"
                style={{ width: `${timerProgress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Widget 2: Real-Time Alerts & Live Activity */}
        <div className="vyc-spatial-dock rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-3 text-black dark:text-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="vyc-spatial-tile w-8 h-8 rounded-xl flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">Real-Time Alerts</div>
                <div className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                  {feed.length} recent · Swipe toast to dismiss
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <motion.button
                type="button"
                whileTap={tapScale}
                onClick={handleTriggerLiveNotification}
                className="px-3 py-1.5 rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-semibold hover:opacity-85"
              >
                Ping
              </motion.button>
              {feed.length > 0 && (
                <button
                  type="button"
                  onClick={clearNotificationFeed}
                  aria-label="Clear alert feed"
                  className="vyc-spatial-tile p-2 rounded-xl text-neutral-500 hover:text-black dark:hover:text-white"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {feed.length === 0 ? (
            <div className="vyc-spatial-tile rounded-2xl p-3 text-xs text-neutral-500 dark:text-neutral-400">
              No live alerts yet. Tap <span className="font-semibold text-black dark:text-white">Ping</span> to test a swipeable notification.
            </div>
          ) : (
            <div className="space-y-1.5">
              {feed.slice(0, 2).map((item) => (
                <div
                  key={item.id}
                  className="vyc-spatial-tile rounded-xl px-3 py-2 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{item.title}</div>
                    {item.message && (
                      <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                        {item.message}
                      </div>
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-neutral-500 shrink-0 tabular-nums">
                    {formatRelativeTime(item.createdAt, nowMs)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Widget 3: Spatial System & Visual Glass Telemetry */}
        <div className="vyc-spatial-dock rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-3 text-black dark:text-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="vyc-spatial-tile w-8 h-8 rounded-xl flex items-center justify-center">
                <Activity className="w-4 h-4" />
              </span>
              <div>
                <div className="text-sm font-semibold">Workspace Telemetry</div>
                <div className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                  Live device & glass state
                </div>
              </div>
            </div>
            <motion.button
              type="button"
              whileTap={tapScale}
              onClick={onCyclePreset}
              className="vyc-spatial-tile inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold hover:bg-black/10 dark:hover:bg-white/15"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{presetMeta.label}</span>
            </motion.button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="vyc-spatial-tile rounded-xl p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-mono text-neutral-500 uppercase">
                {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                <span>Net</span>
              </div>
              <div className="mt-1 text-xs font-semibold truncate">
                {isOnline ? (effectiveConnection ? `Online · ${effectiveConnection}` : 'Online') : 'Offline'}
              </div>
            </div>

            <div className="vyc-spatial-tile rounded-xl p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-mono text-neutral-500 uppercase">
                <Battery className="w-3 h-3" />
                <span>Power</span>
              </div>
              <div className="mt-1 text-xs font-semibold font-mono tabular-nums truncate">
                {batteryLevel !== null ? `${batteryLevel}%${batteryCharging ? ' ⚡' : ''}` : 'Ready'}
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenVisualSettings}
              className="vyc-spatial-tile rounded-xl p-2.5 text-left hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
            >
              <div className="text-[10px] font-mono text-neutral-500 uppercase">Glass</div>
              <div className="mt-1 text-xs font-semibold truncate">{presetMeta.label}</div>
            </button>
          </div>
        </div>

        {/* Widget 4: Spatial Quick Scratchpad */}
        <div className="vyc-spatial-dock rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-3 text-black dark:text-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="vyc-spatial-tile w-8 h-8 rounded-xl flex items-center justify-center">
                <StickyNote className="w-4 h-4" />
              </span>
              <div>
                <div className="text-sm font-semibold">Quick Scratchpad</div>
                <div className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                  Saved locally on device
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <motion.button
                type="button"
                whileTap={tapScale}
                onClick={() => void handleCopyQuickNote()}
                aria-label="Copy quick note"
                className="vyc-spatial-tile px-2.5 py-1.5 rounded-xl flex items-center gap-1 text-xs font-medium hover:bg-black/10 dark:hover:bg-white/15"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </motion.button>
              <button
                type="button"
                onClick={onOpenNotesTool}
                className="vyc-spatial-tile px-2.5 py-1.5 rounded-xl text-xs font-medium hover:bg-black/10 dark:hover:bg-white/15"
              >
                Notes
              </button>
            </div>
          </div>

          <textarea
            value={quickNote}
            onChange={(e) => handleSaveQuickNote(e.target.value)}
            rows={2}
            data-no-swipe="true"
            placeholder="Jot down a quick note, code snippet, or reminder..."
            className="w-full rounded-xl px-3 py-2 bg-black/5 dark:bg-white/6 border border-black/10 dark:border-white/12 text-xs text-black dark:text-white placeholder:text-neutral-500 focus:outline-none focus:border-black/40 dark:focus:border-white/40 resize-none"
          />
        </div>
      </div>
    </section>
  );
};
