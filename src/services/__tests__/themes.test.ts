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

  // Default theme is Midnight Electric (Midnight Black + Electric Blue) and Modern Sans font (with Dot Matrix restored & selectable)
  const initial = storageService.getPreferences();
  assert.equal(initial.colorTheme, 'midnight-blue');
  assert.equal(initial.fontFamily, 'modern');
  assert.equal(COLOR_THEME_LIST.length, 4);

  // Palette design token verification
  assert.equal(COLOR_THEMES['midnight-blue'].mainBg, '#030304');
  assert.equal(COLOR_THEMES['midnight-blue'].cardBg, '#060C1A');
  assert.equal(COLOR_THEMES['midnight-blue'].surfaceInset, '#0B1631');
  assert.equal(COLOR_THEMES['midnight-blue'].accentPrimary, '#1470F7');
  assert.equal(COLOR_THEMES['midnight-blue'].accentSecondary, '#1B2C56');
  assert.equal(COLOR_THEMES['midnight-blue'].textSecondary, '#48587A');
  assert.equal(COLOR_THEMES['midnight-blue'].textPrimary, '#FFFFFF');
  assert.equal(COLOR_THEMES['midnight-blue'].border, '#1F1E23');
  assert.equal(COLOR_THEMES['midnight-crimson'].mainBg, '#08090B');
  assert.equal(COLOR_THEMES['midnight-crimson'].accentPrimary, '#E83D59');
  assert.equal(COLOR_THEMES['aurora-blue'].mainBg, '#101827');
  assert.equal(COLOR_THEMES['aurora-blue'].accentPrimary, '#397FFF');
  assert.equal(COLOR_THEMES['aurora-blue'].accentSecondary, '#7555B8');

  // Theme validator
  assert.equal(isValidColorTheme('midnight-blue'), true);
  assert.equal(isValidColorTheme('monochrome'), true);
  assert.equal(isValidColorTheme('midnight-crimson'), true);
  assert.equal(isValidColorTheme('aurora-blue'), true);
  assert.equal(isValidColorTheme('neon-pink'), false);

  // Invalid persisted value falls back safely to midnight-blue
  store.set('vyc_versa_prefs', JSON.stringify({ theme: 'dark', colorTheme: 'invalid' }));
  assert.equal(storageService.getPreferences().colorTheme, 'midnight-blue');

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
