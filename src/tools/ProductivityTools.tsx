import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Pause, Play, Plus, Trash2 } from 'lucide-react';
import { NumericInput } from '../components/NumericInput';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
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
import { downloadText, storageService } from '../services/storage';
import { HabitItem, NoteItem, PlannerEvent, TodoItem, ToolRuntimeProps } from '../types/tool';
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
  const durations = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };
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
          onLogHistory('Completed 25m Pomodoro focus session');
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
      <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900">
        {([
          { id: 'focus', label: 'Focus · 25m' },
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

      <div className="p-8 rounded-2xl bg-black text-white dark:bg-neutral-950 border border-white/10 text-center">
        <div className="font-mono text-5xl sm:text-6xl font-bold tabular-nums">
          {pad(Math.floor(remaining / 60))}:{pad(remaining % 60)}
        </div>
        <div className="mt-2 text-xs text-neutral-400">Completed focus cycles today: {sessions}</div>
      </div>

      <div className="flex justify-center gap-3">
        <button type="button" onClick={() => setRunning((r) => !r)} className={MonoButtonPrimary}>
          {running ? 'Pause' : 'Start Session'}
        </button>
        <button type="button" onClick={() => switchPhase(phase)} className={MonoButtonSecondary}>
          Reset
        </button>
      </div>
    </div>
  );
};

const TodoListTool: React.FC<ToolRuntimeProps> = () => {
  const [todos, setTodos] = useState<TodoItem[]>(() => storageService.getTodos());
  const [text, setText] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [filter, setFilter] = useState<'all' | 'active' | 'done'>('all');

  const persist = (next: TodoItem[]) => {
    setTodos(next);
    storageService.setTodos(next);
  };

  const addTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    persist([{ id: String(Date.now()), text: text.trim(), done: false, priority, createdAt: Date.now() }, ...todos]);
    setText('');
  };

  const visible = todos.filter((t) => (filter === 'all' ? true : filter === 'active' ? !t.done : t.done));

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <form onSubmit={addTodo} className="flex flex-col sm:flex-row gap-2.5">
        <input type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a new task..." className={MonoInputClass} />
        <select value={priority} onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')} className={`${MonoInputClass} sm:w-36`}>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <button type="submit" className={MonoButtonPrimary}>
          <Plus className="w-4 h-4" /> Add
        </button>
      </form>

      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900">
          {(['all', 'active', 'done'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1 rounded-lg capitalize ${filter === f ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'}`}
            >
              {f}
            </button>
          ))}
        </div>
        <span className="font-mono text-neutral-500">{todos.filter((t) => !t.done).length} remaining</span>
      </div>

      {visible.length === 0 ? (
        <p className="py-8 text-center text-sm text-neutral-500">No tasks in this view.</p>
      ) : (
        <div className="divide-y divide-black/10 dark:divide-white/10">
          {visible.map((item) => (
            <div key={item.id} className="py-3 flex items-center gap-3">
              <button
                type="button"
                onClick={() => persist(todos.map((t) => (t.id === item.id ? { ...t, done: !t.done } : t)))}
                className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                  item.done ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white' : 'border-black/25 dark:border-white/25'
                }`}
              >
                {item.done && <Check className="w-3.5 h-3.5" />}
              </button>
              <div className="flex-1 min-w-0">
                <div className={`text-sm ${item.done ? 'line-through text-neutral-500' : ''}`}>{item.text}</div>
                <div className="text-[11px] text-neutral-500 capitalize">{item.priority} priority</div>
              </div>
              <button
                type="button"
                onClick={() => persist(todos.filter((t) => t.id !== item.id))}
                aria-label="Delete task"
                className="p-2 text-neutral-500 hover:text-black dark:hover:text-white"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const NotesTool: React.FC<ToolRuntimeProps> = () => {
  const [notes, setNotes] = useState<NoteItem[]>(() => {
    const existing = storageService.getNotes();
    if (existing.length) return existing;
    const starter: NoteItem[] = [{ id: 'welcome', title: 'Quick Note', content: 'Notes are saved locally on your device.', updatedAt: Date.now() }];
    storageService.setNotes(starter);
    return starter;
  });
  const [activeId, setActiveId] = useState<string>(notes[0]?.id || '');

  const active = notes.find((n) => n.id === activeId) || notes[0];

  const updateNote = (patch: Partial<NoteItem>) => {
    if (!active) return;
    const next = notes.map((n) => (n.id === active.id ? { ...n, ...patch, updatedAt: Date.now() } : n));
    setNotes(next);
    storageService.setNotes(next);
  };

  const createNote = () => {
    const n: NoteItem = { id: String(Date.now()), title: 'Untitled Note', content: '', updatedAt: Date.now() };
    const next = [n, ...notes];
    setNotes(next);
    storageService.setNotes(next);
    setActiveId(n.id);
  };

  const deleteNote = (id: string) => {
    const next = notes.filter((n) => n.id !== id);
    setNotes(next);
    storageService.setNotes(next);
    if (activeId === id) setActiveId(next[0]?.id || '');
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className={`${MonoSurface} space-y-3`}>
        <button type="button" onClick={createNote} className={`${MonoButtonPrimary} w-full`}>
          <Plus className="w-4 h-4" /> New Note
        </button>
        <div className="divide-y divide-black/10 dark:divide-white/10 max-h-80 overflow-y-auto">
          {notes.map((n) => (
            <div key={n.id} className={`py-2.5 flex items-center justify-between gap-2 ${active?.id === n.id ? 'font-semibold' : 'text-neutral-500'}`}>
              <button type="button" onClick={() => setActiveId(n.id)} className="text-left truncate flex-1 text-sm">
                {n.title || 'Untitled'}
              </button>
              <button type="button" onClick={() => deleteNote(n.id)} aria-label="Delete note" className="p-1 hover:text-black dark:hover:text-white">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className={`md:col-span-2 ${MonoSurface} space-y-3`}>
        {active ? (
          <>
            <input
              type="text"
              value={active.title}
              onChange={(e) => updateNote({ title: e.target.value })}
              placeholder="Note title"
              className={`${MonoInputClass} font-semibold`}
            />
            <textarea
              rows={10}
              value={active.content}
              onChange={(e) => updateNote({ content: e.target.value })}
              placeholder="Write your note..."
              className={`${MonoInputClass} min-h-[240px]`}
            />
            <ResultActionBar
              copyText={`${active.title}\n\n${active.content}`}
              shareTitle={active.title}
              extra={
                <button type="button" onClick={() => downloadText(active.content, `${active.title || 'note'}.txt`)} className={MonoButtonSecondary}>
                  Export .txt
                </button>
              }
            />
          </>
        ) : (
          <p className="text-sm text-neutral-500">Create a note to get started.</p>
        )}
      </div>
    </div>
  );
};

const CalendarTool: React.FC<ToolRuntimeProps> = () => {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState(today.getDate());

  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const selectedDate = new Date(year, month, Math.min(selectedDay, daysInMonth));
  const startOfYear = new Date(year, 0, 0);
  const dayOfYear = Math.floor((selectedDate.getTime() - startOfYear.getTime()) / 86400000);
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => shiftMonth(-1)} className={MonoButtonSecondary} aria-label="Previous month">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="text-lg font-semibold">{monthLabel}</div>
        <button type="button" onClick={() => shiftMonth(1)} className={MonoButtonSecondary} aria-label="Next month">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-xs text-neutral-500">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="py-1">{d}</div>)}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: firstWeekday }).map((_, i) => <div key={`empty-${i}`} />)}
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
          const isToday = day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
          const isSelected = day === selectedDay;
          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`min-h-[42px] rounded-xl font-mono text-sm tabular-nums transition-colors ${
                isSelected
                  ? 'bg-black text-white dark:bg-white dark:text-black font-bold'
                  : isToday
                    ? 'border border-black dark:border-white font-semibold'
                    : 'hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className="pt-3 border-t border-black/10 dark:border-white/10 flex flex-wrap gap-4 text-xs font-mono text-neutral-500">
        <span>Selected: {selectedDate.toDateString()}</span>
        <span>Day {dayOfYear} of {isLeap ? 366 : 365}</span>
        <span>Week {Math.ceil(dayOfYear / 7)}</span>
      </div>
    </div>
  );
};

const DatePlannerTool: React.FC<ToolRuntimeProps> = () => {
  const [events, setEvents] = useState<PlannerEvent[]>(() => storageService.getEvents());
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState('09:00');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');

  const persist = (next: PlannerEvent[]) => {
    const sorted = [...next].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    setEvents(sorted);
    storageService.setEvents(sorted);
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    persist([...events, { id: String(Date.now()), date, time, title: title.trim(), notes: notes.trim() }]);
    setTitle('');
    setNotes('');
  };

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <form onSubmit={add} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={MonoInputClass} />
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={MonoInputClass} />
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Event title" className={MonoInputClass} />
        <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Location or notes (optional)" className={MonoInputClass} />
        <button type="submit" className={`${MonoButtonPrimary} sm:col-span-2`}>Schedule Event</button>
      </form>

      {events.length === 0 ? (
        <p className="text-center py-6 text-sm text-neutral-500">No planned events yet.</p>
      ) : (
        <div className="divide-y divide-black/10 dark:divide-white/10">
          {events.map((ev) => (
            <div key={ev.id} className="py-3 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-neutral-500">{ev.date} · {ev.time}</div>
                <div className="text-sm font-semibold">{ev.title}</div>
                {ev.notes && <div className="text-xs text-neutral-500">{ev.notes}</div>}
              </div>
              <button type="button" onClick={() => persist(events.filter((x) => x.id !== ev.id))} aria-label="Remove event" className="p-2 text-neutral-500 hover:text-black dark:hover:text-white">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const HabitTrackerTool: React.FC<ToolRuntimeProps> = () => {
  const [habits, setHabits] = useState<HabitItem[]>(() => storageService.getHabits());
  const [name, setName] = useState('');

  const last7Days = useMemo(() => {
    const out: Array<{ iso: string; label: string }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      out.push({ iso: d.toISOString().slice(0, 10), label: d.toLocaleDateString('en-US', { weekday: 'narrow' }) });
    }
    return out;
  }, []);

  const persist = (next: HabitItem[]) => {
    setHabits(next);
    storageService.setHabits(next);
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    persist([{ id: String(Date.now()), name: name.trim(), completedDates: [], createdAt: Date.now() }, ...habits]);
    setName('');
  };

  const toggleDate = (habitId: string, iso: string) => {
    persist(
      habits.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.completedDates.includes(iso);
        return {
          ...h,
          completedDates: exists ? h.completedDates.filter((d) => d !== iso) : [...h.completedDates, iso],
        };
      })
    );
  };

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <form onSubmit={add} className="flex gap-2.5">
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="New daily habit (e.g. Read 20 pages)" className={MonoInputClass} />
        <button type="submit" className={MonoButtonPrimary}>Add</button>
      </form>

      {habits.length === 0 ? (
        <p className="text-center py-6 text-sm text-neutral-500">Add your first habit to start tracking daily streaks.</p>
      ) : (
        <div className="space-y-4">
          {habits.map((habit) => {
            const set = new Set(habit.completedDates);
            let streak = 0;
            for (let i = 0; i < 365; i++) {
              const d = new Date();
              d.setDate(d.getDate() - i);
              if (set.has(d.toISOString().slice(0, 10))) streak++;
              else break;
            }
            return (
              <div key={habit.id} className="p-4 rounded-xl border border-black/10 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold">{habit.name}</div>
                    <div className="text-xs font-mono text-neutral-500">{streak} day streak · {habit.completedDates.length} total</div>
                  </div>
                  <button type="button" onClick={() => persist(habits.filter((x) => x.id !== habit.id))} aria-label="Delete habit" className="p-1.5 text-neutral-500">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-7 gap-2">
                  {last7Days.map((day) => {
                    const checked = set.has(day.iso);
                    return (
                      <button
                        key={day.iso}
                        type="button"
                        onClick={() => toggleDate(habit.id, day.iso)}
                        className={`min-h-[42px] rounded-xl text-xs font-mono flex flex-col items-center justify-center transition-colors ${
                          checked
                            ? 'bg-black text-white dark:bg-white dark:text-black font-semibold'
                            : 'border border-black/12 dark:border-white/12 text-neutral-500'
                        }`}
                      >
                        <span>{day.label}</span>
                        <span className="text-[10px] opacity-70">{day.iso.slice(8)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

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
    default: return null;
  }
};
