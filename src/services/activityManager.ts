import { nativeNotifications, NativeTimerRecord } from './nativeNotifications';
import {
  cancelBackgroundNotification,
  notifyTimerCompleted,
  scheduleTimerCompletionNotification,
} from './notifications';

export type ActivityType = 'timer' | 'pomodoro' | 'stopwatch' | 'conversion' | 'download' | 'session';
export type ActivityStatus = 'running' | 'paused' | 'completed' | 'stopped';

export interface ManagedActivity {
  id: string;
  taskName: string;
  type: ActivityType;
  toolId: string;
  startTimestamp: number;
  endTimestamp: number | null;
  durationMs: number;
  remainingMs: number;
  status: ActivityStatus;
  completionStatus?: 'success' | 'cancelled';
  completedAt?: number;
  previousValueSummary?: string;
}

export interface ActivitySnapshot {
  activities: ManagedActivity[]; // currently active (running or paused) + recently completed (< 2m)
  previousActivities: ManagedActivity[]; // preserved completed/stopped history
  selectedActivityId: string | null;
}

const ACTIVITIES_STORAGE_KEY = 'vyc_versa_central_activities_v1';
const PREVIOUS_STORAGE_KEY = 'vyc_versa_previous_activities_v1';
const SELECTED_ID_STORAGE_KEY = 'vyc_versa_selected_activity_v1';
const MAX_HISTORY = 25;

type ActivityListener = (snapshot: ActivitySnapshot) => void;

const listeners = new Set<ActivityListener>();

function hasStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function loadJson<T>(key: string, fallback: T): T {
  if (!hasStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson<T>(key: string, val: T): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage errors
  }
}

let activities: ManagedActivity[] = loadJson<ManagedActivity[]>(ACTIVITIES_STORAGE_KEY, []);
let previousActivities: ManagedActivity[] = loadJson<ManagedActivity[]>(PREVIOUS_STORAGE_KEY, []);
let selectedActivityId: string | null = loadJson<string | null>(SELECTED_ID_STORAGE_KEY, null);
let tickerId: number | null = null;
let pruneTimerId: number | null = null;
let initialized = false;

export function formatActivityMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hr = Math.floor(totalSec / 3600);
  const min = Math.floor((totalSec % 3600) / 60);
  const sec = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hr > 0 ? `${hr}:${pad(min)}:${pad(sec)}` : `${pad(min)}:${pad(sec)}`;
}

export function computeRemainingMs(activity: ManagedActivity, now = Date.now()): number {
  if (activity.type === 'stopwatch') {
    if (activity.status === 'running') {
      return Math.max(0, now - activity.startTimestamp);
    }
    return Math.max(0, activity.remainingMs);
  }
  if (activity.status === 'running' && activity.endTimestamp !== null) {
    return Math.max(0, activity.endTimestamp - now);
  }
  return Math.max(0, activity.remainingMs);
}

function persistAndEmit(): void {
  saveJson(ACTIVITIES_STORAGE_KEY, activities);
  saveJson(PREVIOUS_STORAGE_KEY, previousActivities.slice(0, MAX_HISTORY));
  saveJson(SELECTED_ID_STORAGE_KEY, selectedActivityId);

  const snapshot: ActivitySnapshot = {
    activities: activities.map((a) => ({
      ...a,
      remainingMs: computeRemainingMs(a),
    })),
    previousActivities: previousActivities.map((p) => ({ ...p })),
    selectedActivityId,
  };
  listeners.forEach((fn) => fn(snapshot));
  ensureTickerState();
}

function ensureTickerState(): void {
  if (typeof window === 'undefined') return;
  const hasRunning = activities.some((a) => a.status === 'running');
  if (hasRunning && tickerId === null) {
    tickerId = window.setInterval(() => {
      checkExpirationsAndTick();
    }, 500);
  } else if (!hasRunning && tickerId !== null) {
    window.clearInterval(tickerId);
    tickerId = null;
  }
}

function pushPrevious(entry: ManagedActivity): void {
  previousActivities = [entry, ...previousActivities.filter((x) => x.id !== entry.id || x.completedAt !== entry.completedAt)].slice(
    0,
    MAX_HISTORY
  );
}

function syncSingleNativeTimer(activity: ManagedActivity): void {
  if (activity.type !== 'timer' && activity.type !== 'pomodoro' && activity.type !== 'stopwatch') return;
  void nativeNotifications.syncTimerActivity({
    id: activity.id,
    title: activity.taskName,
    type: activity.type,
    toolId: activity.toolId,
    startTimestamp: activity.startTimestamp,
    endTimestamp: activity.endTimestamp ?? 0,
    durationMs: activity.durationMs,
    remainingMs: activity.remainingMs,
    status: activity.status,
  });
}

const COMPLETED_FLASH_MS = 1200;

function scheduleCompletedPrune(): void {
  if (typeof window === 'undefined') return;
  if (pruneTimerId !== null) window.clearTimeout(pruneTimerId);
  pruneTimerId = window.setTimeout(() => {
    pruneTimerId = null;
    checkExpirationsAndTick(Date.now());
  }, COMPLETED_FLASH_MS + 100);
}

function completeActivityInternal(id: string, now = Date.now()): void {
  const idx = activities.findIndex((a) => a.id === id);
  if (idx < 0) return;
  const target = activities[idx];
  if (target.status === 'completed') return;

  const updated: ManagedActivity = {
    ...target,
    remainingMs: 0,
    endTimestamp: null,
    status: 'completed',
    completionStatus: 'success',
    completedAt: now,
    previousValueSummary: `${target.taskName} · ${formatActivityMs(target.durationMs)} completed`,
  };

  activities = activities.map((a) => (a.id === id ? updated : a));
  pushPrevious(updated);
  syncSingleNativeTimer(updated);
  void cancelBackgroundNotification(`timer:${id}`);

  if (target.type === 'timer' || target.type === 'pomodoro') {
    notifyTimerCompleted({
      id: `${id}-${target.startTimestamp}`,
      toolId: target.toolId,
      source: target.taskName,
    });
  }

  scheduleCompletedPrune();
  persistAndEmit();
}

export function checkExpirationsAndTick(now = Date.now()): void {
  let completedAny = false;
  const running = activities.filter((a) => a.status === 'running' && a.endTimestamp !== null);

  for (const act of running) {
    if (act.endTimestamp !== null && act.endTimestamp <= now) {
      completeActivityInternal(act.id, now);
      completedAny = true;
    }
  }

  // Prune completed banner items briefly after completion so previous history holds them cleanly
  const staleCutoff = now - COMPLETED_FLASH_MS;
  const beforePrune = activities.length;
  activities = activities.filter(
    (a) =>
      a.status === 'running' ||
      a.status === 'paused' ||
      (a.status === 'completed' && (a.completedAt ?? now) > staleCutoff)
  );

  if (activities.length !== beforePrune || (!completedAny && running.length > 0)) {
    if (selectedActivityId && !activities.some((a) => a.id === selectedActivityId)) {
      selectedActivityId = activities[0]?.id ?? null;
    }
    persistAndEmit();
  }
}

export const activityManager = {
  getSnapshot(): ActivitySnapshot {
    const now = Date.now();
    return {
      activities: activities.map((a) => ({
        ...a,
        remainingMs: computeRemainingMs(a, now),
      })),
      previousActivities: [...previousActivities],
      selectedActivityId,
    };
  },

  subscribe(listener: ActivityListener): () => void {
    listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      listeners.delete(listener);
    };
  },

  selectActivity(id: string | null): void {
    selectedActivityId = id;
    persistAndEmit();
  },

  startTimer(options: {
    id: string;
    taskName: string;
    type: 'timer' | 'pomodoro';
    toolId: string;
    durationMs: number;
    remainingMs?: number;
  }): ManagedActivity {
    const now = Date.now();
    const prevRecord =
      activities.find((a) => a.id === options.id) ||
      previousActivities.find((a) => a.id === options.id);

    const effectiveRemaining = Math.max(1000, options.remainingMs ?? options.durationMs);
    const endTimestamp = now + effectiveRemaining;

    const record: ManagedActivity = {
      id: options.id,
      taskName: options.taskName,
      type: options.type,
      toolId: options.toolId,
      startTimestamp: now,
      endTimestamp,
      durationMs: Math.max(effectiveRemaining, options.durationMs),
      remainingMs: effectiveRemaining,
      status: 'running',
      previousValueSummary: prevRecord
        ? `${prevRecord.taskName} (${formatActivityMs(prevRecord.durationMs)})`
        : undefined,
    };

    activities = [record, ...activities.filter((a) => a.id !== options.id)];
    selectedActivityId = record.id;

    syncSingleNativeTimer(record);
    void scheduleTimerCompletionNotification({
      id: `timer:${record.id}`,
      delayMs: effectiveRemaining,
      toolId: record.toolId,
      source: record.taskName,
    });

    persistAndEmit();
    return record;
  },

  startStopwatch(options: {
    id: string;
    taskName: string;
    toolId: string;
    elapsedMs?: number;
  }): ManagedActivity {
    const now = Date.now();
    const initialElapsed = Math.max(0, options.elapsedMs ?? 0);
    const record: ManagedActivity = {
      id: options.id,
      taskName: options.taskName,
      type: 'stopwatch',
      toolId: options.toolId,
      startTimestamp: now - initialElapsed,
      endTimestamp: null,
      durationMs: initialElapsed,
      remainingMs: initialElapsed,
      status: 'running',
    };
    activities = [record, ...activities.filter((a) => a.id !== options.id)];
    selectedActivityId = record.id;
    syncSingleNativeTimer(record);
    persistAndEmit();
    return record;
  },

  pauseActivity(id: string): void {
    const now = Date.now();
    const existing = activities.find((a) => a.id === id);
    if (!existing || existing.status !== 'running') return;

    const rem = computeRemainingMs(existing, now);
    if (existing.type !== 'stopwatch' && rem <= 0) {
      completeActivityInternal(id, now);
      return;
    }

    const updated: ManagedActivity = {
      ...existing,
      status: 'paused',
      remainingMs: rem,
      endTimestamp: null,
    };
    activities = activities.map((a) => (a.id === id ? updated : a));
    syncSingleNativeTimer(updated);
    if (existing.type !== 'stopwatch') {
      void cancelBackgroundNotification(`timer:${id}`);
    }
    persistAndEmit();
  },

  resumeActivity(id: string): void {
    const now = Date.now();
    const existing = activities.find((a) => a.id === id);
    if (!existing || existing.status !== 'paused') return;

    if (existing.type === 'stopwatch') {
      const pausedElapsed = Math.max(0, existing.remainingMs);
      const updated: ManagedActivity = {
        ...existing,
        status: 'running',
        startTimestamp: now - pausedElapsed,
        endTimestamp: null,
        remainingMs: pausedElapsed,
      };
      activities = activities.map((a) => (a.id === id ? updated : a));
      selectedActivityId = id;
      syncSingleNativeTimer(updated);
      persistAndEmit();
      return;
    }

    const rem = Math.max(1000, existing.remainingMs);
    const updated: ManagedActivity = {
      ...existing,
      status: 'running',
      startTimestamp: now,
      endTimestamp: now + rem,
      remainingMs: rem,
    };
    activities = activities.map((a) => (a.id === id ? updated : a));
    selectedActivityId = id;
    syncSingleNativeTimer(updated);
    void scheduleTimerCompletionNotification({
      id: `timer:${id}`,
      delayMs: rem,
      toolId: updated.toolId,
      source: updated.taskName,
    });
    persistAndEmit();
  },

  stopActivity(id: string): void {
    const now = Date.now();
    const existing = activities.find((a) => a.id === id);
    if (!existing) return;

    const rem = computeRemainingMs(existing, now);
    const stoppedRecord: ManagedActivity = {
      ...existing,
      status: 'stopped',
      completionStatus: 'cancelled',
      remainingMs: rem,
      endTimestamp: null,
      completedAt: now,
      previousValueSummary:
        existing.type === 'stopwatch'
          ? `${existing.taskName} · ${formatActivityMs(rem)} elapsed`
          : `${existing.taskName} · ${formatActivityMs(existing.durationMs - rem)} elapsed`,
    };

    activities = activities.filter((a) => a.id !== id);
    pushPrevious(stoppedRecord);
    if (selectedActivityId === id) {
      selectedActivityId = activities[0]?.id ?? null;
    }
    syncSingleNativeTimer(stoppedRecord);
    if (existing.type !== 'stopwatch') {
      void cancelBackgroundNotification(`timer:${id}`);
    }
    persistAndEmit();
  },

  recordSessionOrTask(options: {
    id: string;
    taskName: string;
    type: 'conversion' | 'download' | 'session';
    toolId: string;
    status: ActivityStatus;
    summary?: string;
  }): void {
    const now = Date.now();
    const rec: ManagedActivity = {
      id: options.id,
      taskName: options.taskName,
      type: options.type,
      toolId: options.toolId,
      startTimestamp: now,
      endTimestamp: null,
      durationMs: 0,
      remainingMs: 0,
      status: options.status,
      completionStatus: options.status === 'completed' ? 'success' : undefined,
      completedAt: options.status === 'completed' ? now : undefined,
      previousValueSummary: options.summary,
    };

    if (options.status === 'running') {
      activities = [rec, ...activities.filter((a) => a.id !== options.id)];
    } else {
      activities = activities.filter((a) => a.id !== options.id);
      pushPrevious(rec);
    }
    persistAndEmit();
  },

  async syncFromNative(): Promise<void> {
    const nativeTimers = await nativeNotifications.getNativeTimers();
    if (!nativeTimers.length) {
      checkExpirationsAndTick();
      return;
    }
    const now = Date.now();
    let changed = false;

    for (const nt of nativeTimers) {
      const idx = activities.findIndex((a) => a.id === nt.id);
      if (nt.status === 'running' || nt.status === 'paused') {
        const mapped: ManagedActivity = {
          id: nt.id,
          taskName: nt.title,
          type:
            nt.type === 'pomodoro'
              ? 'pomodoro'
              : nt.type === 'stopwatch'
                ? 'stopwatch'
                : 'timer',
          toolId: nt.toolId || 'countdown-timer',
          startTimestamp: nt.startTimestamp,
          endTimestamp:
            nt.type === 'stopwatch'
              ? null
              : nt.status === 'running'
                ? nt.endTimestamp
                : null,
          durationMs: nt.durationMs,
          remainingMs:
            nt.type === 'stopwatch'
              ? (nt.status === 'running' ? Math.max(0, now - nt.startTimestamp) : nt.remainingMs)
              : (nt.status === 'running' ? Math.max(0, nt.endTimestamp - now) : nt.remainingMs),
          status: nt.status,
        };
        if (idx >= 0) {
          activities[idx] = { ...activities[idx], ...mapped };
        } else {
          activities = [mapped, ...activities];
        }
        changed = true;
      } else if (nt.status === 'stopped' && idx >= 0) {
        const prev: ManagedActivity = {
          ...activities[idx],
          status: 'stopped',
          completionStatus: 'cancelled',
          endTimestamp: null,
          completedAt: now,
        };
        activities = activities.filter((a) => a.id !== nt.id);
        pushPrevious(prev);
        changed = true;
      } else if (nt.status === 'completed' && idx >= 0) {
        completeActivityInternal(nt.id, nt.completedAt || now);
        changed = true;
      }
    }

    if (changed) {
      persistAndEmit();
    } else {
      checkExpirationsAndTick(now);
    }
  },

  clearTestReset(): void {
    activities = [];
    previousActivities = [];
    selectedActivityId = null;
    if (tickerId !== null && typeof window !== 'undefined') {
      window.clearInterval(tickerId);
      tickerId = null;
    }
    if (pruneTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(pruneTimerId);
      pruneTimerId = null;
    }
  },
};

export function initActivityManager(): () => void {
  if (initialized) return () => {};
  initialized = true;

  checkExpirationsAndTick();
  void activityManager.syncFromNative();

  const onResume = () => {
    checkExpirationsAndTick();
    void activityManager.syncFromNative();
  };

  window.addEventListener('focus', onResume);
  document.addEventListener('visibilitychange', onResume);

  let cleanupNative: (() => void) | null = null;
  let active = true;
  void nativeNotifications
    .subscribeSystemEvents({
      onDelivered: () => {
        if (active) void activityManager.syncFromNative();
      },
      onTimerStateChanged: () => {
        if (active) void activityManager.syncFromNative();
      },
    })
    .then((fn) => {
      if (!active) fn();
      else cleanupNative = fn;
    });

  return () => {
    active = false;
    initialized = false;
    window.removeEventListener('focus', onResume);
    document.removeEventListener('visibilitychange', onResume);
    cleanupNative?.();
    cleanupNative = null;
  };
}
