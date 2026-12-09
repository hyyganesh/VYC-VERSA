import assert from 'node:assert/strict';
import { COLOR_THEMES, COLOR_THEME_LIST, isValidColorTheme } from '../colorThemes';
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

function runThemeTests() {
  const store = installMockLocalStorage();

  // Default theme is Original Monochrome
  const initial = storageService.getPreferences();
  assert.equal(initial.colorTheme, 'monochrome');
  assert.equal(COLOR_THEME_LIST.length, 3);

  // Palette design token verification
  assert.equal(COLOR_THEMES['midnight-crimson'].mainBg, '#08090B');
  assert.equal(COLOR_THEMES['midnight-crimson'].accentPrimary, '#E83D59');
  assert.equal(COLOR_THEMES['aurora-blue'].mainBg, '#101827');
  assert.equal(COLOR_THEMES['aurora-blue'].accentPrimary, '#397FFF');
  assert.equal(COLOR_THEMES['aurora-blue'].accentSecondary, '#7555B8');

  // Theme validator
  assert.equal(isValidColorTheme('monochrome'), true);
  assert.equal(isValidColorTheme('midnight-crimson'), true);
  assert.equal(isValidColorTheme('aurora-blue'), true);
  assert.equal(isValidColorTheme('neon-pink'), false);

  // Invalid persisted value falls back safely to monochrome
  store.set('vyc_versa_prefs', JSON.stringify({ theme: 'dark', colorTheme: 'invalid' }));
  assert.equal(storageService.getPreferences().colorTheme, 'monochrome');

  // Persistent save & restore
  storageService.setPreferences({
    ...initial,
    colorTheme: 'midnight-crimson',
    theme: 'dark',
  });
  assert.equal(storageService.getPreferences().colorTheme, 'midnight-crimson');
  assert.equal(store.get('vyc_versa_color_theme'), 'midnight-crimson');

  storageService.setPreferences({
    ...initial,
    colorTheme: 'aurora-blue',
    theme: 'dark',
  });
  assert.equal(storageService.getPreferences().colorTheme, 'aurora-blue');
  assert.equal(store.get('vyc_versa_color_theme'), 'aurora-blue');

  console.log('All gradient theme system & persistence tests passed!');
}

runThemeTests();
