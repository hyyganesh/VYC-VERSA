import { dbClient } from '../../database/dbClient';
import {
  EventRow,
  FolderRow,
  HabitLogRow,
  HabitRow,
  NoteRow,
  ReminderRow,
  SessionRow,
  TaskRow,
} from '../../database/types';
import { nativeNotifications } from '../../services/nativeNotifications';
import { notify } from '../../services/notifications';
import { storageService } from '../../services/storage';
import { HabitItem, NoteItem, PlannerEvent, TodoItem } from '../../types/tool';

export type TaskRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export interface TaskRecord {
  id: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'in_progress' | 'done';
  dueAt: number | null;
  deadlineAt: number | null;
  projectId: string | null;
  categoryId: string | null;
  recurrenceRule: TaskRecurrence;
  parentTaskId: string | null;
  reminderId: string | null;
  completedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface FolderRecord {
  id: string;
  domain: 'note' | 'document';
  name: string;
  createdAt: number;
}

export interface SmartNoteRecord {
  id: string;
  folderId: string | null;
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  isFavorite: boolean;
  voiceUri: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface ReminderRecord {
  id: string;
  title: string;
  sourceType: 'standalone' | 'task' | 'event' | 'countdown';
  sourceId: string | null;
  triggerAt: number;
  recurrenceRule: TaskRecurrence;
  status: 'scheduled' | 'fired' | 'dismissed' | 'snoozed';
  notificationId: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface CalendarEventRecord {
  id: string;
  title: string;
  notes: string;
  dateIso: string;
  timeLabel: string;
  startAt: number;
  endAt: number | null;
  allDay: boolean;
  recurrenceRule: TaskRecurrence;
  reminderId: string | null;
}

export interface HabitWithLogs {
  id: string;
  name: string;
  category: string;
  targetPerWeek: number;
  completedDates: string[];
  createdAt: number;
}

export interface FocusSessionRecord {
  id: string;
  title: string;
  plannedMs: number;
  actualMs: number;
  startedAt: number;
  endedAt: number | null;
  completed: boolean;
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function computeNextRecurrenceTimestamp(currentMs: number, rule: TaskRecurrence): number | null {
  if (rule === 'none') return null;
  const d = new Date(currentMs);
  if (rule === 'daily') d.setDate(d.getDate() + 1);
  else if (rule === 'weekly') d.setDate(d.getDate() + 7);
  else if (rule === 'monthly') d.setMonth(d.getMonth() + 1);
  return d.getTime();
}

function mapTaskRow(row: TaskRow): TaskRecord {
  const rec = (row.recurrence_rule as TaskRecurrence | null) || 'none';
  return {
    id: row.id,
    title: row.title,
    description: row.description || '',
    priority: row.priority || 'medium',
    status: row.status || 'todo',
    dueAt: row.due_at ?? null,
    deadlineAt: row.deadline_at ?? null,
    projectId: row.project_id ?? null,
    categoryId: row.category_id ?? null,
    recurrenceRule: rec,
    parentTaskId: row.parent_task_id ?? null,
    reminderId: row.reminder_id ?? null,
    completedAt: row.completed_at ?? null,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function mapNoteRow(row: NoteRow): SmartNoteRecord {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(row.tags_json || '[]');
    if (Array.isArray(parsed)) tags = parsed.map(String);
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    folderId: row.folder_id ?? null,
    title: row.title || '',
    content: row.plain_text || row.content_html || '',
    tags,
    isPinned: Boolean(row.is_pinned),
    isFavorite: Boolean(row.is_favorite),
    voiceUri: row.voice_uri ?? null,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function mirrorTasksToLegacy(tasks: TaskRecord[]): void {
  const rootTasks = tasks.filter((t) => !t.parentTaskId);
  const legacy: TodoItem[] = rootTasks.map((t) => ({
    id: t.id,
    text: t.title,
    done: t.status === 'done',
    priority: t.priority,
    createdAt: t.createdAt,
  }));
  storageService.setTodos(legacy);
}

function mirrorNotesToLegacy(notes: SmartNoteRecord[]): void {
  const legacy: NoteItem[] = notes.map((n) => ({
    id: n.id,
    title: n.title,
    content: n.content,
    updatedAt: n.updatedAt,
  }));
  storageService.setNotes(legacy);
}

function mirrorEventsToLegacy(events: CalendarEventRecord[]): void {
  const legacy: PlannerEvent[] = events.map((e) => ({
    id: e.id,
    date: e.dateIso,
    time: e.timeLabel,
    title: e.title,
    notes: e.notes,
  }));
  storageService.setEvents(legacy);
}

function mirrorHabitsToLegacy(habits: HabitWithLogs[]): void {
  const legacy: HabitItem[] = habits.map((h) => ({
    id: h.id,
    name: h.name,
    completedDates: h.completedDates,
    createdAt: h.createdAt,
  }));
  storageService.setHabits(legacy);
}

export const productivityRepo = {
  // ---------------- TASKS ----------------
  async listTasks(): Promise<TaskRecord[]> {
    if (!dbClient.getStatus().initialized) {
      return storageService.getTodos().map((t) => ({
        id: t.id,
        title: t.text,
        description: '',
        priority: t.priority,
        status: t.done ? 'done' : 'todo',
        dueAt: null,
        deadlineAt: null,
        projectId: null,
        categoryId: null,
        recurrenceRule: 'none',
        parentTaskId: null,
        reminderId: null,
        completedAt: t.done ? t.createdAt : null,
        createdAt: t.createdAt,
        updatedAt: t.createdAt,
      }));
    }
    const rows = await dbClient.query<TaskRow>(
      'SELECT * FROM tasks WHERE deleted_at IS NULL ORDER BY created_at DESC;'
    );
    return rows.map(mapTaskRow);
  },

  async createTask(input: {
    title: string;
    description?: string;
    priority?: 'low' | 'medium' | 'high';
    dueAt?: number | null;
    deadlineAt?: number | null;
    projectId?: string | null;
    categoryId?: string | null;
    recurrenceRule?: TaskRecurrence;
    parentTaskId?: string | null;
    reminderAt?: number | null;
  }): Promise<TaskRecord> {
    const now = Date.now();
    const id = makeId('task');
    let reminderId: string | null = null;
    if (input.reminderAt && input.reminderAt > now) {
      const rem = await this.createReminder({
        title: input.title,
        sourceType: 'task',
        sourceId: id,
        triggerAt: input.reminderAt,
        recurrenceRule: input.recurrenceRule ?? 'none',
      });
      reminderId = rem.id;
    }
    const record: TaskRecord = {
      id,
      title: input.title.trim(),
      description: input.description?.trim() || '',
      priority: input.priority || 'medium',
      status: 'todo',
      dueAt: input.dueAt ?? null,
      deadlineAt: input.deadlineAt ?? null,
      projectId: input.projectId || null,
      categoryId: input.categoryId || null,
      recurrenceRule: input.recurrenceRule || 'none',
      parentTaskId: input.parentTaskId || null,
      reminderId,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        `INSERT INTO tasks (
           id, title, description, priority, status, due_at, deadline_at,
           project_id, category_id, recurrence_rule, parent_task_id, reminder_id,
           completed_at, created_at, updated_at, deleted_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, NULL);`,
        [
          record.id,
          record.title,
          record.description,
          record.priority,
          record.status,
          record.dueAt,
          record.deadlineAt,
          record.projectId,
          record.categoryId,
          record.recurrenceRule === 'none' ? null : record.recurrenceRule,
          record.parentTaskId,
          record.reminderId,
          record.createdAt,
          record.updatedAt,
        ]
      );
      mirrorTasksToLegacy(await this.listTasks());
    } else {
      const all = await this.listTasks();
      mirrorTasksToLegacy([record, ...all]);
    }
    return record;
  },

  async toggleTaskStatus(id: string): Promise<TaskRecord[]> {
    const tasks = await this.listTasks();
    const target = tasks.find((t) => t.id === id);
    if (!target) return tasks;
    const now = Date.now();
    const nextStatus: TaskRecord['status'] = target.status === 'done' ? 'todo' : 'done';
    const completedAt = nextStatus === 'done' ? now : null;

    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        'UPDATE tasks SET status = ?, completed_at = ?, updated_at = ? WHERE id = ?;',
        [nextStatus, completedAt, now, id]
      );

      // Spawn next recurring occurrence when marking a recurring root task done
      if (nextStatus === 'done' && target.recurrenceRule !== 'none' && !target.parentTaskId) {
        const base = target.dueAt ?? now;
        const nextDue = computeNextRecurrenceTimestamp(base, target.recurrenceRule);
        await this.createTask({
          title: target.title,
          description: target.description,
          priority: target.priority,
          dueAt: nextDue,
          deadlineAt: target.deadlineAt
            ? computeNextRecurrenceTimestamp(target.deadlineAt, target.recurrenceRule)
            : null,
          projectId: target.projectId,
          categoryId: target.categoryId,
          recurrenceRule: target.recurrenceRule,
        });
      }
      const refreshed = await this.listTasks();
      mirrorTasksToLegacy(refreshed);
      return refreshed;
    }

    const updated = tasks.map((t) =>
      t.id === id ? { ...t, status: nextStatus, completedAt, updatedAt: now } : t
    );
    mirrorTasksToLegacy(updated);
    return updated;
  },

  async deleteTask(id: string): Promise<TaskRecord[]> {
    const now = Date.now();
    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        'UPDATE tasks SET deleted_at = ?, updated_at = ? WHERE id = ? OR parent_task_id = ?;',
        [now, now, id, id]
      );
      const refreshed = await this.listTasks();
      mirrorTasksToLegacy(refreshed);
      return refreshed;
    }
    const updated = (await this.listTasks()).filter((t) => t.id !== id && t.parentTaskId !== id);
    mirrorTasksToLegacy(updated);
    return updated;
  },

  // ---------------- NOTES & FOLDERS ----------------
  async listFolders(domain: 'note' | 'document'): Promise<FolderRecord[]> {
    if (!dbClient.getStatus().initialized) return [];
    const rows = await dbClient.query<FolderRow>(
      'SELECT * FROM folders WHERE domain = ? AND deleted_at IS NULL ORDER BY name ASC;',
      [domain]
    );
    return rows.map((r) => ({
      id: r.id,
      domain: r.domain,
      name: r.name,
      createdAt: Number(r.created_at),
    }));
  },

  async createFolder(domain: 'note' | 'document', name: string): Promise<FolderRecord> {
    const now = Date.now();
    const folder: FolderRecord = { id: makeId('fld'), domain, name: name.trim(), createdAt: now };
    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        'INSERT INTO folders (id, parent_id, domain, name, color, created_at, updated_at, deleted_at) VALUES (?, NULL, ?, ?, NULL, ?, ?, NULL);',
        [folder.id, domain, folder.name, now, now]
      );
    }
    return folder;
  },

  async listNotes(): Promise<SmartNoteRecord[]> {
    if (!dbClient.getStatus().initialized) {
      return storageService.getNotes().map((n) => ({
        id: n.id,
        folderId: null,
        title: n.title,
        content: n.content,
        tags: [],
        isPinned: false,
        isFavorite: false,
        voiceUri: null,
        createdAt: n.updatedAt,
        updatedAt: n.updatedAt,
      }));
    }
    const rows = await dbClient.query<NoteRow>(
      'SELECT * FROM notes WHERE deleted_at IS NULL ORDER BY is_pinned DESC, updated_at DESC;'
    );
    return rows.map(mapNoteRow);
  },

  async upsertNote(note: Partial<SmartNoteRecord> & { id?: string }): Promise<SmartNoteRecord> {
    const now = Date.now();
    const id = note.id || makeId('note');
    const existingList = await this.listNotes();
    const prev = existingList.find((n) => n.id === id);
    const next: SmartNoteRecord = {
      id,
      folderId: note.folderId !== undefined ? note.folderId : (prev?.folderId ?? null),
      title: note.title !== undefined ? note.title : (prev?.title ?? 'Untitled Note'),
      content: note.content !== undefined ? note.content : (prev?.content ?? ''),
      tags: note.tags !== undefined ? note.tags : (prev?.tags ?? []),
      isPinned: note.isPinned !== undefined ? note.isPinned : (prev?.isPinned ?? false),
      isFavorite: note.isFavorite !== undefined ? note.isFavorite : (prev?.isFavorite ?? false),
      voiceUri: note.voiceUri !== undefined ? note.voiceUri : (prev?.voiceUri ?? null),
      createdAt: prev?.createdAt ?? now,
      updatedAt: now,
    };

    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        `INSERT OR REPLACE INTO notes (
           id, folder_id, title, content_html, plain_text, tags_json,
           is_pinned, is_favorite, voice_uri, created_at, updated_at, deleted_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL);`,
        [
          next.id,
          next.folderId,
          next.title,
          next.content,
          next.content,
          JSON.stringify(next.tags),
          next.isPinned ? 1 : 0,
          next.isFavorite ? 1 : 0,
          next.voiceUri,
          next.createdAt,
          next.updatedAt,
        ]
      );
      mirrorNotesToLegacy(await this.listNotes());
    } else {
      const updated = prev
        ? existingList.map((n) => (n.id === id ? next : n))
        : [next, ...existingList];
      mirrorNotesToLegacy(updated);
    }
    return next;
  },

  async deleteNote(id: string): Promise<SmartNoteRecord[]> {
    const now = Date.now();
    if (dbClient.getStatus().initialized) {
      await dbClient.run('UPDATE notes SET deleted_at = ?, updated_at = ? WHERE id = ?;', [now, now, id]);
      const refreshed = await this.listNotes();
      mirrorNotesToLegacy(refreshed);
      return refreshed;
    }
    const updated = (await this.listNotes()).filter((n) => n.id !== id);
    mirrorNotesToLegacy(updated);
    return updated;
  },

  // ---------------- REMINDERS ----------------
  async listReminders(): Promise<ReminderRecord[]> {
    if (!dbClient.getStatus().initialized) return [];
    const rows = await dbClient.query<ReminderRow>(
      'SELECT * FROM reminders WHERE deleted_at IS NULL ORDER BY trigger_at ASC;'
    );
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      sourceType: r.source_type,
      sourceId: r.source_id ?? null,
      triggerAt: Number(r.trigger_at),
      recurrenceRule: (r.recurrence_rule as TaskRecurrence | null) || 'none',
      status: r.status,
      notificationId: r.notification_id ?? null,
      createdAt: Number(r.created_at),
      updatedAt: Number(r.updated_at),
    }));
  },

  async createReminder(input: {
    title: string;
    sourceType?: 'standalone' | 'task' | 'event' | 'countdown';
    sourceId?: string | null;
    triggerAt: number;
    recurrenceRule?: TaskRecurrence;
  }): Promise<ReminderRecord> {
    const now = Date.now();
    const id = makeId('rem');
    const notifId = `reminder:${id}`;
    const record: ReminderRecord = {
      id,
      title: input.title.trim(),
      sourceType: input.sourceType || 'standalone',
      sourceId: input.sourceId ?? null,
      triggerAt: input.triggerAt,
      recurrenceRule: input.recurrenceRule || 'none',
      status: 'scheduled',
      notificationId: notifId,
      createdAt: now,
      updatedAt: now,
    };

    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        `INSERT INTO reminders (
           id, title, source_type, source_id, trigger_at, recurrence_rule,
           status, notification_id, created_at, updated_at, deleted_at
         ) VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?, NULL);`,
        [
          record.id,
          record.title,
          record.sourceType,
          record.sourceId,
          record.triggerAt,
          record.recurrenceRule === 'none' ? null : record.recurrenceRule,
          notifId,
          now,
          now,
        ]
      );
    }

    await nativeNotifications.scheduleNotification({
      id: notifId,
      title: 'Vyc Versa Reminder',
      message: record.title,
      triggerAtMs: input.triggerAt,
      channel: 'general',
      toolId: 'date-planner',
      source: 'Reminder Manager',
      repeatDaily: record.recurrenceRule === 'daily',
    });

    notify({
      type: 'info',
      title: 'Reminder Scheduled',
      message: `${record.title} · ${new Date(record.triggerAt).toLocaleString()}`,
    });

    return record;
  },

  async updateReminderStatus(id: string, status: 'fired' | 'dismissed' | 'snoozed'): Promise<ReminderRecord[]> {
    const now = Date.now();
    const all = await this.listReminders();
    const target = all.find((r) => r.id === id);
    if (!target) return all;

    let nextTrigger = target.triggerAt;
    if (status === 'snoozed') {
      nextTrigger = now + 10 * 60 * 1000;
      await nativeNotifications.scheduleNotification({
        id: target.notificationId || `reminder:${id}`,
        title: 'Snoozed Reminder',
        message: target.title,
        triggerAtMs: nextTrigger,
        channel: 'general',
        toolId: 'date-planner',
        source: 'Reminder Manager',
      });
    } else if (target.notificationId) {
      await nativeNotifications.cancelScheduledNotification(target.notificationId);
    }

    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        'UPDATE reminders SET status = ?, trigger_at = ?, updated_at = ? WHERE id = ?;',
        [status === 'snoozed' ? 'scheduled' : status, nextTrigger, now, id]
      );
    }
    return this.listReminders();
  },

  async deleteReminder(id: string): Promise<ReminderRecord[]> {
    const all = await this.listReminders();
    const target = all.find((r) => r.id === id);
    if (target?.notificationId) {
      await nativeNotifications.cancelScheduledNotification(target.notificationId);
    }
    if (dbClient.getStatus().initialized) {
      await dbClient.run('UPDATE reminders SET deleted_at = ?, updated_at = ? WHERE id = ?;', [
        Date.now(),
        Date.now(),
        id,
      ]);
    }
    return this.listReminders();
  },

  // ---------------- CALENDAR & EVENTS ----------------
  async listEvents(): Promise<CalendarEventRecord[]> {
    if (!dbClient.getStatus().initialized) {
      return storageService.getEvents().map((ev) => ({
        id: ev.id,
        title: ev.title,
        notes: ev.notes,
        dateIso: ev.date,
        timeLabel: ev.time,
        startAt: Date.parse(`${ev.date}T${ev.time || '09:00'}:00`) || Date.now(),
        endAt: null,
        allDay: false,
        recurrenceRule: 'none',
        reminderId: null,
      }));
    }
    const rows = await dbClient.query<EventRow>(
      'SELECT * FROM events WHERE deleted_at IS NULL ORDER BY date_iso ASC, time_label ASC;'
    );
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      notes: r.notes || '',
      dateIso: r.date_iso,
      timeLabel: r.time_label || '',
      startAt: Number(r.start_at),
      endAt: r.end_at ?? null,
      allDay: Boolean(r.all_day),
      recurrenceRule: (r.recurrence_rule as TaskRecurrence | null) || 'none',
      reminderId: r.reminder_id ?? null,
    }));
  },

  async createEvent(input: {
    title: string;
    dateIso: string;
    timeLabel: string;
    notes?: string;
    recurrenceRule?: TaskRecurrence;
    withReminder?: boolean;
  }): Promise<CalendarEventRecord> {
    const now = Date.now();
    const id = makeId('ev');
    const parsedTs = Date.parse(`${input.dateIso}T${input.timeLabel || '09:00'}:00`);
    const startAt = Number.isFinite(parsedTs) ? parsedTs : now;
    let reminderId: string | null = null;
    if (input.withReminder && startAt > now) {
      const rem = await this.createReminder({
        title: `${input.title} (${input.timeLabel || 'All day'})`,
        sourceType: 'event',
        sourceId: id,
        triggerAt: startAt,
        recurrenceRule: input.recurrenceRule ?? 'none',
      });
      reminderId = rem.id;
    }

    const rec: CalendarEventRecord = {
      id,
      title: input.title.trim(),
      notes: input.notes?.trim() || '',
      dateIso: input.dateIso,
      timeLabel: input.timeLabel,
      startAt,
      endAt: null,
      allDay: !input.timeLabel,
      recurrenceRule: input.recurrenceRule || 'none',
      reminderId,
    };

    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        `INSERT INTO events (
           id, title, notes, date_iso, time_label, start_at, end_at, all_day,
           recurrence_rule, reminder_id, created_at, updated_at, deleted_at
         ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, NULL);`,
        [
          rec.id,
          rec.title,
          rec.notes,
          rec.dateIso,
          rec.timeLabel,
          rec.startAt,
          rec.allDay ? 1 : 0,
          rec.recurrenceRule === 'none' ? null : rec.recurrenceRule,
          rec.reminderId,
          now,
          now,
        ]
      );
      mirrorEventsToLegacy(await this.listEvents());
    } else {
      const existing = await this.listEvents();
      mirrorEventsToLegacy([...existing, rec]);
    }
    return rec;
  },

  async deleteEvent(id: string): Promise<CalendarEventRecord[]> {
    const now = Date.now();
    if (dbClient.getStatus().initialized) {
      await dbClient.run('UPDATE events SET deleted_at = ?, updated_at = ? WHERE id = ?;', [now, now, id]);
      const refreshed = await this.listEvents();
      mirrorEventsToLegacy(refreshed);
      return refreshed;
    }
    const updated = (await this.listEvents()).filter((e) => e.id !== id);
    mirrorEventsToLegacy(updated);
    return updated;
  },

  // ---------------- HABITS ----------------
  async listHabits(): Promise<HabitWithLogs[]> {
    if (!dbClient.getStatus().initialized) {
      return storageService.getHabits().map((h) => ({
        id: h.id,
        name: h.name,
        category: 'General',
        targetPerWeek: 7,
        completedDates: h.completedDates,
        createdAt: h.createdAt,
      }));
    }
    const [habitRows, logRows] = await Promise.all([
      dbClient.query<HabitRow>('SELECT * FROM habits WHERE deleted_at IS NULL ORDER BY created_at DESC;'),
      dbClient.query<HabitLogRow>('SELECT * FROM habit_logs WHERE deleted_at IS NULL;'),
    ]);
    const logsByHabit = new Map<string, string[]>();
    for (const row of logRows) {
      const list = logsByHabit.get(row.habit_id) ?? [];
      if (!list.includes(row.log_date)) list.push(row.log_date);
      logsByHabit.set(row.habit_id, list);
    }
    return habitRows.map((h) => ({
      id: h.id,
      name: h.name,
      category: h.category_id || 'General',
      targetPerWeek: Number(h.target_per_week || 7),
      completedDates: logsByHabit.get(h.id) ?? [],
      createdAt: Number(h.created_at),
    }));
  },

  async createHabit(name: string, category = 'General', targetPerWeek = 7): Promise<HabitWithLogs[]> {
    const now = Date.now();
    const id = makeId('habit');
    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        'INSERT INTO habits (id, name, category_id, target_per_week, color, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, NULL, ?, ?, NULL);',
        [id, name.trim(), category, targetPerWeek, now, now]
      );
      const list = await this.listHabits();
      mirrorHabitsToLegacy(list);
      return list;
    }
    const existing = await this.listHabits();
    const next: HabitWithLogs[] = [{ id, name: name.trim(), category, targetPerWeek, completedDates: [], createdAt: now }, ...existing];
    mirrorHabitsToLegacy(next);
    return next;
  },

  async toggleHabitDate(habitId: string, dateIso: string): Promise<HabitWithLogs[]> {
    const now = Date.now();
    if (dbClient.getStatus().initialized) {
      const existing = await dbClient.query<HabitLogRow>(
        'SELECT * FROM habit_logs WHERE habit_id = ? AND log_date = ? AND deleted_at IS NULL;',
        [habitId, dateIso]
      );
      if (existing.length > 0) {
        await dbClient.run(
          'UPDATE habit_logs SET deleted_at = ?, updated_at = ? WHERE habit_id = ? AND log_date = ?;',
          [now, now, habitId, dateIso]
        );
      } else {
        await dbClient.run(
          'INSERT OR REPLACE INTO habit_logs (id, habit_id, log_date, count, created_at, updated_at, deleted_at) VALUES (?, ?, ?, 1, ?, ?, NULL);',
          [`hlog-${habitId}-${dateIso}`, habitId, dateIso, now, now]
        );
      }
      const list = await this.listHabits();
      mirrorHabitsToLegacy(list);
      return list;
    }
    const existing = await this.listHabits();
    const next = existing.map((h) => {
      if (h.id !== habitId) return h;
      const has = h.completedDates.includes(dateIso);
      return { ...h, completedDates: has ? h.completedDates.filter((d) => d !== dateIso) : [...h.completedDates, dateIso] };
    });
    mirrorHabitsToLegacy(next);
    return next;
  },

  async deleteHabit(id: string): Promise<HabitWithLogs[]> {
    const now = Date.now();
    if (dbClient.getStatus().initialized) {
      await dbClient.run('UPDATE habits SET deleted_at = ?, updated_at = ? WHERE id = ?;', [now, now, id]);
      const list = await this.listHabits();
      mirrorHabitsToLegacy(list);
      return list;
    }
    const next = (await this.listHabits()).filter((h) => h.id !== id);
    mirrorHabitsToLegacy(next);
    return next;
  },

  // ---------------- FOCUS SESSIONS ----------------
  async logFocusSession(input: {
    title: string;
    plannedMs: number;
    actualMs: number;
    startedAt: number;
    endedAt: number;
    completed: boolean;
  }): Promise<FocusSessionRecord> {
    const now = Date.now();
    const rec: FocusSessionRecord = {
      id: makeId('sess'),
      title: input.title,
      plannedMs: input.plannedMs,
      actualMs: input.actualMs,
      startedAt: input.startedAt,
      endedAt: input.endedAt,
      completed: input.completed,
    };
    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        `INSERT INTO sessions (
           id, session_type, title, planned_ms, actual_ms, started_at, ended_at,
           completed, created_at, updated_at, deleted_at
         ) VALUES (?, 'focus', ?, ?, ?, ?, ?, ?, ?, ?, NULL);`,
        [
          rec.id,
          rec.title,
          rec.plannedMs,
          rec.actualMs,
          rec.startedAt,
          rec.endedAt,
          rec.completed ? 1 : 0,
          now,
          now,
        ]
      );
    }
    return rec;
  },

  async listFocusSessions(limit = 20): Promise<FocusSessionRecord[]> {
    if (!dbClient.getStatus().initialized) return [];
    const rows = await dbClient.query<SessionRow>(
      "SELECT * FROM sessions WHERE session_type = 'focus' AND deleted_at IS NULL ORDER BY started_at DESC LIMIT ?;",
      [limit]
    );
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      plannedMs: Number(r.planned_ms),
      actualMs: Number(r.actual_ms),
      startedAt: Number(r.started_at),
      endedAt: r.ended_at ?? null,
      completed: Boolean(r.completed),
    }));
  },
};
