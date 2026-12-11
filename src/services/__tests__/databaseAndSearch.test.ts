import assert from 'node:assert/strict';
import { dbClient } from '../../database/dbClient';
import { createNodeSqliteDriver } from '../../database/drivers';
import { PRE_V3_BACKUP_STORAGE_KEY } from '../../database/legacyMigrator';
import { runSequentialMigrations } from '../../database/migrations';
import {
  DEFAULT_DASHBOARD_PREFS,
  getDashboardPreferences,
  loadDashboardSnapshot,
  saveDashboardPreferences,
} from '../../modules/dashboard/dashboardService';
import { searchUniversal } from '../../modules/search/universalSearchService';
import { storageService } from '../storage';

function installMockLocalStorage(seed: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(seed));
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

async function runDatabaseAndSearchTests() {
  const now = Date.now();
  const store = installMockLocalStorage({
    vyc_versa_user_profile: JSON.stringify({ username: 'Ganesh', updatedAt: now }),
    vyc_versa_favorites: JSON.stringify(['standard-calculator', 'qr-code-generator']),
    vyc_versa_todos: JSON.stringify([
      { id: 't1', text: 'Study physics chapter 4', done: false, priority: 'high', createdAt: now },
      { id: 't2', text: 'Buy notebook', done: true, priority: 'low', createdAt: now },
    ]),
    vyc_versa_notes: JSON.stringify([
      { id: 'n1', title: 'Project Roadmap', content: 'Build Vyc Versa 3.0 offline ecosystem', updatedAt: now },
    ]),
    vyc_versa_habits: JSON.stringify([
      { id: 'h1', name: 'Morning Reading', completedDates: ['2026-12-10', '2026-12-11'], createdAt: now },
    ]),
    vyc_versa_events: JSON.stringify([
      { id: 'e1', date: '2026-12-12', time: '09:00', title: 'Exam Prep Session', notes: 'Library desk' },
    ]),
    vyc_versa_nav_stack_v1: JSON.stringify([{ kind: 'tab', tab: 'home' }]),
    vyc_countdown_timer_v1: JSON.stringify({ running: false }),
  });

  // 1. Initialize SQLite driver + migrations + legacy localStorage import
  const driver = createNodeSqliteDriver(':memory:');
  const status = await dbClient.resetForTests(driver);

  assert.equal(status.initialized, true);
  assert.equal(status.driverKind, 'node-sqlite');
  assert.equal(status.schemaVersion, 2);
  assert.deepEqual(status.appliedMigrations, [1, 2]);
  assert.equal(status.legacyMigration?.alreadyMigrated, false);
  assert.equal(status.legacyMigration?.counts.todos, 2);
  assert.equal(status.legacyMigration?.counts.notes, 1);
  assert.equal(status.legacyMigration?.counts.habits, 1);
  assert.equal(status.legacyMigration?.counts.habitLogs, 2);
  assert.equal(status.legacyMigration?.counts.events, 1);
  assert.equal(status.legacyMigration?.counts.favorites, 2);
  assert.ok(store.has(PRE_V3_BACKUP_STORAGE_KEY), 'Recoverable pre-v3 backup should be saved');

  // 2. Verify all 18 core tables + documents + clipboard_items exist
  const tables = await dbClient.query<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name;"
  );
  const tableSet = new Set(tables.map((t) => t.name));
  for (const requiredTable of [
    'schema_migrations',
    'users',
    'tasks',
    'notes',
    'folders',
    'reminders',
    'events',
    'habits',
    'habit_logs',
    'timers',
    'sessions',
    'expenses',
    'categories',
    'favorites',
    'settings',
    'ai_conversations',
    'ai_messages',
    'sync_queue',
    'documents',
    'clipboard_items',
  ]) {
    assert.ok(tableSet.has(requiredTable), `Missing SQLite table: ${requiredTable}`);
  }

  // 3. Re-running migrations is idempotent
  const secondMig = await runSequentialMigrations(driver);
  assert.equal(secondMig.previousVersion, 2);
  assert.equal(secondMig.currentVersion, 2);
  assert.deepEqual(secondMig.applied, []);

  // 4. Transactional rollback safety
  await assert.rejects(async () => {
    await dbClient.transaction([
      {
        sql: `INSERT INTO tasks (id, title, description, priority, status, created_at, updated_at)
              VALUES ('t-rollback', 'Should rollback', '', 'low', 'todo', ?, ?);`,
        params: [now, now],
      },
      {
        sql: 'INSERT INTO nonexistent_table (id) VALUES (?);',
        params: ['bad'],
      },
    ]);
  });
  const rolledBack = await dbClient.query<{ id: string }>(
    "SELECT id FROM tasks WHERE id = 't-rollback';"
  );
  assert.equal(rolledBack.length, 0);

  // 5. Smart Dashboard snapshot & customization persistence
  const snapshot = await loadDashboardSnapshot();
  assert.equal(snapshot.pendingTasksCount, 1);
  assert.equal(snapshot.highPriorityTasksCount, 1);
  assert.equal(snapshot.notesCount, 1);
  assert.equal(snapshot.habitsCount, 1);

  saveDashboardPreferences({
    ...DEFAULT_DASHBOARD_PREFS,
    hiddenCards: ['recent-activity'],
    cardOrder: ['active-timer', 'today-overview', 'productivity-stats', 'recent-activity'],
  });
  const loadedPrefs = getDashboardPreferences();
  assert.deepEqual(loadedPrefs.hiddenCards, ['recent-activity']);
  assert.equal(loadedPrefs.cardOrder[0], 'active-timer');

  // 6. Universal Search across tools, tasks, notes, events, documents, and settings
  await dbClient.run(
    `INSERT INTO documents (id, name, mime_type, size_bytes, extracted_text, category, created_at, updated_at)
     VALUES ('d1', 'Physics_Syllabus.pdf', 'application/pdf', 102400, 'Quantum Mechanics notes', 'study', ?, ?);`,
    [now, now]
  );

  const physicsMatches = await searchUniversal('physics', { favoriteIds: ['standard-calculator'] });
  assert.ok(physicsMatches.some((r) => r.domain === 'task' && r.id === 'task:t1'));
  assert.ok(physicsMatches.some((r) => r.domain === 'document' && r.id === 'doc:d1'));

  const noteMatches = await searchUniversal('roadmap', { filter: 'note' });
  assert.equal(noteMatches.length, 1);
  assert.equal(noteMatches[0].domain, 'note');

  const settingMatches = await searchUniversal('dot matrix', { filter: 'setting' });
  assert.ok(settingMatches.length >= 1);
  assert.equal(settingMatches[0].domain, 'setting');

  const toolMatches = await searchUniversal('qr', { filter: 'tool', favoriteIds: ['qr-code-generator'] });
  assert.ok(toolMatches.length >= 1);
  assert.equal(toolMatches[0].domain, 'tool');

  // 7. Complete wipeAllLocalData() clears extra keys too
  storageService.wipeAllLocalData();
  assert.equal(store.has('vyc_versa_nav_stack_v1'), false);
  assert.equal(store.has('vyc_countdown_timer_v1'), false);
  assert.equal(store.has('vyc_versa_todos'), false);

  await driver.close();
  console.log('All VycVersa 3.0 SQLite, migration, Smart Dashboard & Universal Search tests passed.');
}

void runDatabaseAndSearchTests();
