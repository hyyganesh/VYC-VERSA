import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Battery,
  BatteryCharging,
  Bell,
  Bluetooth,
  BluetoothOff,
  Calendar as CalendarIcon,
  Clock,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Cpu,
  ExternalLink,
  GripHorizontal,
  HardDrive,
  Lock,
  Move,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sun,
  Trash2,
  Wifi,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { ToolIcon } from './ToolIcon';
import { WidgetCustomizerModal } from './WidgetCustomizerModal';
import { TOOL_MAP, TOOLS_REGISTRY } from '../registry/toolsRegistry';
import { nativeSystem, NativePermissionStatus, SystemTelemetry } from '../services/nativeSystem';
import {
  AppNotification,
  clearNotificationFeed,
  NotificationBridgeStatus,
  subscribeNotificationFeed,
  subscribeNotificationStatus,
} from '../services/notifications';
import { storageService } from '../services/storage';
import {
  describeWmoWeather,
  fetchLiveWeather,
  getCachedWeather,
  getTodayAppSessionSeconds,
  LiveWeatherData,
  loadWidgetDashboardPrefs,
  recordSessionSeconds,
  saveWidgetDashboardPrefs,
  WIDGET_CATALOG,
} from '../services/widgetsStore';
import {
  PlannerEvent,
  WidgetDashboardPrefs,
  WidgetId,
  WidgetInstanceConfig,
  WidgetSize,
} from '../types/tool';

interface SpatialWidgetsSectionProps {
  favoriteIds?: string[];
  onOpenTool?: (toolId: string) => void;
  onOpenNotifications?: () => void;
  animationsEnabled?: boolean;
  onSelectCategory?: (id: any) => void;
}

function formatBytes(bytes?: number): string {
  if (typeof bytes !== 'number' || bytes <= 0) return '0 B';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(gb >= 100 ? 0 : 1)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${Math.round(mb)} MB`;
}

function formatDurationMs(ms?: number): string {
  if (typeof ms !== 'number' || ms <= 0) return '0m';
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function formatSeconds(sec: number): string {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return h > 0 ? `${h}h ${remM}m` : `${m}m`;
}

function computeWidgetGlassStyle(
  prefs: WidgetDashboardPrefs,
  isDark: boolean
): React.CSSProperties {
  const alpha = Math.max(0.14, Math.min(0.92, prefs.transparency / 100));
  const styleMult =
    prefs.glassStyle === 'crystal' ? 0.65 : prefs.glassStyle === 'minimal' ? 0.45 : 1;
  const effectiveAlpha = Math.max(0.12, Math.min(0.92, alpha * styleMult));

  const bg = isDark
    ? `rgba(18, 18, 20, ${effectiveAlpha.toFixed(2)})`
    : `rgba(255, 255, 255, ${effectiveAlpha.toFixed(2)})`;

  const border =
    prefs.glassStyle === 'crystal'
      ? isDark
        ? '1px solid rgba(255, 255, 255, 0.24)'
        : '1px solid rgba(0, 0, 0, 0.16)'
      : prefs.glassStyle === 'minimal'
        ? isDark
          ? '1px solid rgba(255, 255, 255, 0.09)'
          : '1px solid rgba(0, 0, 0, 0.08)'
        : isDark
          ? '1px solid rgba(255, 255, 255, 0.14)'
          : '1px solid rgba(0, 0, 0, 0.11)';

  const insetHighlight = prefs.specularHighlights
    ? isDark
      ? 'inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -1px 0 rgba(255,255,255,0.04), '
      : 'inset 0 1px 0 rgba(255,255,255,0.9), inset 0 -1px 0 rgba(0,0,0,0.04), '
    : '';

  const shadow = isDark
    ? `${insetHighlight}0 16px 38px -18px rgba(0,0,0,0.85)`
    : `${insetHighlight}0 14px 32px -18px rgba(0,0,0,0.18)`;

  return {
    backgroundColor: bg,
    backdropFilter: `blur(${prefs.blurIntensity}px) saturate(155%)`,
    WebkitBackdropFilter: `blur(${prefs.blurIntensity}px) saturate(155%)`,
    border,
    boxShadow: shadow,
  };
}

function getGridSpanClass(size: WidgetSize): string {
  if (size === 'large') return 'col-span-2 lg:col-span-4';
  if (size === 'medium') return 'col-span-2 lg:col-span-2';
  return 'col-span-1 lg:col-span-1';
}

export const SpatialWidgetsSection: React.FC<SpatialWidgetsSectionProps> = ({
  favoriteIds = [],
  onOpenTool,
  onOpenNotifications,
  animationsEnabled = true,
}) => {
  const [prefs, setPrefs] = useState<WidgetDashboardPrefs>(() => loadWidgetDashboardPrefs());
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [arrangeMode, setArrangeMode] = useState(false);
  const [draggingId, setDraggingId] = useState<WidgetId | null>(null);

  // Dark/light detection so inline glass surface adapts dynamically
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true
  );
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  // Clock state
  const [now, setNow] = useState(() => new Date());
  const [use24Hour, setUse24Hour] = useState(false);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Weather state
  const [weather, setWeather] = useState<LiveWeatherData | null>(() => getCachedWeather());
  const [weatherError, setWeatherError] = useState<string | undefined>();
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [useFahrenheit, setUseFahrenheit] = useState(false);

  const loadWeather = useCallback(async (force = false) => {
    setWeatherLoading(true);
    const res = await fetchLiveWeather(force);
    setWeather(res.data);
    setWeatherError(res.error);
    setWeatherLoading(false);
  }, []);

  useEffect(() => {
    void loadWeather(false);
  }, [loadWeather]);

  // System telemetry + permissions
  const [telemetry, setTelemetry] = useState<SystemTelemetry | null>(null);
  const [perms, setPerms] = useState<NativePermissionStatus | null>(null);

  const refreshTelemetry = useCallback(async () => {
    const [t, p] = await Promise.all([
      nativeSystem.getSystemTelemetry(),
      nativeSystem.getPermissionsStatus(),
    ]);
    setTelemetry(t);
    setPerms(p);
  }, []);

  useEffect(() => {
    void refreshTelemetry();
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshTelemetry();
      }
    }, 5000);
    const onFocus = () => void refreshTelemetry();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, [refreshTelemetry]);

  // Real-time notifications
  const [notifFeed, setNotifFeed] = useState<AppNotification[]>([]);
  const [notifStatus, setNotifStatus] = useState<NotificationBridgeStatus>({
    isNative: nativeSystem.isNativeAndroid(),
    notificationAccess: false,
    listenerConnected: false,
  });

  useEffect(() => {
    const u1 = subscribeNotificationFeed(setNotifFeed);
    const u2 = subscribeNotificationStatus(setNotifStatus);
    return () => {
      u1();
      u2();
    };
  }, []);

  // Local foreground session screen time tracker
  const [sessionSec, setSessionSec] = useState(() => getTodayAppSessionSeconds());
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setSessionSec(recordSessionSeconds(10));
      }
    }, 10000);
    return () => window.clearInterval(id);
  }, []);

  // Calendar events
  const [events, setEvents] = useState<PlannerEvent[]>(() => storageService.getEvents());
  const [addingEvent, setAddingEvent] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventTime, setNewEventTime] = useState('10:00');

  useEffect(() => {
    const onFocus = () => setEvents(storageService.getEvents());
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const updatePrefs = useCallback((next: WidgetDashboardPrefs) => {
    setPrefs(next);
    saveWidgetDashboardPrefs(next);
  }, []);

  const enabledWidgets = useMemo(
    () => prefs.widgets.filter((w) => w.enabled),
    [prefs.widgets]
  );

  const glassStyle = useMemo(
    () => computeWidgetGlassStyle(prefs, isDark),
    [prefs, isDark]
  );

  const moveEnabledWidget = (id: WidgetId, delta: -1 | 1) => {
    const enabledList = prefs.widgets.filter((w) => w.enabled);
    const currentPos = enabledList.findIndex((w) => w.id === id);
    const targetPos = currentPos + delta;
    if (currentPos < 0 || targetPos < 0 || targetPos >= enabledList.length) return;

    const targetId = enabledList[targetPos].id;
    const fullCopy = [...prefs.widgets];
    const idxA = fullCopy.findIndex((w) => w.id === id);
    const idxB = fullCopy.findIndex((w) => w.id === targetId);
    const temp = fullCopy[idxA];
    fullCopy[idxA] = fullCopy[idxB];
    fullCopy[idxB] = temp;
    updatePrefs({ ...prefs, widgets: fullCopy });
  };

  const swapWidgetsById = (sourceId: WidgetId, targetId: WidgetId) => {
    if (sourceId === targetId) return;
    const fullCopy = [...prefs.widgets];
    const idxA = fullCopy.findIndex((w) => w.id === sourceId);
    const idxB = fullCopy.findIndex((w) => w.id === targetId);
    if (idxA < 0 || idxB < 0) return;
    const [moved] = fullCopy.splice(idxA, 1);
    fullCopy.splice(idxB, 0, moved);
    updatePrefs({ ...prefs, widgets: fullCopy });
  };

  const cycleWidgetSize = (id: WidgetId) => {
    const order: WidgetSize[] = ['small', 'medium', 'large'];
    updatePrefs({
      ...prefs,
      widgets: prefs.widgets.map((w) => {
        if (w.id !== id) return w;
        const next = order[(order.indexOf(w.size) + 1) % order.length];
        return { ...w, size: next };
      }),
    });
  };

  const removeWidget = (id: WidgetId) => {
    updatePrefs({
      ...prefs,
      widgets: prefs.widgets.map((w) => (w.id === id ? { ...w, enabled: false } : w)),
    });
  };

  const quickToolsList = useMemo(() => {
    const favTools = favoriteIds
      .map((id) => TOOL_MAP[id])
      .filter((t): t is NonNullable<typeof t> => Boolean(t));
    if (favTools.length >= 4) return favTools.slice(0, 8);
    const popular = TOOLS_REGISTRY.filter(
      (t) => t.popular && !favTools.some((f) => f.id === t.id)
    );
    return [...favTools, ...popular].slice(0, 6);
  }, [favoriteIds]);

  const todayIso = useMemo(() => {
    const d = now;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, [now]);

  const upcomingEvents = useMemo(
    () =>
      [...events]
        .filter((e) => e.date >= todayIso)
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
        .slice(0, 3),
    [events, todayIso]
  );

  const handleAddQuickEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newEventTitle.trim();
    if (!title) return;
    const created: PlannerEvent = {
      id: `${Date.now()}`,
      date: todayIso,
      time: newEventTime || '10:00',
      title,
      notes: '',
    };
    const next = [created, ...events];
    storageService.setEvents(next);
    setEvents(next);
    setNewEventTitle('');
    setAddingEvent(false);
  };

  const renderWidgetBody = (cfg: WidgetInstanceConfig) => {
    const { id, size } = cfg;

    switch (id) {
      case 'clock': {
        const formattedTime = now.toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          ...(size !== 'small' ? { second: '2-digit' } : {}),
          hour12: !use24Hour,
        });
        const formattedDate = now.toLocaleDateString([], {
          weekday: size === 'small' ? 'short' : 'long',
          month: 'short',
          day: 'numeric',
        });
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        return (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <Clock className="w-3.5 h-3.5" />
                <span>Clock</span>
              </div>
              <button
                type="button"
                onClick={() => setUse24Hour((v) => !v)}
                className="px-2 py-0.5 rounded-full vyc-spatial-tile text-[10px] font-mono text-black dark:text-white"
              >
                {use24Hour ? '24H' : '12H'}
              </button>
            </div>
            <div className="mt-2">
              <div
                className={`font-mono font-semibold tracking-tight text-black dark:text-white ${
                  size === 'small' ? 'text-xl' : size === 'large' ? 'text-4xl' : 'text-3xl'
                }`}
              >
                {formattedTime}
              </div>
              <div className="text-xs text-neutral-600 dark:text-neutral-300 mt-1 flex items-center justify-between gap-2">
                <span className="truncate">{formattedDate}</span>
                {size !== 'small' && (
                  <span className="text-[10px] font-mono text-neutral-400 truncate">{tz}</span>
                )}
              </div>
            </div>
          </div>
        );
      }

      case 'weather': {
        const info = weather ? describeWmoWeather(weather.weatherCode) : null;
        const WeatherIcon =
          info?.kind === 'rain'
            ? CloudRain
            : info?.kind === 'storm'
              ? CloudLightning
              : info?.kind === 'snow'
                ? CloudSnow
                : info?.kind === 'fog'
                  ? CloudFog
                  : info?.kind === 'sun'
                    ? Sun
                    : Cloud;

        const displayTemp = weather
          ? useFahrenheit
            ? `${Math.round((weather.temperatureC * 9) / 5 + 32)}°F`
            : `${Math.round(weather.temperatureC)}°C`
          : '--';

        return (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <WeatherIcon className="w-3.5 h-3.5" />
                <span>Weather</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setUseFahrenheit((v) => !v)}
                  className="px-1.5 py-0.5 rounded-full vyc-spatial-tile text-[10px] font-mono text-black dark:text-white"
                >
                  °{useFahrenheit ? 'F' : 'C'}
                </button>
                <button
                  type="button"
                  onClick={() => void loadWeather(true)}
                  aria-label="Refresh weather"
                  className="p-1 rounded-full vyc-spatial-tile text-neutral-500 hover:text-black dark:hover:text-white"
                >
                  <RefreshCw className={`w-3 h-3 ${weatherLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {weather ? (
              <div className="mt-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-2xl sm:text-3xl font-semibold text-black dark:text-white font-mono">
                    {displayTemp}
                  </span>
                  <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300 truncate">
                    {info?.label}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 gap-2">
                  <span className="truncate">{weather.locationLabel}</span>
                  {size !== 'small' && (
                    <span className="font-mono shrink-0">
                      {weather.humidity}% · {Math.round(weather.windKmh)} km/h
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-2 space-y-1.5">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {weatherLoading ? 'Fetching live weather...' : weatherError || 'Weather unavailable'}
                </p>
                {telemetry?.isNative && !perms?.locationPermission && (
                  <button
                    type="button"
                    onClick={async () => {
                      await nativeSystem.requestLocationPermission();
                      void loadWeather(true);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-black text-white dark:bg-white dark:text-black text-[11px] font-medium"
                  >
                    Allow Location
                  </button>
                )}
              </div>
            )}
          </div>
        );
      }

      case 'calendar': {
        const dayNum = now.getDate();
        const monthShort = now.toLocaleDateString([], { month: 'short' }).toUpperCase();
        const weekdayShort = now.toLocaleDateString([], { weekday: 'short' });
        return (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <CalendarIcon className="w-3.5 h-3.5" />
                <span>Calendar</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setAddingEvent((v) => !v)}
                  aria-label="Quick add event"
                  className="p-1 rounded-full vyc-spatial-tile text-black dark:text-white"
                >
                  <Plus className="w-3 h-3" />
                </button>
                {onOpenTool && (
                  <button
                    type="button"
                    onClick={() => onOpenTool('daily-planner')}
                    aria-label="Open Daily Planner"
                    className="p-1 rounded-full vyc-spatial-tile text-neutral-500 hover:text-black dark:hover:text-white"
                  >
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {addingEvent ? (
              <form onSubmit={handleAddQuickEvent} className="mt-2 space-y-1.5">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newEventTitle}
                    onChange={(e) => setNewEventTitle(e.target.value)}
                    placeholder="Today event..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg vyc-spatial-tile text-xs text-black dark:text-white outline-none"
                  />
                  <input
                    type="time"
                    value={newEventTime}
                    onChange={(e) => setNewEventTime(e.target.value)}
                    className="w-20 px-1.5 py-1.5 rounded-lg vyc-spatial-tile text-[11px] font-mono text-black dark:text-white outline-none"
                  />
                </div>
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAddingEvent(false)}
                    className="px-2 py-1 text-[11px] text-neutral-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded-lg bg-black text-white dark:bg-white dark:text-black text-[11px] font-semibold"
                  >
                    Add
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-2 flex items-start gap-3">
                <div className="w-12 h-12 rounded-2xl vyc-spatial-tile flex flex-col items-center justify-center shrink-0">
                  <span className="text-[9px] font-semibold tracking-wider text-neutral-500">
                    {monthShort}
                  </span>
                  <span className="text-lg font-bold leading-none text-black dark:text-white font-mono">
                    {dayNum}
                  </span>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-xs font-semibold text-black dark:text-white">
                    {weekdayShort} · {upcomingEvents.length === 0 ? 'No events' : `${upcomingEvents.length} upcoming`}
                  </div>
                  {size === 'small' ? (
                    <p className="text-[11px] text-neutral-500 truncate">
                      {upcomingEvents[0]?.title || 'Schedule clear'}
                    </p>
                  ) : (
                    upcomingEvents.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className="text-[11px] text-neutral-600 dark:text-neutral-300 flex items-center justify-between gap-2 truncate"
                      >
                        <span className="truncate">{ev.title}</span>
                        <span className="font-mono text-[10px] text-neutral-400 shrink-0">
                          {ev.date === todayIso ? ev.time : ev.date.slice(5)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        );
      }

      case 'battery': {
        const bat = telemetry?.battery;
        const pct = bat?.supported && typeof bat.level === 'number' ? bat.level : null;
        return (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                {bat?.charging ? (
                  <BatteryCharging className="w-3.5 h-3.5" />
                ) : (
                  <Battery className="w-3.5 h-3.5" />
                )}
                <span>Battery</span>
              </div>
              {bat?.charging && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-black text-white dark:bg-white dark:text-black">
                  {bat.source || 'Charging'}
                </span>
              )}
            </div>

            {pct !== null ? (
              <div className="mt-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-semibold font-mono text-black dark:text-white">
                    {pct}%
                  </span>
                  {typeof bat?.temperatureC === 'number' && bat.temperatureC > 0 && (
                    <span className="text-[11px] font-mono text-neutral-500">
                      {bat.temperatureC}°C
                    </span>
                  )}
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-black/10 dark:bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-black dark:bg-white transition-all duration-500"
                    style={{ width: `${Math.max(4, Math.min(100, pct))}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="mt-2 text-[11px] text-neutral-500 dark:text-neutral-400">
                Battery telemetry unavailable on this browser
              </p>
            )}
          </div>
        );
      }

      case 'music': {
        const media = telemetry?.media;
        return (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <Music className="w-3.5 h-3.5" />
                <span>Music Player</span>
              </div>
              <span className="text-[10px] font-mono text-neutral-400">
                {media?.active ? (media.playing ? 'Playing' : 'Paused') : 'Idle'}
              </span>
            </div>

            {!telemetry?.isNative ? (
              <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                System media controls sync with active Android players in the mobile app.
              </p>
            ) : !media?.permissionGranted ? (
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  Notification access needed for active media detection
                </span>
                <button
                  type="button"
                  onClick={() => void nativeSystem.openNotificationAccessSettings()}
                  className="px-2.5 py-1 rounded-lg bg-black text-white dark:bg-white dark:text-black text-[11px] font-semibold shrink-0"
                >
                  Enable
                </button>
              </div>
            ) : (
              <div className="mt-2 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-black dark:text-white truncate">
                    {media.active ? media.title : 'Nothing playing'}
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                    {media.active ? media.artist || 'System Media' : 'Start music in any app'}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => void nativeSystem.mediaControl('previous').then(refreshTelemetry)}
                    aria-label="Previous track"
                    className="w-8 h-8 rounded-full vyc-spatial-tile flex items-center justify-center text-black dark:text-white"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void nativeSystem.mediaControl('playPause').then(refreshTelemetry)}
                    aria-label="Play or Pause"
                    className="w-9 h-9 rounded-full bg-black text-white dark:bg-white dark:text-black flex items-center justify-center"
                  >
                    {media.playing ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Play className="w-4 h-4 ml-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void nativeSystem.mediaControl('next').then(refreshTelemetry)}
                    aria-label="Next track"
                    className="w-8 h-8 rounded-full vyc-spatial-tile flex items-center justify-center text-black dark:text-white"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      }

      case 'notifications': {
        return (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <Bell className="w-3.5 h-3.5" />
                <span>Notifications</span>
              </div>
              <div className="flex items-center gap-1">
                {notifFeed.length > 0 && (
                  <button
                    type="button"
                    onClick={() => clearNotificationFeed()}
                    title="Clear all notifications"
                    className="p-1 rounded-full vyc-spatial-tile text-neutral-500 hover:text-black dark:hover:text-white"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
                {onOpenNotifications && (
                  <button
                    type="button"
                    onClick={onOpenNotifications}
                    className="px-2 py-0.5 rounded-full vyc-spatial-tile text-[10px] font-semibold text-black dark:text-white"
                  >
                    Open ({notifFeed.length})
                  </button>
                )}
              </div>
            </div>

            {notifStatus.isNative && !notifStatus.notificationAccess ? (
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  Grant notification access to stream live alerts
                </span>
                <button
                  type="button"
                  onClick={() => void nativeSystem.openNotificationAccessSettings()}
                  className="px-2.5 py-1 rounded-lg bg-black text-white dark:bg-white dark:text-black text-[11px] font-semibold shrink-0"
                >
                  Allow
                </button>
              </div>
            ) : notifFeed.length === 0 ? (
              <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                Inbox zero — no active notifications
              </p>
            ) : (
              <div className="mt-2 space-y-1.5">
                {notifFeed.slice(0, size === 'large' ? 3 : 2).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={onOpenNotifications}
                    className="w-full text-left flex items-center gap-2 rounded-xl vyc-spatial-tile px-2.5 py-1.5"
                  >
                    {n.appIcon && (
                      <img
                        src={n.appIcon}
                        alt=""
                        className="w-4 h-4 rounded object-contain shrink-0"
                      />
                    )}
                    <span className="text-xs font-medium text-black dark:text-white truncate flex-1">
                      {n.title}
                    </span>
                    <span className="text-[10px] text-neutral-400 truncate max-w-[70px]">
                      {n.appName || n.source}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'wifi': {
        const wifi = telemetry?.wifi;
        const needsLoc =
          telemetry?.isNative &&
          wifi?.connected &&
          wifi?.ssid?.includes('Grant Location');
        return (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                {wifi?.connected ? (
                  <Wifi className="w-3.5 h-3.5" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5" />
                )}
                <span>Wi-Fi</span>
              </div>
              {typeof wifi?.linkSpeedMbps === 'number' && wifi.linkSpeedMbps > 0 && (
                <span className="text-[10px] font-mono text-neutral-400">
                  {wifi.linkSpeedMbps} Mbps
                </span>
              )}
            </div>

            <div className="mt-2">
              <div className="text-sm font-semibold text-black dark:text-white truncate">
                {wifi?.connected
                  ? wifi.ssid || wifi.connectionType || 'Connected'
                  : wifi?.enabled
                    ? 'Disconnected'
                    : 'Wi-Fi Off'}
              </div>
              <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-neutral-500 dark:text-neutral-400">
                <span>
                  {typeof wifi?.rssi === 'number'
                    ? `Signal ${wifi.rssi} dBm`
                    : wifi?.connected
                      ? 'Network Active'
                      : 'Offline'}
                </span>
                {needsLoc && (
                  <button
                    type="button"
                    onClick={async () => {
                      await nativeSystem.requestLocationPermission();
                      void refreshTelemetry();
                    }}
                    className="underline text-black dark:text-white text-[10px]"
                  >
                    SSID Access
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      }

      case 'bluetooth': {
        const bt = telemetry?.bluetooth;
        return (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                {bt?.enabled ? (
                  <Bluetooth className="w-3.5 h-3.5" />
                ) : (
                  <BluetoothOff className="w-3.5 h-3.5" />
                )}
                <span>Bluetooth</span>
              </div>
              {telemetry?.isNative && (
                <button
                  type="button"
                  onClick={() => void nativeSystem.openBluetoothSettings()}
                  className="text-[10px] font-medium text-neutral-500 hover:text-black dark:hover:text-white underline"
                >
                  Settings
                </button>
              )}
            </div>

            {!bt?.supported ? (
              <p className="mt-2 text-[11px] text-neutral-500 dark:text-neutral-400">
                Bluetooth radio status available in Android app
              </p>
            ) : (
              <div className="mt-2">
                <div className="text-sm font-semibold text-black dark:text-white truncate">
                  {bt.enabled ? bt.name || 'Bluetooth On' : 'Bluetooth Off'}
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                  {bt.permissionGranted ? (
                    <span>{bt.pairedCount ?? 0} paired devices</span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await nativeSystem.requestBluetoothPermission();
                        void refreshTelemetry();
                      }}
                      className="underline text-black dark:text-white"
                    >
                      Grant Nearby Permission
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      }

      case 'storage': {
        const st = telemetry?.storage;
        const pct =
          st?.supported && st.totalBytes
            ? Math.round(((st.usedBytes || 0) / st.totalBytes) * 100)
            : null;
        return (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <HardDrive className="w-3.5 h-3.5" />
                <span>Storage</span>
              </div>
              {pct !== null && (
                <span className="text-[10px] font-mono text-neutral-400">{pct}%</span>
              )}
            </div>

            {st?.supported ? (
              <div className="mt-2">
                <div className="text-sm font-semibold font-mono text-black dark:text-white truncate">
                  {formatBytes(st.availableBytes)} free
                </div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                  {formatBytes(st.usedBytes)} / {formatBytes(st.totalBytes)}
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-black/10 dark:bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-black dark:bg-white transition-all duration-500"
                    style={{ width: `${Math.max(4, pct ?? 0)}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="mt-2 text-[11px] text-neutral-500">Unavailable</p>
            )}
          </div>
        );
      }

      case 'ram': {
        const ram = telemetry?.ram;
        const hasFull = ram?.supported && typeof ram.usedBytes === 'number' && ram.totalBytes;
        const pct = hasFull ? Math.round(((ram.usedBytes || 0) / (ram.totalBytes || 1)) * 100) : null;
        return (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <Cpu className="w-3.5 h-3.5" />
                <span>RAM</span>
              </div>
              {pct !== null && (
                <span className="text-[10px] font-mono text-neutral-400">{pct}%</span>
              )}
            </div>

            {hasFull ? (
              <div className="mt-2">
                <div className="text-sm font-semibold font-mono text-black dark:text-white truncate">
                  {formatBytes(ram.availableBytes)} free
                </div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                  {formatBytes(ram.usedBytes)} / {formatBytes(ram.totalBytes)}
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-black/10 dark:bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-black dark:bg-white transition-all duration-500"
                    style={{ width: `${Math.max(4, pct ?? 0)}%` }}
                  />
                </div>
              </div>
            ) : ram?.supported ? (
              <div className="mt-2">
                <div className="text-lg font-semibold font-mono text-black dark:text-white">
                  ~{formatBytes(ram.totalBytes)}
                </div>
                <div className="text-[11px] text-neutral-500">Device Memory</div>
              </div>
            ) : (
              <p className="mt-2 text-[11px] text-neutral-500">RAM info unavailable</p>
            )}
          </div>
        );
      }

      case 'screentime': {
        const st = telemetry?.screenTime;
        const hasUsage = telemetry?.isNative && st?.permissionGranted;
        return (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <Activity className="w-3.5 h-3.5" />
                <span>Screen Time</span>
              </div>
              <span className="text-[10px] font-mono text-neutral-400">
                Vyc {formatSeconds(sessionSec)}
              </span>
            </div>

            {hasUsage ? (
              <div className="mt-2 space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-semibold font-mono text-black dark:text-white">
                    {formatDurationMs(st?.totalMsToday)}
                  </span>
                  <span className="text-[11px] text-neutral-500">Today total</span>
                </div>
                {size !== 'small' && st?.topApps && st.topApps.length > 0 && (
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    {st.topApps.slice(0, size === 'large' ? 4 : 2).map((app) => (
                      <div
                        key={app.name}
                        className="rounded-lg vyc-spatial-tile px-2 py-1 flex items-center justify-between gap-1 text-[11px]"
                      >
                        <span className="truncate text-black dark:text-white">{app.name}</span>
                        <span className="font-mono text-neutral-500 shrink-0">
                          {formatDurationMs(app.ms)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : telemetry?.isNative ? (
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  Enable Usage Access for daily app breakdown
                </span>
                <button
                  type="button"
                  onClick={() => void nativeSystem.openUsageAccessSettings()}
                  className="px-2.5 py-1 rounded-lg bg-black text-white dark:bg-white dark:text-black text-[11px] font-semibold shrink-0"
                >
                  Allow
                </button>
              </div>
            ) : (
              <div className="mt-2">
                <div className="text-xl font-semibold font-mono text-black dark:text-white">
                  {formatSeconds(sessionSec)}
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Vyc Versa active session today
                </p>
              </div>
            )}
          </div>
        );
      }

      case 'quicktools': {
        return (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <Wrench className="w-3.5 h-3.5" />
                <span>Quick Tools Shortcuts</span>
              </div>
              <span className="text-[10px] font-mono text-neutral-400">
                {favoriteIds.length > 0 ? 'Pinned' : 'Popular'}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {quickToolsList.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onOpenTool?.(tool.id)}
                  className="rounded-2xl vyc-spatial-tile p-2.5 flex items-center gap-2 text-left hover:scale-[1.02] transition-transform"
                >
                  <span className="w-7 h-7 rounded-xl bg-black/5 dark:bg-white/10 flex items-center justify-center shrink-0">
                    <ToolIcon name={tool.iconName} className="w-3.5 h-3.5 text-black dark:text-white" />
                  </span>
                  <span className="text-xs font-medium text-black dark:text-white truncate">
                    {tool.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        );
      }
    }
  };

  return (
    <section className="space-y-3" data-no-swipe="true">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Spatial Glass Widgets
          </h2>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full vyc-spatial-tile text-neutral-600 dark:text-neutral-300">
            {enabledWidgets.length}/{WIDGET_CATALOG.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setArrangeMode((v) => !v)}
            className={`min-h-[32px] px-2.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-all ${
              arrangeMode
                ? 'bg-black text-white dark:bg-white dark:text-black'
                : 'vyc-spatial-pill text-neutral-700 dark:text-neutral-200'
            }`}
          >
            <Move className="w-3.5 h-3.5" />
            <span>{arrangeMode ? 'Done' : 'Arrange'}</span>
          </button>

          <button
            type="button"
            onClick={() => setCustomizerOpen(true)}
            className="min-h-[32px] px-3 rounded-full vyc-spatial-pill text-xs font-medium flex items-center gap-1.5 text-black dark:text-white"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Customize</span>
          </button>
        </div>
      </div>

      {/* Widgets Grid */}
      {enabledWidgets.length === 0 ? (
        <div
          style={glassStyle}
          className="rounded-3xl p-6 text-center space-y-2 transition-all"
        >
          <Lock className="w-5 h-5 mx-auto text-neutral-400" />
          <p className="text-sm font-semibold text-black dark:text-white">
            All widgets are hidden
          </p>
          <button
            type="button"
            onClick={() => setCustomizerOpen(true)}
            className="px-4 py-2 rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-semibold"
          >
            Add Spatial Widgets
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {enabledWidgets.map((cfg, index) => {
            const meta = WIDGET_CATALOG.find((m) => m.id === cfg.id);
            const spanClass = getGridSpanClass(cfg.size);
            return (
              <motion.div
                key={cfg.id}
                layout={animationsEnabled}
                draggable={arrangeMode}
                onDragStart={() => {
                  if (arrangeMode) setDraggingId(cfg.id);
                }}
                onDragOver={(e) => {
                  if (arrangeMode && draggingId && draggingId !== cfg.id) {
                    e.preventDefault();
                  }
                }}
                onDrop={() => {
                  if (arrangeMode && draggingId) {
                    swapWidgetsById(draggingId, cfg.id);
                    setDraggingId(null);
                  }
                }}
                onDragEnd={() => setDraggingId(null)}
                style={glassStyle}
                initial={animationsEnabled ? { opacity: 0, y: 10, scale: 0.98 } : { opacity: 1 }}
                animate={{ opacity: draggingId === cfg.id ? 0.6 : 1, y: 0, scale: 1 }}
                transition={
                  animationsEnabled
                    ? { type: 'spring', stiffness: 360, damping: 28 }
                    : { duration: 0 }
                }
                className={`${spanClass} relative rounded-3xl p-4 min-h-[124px] flex flex-col justify-between transition-shadow overflow-hidden ${
                  arrangeMode ? 'ring-1 ring-black/25 dark:ring-white/30 cursor-grab active:cursor-grabbing' : ''
                }`}
              >
                {/* Specular subtle top sheen */}
                {prefs.specularHighlights && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-4 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/60 dark:via-white/40 to-transparent"
                  />
                )}

                {/* Arrange Overlay Controls */}
                {arrangeMode && (
                  <div className="flex items-center justify-between gap-1 pb-2 mb-2 border-b border-black/10 dark:border-white/10">
                    <span className="flex items-center gap-1 text-[10px] font-medium text-neutral-500 truncate">
                      <GripHorizontal className="w-3.5 h-3.5 shrink-0" />
                      {meta?.name}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => moveEnabledWidget(cfg.id, -1)}
                        aria-label="Move widget earlier"
                        className="w-6 h-6 rounded-lg vyc-spatial-tile flex items-center justify-center text-black dark:text-white disabled:opacity-25"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={index === enabledWidgets.length - 1}
                        onClick={() => moveEnabledWidget(cfg.id, 1)}
                        aria-label="Move widget later"
                        className="w-6 h-6 rounded-lg vyc-spatial-tile flex items-center justify-center text-black dark:text-white disabled:opacity-25"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => cycleWidgetSize(cfg.id)}
                        title="Cycle widget size (S / M / L)"
                        className="h-6 px-1.5 rounded-lg vyc-spatial-tile text-[10px] font-mono font-semibold text-black dark:text-white"
                      >
                        {cfg.size[0].toUpperCase()}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeWidget(cfg.id)}
                        aria-label="Remove widget"
                        className="w-6 h-6 rounded-lg vyc-spatial-tile flex items-center justify-center text-neutral-500 hover:text-black dark:hover:text-white"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}

                {renderWidgetBody(cfg)}
              </motion.div>
            );
          })}
        </div>
      )}

      <WidgetCustomizerModal
        open={customizerOpen}
        prefs={prefs}
        animationsEnabled={animationsEnabled}
        onChange={updatePrefs}
        onClose={() => setCustomizerOpen(false)}
      />
    </section>
  );
};
