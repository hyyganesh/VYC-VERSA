import assert from 'node:assert/strict';
import { dbClient } from '../../database/dbClient';
import { createNodeSqliteDriver } from '../../database/drivers';
import { productivityRepo } from '../../modules/productivity/productivityRepo';

function installMockLocalStorage() {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (k: string) => store.get(k) ?? null,
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      removeItem: (k: string) => {
        store.delete(k);
      },
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
    },
    configurable: true,
    writable: true,
  });
}

async function runProductivityTests() {
  installMockLocalStorage();
  const driver = createNodeSqliteDriver(':memory:');
  await dbClient.resetForTests(driver);

  const futureTs = Date.now() + 3_600_000;

  // 1. Recurring Task + Reminder + Subtask
  const rootTask = await productivityRepo.createTask({
    title: 'Daily Algorithm Practice',
    priority: 'high',
    categoryId: 'Study',
    dueAt: futureTs,
    recurrenceRule: 'daily',
    reminderAt: futureTs,
  });
  assert.ok(rootTask.reminderId);

  const subtask = await productivityRepo.createTask({
    title: 'Solve 2 graph problems',
    parentTaskId: rootTask.id,
  });
  assert.equal(subtask.parentTaskId, rootTask.id);

  // Marking recurring task done spawns next day's instance
  const afterToggle = await productivityRepo.toggleTaskStatus(rootTask.id);
  const matchingTitles = afterToggle.filter((t) => t.title === 'Daily Algorithm Practice');
  assert.equal(matchingTitles.length, 2);
  assert.equal(matchingTitles.filter((t) => t.status === 'done').length, 1);
  assert.equal(matchingTitles.filter((t) => t.status === 'todo').length, 1);

  // Deleting root task cascades subtasks
  const afterDelete = await productivityRepo.deleteTask(rootTask.id);
  assert.equal(afterDelete.some((t) => t.id === subtask.id), false);

  // 2. Smart Notes + Folders + Tags + Pinning
  const folder = await productivityRepo.createFolder('note', 'Engineering');
  const note = await productivityRepo.upsertNote({
    title: 'Architecture Spec',
    content: 'Offline SQLite + Capacitor bridge',
    folderId: folder.id,
    tags: ['sqlite', 'v3'],
    isPinned: true,
    isFavorite: true,
  });
  const notes = await productivityRepo.listNotes();
  assert.equal(notes.length, 1);
  assert.equal(notes[0].folderId, folder.id);
  assert.deepEqual(notes[0].tags, ['sqlite', 'v3']);
  assert.equal(notes[0].isPinned, true);
  assert.equal(notes[0].isFavorite, true);
  await productivityRepo.deleteNote(note.id);
  assert.equal((await productivityRepo.listNotes()).length, 0);

  // 3. Unified Calendar Event + Reminder Snooze
  const ev = await productivityRepo.createEvent({
    title: 'System Design Review',
    dateIso: '2026-12-20',
    timeLabel: '14:30',
    notes: 'Room B',
    withReminder: true,
  });
  assert.equal((await productivityRepo.listEvents()).length, 1);
  if (ev.reminderId) {
    const snoozed = await productivityRepo.updateReminderStatus(ev.reminderId, 'snoozed');
    assert.equal(snoozed[0].status, 'scheduled');
  }

  // 4. Habits + Logs & Focus Session History
  const habits = await productivityRepo.createHabit('Hydrate 2L', 'Health', 6);
  assert.equal(habits.length, 1);
  const updatedHabits = await productivityRepo.toggleHabitDate(habits[0].id, '2026-12-11');
  assert.deepEqual(updatedHabits[0].completedDates, ['2026-12-11']);

  await productivityRepo.logFocusSession({
    title: 'Deep Focus',
    plannedMs: 1_500_000,
    actualMs: 1_500_000,
    startedAt: Date.now() - 1_500_000,
    endedAt: Date.now(),
    completed: true,
  });
  const focusSessions = await productivityRepo.listFocusSessions();
  assert.equal(focusSessions.length, 1);
  assert.equal(focusSessions[0].completed, true);

  await driver.close();
  console.log('All VycVersa 3.0 Phase 2 Productivity Suite tests passed.');
}

void runProductivityTests();
