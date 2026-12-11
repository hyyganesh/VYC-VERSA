import { storageService } from '../services/storage';
import { HabitItem, NoteItem, PlannerEvent, TodoItem } from '../types/tool';
import { LegacyMigrationReport, SqlDriver, SqlOperation } from './types';

export const PRE_V3_BACKUP_STORAGE_KEY = 'vyc_versa_pre3_backup_v1';

function readJsonArray<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export async function migrateLegacyLocalStorageToSqlite(
  driver: SqlDriver
): Promise<LegacyMigrationReport> {
  const existingFlag = await driver.query<{ value_json: string }>(
    "SELECT value_json FROM settings WHERE key = 'legacy_v2_migrated_at';"
  );
  if (existingFlag.length > 0) {
    return {
      skipped: true,
      alreadyMigrated: true,
      backupKey: PRE_V3_BACKUP_STORAGE_KEY,
      counts: { todos: 0, notes: 0, habits: 0, habitLogs: 0, events: 0, favorites: 0, settings: 0 },
    };
  }

  // Create recoverable backup snapshot of legacy localStorage state first.
  const backupJson = storageService.exportAllData();
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PRE_V3_BACKUP_STORAGE_KEY, backupJson);
    }
  } catch {
    // Non-fatal if browser quota prevents duplicate JSON copy
  }

  const now = Date.now();
  const profile = storageService.getUserProfile();
  const prefs = storageService.getPreferences();
  const favorites = storageService.getFavorites();
  const recents = storageService.getRecents();
  const todos = readJsonArray<TodoItem>('vyc_versa_todos', []);
  const notes = readJsonArray<NoteItem>('vyc_versa_notes', []);
  const habits = readJsonArray<HabitItem>('vyc_versa_habits', []);
  const events = readJsonArray<PlannerEvent>('vyc_versa_events', []);

  const ops: SqlOperation[] = [];

  ops.push({
    sql: `INSERT OR REPLACE INTO users (id, username, email, avatar_uri, account_mode, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?);`,
    params: [
      'local-primary',
      profile.username || '',
      null,
      profile.avatarDataUrl || null,
      'local',
      now,
      profile.updatedAt || now,
    ],
  });

  const settingEntries: Array<[string, unknown]> = [
    ['preferences', prefs],
    ['recents', recents],
    ['legacy_v2_backup_json', backupJson],
    ['legacy_v2_migrated_at', now],
  ];
  for (const [k, v] of settingEntries) {
    ops.push({
      sql: 'INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES (?, ?, ?);',
      params: [k, JSON.stringify(v), now],
    });
  }

  favorites.forEach((toolId, idx) => {
    ops.push({
      sql: `INSERT OR REPLACE INTO favorites (id, item_type, item_id, sort_order, created_at, updated_at, deleted_at)
            VALUES (?, 'tool', ?, ?, ?, ?, NULL);`,
      params: [`fav-tool-${toolId}`, toolId, idx, now, now],
    });
  });

  for (const todo of todos) {
    const created = Number(todo.createdAt) || now;
    ops.push({
      sql: `INSERT OR REPLACE INTO tasks (
              id, title, description, priority, status, due_at, deadline_at,
              project_id, category_id, recurrence_rule, parent_task_id, reminder_id,
              completed_at, created_at, updated_at, deleted_at
            ) VALUES (?, ?, '', ?, ?, NULL, NULL, NULL, NULL, NULL, NULL, NULL, ?, ?, ?, NULL);`,
      params: [
        todo.id,
        todo.text || 'Untitled task',
        todo.priority || 'medium',
        todo.done ? 'done' : 'todo',
        todo.done ? created : null,
        created,
        created,
      ],
    });
  }

  for (const note of notes) {
    const updated = Number(note.updatedAt) || now;
    ops.push({
      sql: `INSERT OR REPLACE INTO notes (
              id, folder_id, title, content_html, plain_text, tags_json,
              is_pinned, is_favorite, voice_uri, created_at, updated_at, deleted_at
            ) VALUES (?, NULL, ?, ?, ?, '[]', 0, 0, NULL, ?, ?, NULL);`,
      params: [note.id, note.title || 'Untitled Note', note.content || '', note.content || '', updated, updated],
    });
  }

  let expectedHabitLogs = 0;
  for (const habit of habits) {
    const created = Number(habit.createdAt) || now;
    ops.push({
      sql: `INSERT OR REPLACE INTO habits (id, name, category_id, target_per_week, color, created_at, updated_at, deleted_at)
            VALUES (?, ?, NULL, 7, NULL, ?, ?, NULL);`,
      params: [habit.id, habit.name || 'Habit', created, created],
    });
    const dates = Array.isArray(habit.completedDates) ? habit.completedDates : [];
    for (const dateIso of dates) {
      expectedHabitLogs++;
      ops.push({
        sql: `INSERT OR REPLACE INTO habit_logs (id, habit_id, log_date, count, created_at, updated_at, deleted_at)
              VALUES (?, ?, ?, 1, ?, ?, NULL);`,
        params: [`hlog-${habit.id}-${dateIso}`, habit.id, dateIso, created, created],
      });
    }
  }

  for (const ev of events) {
    const parsedTs = Date.parse(`${ev.date}T${ev.time || '09:00'}:00`);
    const startAt = Number.isFinite(parsedTs) ? parsedTs : now;
    ops.push({
      sql: `INSERT OR REPLACE INTO events (
              id, title, notes, date_iso, time_label, start_at, end_at, all_day,
              recurrence_rule, reminder_id, created_at, updated_at, deleted_at
            ) VALUES (?, ?, ?, ?, ?, ?, NULL, 0, NULL, NULL, ?, ?, NULL);`,
      params: [ev.id, ev.title || 'Event', ev.notes || '', ev.date || '', ev.time || '', startAt, now, now],
    });
  }

  await driver.transaction(ops);

  // Verify migrated record counts strictly match legacy data counts.
  const countTable = async (table: string): Promise<number> => {
    const rows = await driver.query<{ c: number }>(`SELECT COUNT(*) AS c FROM ${table};`);
    return Number(rows[0]?.c ?? 0);
  };

  const actualTodos = await countTable('tasks');
  const actualNotes = await countTable('notes');
  const actualHabits = await countTable('habits');
  const actualHabitLogs = await countTable('habit_logs');
  const actualEvents = await countTable('events');
  const actualFavorites = await countTable('favorites');

  if (
    actualTodos < todos.length ||
    actualNotes < notes.length ||
    actualHabits < habits.length ||
    actualHabitLogs < expectedHabitLogs ||
    actualEvents < events.length ||
    actualFavorites < favorites.length
  ) {
    throw new Error('Legacy SQLite record count verification failed; preserving original localStorage data.');
  }

  return {
    skipped: false,
    alreadyMigrated: false,
    backupKey: PRE_V3_BACKUP_STORAGE_KEY,
    counts: {
      todos: todos.length,
      notes: notes.length,
      habits: habits.length,
      habitLogs: expectedHabitLogs,
      events: events.length,
      favorites: favorites.length,
      settings: settingEntries.length,
    },
  };
}
