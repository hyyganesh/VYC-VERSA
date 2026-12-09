import assert from 'node:assert/strict';
import {
  compareVersions,
  dismissReleaseVersion,
  getPersistedUpdateState,
  isUpdateAvailable,
  normalizeVersion,
  ReleaseInfo,
  shouldNotifyForRelease,
} from '../updateChecker';
import { storageService } from '../storage';

function installMockLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return store;
}

function runUpdateAndDotMatrixTests() {
  installMockLocalStorage();

  // Semver comparison tests
  assert.equal(normalizeVersion('v2.2.13'), '2.2.13');
  assert.equal(compareVersions('2.2.13', '2.2.12'), 1);
  assert.equal(compareVersions('2.2.13', '2.2.13'), 0);
  assert.equal(compareVersions('2.2.12', '2.2.13'), -1);
  assert.equal(compareVersions('v2.3.0', '2.2.99'), 1);

  // Never false-positive when installed equals or exceeds release
  assert.equal(isUpdateAvailable('2.2.13', '2.2.13'), false);
  assert.equal(isUpdateAvailable('2.2.12', '2.2.13'), false);
  assert.equal(isUpdateAvailable('2.2.14', '2.2.13'), true);

  // Dismissal & re-notification on newer release
  const rel14: ReleaseInfo = {
    version: '2.2.14',
    tagName: 'v2.2.14',
    name: 'Vyc Versa v2.2.14',
    notes: 'Improvements',
    downloadUrl: 'https://github.com/royals123pk/VYC-VERSA/releases/download/v2.2.14/Vyc-Versa-latest.apk',
    releaseUrl: 'https://github.com/royals123pk/VYC-VERSA/releases/tag/v2.2.14',
    publishedAt: '2026-12-09T00:00:00Z',
    checkedAt: Date.now(),
  };

  let state = getPersistedUpdateState();
  assert.equal(shouldNotifyForRelease(rel14, state, '2.2.13'), true);

  state = dismissReleaseVersion('2.2.14');
  assert.equal(shouldNotifyForRelease(rel14, state, '2.2.13'), false);

  const rel15: ReleaseInfo = { ...rel14, version: '2.2.15', tagName: 'v2.2.15' };
  assert.equal(shouldNotifyForRelease(rel15, state, '2.2.13'), true);

  // Restored fonts + Dot Matrix + Theme + Launcher + Update preferences persistence
  const prefs = storageService.getPreferences();
  assert.equal(prefs.fontFamily, 'modern');
  assert.equal(prefs.dotMatrixEnabled, false);
  assert.equal(prefs.dotMatrixScale, 105);
  assert.equal(prefs.syncLauncherIcon, true);
  assert.equal(prefs.autoCheckUpdates, true);
  assert.equal(prefs.updateNotificationsEnabled, true);

  storageService.setPreferences({
    ...prefs,
    dotMatrixEnabled: true,
    dotMatrixScale: 130,
    fontFamily: 'dot-matrix',
    theme: 'light',
    syncLauncherIcon: false,
    autoCheckUpdates: false,
    updateNotificationsEnabled: false,
  });

  const reloaded = storageService.getPreferences();
  assert.equal(reloaded.dotMatrixEnabled, true);
  assert.equal(reloaded.dotMatrixScale, 130);
  assert.equal(reloaded.fontFamily, 'dot-matrix');

  // Cursive font preference persistence
  storageService.setPreferences({
    ...reloaded,
    fontFamily: 'cursive',
    dotMatrixEnabled: false,
    dotMatrixScale: 95,
  });
  const cursiveReloaded = storageService.getPreferences();
  assert.equal(cursiveReloaded.fontFamily, 'cursive');
  assert.equal(cursiveReloaded.dotMatrixEnabled, false);
  assert.equal(cursiveReloaded.dotMatrixScale, 95);
  assert.equal(reloaded.theme, 'light');
  assert.equal(reloaded.syncLauncherIcon, false);
  assert.equal(reloaded.autoCheckUpdates, false);
  assert.equal(reloaded.updateNotificationsEnabled, false);

  console.log('All GitHub update checker, Dot Matrix & launcher settings tests passed!');
}

runUpdateAndDotMatrixTests();
