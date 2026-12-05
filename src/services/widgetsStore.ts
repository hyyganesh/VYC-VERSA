import {
  WidgetDashboardPrefs,
  WidgetId,
  WidgetInstanceConfig,
  WidgetSize,
} from '../types/tool';

export interface WidgetCatalogMeta {
  id: WidgetId;
  name: string;
  description: string;
  defaultSize: WidgetSize;
  category: 'time' | 'device' | 'media' | 'utility';
}

export const WIDGET_CATALOG: WidgetCatalogMeta[] = [
  {
    id: 'clock',
    name: 'Digital Clock',
    description: 'Live time, date, 12/24h switch & timezone',
    defaultSize: 'medium',
    category: 'time',
  },
  {
    id: 'weather',
    name: 'Weather',
    description: 'Live temperature & forecast via Open-Meteo',
    defaultSize: 'medium',
    category: 'time',
  },
  {
    id: 'calendar',
    name: 'Calendar',
    description: 'Today date, upcoming planner events & quick add',
    defaultSize: 'medium',
    category: 'time',
  },
  {
    id: 'battery',
    name: 'Battery Status',
    description: 'Live charge %, power source & thermal sensor',
    defaultSize: 'small',
    category: 'device',
  },
  {
    id: 'music',
    name: 'Music Player',
    description: 'Active media metadata & transport controls',
    defaultSize: 'medium',
    category: 'media',
  },
  {
    id: 'notifications',
    name: 'Notification Summary',
    description: 'Live alert count, previews & quick center link',
    defaultSize: 'medium',
    category: 'media',
  },
  {
    id: 'wifi',
    name: 'Wi-Fi Status',
    description: 'Network SSID, signal dBm & link speed',
    defaultSize: 'small',
    category: 'device',
  },
  {
    id: 'bluetooth',
    name: 'Bluetooth Status',
    description: 'Adapter state, paired devices & quick settings',
    defaultSize: 'small',
    category: 'device',
  },
  {
    id: 'storage',
    name: 'Storage Monitor',
    description: 'Internal storage used vs. free capacity',
    defaultSize: 'small',
    category: 'device',
  },
  {
    id: 'ram',
    name: 'RAM Monitor',
    description: 'Live system memory utilization & headroom',
    defaultSize: 'small',
    category: 'device',
  },
  {
    id: 'screentime',
    name: 'Screen Time',
    description: 'Daily Android usage stats & top active apps',
    defaultSize: 'medium',
    category: 'utility',
  },
  {
    id: 'quicktools',
    name: 'Quick Tools Shortcuts',
    description: 'One-tap launcher for pinned & favorite tools',
    defaultSize: 'large',
    category: 'utility',
  },
];

const WIDGET_PREFS_STORAGE_KEY = 'vyc_versa_widget_dashboard_prefs_v1';
const WEATHER_CACHE_STORAGE_KEY = 'vyc_versa_weather_cache_v1';
const SESSION_SECONDS_STORAGE_KEY = 'vyc_versa_daily_session_seconds_v1';

export function getDefaultWidgetDashboardPrefs(): WidgetDashboardPrefs {
  return {
    widgets: WIDGET_CATALOG.map((meta) => ({
      id: meta.id,
      enabled: true,
      size: meta.defaultSize,
    })),
    transparency: 56,
    blurIntensity: 18,
    glassStyle: 'frosted',
    specularHighlights: true,
  };
}

function normalizeWidgetsOrder(raw: unknown): WidgetInstanceConfig[] {
  const catalogIds = new Set<WidgetId>(WIDGET_CATALOG.map((w) => w.id));
  const seen = new Set<WidgetId>();
  const normalized: WidgetInstanceConfig[] = [];

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const candidate = item as Partial<WidgetInstanceConfig>;
      if (!candidate.id || !catalogIds.has(candidate.id) || seen.has(candidate.id)) continue;
      seen.add(candidate.id);
      const validSize: WidgetSize =
        candidate.size === 'small' || candidate.size === 'medium' || candidate.size === 'large'
          ? candidate.size
          : WIDGET_CATALOG.find((m) => m.id === candidate.id)?.defaultSize || 'medium';
      normalized.push({
        id: candidate.id,
        enabled: typeof candidate.enabled === 'boolean' ? candidate.enabled : true,
        size: validSize,
      });
    }
  }

  for (const meta of WIDGET_CATALOG) {
    if (!seen.has(meta.id)) {
      normalized.push({
        id: meta.id,
        enabled: true,
        size: meta.defaultSize,
      });
    }
  }

  return normalized;
}

export function loadWidgetDashboardPrefs(): WidgetDashboardPrefs {
  const defaults = getDefaultWidgetDashboardPrefs();
  try {
    const raw = window.localStorage.getItem(WIDGET_PREFS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<WidgetDashboardPrefs>;
    return {
      widgets: normalizeWidgetsOrder(parsed.widgets),
      transparency:
        typeof parsed.transparency === 'number'
          ? Math.max(15, Math.min(92, Math.round(parsed.transparency)))
          : defaults.transparency,
      blurIntensity:
        typeof parsed.blurIntensity === 'number'
          ? Math.max(0, Math.min(32, Math.round(parsed.blurIntensity)))
          : defaults.blurIntensity,
      glassStyle:
        parsed.glassStyle === 'frosted' ||
        parsed.glassStyle === 'crystal' ||
        parsed.glassStyle === 'minimal'
          ? parsed.glassStyle
          : defaults.glassStyle,
      specularHighlights:
        typeof parsed.specularHighlights === 'boolean'
          ? parsed.specularHighlights
          : defaults.specularHighlights,
    };
  } catch {
    return defaults;
  }
}

export function saveWidgetDashboardPrefs(prefs: WidgetDashboardPrefs): void {
  try {
    window.localStorage.setItem(WIDGET_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage write errors
  }
}

export interface LiveWeatherData {
  temperatureC: number;
  apparentC: number;
  humidity: number;
  windKmh: number;
  weatherCode: number;
  isDay: boolean;
  locationLabel: string;
  updatedAt: number;
}

export function describeWmoWeather(code: number): { label: string; kind: 'sun' | 'cloud' | 'rain' | 'storm' | 'snow' | 'fog' } {
  if (code === 0) return { label: 'Clear Sky', kind: 'sun' };
  if (code <= 2) return { label: 'Partly Cloudy', kind: 'cloud' };
  if (code === 3) return { label: 'Overcast', kind: 'cloud' };
  if (code === 45 || code === 48) return { label: 'Foggy', kind: 'fog' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { label: 'Rain', kind: 'rain' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Snow', kind: 'snow' };
  if (code >= 95) return { label: 'Thunderstorm', kind: 'storm' };
  return { label: 'Clear', kind: 'cloud' };
}

export function getCachedWeather(): LiveWeatherData | null {
  try {
    const raw = window.localStorage.getItem(WEATHER_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveWeatherData;
    if (typeof parsed.temperatureC !== 'number' || typeof parsed.updatedAt !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

async function resolveCoordinates(): Promise<{ lat: number; lon: number; label: string } | null> {
  // 1) Try browser / WebView geolocation first if permission granted or available
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 5000,
          maximumAge: 10 * 60 * 1000,
        });
      });
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      let label = `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
      try {
        const rev = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`
        );
        if (rev.ok) {
          const j = await rev.json();
          const city = j?.address?.city || j?.address?.town || j?.address?.village || j?.address?.state;
          if (city) label = String(city);
        }
      } catch {
        // Keep coordinate label
      }
      return { lat, lon, label };
    } catch {
      // Fallback to IP geolocation below
    }
  }

  // 2) Fallback: public IP geolocation lookup (real user network IP, never hardcoded)
  try {
    const res = await fetch('https://ipwho.is/');
    if (res.ok) {
      const data = await res.json();
      if (data?.success && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
        return {
          lat: data.latitude,
          lon: data.longitude,
          label: data.city ? `${data.city}${data.country_code ? `, ${data.country_code}` : ''}` : 'Local Area',
        };
      }
    }
  } catch {
    // Offline or blocked
  }

  return null;
}

export async function fetchLiveWeather(forceRefresh = false): Promise<{
  data: LiveWeatherData | null;
  error?: string;
}> {
  const cached = getCachedWeather();
  if (!forceRefresh && cached && Date.now() - cached.updatedAt < 15 * 60 * 1000) {
    return { data: cached };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { data: cached, error: cached ? undefined : 'Offline — connect to fetch weather' };
  }

  const coords = await resolveCoordinates();
  if (!coords) {
    return {
      data: cached,
      error: 'Location unavailable — grant GPS permission or check connection',
    };
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) {
      return { data: cached, error: 'Weather service temporarily unreachable' };
    }
    const json = await res.json();
    const c = json?.current;
    if (!c || typeof c.temperature_2m !== 'number') {
      return { data: cached, error: 'Invalid weather response' };
    }

    const fresh: LiveWeatherData = {
      temperatureC: c.temperature_2m,
      apparentC: typeof c.apparent_temperature === 'number' ? c.apparent_temperature : c.temperature_2m,
      humidity: typeof c.relative_humidity_2m === 'number' ? c.relative_humidity_2m : 0,
      windKmh: typeof c.wind_speed_10m === 'number' ? c.wind_speed_10m : 0,
      weatherCode: typeof c.weather_code === 'number' ? c.weather_code : 0,
      isDay: c.is_day === 1,
      locationLabel: coords.label,
      updatedAt: Date.now(),
    };
    try {
      window.localStorage.setItem(WEATHER_CACHE_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore
    }
    return { data: fresh };
  } catch {
    return { data: cached, error: 'Unable to fetch live weather' };
  }
}

function getTodayDateString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function recordSessionSeconds(deltaSeconds: number): number {
  const today = getTodayDateString();
  try {
    const raw = window.localStorage.getItem(SESSION_SECONDS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    const prevSeconds = parsed && parsed.date === today && typeof parsed.seconds === 'number' ? parsed.seconds : 0;
    const next = prevSeconds + deltaSeconds;
    window.localStorage.setItem(SESSION_SECONDS_STORAGE_KEY, JSON.stringify({ date: today, seconds: next }));
    return next;
  } catch {
    return deltaSeconds;
  }
}

export function getTodayAppSessionSeconds(): number {
  const today = getTodayDateString();
  try {
    const raw = window.localStorage.getItem(SESSION_SECONDS_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return parsed && parsed.date === today && typeof parsed.seconds === 'number' ? parsed.seconds : 0;
  } catch {
    return 0;
  }
}
