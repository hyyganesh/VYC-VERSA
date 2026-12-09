import { APP_VERSION } from './appInfo';

export const GITHUB_LATEST_RELEASE_API =
  'https://api.github.com/repos/royals123pk/VYC-VERSA/releases/latest';

export interface ReleaseInfo {
  version: string;
  tagName: string;
  name: string;
  notes: string;
  downloadUrl: string;
  releaseUrl: string;
  publishedAt: string;
  checkedAt: number;
}

export interface PersistedUpdateState {
  lastCheckedAt: number;
  dismissedVersion: string;
  latestRelease: ReleaseInfo | null;
}

const UPDATE_STATE_KEY = 'vyc_versa_update_state';
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

export function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^v/i, '').split(/[-+]/)[0] || '0.0.0';
}

/**
 * Returns 1 if `a > b`, -1 if `a < b`, 0 if equal.
 */
export function compareVersions(a: string, b: string): number {
  const pa = normalizeVersion(a)
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const pb = normalizeVersion(b)
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function isUpdateAvailable(latestVersion: string, installedVersion = APP_VERSION): boolean {
  return compareVersions(latestVersion, installedVersion) > 0;
}

export function getPersistedUpdateState(): PersistedUpdateState {
  try {
    const raw = localStorage.getItem(UPDATE_STATE_KEY);
    if (!raw) {
      return { lastCheckedAt: 0, dismissedVersion: '', latestRelease: null };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedUpdateState>;
    return {
      lastCheckedAt: typeof parsed.lastCheckedAt === 'number' ? parsed.lastCheckedAt : 0,
      dismissedVersion:
        typeof parsed.dismissedVersion === 'string' ? parsed.dismissedVersion : '',
      latestRelease: parsed.latestRelease ?? null,
    };
  } catch {
    return { lastCheckedAt: 0, dismissedVersion: '', latestRelease: null };
  }
}

export function savePersistedUpdateState(next: PersistedUpdateState): void {
  try {
    localStorage.setItem(UPDATE_STATE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota or storage restrictions
  }
}

export function dismissReleaseVersion(version: string): PersistedUpdateState {
  const prev = getPersistedUpdateState();
  const next: PersistedUpdateState = {
    ...prev,
    dismissedVersion: normalizeVersion(version),
  };
  savePersistedUpdateState(next);
  return next;
}

export function shouldNotifyForRelease(
  release: ReleaseInfo | null,
  state: PersistedUpdateState,
  installedVersion = APP_VERSION
): boolean {
  if (!release) return false;
  if (!isUpdateAvailable(release.version, installedVersion)) return false;
  return normalizeVersion(state.dismissedVersion) !== normalizeVersion(release.version);
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: GitHubReleaseAsset[];
}

export async function checkForGitHubUpdate(options?: {
  force?: boolean;
  installedVersion?: string;
}): Promise<{
  status: 'update-available' | 'up-to-date' | 'skipped' | 'offline' | 'error';
  release: ReleaseInfo | null;
  state: PersistedUpdateState;
  error?: string;
}> {
  const force = Boolean(options?.force);
  const installedVersion = options?.installedVersion ?? APP_VERSION;
  const currentState = getPersistedUpdateState();

  if (!force && Date.now() - currentState.lastCheckedAt < CHECK_INTERVAL_MS) {
    const cached = currentState.latestRelease;
    if (cached && isUpdateAvailable(cached.version, installedVersion)) {
      return { status: 'update-available', release: cached, state: currentState };
    }
    return { status: 'skipped', release: cached, state: currentState };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      status: 'offline',
      release: currentState.latestRelease,
      state: currentState,
      error: 'Device is offline.',
    };
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch(GITHUB_LATEST_RELEASE_API, {
      method: 'GET',
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        status: 'error',
        release: currentState.latestRelease,
        state: currentState,
        error: `GitHub API returned ${res.status}`,
      };
    }

    const data = (await res.json()) as GitHubReleaseResponse;
    if (data.draft || data.prerelease || !data.tag_name) {
      return {
        status: 'up-to-date',
        release: currentState.latestRelease,
        state: currentState,
      };
    }

    const apkAsset =
      data.assets?.find((a) => a.name?.toLowerCase().endsWith('.apk')) ?? data.assets?.[0];
    const normalizedVersion = normalizeVersion(data.tag_name);
    const release: ReleaseInfo = {
      version: normalizedVersion,
      tagName: data.tag_name,
      name: data.name || `Vyc Versa ${data.tag_name}`,
      notes: (data.body || 'Bug fixes, UI improvements, and performance optimizations.').trim(),
      downloadUrl: apkAsset?.browser_download_url || data.html_url || '',
      releaseUrl: data.html_url || '',
      publishedAt: data.published_at || '',
      checkedAt: Date.now(),
    };

    const nextState: PersistedUpdateState = {
      ...currentState,
      lastCheckedAt: Date.now(),
      latestRelease: release,
    };
    savePersistedUpdateState(nextState);

    if (isUpdateAvailable(release.version, installedVersion)) {
      return { status: 'update-available', release, state: nextState };
    }
    return { status: 'up-to-date', release, state: nextState };
  } catch (err) {
    return {
      status: 'error',
      release: currentState.latestRelease,
      state: currentState,
      error: err instanceof Error ? err.message : 'Unable to check updates.',
    };
  } finally {
    window.clearTimeout(timeout);
  }
}
