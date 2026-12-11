import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { NumericInput } from '../components/NumericInput';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
import { FocusSessionRecord, productivityRepo } from '../modules/productivity/productivityRepo';
import { HabitTrackerPanel } from '../modules/productivity/HabitTrackerPanel';
import { SmartNotesPanel } from '../modules/productivity/SmartNotesPanel';
import { TaskManagerPanel } from '../modules/productivity/TaskManagerPanel';
import { UnifiedCalendarPanel } from '../modules/productivity/UnifiedCalendarPanel';
import { FinanceTrackerPanel } from '../modules/finance/FinanceTrackerPanel';
import { VycAiPanel } from '../modules/ai/VycAiPanel';
import {
  cancelBackgroundNotification,
  getNativeActiveTimers,
  notify,
  notifyTimerCompleted,
  pauseNativeBackgroundTimer,
  scheduleTimerCompletionNotification,
  startNativeBackgroundTimer,
  stopNativeBackgroundTimer,
  subscribeNativeTimerChanges,
} from '../services/notifications';
import { ToolRuntimeProps } from '../types/tool';
import { parseNumericInput } from '../utils/numericInput';

function playTone() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
  } catch {
    // Ignore audio context restriction
  }
}

export function formatStopwatch(ms: number): string {
  const totalCs = Math.floor(ms / 10);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60) % 60;
  const hr = Math.floor(totalSec / 3600);
  const pad = (n: number) => String(n).padStart(2, '0');
  return hr > 0 ? `${pad(hr)}:${pad(min)}:${pad(sec)}.${pad(cs)}` : `${pad(min)}:${pad(sec)}.${pad(cs)}`;
}

const StopwatchTool: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [laps, setLaps] = useState<Array<{ num: number; total: number; split: number }>>([]);
  const startRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    startRef.current = performance.now() - elapsed;
    const tick = () => {
      setElapsed(performance.now() - startRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps

  const recordLap = () => {
    const prevTotal = laps[0]?.total || 0;
    setLaps((prev) => [{ num: prev.length + 1, total: elapsed, split: elapsed - prevTotal }, ...prev]);
  };

  const reset = () => {
    setRunning(false);
    setElapsed(0);
    setLaps([]);
  };

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="p-8 rounded-2xl bg-black text-white dark:bg-neutral-950 border border-white/10 text-center">
        <div className="font-mono text-4xl sm:text-6xl font-semibold tabular-nums tracking-tight">
          {formatStopwatch(elapsed)}
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => setRunning((r) => !r)} className={MonoButtonPrimary}>
          {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{running ? 'Pause' : elapsed > 0 ? 'Resume' : 'Start'}</span>
        </button>
        <button type="button" onClick={recordLap} disabled={!running} className={MonoButtonSecondary}>
          Lap
        </button>
        <button
          type="button"
          onClick={() => {
            if (elapsed > 0) onLogHistory(`Stopwatch session: ${formatStopwatch(elapsed)} (${laps.length} laps)`);
            reset();
          }}
          className={MonoButtonSecondary}
        >
          Reset
        </button>
      </div>

      {laps.length > 0 && (
        <div className="divide-y divide-black/10 dark:divide-white/10 max-h-64 overflow-y-auto">
          {laps.map((l) => (
            <div key={l.num} className="py-2.5 flex items-center justify-between font-mono text-sm tabular-nums">
              <span className="text-neutral-500">Lap {String(l.num).padStart(2, '0')}</span>
              <span>+{formatStopwatch(l.split)}</span>
              <span className="font-semibold">{formatStopwatch(l.total)}</span>
            </div>
          ))}
        </div>
      )}

      <ResultActionBar
        copyText={laps.map((l) => `Lap ${l.num}: +${formatStopwatch(l.split)} (Total ${formatStopwatch(l.total)})`).join('\n') || formatStopwatch(elapsed)}
        shareTitle="Stopwatch Laps"
        onReset={reset}
      />
    </div>
  );
};

const COUNTDOWN_STORAGE_KEY = 'vyc_countdown_timer_v1';
const POMODORO_STORAGE_KEY = 'vyc_pomodoro_timer_v1';

const CountdownTimerTool: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const savedCountdown = useMemo(() => {
    try {
      const raw = window.localStorage.getItem(COUNTDOWN_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as {
        hours: number;
        minutes: number;
        seconds: number;
        remaining: number;
        running: boolean;
        endAtMs: number | null;
        runId: string;
      };
    } catch {
      return null;
    }
  }, []);

  const [hours, setHours] = useState(() =>
    savedCountdown?.hours !== undefined ? String(savedCountdown.hours) : '0'
  );
  const [minutes, setMinutes] = useState(() =>
    savedCountdown?.minutes !== undefined ? String(savedCountdown.minutes) : '5'
  );
  const [seconds, setSeconds] = useState(() =>
    savedCountdown?.seconds !== undefined ? String(savedCountdown.seconds) : '0'
  );
  const [remaining, setRemaining] = useState(() => {
    if (savedCountdown?.running && savedCountdown.endAtMs) {
      return Math.max(0, Math.ceil((savedCountdown.endAtMs - Date.now()) / 1000));
    }
    return savedCountdown?.remaining ?? 300;
  });
  const [running, setRunning] = useState(() => {
    if (savedCountdown?.running && savedCountdown.endAtMs) {
      return savedCountdown.endAtMs > Date.now();
    }
    return false;
  });
  const [done, setDone] = useState(() => {
    return Boolean(savedCountdown?.running && savedCountdown.endAtMs && savedCountdown.endAtMs <= Date.now());
  });
  const endAtRef = useRef<number | null>(
    savedCountdown?.running && savedCountdown.endAtMs && savedCountdown.endAtMs > Date.now()
      ? savedCountdown.endAtMs
      : null
  );
  const runIdRef = useRef<string>(savedCountdown?.runId || `cd-${Date.now()}`);

  const totalConfigured =
    parseNumericInput(hours, 0, { min: 0, max: 99, integer: true }) * 3600 +
    parseNumericInput(minutes, 0, { min: 0, max: 59, integer: true }) * 60 +
    parseNumericInput(seconds, 0, { min: 0, max: 59, integer: true });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        COUNTDOWN_STORAGE_KEY,
        JSON.stringify({
          hours,
          minutes,
          seconds,
          remaining,
          running,
          endAtMs: endAtRef.current,
          runId: runIdRef.current,
        })
      );
    } catch {
      // Ignore storage error
    }
  }, [hours, minutes, seconds, remaining, running]);

  useEffect(() => {
    if (!running) {
      endAtRef.current = null;
      void cancelBackgroundNotification('vyc-countdown-timer');
      if (remaining > 0 && runIdRef.current) {
        void pauseNativeBackgroundTimer(runIdRef.current, remaining * 1000);
      }
      return;
    }

    if (!endAtRef.current || endAtRef.current <= Date.now()) {
      endAtRef.current = Date.now() + remaining * 1000;
      runIdRef.current = `cd-${endAtRef.current}`;
    }

    const activeRunId = runIdRef.current;
    const msLeft = Math.max(1000, endAtRef.current - Date.now());
    void startNativeBackgroundTimer({
      id: activeRunId,
      title: 'Countdown Timer',
      toolId: 'countdown-timer',
      remainingMs: msLeft,
    });
    void scheduleTimerCompletionNotification({
      id: 'vyc-countdown-timer',
      delayMs: msLeft,
      toolId: 'countdown-timer',
      source: 'Countdown Timer',
    });

    const syncTick = () => {
      if (!endAtRef.current) return;
      const secsLeft = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      setRemaining(secsLeft);
      if (secsLeft <= 0) {
        endAtRef.current = null;
        setRunning(false);
        setDone(true);
        playTone();
        void cancelBackgroundNotification('vyc-countdown-timer');
        void stopNativeBackgroundTimer(activeRunId);
        notifyTimerCompleted({
          id: activeRunId,
          toolId: 'countdown-timer',
          source: 'Countdown Timer',
        });
        onLogHistory(`Countdown finished (${Math.round(totalConfigured / 60)}m)`);
      }
    };

    const id = setInterval(syncTick, 500);
    window.addEventListener('focus', syncTick);
    document.addEventListener('visibilitychange', syncTick);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', syncTick);
      document.removeEventListener('visibilitychange', syncTick);
    };
  }, [running, totalConfigured, onLogHistory]);

  useEffect(() => {
    const reconcileFromNative = async () => {
      const timers = await getNativeActiveTimers();
      const match = timers.find((t) => t.id === runIdRef.current);
      if (!match) return;
      if (match.status === 'paused') {
        endAtRef.current = null;
        setRemaining(Math.max(0, Math.ceil((match.remainingMs ?? 0) / 1000)));
        setRunning(false);
      } else if (match.status === 'stopped') {
        endAtRef.current = null;
        setRunning(false);
        setRemaining(totalConfigured || 300);
      } else if (match.status === 'running' && match.endTimestamp) {
        endAtRef.current = match.endTimestamp;
        setRemaining(Math.max(0, Math.ceil((match.endTimestamp - Date.now()) / 1000)));
        setDone(false);
        setRunning(true);
      } else if (match.status === 'completed') {
        endAtRef.current = null;
        setRunning(false);
        setRemaining(0);
        setDone(true);
      }
    };
    const unsub = subscribeNativeTimerChanges(() => {
      void reconcileFromNative();
    });
    const onResume = () => {
      void reconcileFromNative();
    };
    window.addEventListener('focus', onResume);
    return () => {
      unsub();
      window.removeEventListener('focus', onResume);
    };
  }, [totalConfigured]);

  const applyPreset = (sec: number) => {
    if (runIdRef.current) {
      void stopNativeBackgroundTimer(runIdRef.current);
    }
    endAtRef.current = null;
    setRunning(false);
    setDone(false);
    setHours(String(Math.floor(sec / 3600)));
    setMinutes(String(Math.floor((sec % 3600) / 60)));
    setSeconds(String(sec % 60));
    setRemaining(sec);
  };

  const pad = (n: number) => String(n).padStart(2, '0');
  const display = `${pad(Math.floor(remaining / 3600))}:${pad(Math.floor((remaining % 3600) / 60))}:${pad(remaining % 60)}`;

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="p-8 rounded-2xl bg-black text-white dark:bg-neutral-950 border border-white/10 text-center">
        <div className="font-mono text-4xl sm:text-6xl font-semibold tabular-nums">{display}</div>
        {done && <div className="mt-2 text-xs text-neutral-400">Timer completed</div>}
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Hours</label>
          <NumericInput
            allowDecimal={false}
            allowNegative={false}
            value={hours}
            placeholder="0"
            onValueChange={(next) => {
              setHours(next);
              const h = parseNumericInput(next, 0, { min: 0, max: 99, integer: true });
              const m = parseNumericInput(minutes, 0, { min: 0, max: 59, integer: true });
              const s = parseNumericInput(seconds, 0, { min: 0, max: 59, integer: true });
              setRemaining(h * 3600 + m * 60 + s);
            }}
            className={`${MonoInputClass} font-mono`}
          />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Minutes</label>
          <NumericInput
            allowDecimal={false}
            allowNegative={false}
            value={minutes}
            placeholder="0"
            onValueChange={(next) => {
              setMinutes(next);
              const h = parseNumericInput(hours, 0, { min: 0, max: 99, integer: true });
              const m = parseNumericInput(next, 0, { min: 0, max: 59, integer: true });
              const s = parseNumericInput(seconds, 0, { min: 0, max: 59, integer: true });
              setRemaining(h * 3600 + m * 60 + s);
            }}
            className={`${MonoInputClass} font-mono`}
          />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Seconds</label>
          <NumericInput
            allowDecimal={false}
            allowNegative={false}
            value={seconds}
            placeholder="0"
            onValueChange={(next) => {
              setSeconds(next);
              const h = parseNumericInput(hours, 0, { min: 0, max: 99, integer: true });
              const m = parseNumericInput(minutes, 0, { min: 0, max: 59, integer: true });
              const s = parseNumericInput(next, 0, { min: 0, max: 59, integer: true });
              setRemaining(h * 3600 + m * 60 + s);
            }}
            className={`${MonoInputClass} font-mono`}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[60, 180, 300, 600, 1500].map((sec) => (
          <button key={sec} type="button" onClick={() => applyPreset(sec)} className={MonoButtonSecondary}>
            {sec / 60} min
          </button>
        ))}
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => {
            if (!running) {
              const h = parseNumericInput(hours, 0, { min: 0, max: 99, integer: true });
              const m = parseNumericInput(minutes, 0, { min: 0, max: 59, integer: true });
              const s = parseNumericInput(seconds, 0, { min: 0, max: 59, integer: true });
              const nextRem = remaining > 0 ? remaining : h * 3600 + m * 60 + s;
              if (nextRem > 0) {
                setHours(String(h));
                setMinutes(String(m));
                setSeconds(String(s));
                setRemaining(nextRem);
                setDone(false);
                setRunning(true);
              }
            } else {
              setRunning(false);
            }
          }}
          className={MonoButtonPrimary}
        >
          {running ? 'Pause' : 'Start Timer'}
        </button>
        <button type="button" onClick={() => applyPreset(totalConfigured || 300)} className={MonoButtonSecondary}>
          Reset
        </button>
      </div>
    </div>
  );
};

const WORLD_CITIES = [
  { name: 'New York', tz: 'America/New_York' },
  { name: 'London', tz: 'Europe/London' },
  { name: 'Berlin', tz: 'Europe/Berlin' },
  { name: 'Dubai', tz: 'Asia/Dubai' },
  { name: 'Mumbai', tz: 'Asia/Kolkata' },
  { name: 'Singapore', tz: 'Asia/Singapore' },
  { name: 'Tokyo', tz: 'Asia/Tokyo' },
  { name: 'Sydney', tz: 'Australia/Sydney' },
  { name: 'San Francisco', tz: 'America/Los_Angeles' },
  { name: 'UTC', tz: 'UTC' },
];

const WorldClockTool: React.FC<ToolRuntimeProps> = () => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {WORLD_CITIES.map((city) => {
        const timeStr = new Intl.DateTimeFormat('en-US', {
          timeZone: city.tz,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }).format(now);
        const dateStr = new Intl.DateTimeFormat('en-US', {
          timeZone: city.tz,
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        }).format(now);

        return (
          <div key={city.tz} className={MonoSurface}>
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span>{city.tz}</span>
              <span>{dateStr}</span>
            </div>
            <div className="mt-1 text-base font-semibold">{city.name}</div>
            <div className="mt-2 font-mono text-2xl font-bold tabular-nums">{timeStr}</div>
          </div>
        );
      })}
    </div>
  );
};

const PomodoroTool: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [customFocusMins, setCustomFocusMins] = useState('25');
  const focusSeconds = Math.max(1, parseNumericInput(customFocusMins, 25, { min: 1, max: 180, integer: true })) * 60;
  const durations = { focus: focusSeconds, short: 5 * 60, long: 15 * 60 };
  const [focusHistory, setFocusHistory] = useState<FocusSessionRecord[]>([]);

  useEffect(() => {
    void productivityRepo.listFocusSessions(8).then(setFocusHistory);
  }, []);
  const savedPomo = useMemo(() => {
    try {
      const raw = window.localStorage.getItem(POMODORO_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as {
        phase: 'focus' | 'short' | 'long';
        remaining: number;
        running: boolean;
        endAtMs: number | null;
        sessions: number;
        runId: string;
      };
    } catch {
      return null;
    }
  }, []);

  const [phase, setPhase] = useState<'focus' | 'short' | 'long'>(savedPomo?.phase ?? 'focus');
  const [remaining, setRemaining] = useState(() => {
    if (savedPomo?.running && savedPomo.endAtMs) {
      return Math.max(0, Math.ceil((savedPomo.endAtMs - Date.now()) / 1000));
    }
    return savedPomo?.remaining ?? durations.focus;
  });
  const [running, setRunning] = useState(() => {
    if (savedPomo?.running && savedPomo.endAtMs) {
      return savedPomo.endAtMs > Date.now();
    }
    return false;
  });
  const [sessions, setSessions] = useState(savedPomo?.sessions ?? 0);
  const endAtRef = useRef<number | null>(
    savedPomo?.running && savedPomo.endAtMs && savedPomo.endAtMs > Date.now()
      ? savedPomo.endAtMs
      : null
  );
  const runIdRef = useRef<string>(savedPomo?.runId || `pomo-${Date.now()}`);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        POMODORO_STORAGE_KEY,
        JSON.stringify({
          phase,
          remaining,
          running,
          endAtMs: endAtRef.current,
          sessions,
          runId: runIdRef.current,
        })
      );
    } catch {
      // Ignore
    }
  }, [phase, remaining, running, sessions]);

  useEffect(() => {
    if (!running) {
      endAtRef.current = null;
      void cancelBackgroundNotification('vyc-pomodoro-timer');
      if (remaining > 0 && runIdRef.current) {
        void pauseNativeBackgroundTimer(runIdRef.current, remaining * 1000);
      }
      return;
    }
    if (!endAtRef.current || endAtRef.current <= Date.now()) {
      endAtRef.current = Date.now() + remaining * 1000;
      runIdRef.current = `pomo-${endAtRef.current}`;
    }

    const activeRunId = runIdRef.current;
    const msLeft = Math.max(1000, endAtRef.current - Date.now());
    const phaseTitle =
      phase === 'focus' ? 'Pomodoro Focus' : phase === 'short' ? 'Pomodoro Short Break' : 'Pomodoro Long Break';
    void startNativeBackgroundTimer({
      id: activeRunId,
      title: phaseTitle,
      toolId: 'pomodoro-timer',
      remainingMs: msLeft,
    });
    void scheduleTimerCompletionNotification({
      id: 'vyc-pomodoro-timer',
      delayMs: msLeft,
      toolId: 'pomodoro-timer',
      source: 'Pomodoro',
    });

    const syncTick = () => {
      if (!endAtRef.current) return;
      const secsLeft = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      setRemaining(secsLeft);
      if (secsLeft <= 0) {
        endAtRef.current = null;
        setRunning(false);
        playTone();
        void cancelBackgroundNotification('vyc-pomodoro-timer');
        void stopNativeBackgroundTimer(activeRunId);
        notifyTimerCompleted({
          id: activeRunId,
          toolId: 'pomodoro-timer',
          source: 'Pomodoro',
        });
        if (phase === 'focus') {
          setSessions((s) => s + 1);
          const endMs = Date.now();
          void productivityRepo
            .logFocusSession({
              title: 'Focus Session',
              plannedMs: durations.focus * 1000,
              actualMs: durations.focus * 1000,
              startedAt: endMs - durations.focus * 1000,
              endedAt: endMs,
              completed: true,
            })
            .then(() => productivityRepo.listFocusSessions(8))
            .then(setFocusHistory);
          onLogHistory(`Completed ${Math.round(durations.focus / 60)}m Pomodoro focus session`);
        }
      }
    };

    const id = setInterval(syncTick, 500);
    window.addEventListener('focus', syncTick);
    document.addEventListener('visibilitychange', syncTick);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', syncTick);
      document.removeEventListener('visibilitychange', syncTick);
    };
  }, [running, phase, onLogHistory]);

  useEffect(() => {
    const reconcileFromNative = async () => {
      const timers = await getNativeActiveTimers();
      const match = timers.find((t) => t.id === runIdRef.current);
      if (!match) return;
      if (match.status === 'paused') {
        endAtRef.current = null;
        setRemaining(Math.max(0, Math.ceil((match.remainingMs ?? 0) / 1000)));
        setRunning(false);
      } else if (match.status === 'stopped') {
        endAtRef.current = null;
        setRunning(false);
        setRemaining(durations[phase]);
      } else if (match.status === 'running' && match.endTimestamp) {
        endAtRef.current = match.endTimestamp;
        setRemaining(Math.max(0, Math.ceil((match.endTimestamp - Date.now()) / 1000)));
        setRunning(true);
      } else if (match.status === 'completed') {
        endAtRef.current = null;
        setRunning(false);
        setRemaining(0);
      }
    };
    const unsub = subscribeNativeTimerChanges(() => {
      void reconcileFromNative();
    });
    const onResume = () => {
      void reconcileFromNative();
    };
    window.addEventListener('focus', onResume);
    return () => {
      unsub();
      window.removeEventListener('focus', onResume);
    };
  }, [phase]);

  const switchPhase = (p: 'focus' | 'short' | 'long') => {
    if (runIdRef.current) {
      void stopNativeBackgroundTimer(runIdRef.current);
    }
    endAtRef.current = null;
    setRunning(false);
    setPhase(p);
    setRemaining(durations[p]);
  };

  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900">
          {([
            { id: 'focus', label: `Focus · ${Math.round(durations.focus / 60)}m` },
            { id: 'short', label: 'Short · 5m' },
            { id: 'long', label: 'Long · 15m' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchPhase(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium ${
                phase === tab.id ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {!running && phase === 'focus' && (
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-neutral-500">Mins:</span>
            <NumericInput
              value={customFocusMins}
              onValueChange={(val) => {
                setCustomFocusMins(val);
                const parsed = parseInt(val, 10);
                if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 180) {
                  setRemaining(parsed * 60);
                }
              }}
              allowDecimal={false}
              allowNegative={false}
              className={`${MonoInputClass} w-16 py-1 px-2 text-center font-mono`}
              aria-label="Focus duration in minutes"
            />
          </div>
        )}
      </div>

      <div className="p-8 rounded-2xl bg-black text-white dark:bg-neutral-950 border border-white/10 text-center">
        <div className="font-mono text-5xl sm:text-6xl font-bold tabular-nums">
          {pad(Math.floor(remaining / 60))}:{pad(remaining % 60)}
        </div>
        <div className="mt-2 text-xs text-neutral-400">
          Completed focus cycles today: {sessions} · Total logged: {focusHistory.length}
        </div>
      </div>

      <div className="flex justify-center gap-3">
        <button type="button" onClick={() => setRunning((r) => !r)} className={MonoButtonPrimary}>
          {running ? 'Pause' : 'Start Session'}
        </button>
        <button type="button" onClick={() => switchPhase(phase)} className={MonoButtonSecondary}>
          Reset
        </button>
      </div>

      {focusHistory.length > 0 && (
        <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-1.5">
          <div className="text-xs font-mono text-neutral-500">Recent Focus History</div>
          <div className="divide-y divide-black/8 dark:divide-white/8 text-xs">
            {focusHistory.slice(0, 5).map((sess) => (
              <div key={sess.id} className="py-1.5 flex items-center justify-between">
                <span>{sess.title} ({Math.round(sess.actualMs / 60000)}m)</span>
                <span className="font-mono text-neutral-500">
                  {new Date(sess.startedAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const TodoListTool: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => (
  <TaskManagerPanel onLogHistory={onLogHistory} />
);

const NotesTool: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => (
  <SmartNotesPanel onLogHistory={onLogHistory} />
);

const CalendarTool: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => (
  <UnifiedCalendarPanel initialSection="calendar" onLogHistory={onLogHistory} />
);

const DatePlannerTool: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => (
  <UnifiedCalendarPanel initialSection="planner" onLogHistory={onLogHistory} />
);

const HabitTrackerTool: React.FC<ToolRuntimeProps> = () => <HabitTrackerPanel />;

const TimeZoneConverterTool: React.FC<ToolRuntimeProps> = () => {
  const [dateTime, setDateTime] = useState(() => new Date().toISOString().slice(0, 16));
  const [targetTz, setTargetTz] = useState('Asia/Kolkata');

  const parsed = new Date(dateTime);
  const valid = !Number.isNaN(parsed.getTime());

  const converted = valid
    ? new Intl.DateTimeFormat('en-US', {
        timeZone: targetTz,
        dateStyle: 'full',
        timeStyle: 'long',
      }).format(parsed)
    : 'Invalid date';

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Local Date & Time</label>
          <input type="datetime-local" value={dateTime} onChange={(e) => setDateTime(e.target.value)} className={MonoInputClass} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Target Time Zone</label>
          <select value={targetTz} onChange={(e) => setTargetTz(e.target.value)} className={MonoInputClass}>
            {WORLD_CITIES.map((c) => (
              <option key={c.tz} value={c.tz}>{c.name} ({c.tz})</option>
            ))}
          </select>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-black text-white dark:bg-white dark:text-black">
        <div className="text-xs opacity-70">{targetTz}</div>
        <div className="mt-1 font-mono text-lg sm:text-xl font-semibold">{converted}</div>
      </div>

      <ResultActionBar copyText={converted} shareTitle="Time Zone Conversion" />
    </div>
  );
};

export const ProductivityToolView: React.FC<ToolRuntimeProps> = (props) => {
  switch (props.tool.id) {
    case 'stopwatch': return <StopwatchTool {...props} />;
    case 'countdown-timer': return <CountdownTimerTool {...props} />;
    case 'world-clock': return <WorldClockTool {...props} />;
    case 'pomodoro-timer': return <PomodoroTool {...props} />;
    case 'todo-list': return <TodoListTool {...props} />;
    case 'notes': return <NotesTool {...props} />;
    case 'calendar': return <CalendarTool {...props} />;
    case 'date-planner': return <DatePlannerTool {...props} />;
    case 'habit-tracker': return <HabitTrackerTool {...props} />;
    case 'time-zone-converter': return <TimeZoneConverterTool {...props} />;
    case 'finance-tracker': return <FinanceTrackerPanel onLogHistory={props.onLogHistory} />;
    case 'vyc-ai-assistant': return <VycAiPanel isOnline={props.isOnline} onLogHistory={props.onLogHistory} />;
    default: return null;
  }
};
