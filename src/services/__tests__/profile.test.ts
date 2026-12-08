import assert from 'node:assert/strict';
import { validateUsername } from '../profileUtils';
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

function runProfileTests() {
  installMockLocalStorage();

  // Username validation edge cases
  assert.equal(validateUsername('').valid, false);
  assert.equal(validateUsername('   ').valid, false);
  assert.equal(validateUsername('A').valid, false);
  assert.equal(validateUsername('A'.repeat(29)).valid, false);
  assert.equal(validateUsername('Rishi!@#').valid, false);

  const valid = validateUsername('  Rishi   K.  ');
  assert.equal(valid.valid, true);
  assert.equal(valid.normalized, 'Rishi K.');

  const validUnicode = validateUsername('P. Ganesh_07');
  assert.equal(validUnicode.valid, true);
  assert.equal(validUnicode.normalized, 'P. Ganesh_07');

  // Empty default profile
  const initial = storageService.getUserProfile();
  assert.equal(initial.username, '');
  assert.equal(initial.avatarDataUrl, undefined);

  // Persist username + natural-color avatar
  const saved = storageService.setUserProfile({
    username: 'Rishi',
    avatarDataUrl: 'data:image/jpeg;base64,ABC123',
  });
  assert.equal(saved.username, 'Rishi');
  assert.equal(saved.avatarDataUrl, 'data:image/jpeg;base64,ABC123');

  const reloaded = storageService.getUserProfile();
  assert.equal(reloaded.username, 'Rishi');
  assert.equal(reloaded.avatarDataUrl, 'data:image/jpeg;base64,ABC123');

  // Preserves existing theme & favorites while updating profile
  storageService.setFavorites(['qr-generator']);
  storageService.setUserProfile({ username: 'Aarav', avatarDataUrl: undefined });
  assert.deepEqual(storageService.getFavorites(), ['qr-generator']);
  assert.equal(storageService.getUserProfile().username, 'Aarav');
  assert.equal(storageService.getUserProfile().avatarDataUrl, undefined);

  // Clear profile keeps favorites intact
  storageService.clearUserProfile();
  assert.equal(storageService.getUserProfile().username, '');
  assert.deepEqual(storageService.getFavorites(), ['qr-generator']);

  console.log('All profile & username tests passed!');
}

runProfileTests();
