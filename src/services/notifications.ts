import {
  DeliveredBackgroundNotification,
  nativeNotifications,
  NativeTimerRecord,
  NotificationChannelType,
  NotificationSystemStatus,
  NotificationTapPayload,
} from './nativeNotifications';
import type { ToolResultSummary } from './navigationStack';
import {
  DEFAULT_NOTIFICATION_SOUND,
  isValidNotificationSound,
  NotificationSoundId,
  playNotificationSound,
} from './soundEffects';

export type ToolLifecycleEvent =
  | { type: 'processing_start'; runId: number; toolId: string; title: string; message: string }
  | { type: 'processing_end'; runId: number; toolId: string; failed?: boolean }
  | { type: 'result_ready'; runId?: number; toolId: string; result: ToolResultSummary };

export type NotificationType = 'success' | 'error' | 'info';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message?: string;
  duration?: number;
  createdAt: number;
  source?: string;
  channel?: NotificationChannelType;
  toolId?: string;
  fileUri?: string;
  fileMime?: string;
  fileName?: string;
  dedupKey?: string;
  systemAlso?: boolean;
}

export interface TaskStatusRecord {
  id: string;
  kind: 'timer' | 'conversion' | 'download';
  status: 'running' | 'completed' | 'failed';
  title: string;
  fileName?: string;
  toolId?: string;
  fileUri?: string;
  fileMime?: string;
  updatedAt: number;
}

export type NotificationCategoryKey = 'timers' | 'focus' | 'tasks' | 'reminders' | 'downloads' | 'conversions';

export interface NotificationPreferences {
  outsideAppEnabled: boolean;
  dailyReminderEnabled: boolean;
  soundId?: NotificationSoundId;
  quietHoursEnabled?: boolean;
  quietHoursStart?: string;
  quietHoursEnd?: string;
  vibrationEnabled?: boolean;
  priority?: 'default' | 'high' | 'low';
  categories?: Partial<Record<NotificationCategoryKey, boolean>>;
}

export interface NotificationCenterState extends NotificationSystemStatus {
  prefs: NotificationPreferences;
}

type Listener = (item: AppNotification) => void;
type FeedListener = (items: AppNotification[]) => void;
type StatusListener = (state: NotificationCenterState) => void;
type TapListener = (payload: NotificationTapPayload) => void;
type ToolLifecycleListener = (event: ToolLifecycleEvent) => void;

const FEED_STORAGE_KEY = 'vyc_versa_notification_feed_v1';
const PREFS_STORAGE_KEY = 'vyc_versa_notification_prefs_v1';
const TASKS_STORAGE_KEY = 'vyc_versa_task_records_v1';
const DEDUP_STORAGE_KEY = 'vyc_versa_notif_dedup_v1';
const DAILY_REMINDER_ID = 'vyc_daily_reminder';
const MAX_FEED_ITEMS = 50;
const MAX_TASK_RECORDS = 40;

const listeners = new Set<Listener>();
const feedListeners = new Set<FeedListener>();
const statusListeners = new Set<StatusListener>();
const tapListeners = new Set<TapListener>();
const toolLifecycleListeners = new Set<ToolLifecycleListener>();
const timerSyncListeners = new Set<() => void>();

function loadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson<T>(key: string, val: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors
  }
}

let recentFeed: AppNotification[] = loadJson<AppNotification[]>(FEED_STORAGE_KEY, []).slice(0, MAX_FEED_ITEMS);
let notifPrefs: NotificationPreferences = {
  outsideAppEnabled: true,
  dailyReminderEnabled: false,
  soundId: DEFAULT_NOTIFICATION_SOUND,
  quietHoursEnabled: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  vibrationEnabled: true,
  priority: 'default',
  categories: {
    timers: true,
    focus: true,
    tasks: true,
    reminders: true,
    downloads: true,
    conversions: true,
  },
  ...loadJson<Partial<NotificationPreferences>>(PREFS_STORAGE_KEY, {}),
};

export function isWithinQuietHours(prefs: NotificationPreferences = notifPrefs, now: Date = new Date()): boolean {
  if (!prefs.quietHoursEnabled) return false;
  const parseMin = (hhmm: string | undefined, fallback: number): number => {
    if (!hhmm || !hhmm.includes(':')) return fallback;
    const [h, m] = hhmm.split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return fallback;
    return h * 60 + m;
  };
  const start = parseMin(prefs.quietHoursStart, 22 * 60);
  const end = parseMin(prefs.quietHoursEnd, 7 * 60);
  const current = now.getHours() * 60 + now.getMinutes();
  if (start <= end) {
    return current >= start && current < end;
  }
  return current >= start || current < end;
}
if (!isValidNotificationSound(notifPrefs.soundId)) {
  notifPrefs.soundId = DEFAULT_NOTIFICATION_SOUND;
}
let taskRecords: TaskStatusRecord[] = loadJson<TaskStatusRecord[]>(TASKS_STORAGE_KEY, []).slice(0, MAX_TASK_RECORDS);
const dedupRegistry = new Set<string>(loadJson<string[]>(DEDUP_STORAGE_KEY, []));

let activeToolContextId: string | null = null;
let permissionPromptAttempted = false;
let nextRunId = 1;
let currentActiveRunId: number | null = null;
const cancelledRunIds = new Set<number>();
const resultBlobStore = new Map<string, { blob: Blob; fileName: string }>();

export function registerResultBlob(blob: Blob, fileName: string): string {
  const key = `res-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  resultBlobStore.set(key, { blob, fileName });
  if (resultBlobStore.size > 16) {
    const oldest = resultBlobStore.keys().next().value;
    if (oldest) resultBlobStore.delete(oldest);
  }
  return key;
}

export function getResultBlobEntry(key: string): { blob: Blob; fileName: string } | undefined {
  return resultBlobStore.get(key);
}

export function cancelProcessingRun(runId?: number): void {
  const target = runId ?? currentActiveRunId;
  if (target !== null) {
    cancelledRunIds.add(target);
  }
}

let systemStatus: NotificationSystemStatus = {
  isNative: nativeNotifications.isNativeAndroid(),
  granted: false,
  scheduledCount: 0,
  batteryOptimizationIgnored: true,
};
let bridgeInitialized = false;
let isAppActive = typeof document !== 'undefined' ? document.visibilityState === 'visible' : true;

export function setActiveToolContext(toolId: string | null): void {
  activeToolContextId = toolId;
}

export function getActiveToolContext(): string | null {
  return activeToolContextId;
}

function recordDedupKey(dedupKey?: string): boolean {
  if (!dedupKey) return false;
  if (dedupRegistry.has(dedupKey)) return true;
  dedupRegistry.add(dedupKey);
  const trimmed = Array.from(dedupRegistry).slice(-120);
  if (trimmed.length < dedupRegistry.size) {
    dedupRegistry.clear();
    trimmed.forEach((k) => dedupRegistry.add(k));
  }
  saveJson(DEDUP_STORAGE_KEY, trimmed);
  return false;
}

export function upsertTaskRecord(record: TaskStatusRecord): void {
  taskRecords = [record, ...taskRecords.filter((t) => t.id !== record.id)].slice(0, MAX_TASK_RECORDS);
  saveJson(TASKS_STORAGE_KEY, taskRecords);
}

export function getTaskRecords(): TaskStatusRecord[] {
  return [...taskRecords];
}

function emitFeed(): void {
  saveJson(FEED_STORAGE_KEY, recentFeed.slice(0, MAX_FEED_ITEMS));
  const snapshot = [...recentFeed];
  feedListeners.forEach((fn) => fn(snapshot));
}

function emitStatus(): void {
  const snapshot: NotificationCenterState = {
    ...systemStatus,
    prefs: { ...notifPrefs },
  };
  statusListeners.forEach((fn) => fn(snapshot));
}

function emitTap(payload: NotificationTapPayload): void {
  tapListeners.forEach((fn) => fn(payload));
}

function emitToolLifecycle(event: ToolLifecycleEvent): void {
  toolLifecycleListeners.forEach((fn) => fn(event));
}

export function subscribeToolLifecycle(listener: ToolLifecycleListener): () => void {
  toolLifecycleListeners.add(listener);
  return () => {
    toolLifecycleListeners.delete(listener);
  };
}

function appendBackgroundRecords(records: DeliveredBackgroundNotification[]): void {
  if (!records.length) return;
  let changed = false;
  for (const rec of records) {
    if (recentFeed.some((item) => item.id === rec.id)) continue;
    if (rec.channelType === 'timers') {
      upsertTaskRecord({
        id: rec.id,
        kind: 'timer',
        status: 'completed',
        title: rec.title,
        toolId: rec.toolId || undefined,
        updatedAt: rec.timestamp || Date.now(),
      });
    }
    recentFeed = [
      {
        id: rec.id,
        type: 'success' as NotificationType,
        title: rec.title,
        message: rec.message || undefined,
        createdAt: rec.timestamp || Date.now(),
        source: rec.source || 'Vyc Versa',
        channel: rec.channelType || 'general',
        toolId: rec.toolId || undefined,
      },
      ...recentFeed,
    ].slice(0, MAX_FEED_ITEMS);
    changed = true;
  }
  if (changed) {
    emitFeed();
  }
}

export function getNotificationFeed(): AppNotification[] {
  return [...recentFeed];
}

export function dismissNotificationItem(id: string): void {
  recentFeed = recentFeed.filter((item) => item.id !== id);
  emitFeed();
  void nativeNotifications.dismissSystemNotification(id);
}

export function clearNotificationFeed(): void {
  recentFeed = [];
  emitFeed();
  void nativeNotifications.clearAllSystemNotifications();
}

export function subscribeNotifications(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function subscribeNotificationFeed(listener: FeedListener): () => void {
  feedListeners.add(listener);
  listener([...recentFeed]);
  return () => {
    feedListeners.delete(listener);
  };
}

export function subscribeNotificationStatus(listener: StatusListener): () => void {
  statusListeners.add(listener);
  listener({ ...systemStatus, prefs: { ...notifPrefs } });
  return () => {
    statusListeners.delete(listener);
  };
}

export function subscribeNotificationTap(listener: TapListener): () => void {
  tapListeners.add(listener);
  return () => {
    tapListeners.delete(listener);
  };
}

export async function refreshNotificationStatus(): Promise<NotificationCenterState> {
  const [status, delivered, pendingTap] = await Promise.all([
    nativeNotifications.getStatus(),
    nativeNotifications.consumeDeliveredBackgroundNotifications(),
    nativeNotifications.consumePendingTapAction(),
  ]);
  systemStatus = status;
  appendBackgroundRecords(delivered);
  emitStatus();
  if (pendingTap) {
    emitTap(pendingTap);
  }
  return { ...systemStatus, prefs: { ...notifPrefs } };
}

export async function ensureSystemNotificationPermissionOnce(): Promise<boolean> {
  if (systemStatus.granted) return true;
  if (permissionPromptAttempted) return false;
  permissionPromptAttempted = true;
  const granted = await nativeNotifications.requestPermission();
  await refreshNotificationStatus();
  return granted;
}

export async function requestSystemNotificationPermission(): Promise<boolean> {
  permissionPromptAttempted = true;
  const granted = await nativeNotifications.requestPermission();
  await refreshNotificationStatus();
  return granted;
}

export function setNotificationPreferences(partial: Partial<NotificationPreferences>): void {
  const nextSound = isValidNotificationSound(partial.soundId)
    ? partial.soundId
    : notifPrefs.soundId || DEFAULT_NOTIFICATION_SOUND;
  notifPrefs = { ...notifPrefs, ...partial, soundId: nextSound };
  saveJson(PREFS_STORAGE_KEY, notifPrefs);

  if (typeof partial.dailyReminderEnabled === 'boolean') {
    if (partial.dailyReminderEnabled) {
      const nextNineAm = new Date();
      nextNineAm.setHours(9, 0, 0, 0);
      if (nextNineAm.getTime() <= Date.now()) {
        nextNineAm.setDate(nextNineAm.getDate() + 1);
      }
      void nativeNotifications
        .scheduleNotification({
          id: DAILY_REMINDER_ID,
          title: 'Vyc Versa Daily Workspace',
          message: 'Your offline tools, converters, and notes are ready whenever you need them.',
          source: 'Daily Reminder',
          channel: 'general',
          triggerAtMs: nextNineAm.getTime(),
          repeatDaily: true,
        })
        .then(() => refreshNotificationStatus());
    } else {
      void nativeNotifications
        .cancelScheduledNotification(DAILY_REMINDER_ID)
        .then(() => refreshNotificationStatus());
    }
  }

  emitStatus();
}

export async function scheduleBackgroundNotification(options: {
  id: string;
  title: string;
  message?: string;
  source?: string;
  channel?: NotificationChannelType;
  toolId?: string;
  delayMs: number;
}): Promise<boolean> {
  if (!notifPrefs.outsideAppEnabled) return false;
  await ensureSystemNotificationPermissionOnce();
  const ok = await nativeNotifications.scheduleNotification({
    id: options.id,
    title: options.title,
    message: options.message,
    source: options.source,
    channel: options.channel || 'general',
    toolId: options.toolId,
    triggerAtMs: Date.now() + Math.max(1000, options.delayMs),
    repeatDaily: false,
  });
  await refreshNotificationStatus();
  return ok;
}

export function subscribeNativeTimerChanges(listener: () => void): () => void {
  timerSyncListeners.add(listener);
  return () => {
    timerSyncListeners.delete(listener);
  };
}

export async function startNativeBackgroundTimer(options: {
  id: string;
  title: string;
  toolId: string;
  remainingMs: number;
}): Promise<void> {
  if (!notifPrefs.outsideAppEnabled) return;
  await ensureSystemNotificationPermissionOnce();
  upsertTaskRecord({
    id: options.id,
    kind: 'timer',
    status: 'running',
    title: options.title,
    toolId: options.toolId,
    updatedAt: Date.now(),
  });
  await nativeNotifications.startBackgroundTimer(options);
}

export async function pauseNativeBackgroundTimer(id: string, remainingMs: number): Promise<void> {
  await nativeNotifications.pauseBackgroundTimer(id, remainingMs);
}

export async function stopNativeBackgroundTimer(id: string): Promise<void> {
  await nativeNotifications.stopBackgroundTimer(id);
}

export async function getNativeActiveTimers(): Promise<NativeTimerRecord[]> {
  return nativeNotifications.getActiveTimers();
}

export async function scheduleTimerCompletionNotification(options: {
  id: string;
  delayMs: number;
  toolId: string;
  source?: string;
}): Promise<boolean> {
  upsertTaskRecord({
    id: options.id,
    kind: 'timer',
    status: 'running',
    title: 'Timer Running',
    toolId: options.toolId,
    updatedAt: Date.now(),
  });
  return scheduleBackgroundNotification({
    id: options.id,
    title: 'Timer Completed!',
    message: 'Your timer has finished. Tap to open Vyc Versa.',
    source: options.source || 'Timer',
    channel: 'timers',
    toolId: options.toolId,
    delayMs: options.delayMs,
  });
}

export async function cancelBackgroundNotification(id: string): Promise<void> {
  await nativeNotifications.cancelScheduledNotification(id);
  await refreshNotificationStatus();
}

export function notify(input: Omit<AppNotification, 'id' | 'createdAt'>): AppNotification {
  if (input.dedupKey && recordDedupKey(input.dedupKey)) {
    const existing = recentFeed.find((x) => x.dedupKey === input.dedupKey);
    if (existing) return existing;
  }

  const item: AppNotification = {
    ...input,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    duration: input.duration ?? (input.type === 'error' ? 5200 : 3800),
    createdAt: Date.now(),
  };
  recentFeed = [item, ...recentFeed].slice(0, MAX_FEED_ITEMS);
  emitFeed();
  listeners.forEach((fn) => fn(item));
  const quiet = isWithinQuietHours(notifPrefs);
  if (!quiet) {
    playNotificationSound(notifPrefs.soundId || DEFAULT_NOTIFICATION_SOUND);
    if (notifPrefs.vibrationEnabled !== false && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([35, 25, 35]);
      } catch {
        // ignore vibration errors
      }
    }
  }

  const userOutsideApp =
    !isAppActive || (typeof document !== 'undefined' && document.visibilityState !== 'visible');
  if (notifPrefs.outsideAppEnabled && (userOutsideApp || input.systemAlso)) {
    void nativeNotifications.showSystemNotification({
      id: item.id,
      title: item.title,
      message: item.message,
      source: item.source,
      channel: item.channel || 'general',
      toolId: item.toolId,
      fileUri: item.fileUri,
      fileMime: item.fileMime,
      fileName: item.fileName,
      dedupKey: item.dedupKey,
    });
  }

  return item;
}

export function notifyTimerCompleted(options: {
  id: string;
  toolId: string;
  source?: string;
}): AppNotification {
  const dedupKey = `timer-done:${options.id}`;
  upsertTaskRecord({
    id: options.id,
    kind: 'timer',
    status: 'completed',
    title: 'Timer Completed!',
    toolId: options.toolId,
    updatedAt: Date.now(),
  });
  return notify({
    type: 'success',
    title: 'Timer Completed!',
    message: 'Your timer has finished. Tap to open Vyc Versa.',
    source: options.source || 'Timer',
    channel: 'timers',
    toolId: options.toolId,
    dedupKey,
    systemAlso: true,
  });
}

export function notifyConversionCompleted(options: {
  toolId?: string;
  fileName?: string;
  summary?: string;
  source?: string;
  dedupKey?: string;
  previewUrl?: string;
  previewKind?: 'image';
  resultBlobKey?: string;
}): AppNotification {
  const resolvedToolId = options.toolId || activeToolContextId || undefined;
  const dedupKey = options.dedupKey;
  const msg = options.fileName
    ? `${options.fileName} — Your converted file is ready to download.`
    : options.summary
      ? `Your converted file is ready to download. (${options.summary})`
      : 'Your converted file is ready to download.';

  upsertTaskRecord({
    id: dedupKey || `conv-${Date.now()}`,
    kind: 'conversion',
    status: 'completed',
    title: 'Conversion Completed!',
    fileName: options.fileName,
    toolId: resolvedToolId,
    updatedAt: Date.now(),
  });

  if (resolvedToolId && (currentActiveRunId === null || !cancelledRunIds.has(currentActiveRunId))) {
    emitToolLifecycle({
      type: 'result_ready',
      runId: currentActiveRunId ?? undefined,
      toolId: resolvedToolId,
      result: {
        title: 'Conversion Completed!',
        message: msg,
        fileName: options.fileName,
        summary: options.summary,
        previewUrl: (options as { previewUrl?: string }).previewUrl,
        previewKind: (options as { previewKind?: 'image' }).previewKind,
        resultBlobKey: (options as { resultBlobKey?: string }).resultBlobKey,
      },
    });
  }

  void ensureSystemNotificationPermissionOnce();

  return notify({
    type: 'success',
    title: 'Conversion Completed!',
    message: msg,
    source: options.source || 'Converter',
    channel: 'conversions',
    toolId: resolvedToolId,
    fileName: options.fileName,
    dedupKey,
    systemAlso: true,
  });
}

export function notifyDownloadCompleted(options: {
  fileName: string;
  sizeLabel?: string;
  displayPath?: string;
  fileUri?: string;
  fileMime?: string;
  toolId?: string;
  dedupKey?: string;
}): AppNotification {
  const resolvedToolId = options.toolId || activeToolContextId || undefined;
  const details = [options.sizeLabel, options.displayPath].filter(Boolean).join(' · ');
  const msg = details
    ? `${options.fileName} — Your file has been downloaded successfully. (${details})`
    : `${options.fileName} — Your file has been downloaded successfully.`;

  upsertTaskRecord({
    id: options.dedupKey || `dl-${Date.now()}`,
    kind: 'download',
    status: 'completed',
    title: 'Download Complete!',
    fileName: options.fileName,
    toolId: resolvedToolId,
    fileUri: options.fileUri,
    fileMime: options.fileMime,
    updatedAt: Date.now(),
  });

  if (resolvedToolId && (currentActiveRunId === null || !cancelledRunIds.has(currentActiveRunId))) {
    emitToolLifecycle({
      type: 'result_ready',
      runId: currentActiveRunId ?? undefined,
      toolId: resolvedToolId,
      result: {
        title: 'Download Complete!',
        message: msg,
        fileName: options.fileName,
        fileUri: options.fileUri,
        fileMime: options.fileMime,
        sizeLabel: options.sizeLabel,
        displayPath: options.displayPath,
      },
    });
  }

  void ensureSystemNotificationPermissionOnce();

  return notify({
    type: 'success',
    title: 'Download Complete!',
    message: msg,
    source: 'Downloads',
    channel: 'downloads',
    toolId: resolvedToolId,
    fileUri: options.fileUri,
    fileMime: options.fileMime,
    fileName: options.fileName,
    dedupKey: options.dedupKey,
    systemAlso: true,
  });
}

export async function runWithForegroundProgress<T>(
  title: string,
  message: string,
  task: () => Promise<T>
): Promise<T> {
  const toolId = activeToolContextId;
  const runId = nextRunId++;
  currentActiveRunId = runId;
  if (notifPrefs.outsideAppEnabled) {
    void ensureSystemNotificationPermissionOnce();
  }
  if (toolId) {
    emitToolLifecycle({ type: 'processing_start', runId, toolId, title, message });
  }
  await nativeNotifications.startForegroundTask(title, message, -1);
  let failed = false;
  try {
    return await task();
  } catch (err) {
    failed = true;
    throw err;
  } finally {
    await nativeNotifications.stopForegroundTask();
    if (toolId) {
      emitToolLifecycle({ type: 'processing_end', runId, toolId, failed });
    }
    if (currentActiveRunId === runId) {
      currentActiveRunId = null;
    }
  }
}

export function initRealtimeNotificationBridge(): () => void {
  if (bridgeInitialized) return () => {};
  bridgeInitialized = true;

  void refreshNotificationStatus();

  const onVisibilityOrFocus = () => {
    isAppActive = typeof document !== 'undefined' ? document.visibilityState === 'visible' : true;
    if (isAppActive) {
      void refreshNotificationStatus();
    }
  };
  const onBlur = () => {
    isAppActive = false;
  };

  window.addEventListener('focus', onVisibilityOrFocus);
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibilityOrFocus);

  let cleanupNative: (() => void) | null = null;
  let active = true;
  void nativeNotifications
    .subscribeSystemEvents({
      onDelivered: (rec) => {
        if (!active) return;
        appendBackgroundRecords([rec]);
        void refreshNotificationStatus();
      },
      onTapped: (payload) => {
        if (!active) return;
        emitTap(payload);
      },
      onTimerChanged: () => {
        if (!active) return;
        timerSyncListeners.forEach((fn) => fn());
      },
    })
    .then((fn) => {
      if (!active) {
        fn();
      } else {
        cleanupNative = fn;
      }
    });

  return () => {
    active = false;
    bridgeInitialized = false;
    window.removeEventListener('focus', onVisibilityOrFocus);
    window.removeEventListener('blur', onBlur);
    document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    cleanupNative?.();
    cleanupNative = null;
  };
}
