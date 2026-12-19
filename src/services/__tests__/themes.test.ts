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

  // Default theme is Light Liquid Glass (liquid-glass) and Modern Sans font
  const initial = storageService.getPreferences();
  assert.equal(initial.theme, 'light');
  assert.equal(initial.colorTheme, 'liquid-glass');
  assert.equal(initial.fontFamily, 'modern');
  assert.equal(COLOR_THEME_LIST.length, 11);

  // Palette design token verification
  assert.equal(COLOR_THEMES['spider-man'].mainBg, '#04060D');
  assert.equal(COLOR_THEMES['spider-man'].accentPrimary, '#E11D48');
  assert.equal(COLOR_THEMES['spider-man'].accentSecondary, '#2563EB');
  assert.equal(COLOR_THEMES['spider-man'].textPrimary, '#FFFFFF');
  assert.equal(COLOR_THEMES['spider-man'].textSecondary, '#CBD5E1');
  assert.equal(COLOR_THEMES['iron-man'].mainBg, '#000000');
  assert.equal(COLOR_THEMES['iron-man'].accentPrimary, '#F8181D');
  assert.equal(COLOR_THEMES['iron-man'].accentSecondary, '#B9000C');
  assert.equal(COLOR_THEMES['iron-man'].textPrimary, '#FFFFFF');
  assert.equal(COLOR_THEMES['iron-man'].textSecondary, '#B8B8B8');
  assert.deepEqual(COLOR_THEMES['iron-man'].previewSwatches, ['#000000', '#400000', '#B9000C', '#F8181D']);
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
  assert.equal(isValidColorTheme('sky'), true);
  assert.equal(COLOR_THEMES.sky.accentPrimary, '#0EA5E9');
  assert.equal(COLOR_THEMES.sky.accentHighlight, '#2563EB');
  assert.equal(isValidColorTheme('spider-man'), true);
  assert.equal(isValidColorTheme('iron-man'), true);
  assert.equal(isValidColorTheme('midnight-blue'), true);
  assert.equal(isValidColorTheme('monochrome'), true);
  assert.equal(isValidColorTheme('midnight-crimson'), true);
  assert.equal(isValidColorTheme('aurora-blue'), true);
  assert.equal(isValidColorTheme('neon-pink'), false);

  // Invalid persisted value falls back safely to liquid-glass
  store.set('vyc_versa_prefs', JSON.stringify({ theme: 'dark', colorTheme: 'invalid' }));
  assert.equal(storageService.getPreferences().colorTheme, 'liquid-glass');

  // Custom user wallpaper storage & cleanup
  assert.equal(storageService.getCustomWallpaper(), null);
  storageService.setCustomWallpaper('data:image/jpeg;base64,/9j/4AAQ');
  assert.equal(storageService.getCustomWallpaper(), 'data:image/jpeg;base64,/9j/4AAQ');
  storageService.setCustomWallpaper(null);
  assert.equal(storageService.getCustomWallpaper(), null);

  // Persistent save & restore (including switching back to Iron Man / Midnight Electric)
  storageService.setPreferences({
    ...initial,
    colorTheme: 'iron-man',
    theme: 'dark',
  });
  assert.equal(storageService.getPreferences().colorTheme, 'iron-man');
  assert.equal(store.get('vyc_versa_color_theme'), 'iron-man');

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
