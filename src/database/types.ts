export type SqlValue = string | number | null;

export interface SqlOperation {
  sql: string;
  params?: SqlValue[];
}

export interface SqlRunResult {
  changes: number;
  lastInsertRowId: number;
}

export interface SqlDriver {
  readonly kind: 'native' | 'web-sqljs' | 'node-sqlite';
  init(): Promise<void>;
  execute(statements: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<SqlRunResult>;
  query<T = Record<string, SqlValue>>(sql: string, params?: SqlValue[]): Promise<T[]>;
  transaction(operations: SqlOperation[]): Promise<void>;
  createBackup(label: string): Promise<{ kind: string; location: string; size: number }>;
  close(): Promise<void>;
}

export interface SchemaMigrationRecord {
  version: number;
  name: string;
  applied_at: number;
  checksum: string;
}

export interface DbMigrationDefinition {
  version: number;
  name: string;
  sql: string;
}

export interface UserRow {
  id: string;
  username: string;
  email: string | null;
  avatar_uri: string | null;
  account_mode: 'local' | 'cloud';
  created_at: number;
  updated_at: number;
}

export interface TaskRow {
  id: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'in_progress' | 'done';
  due_at: number | null;
  deadline_at: number | null;
  project_id: string | null;
  category_id: string | null;
  recurrence_rule: string | null;
  parent_task_id: string | null;
  reminder_id: string | null;
  completed_at: number | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface NoteRow {
  id: string;
  folder_id: string | null;
  title: string;
  content_html: string;
  plain_text: string;
  tags_json: string;
  is_pinned: number;
  is_favorite: number;
  voice_uri: string | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface FolderRow {
  id: string;
  parent_id: string | null;
  domain: 'note' | 'document';
  name: string;
  color: string | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface ReminderRow {
  id: string;
  title: string;
  source_type: 'standalone' | 'task' | 'event' | 'countdown';
  source_id: string | null;
  trigger_at: number;
  recurrence_rule: string | null;
  status: 'scheduled' | 'fired' | 'dismissed' | 'snoozed';
  notification_id: string | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface EventRow {
  id: string;
  title: string;
  notes: string;
  date_iso: string;
  time_label: string;
  start_at: number;
  end_at: number | null;
  all_day: number;
  recurrence_rule: string | null;
  reminder_id: string | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface HabitRow {
  id: string;
  name: string;
  category_id: string | null;
  target_per_week: number;
  color: string | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface HabitLogRow {
  id: string;
  habit_id: string;
  log_date: string;
  count: number;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface TimerRow {
  id: string;
  tool_id: string;
  label: string;
  duration_ms: number;
  remaining_ms: number;
  status: 'idle' | 'running' | 'paused' | 'completed';
  end_timestamp: number | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface SessionRow {
  id: string;
  session_type: 'focus' | 'timer' | 'activity';
  title: string;
  planned_ms: number;
  actual_ms: number;
  started_at: number;
  ended_at: number | null;
  completed: number;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface ExpenseRow {
  id: string;
  kind: 'expense' | 'income' | 'budget' | 'goal';
  title: string;
  amount_minor: number;
  currency: string;
  category_id: string | null;
  note: string;
  occurred_at: number;
  goal_target_minor: number | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface DocumentRow {
  id: string;
  folder_id: string | null;
  name: string;
  mime_type: string;
  size_bytes: number;
  uri: string | null;
  extracted_text: string | null;
  category: string;
  is_favorite: number;
  last_opened_at: number | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface LegacyMigrationReport {
  skipped: boolean;
  alreadyMigrated: boolean;
  backupKey: string;
  counts: {
    todos: number;
    notes: number;
    habits: number;
    habitLogs: number;
    events: number;
    favorites: number;
    settings: number;
  };
}
