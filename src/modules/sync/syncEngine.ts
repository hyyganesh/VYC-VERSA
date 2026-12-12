import { Capacitor } from '@capacitor/core';
import { dbClient } from '../../database/dbClient';
import { SqlOperation, SqlValue } from '../../database/types';
import { secureStorage } from '../../platform/secureStorage';
import { PUBLIC_BACKEND_BASE_URL } from '../../services/appInfo';

export interface SyncableRecord {
  id: string;
  updated_at: number;
  created_at?: number;
  deleted_at?: number | null;
  [key: string]: SqlValue | undefined;
}

export interface ConflictReport {
  entity: string;
  recordId: string;
  winner: 'local' | 'remote';
  localUpdatedAt: number;
  remoteUpdatedAt: number;
}

export interface OptionalAccountSession {
  userId: string;
  email: string;
  username: string;
  signedInAt: number;
}

const AUTH_TOKEN_KEY = 'vyc_auth_token_v1';
const AUTH_PROFILE_KEY = 'vyc_auth_profile_v1';
const LAST_SYNC_KEY = 'sync_last_completed_at';

function getApiRoot(): string {
  if (Capacitor.isNativePlatform()) return PUBLIC_BACKEND_BASE_URL;
  return '';
}

/**
 * Conflict resolution rule: strictly compares `updated_at` timestamps so newer
 * local edits are never silently overwritten by stale remote records.
 */
export function resolveConflictByTimestamp<T extends SyncableRecord>(
  entity: string,
  local: T | undefined,
  remote: T
): { winnerRecord: T; conflict: ConflictReport | null; takeRemote: boolean } {
  if (!local) {
    return { winnerRecord: remote, conflict: null, takeRemote: true };
  }
  const localTs = Number(local.updated_at || 0);
  const remoteTs = Number(remote.updated_at || 0);

  if (remoteTs > localTs) {
    return {
      winnerRecord: remote,
      conflict: {
        entity,
        recordId: remote.id,
        winner: 'remote',
        localUpdatedAt: localTs,
        remoteUpdatedAt: remoteTs,
      },
      takeRemote: true,
    };
  }

  return {
    winnerRecord: local,
    conflict:
      localTs !== remoteTs
        ? {
            entity,
            recordId: local.id,
            winner: 'local',
            localUpdatedAt: localTs,
            remoteUpdatedAt: remoteTs,
          }
        : null,
    takeRemote: false,
  };
}

export const syncEngine = {
  async getSession(): Promise<OptionalAccountSession | null> {
    const [token, rawProfile] = await Promise.all([
      secureStorage.getItem(AUTH_TOKEN_KEY),
      secureStorage.getItem(AUTH_PROFILE_KEY),
    ]);
    if (!token || !rawProfile) return null;
    try {
      return JSON.parse(rawProfile) as OptionalAccountSession;
    } catch {
      return null;
    }
  },

  async registerOrSignIn(input: {
    mode: 'register' | 'signin';
    email: string;
    password: string;
    username?: string;
  }): Promise<{ ok: boolean; session?: OptionalAccountSession; error?: string }> {
    const endpoint = `${getApiRoot()}/api/v1/auth/${input.mode === 'register' ? 'register' : 'login'}`;
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: input.email.trim(),
          password: input.password,
          username: input.username?.trim(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        token?: string;
        user?: OptionalAccountSession;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok || !data.token || !data.user) {
        return { ok: false, error: data?.error || `Authentication failed (${res.status}).` };
      }
      await secureStorage.setItem(AUTH_TOKEN_KEY, data.token);
      await secureStorage.setItem(AUTH_PROFILE_KEY, JSON.stringify(data.user));
      return { ok: true, session: data.user };
    } catch {
      return { ok: false, error: 'Unable to reach account server. Offline local mode remains active.' };
    }
  },

  async signOut(): Promise<void> {
    await secureStorage.removeItem(AUTH_TOKEN_KEY);
    await secureStorage.removeItem(AUTH_PROFILE_KEY);
  },

  async deleteAccount(): Promise<{ ok: boolean; error?: string }> {
    const token = await secureStorage.getItem(AUTH_TOKEN_KEY);
    if (token) {
      try {
        await fetch(`${getApiRoot()}/api/v1/auth/delete`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Still clear local session credentials cleanly
      }
    }
    await secureStorage.removeItem(AUTH_TOKEN_KEY);
    await secureStorage.removeItem(AUTH_PROFILE_KEY);
    return { ok: true };
  },

  async enqueueChange(
    entity: string,
    recordId: string,
    operation: 'upsert' | 'delete',
    payload: Record<string, unknown>
  ): Promise<void> {
    if (!dbClient.getStatus().initialized) return;
    const now = Date.now();
    await dbClient.run(
      `INSERT INTO sync_queue (id, entity, record_id, operation, payload_json, retries, last_error, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, NULL, ?, ?);`,
      [`sq-${now}-${Math.random().toString(36).slice(2, 7)}`, entity, recordId, operation, JSON.stringify(payload), now, now]
    );
  },

  async getPendingQueueCount(): Promise<number> {
    if (!dbClient.getStatus().initialized) return 0;
    const rows = await dbClient.query<{ c: number }>('SELECT COUNT(*) AS c FROM sync_queue;');
    return Number(rows[0]?.c ?? 0);
  },

  async syncNow(): Promise<{
    ok: boolean;
    pushed: number;
    pulled: number;
    conflicts: ConflictReport[];
    error?: string;
  }> {
    const token = await secureStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      return { ok: false, pushed: 0, pulled: 0, conflicts: [], error: 'Not signed in (optional local mode).' };
    }
    if (!dbClient.getStatus().initialized) {
      return { ok: false, pushed: 0, pulled: 0, conflicts: [], error: 'Database not initialized.' };
    }

    const queue = await dbClient.query<{
      id: string;
      entity: string;
      record_id: string;
      operation: string;
      payload_json: string;
      updated_at: number;
    }>('SELECT * FROM sync_queue ORDER BY created_at ASC LIMIT 200;');

    try {
      const res = await fetch(`${getApiRoot()}/api/v1/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          operations: queue.map((q) => ({
            id: q.id,
            entity: q.entity,
            recordId: q.record_id,
            operation: q.operation,
            payload: JSON.parse(q.payload_json),
            updatedAt: q.updated_at,
          })),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        pulledTasks?: SyncableRecord[];
        error?: string;
      } | null;

      if (!res.ok || !json?.ok) {
        return { ok: false, pushed: 0, pulled: 0, conflicts: [], error: json?.error || `Sync failed (${res.status})` };
      }

      const conflicts: ConflictReport[] = [];
      let pulled = 0;

      // Apply timestamp-safe conflict resolution on pulled tasks
      if (Array.isArray(json.pulledTasks) && json.pulledTasks.length > 0) {
        const localRows = await dbClient.query<SyncableRecord>('SELECT * FROM tasks;');
        const localMap = new Map(localRows.map((r) => [r.id, r]));
        const ops: SqlOperation[] = [];
        for (const remote of json.pulledTasks) {
          const resMerge = resolveConflictByTimestamp('tasks', localMap.get(remote.id), remote);
          if (resMerge.conflict) conflicts.push(resMerge.conflict);
          if (resMerge.takeRemote) {
            pulled++;
            ops.push({
              sql: `INSERT OR REPLACE INTO tasks (
                      id, title, description, priority, status, due_at, deadline_at,
                      project_id, category_id, recurrence_rule, parent_task_id, reminder_id,
                      completed_at, created_at, updated_at, deleted_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
              params: [
                remote.id,
                String(remote.title || 'Task'),
                String(remote.description || ''),
                String(remote.priority || 'medium'),
                String(remote.status || 'todo'),
                remote.due_at ?? null,
                remote.deadline_at ?? null,
                remote.project_id ?? null,
                remote.category_id ?? null,
                remote.recurrence_rule ?? null,
                remote.parent_task_id ?? null,
                remote.reminder_id ?? null,
                remote.completed_at ?? null,
                Number(remote.created_at || Date.now()),
                Number(remote.updated_at),
                remote.deleted_at ?? null,
              ],
            });
          }
        }
        if (ops.length > 0) {
          await dbClient.transaction(ops);
        }
      }

      // Clear synced queue rows
      if (queue.length > 0) {
        await dbClient.transaction(
          queue.map((q) => ({ sql: 'DELETE FROM sync_queue WHERE id = ?;', params: [q.id] }))
        );
      }

      await dbClient.run('INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES (?, ?, ?);', [
        LAST_SYNC_KEY,
        JSON.stringify(Date.now()),
        Date.now(),
      ]);

      return { ok: true, pushed: queue.length, pulled, conflicts };
    } catch {
      return {
        ok: false,
        pushed: 0,
        pulled: 0,
        conflicts: [],
        error: 'Network error during sync. Pending changes remain queued safely.',
      };
    }
  },

  async exportSqliteSnapshotJson(): Promise<string> {
    if (!dbClient.getStatus().initialized) {
      return JSON.stringify({ version: 2, exportedAt: new Date().toISOString(), tables: {} }, null, 2);
    }
    const tableNames = [
      'tasks',
      'notes',
      'folders',
      'reminders',
      'events',
      'habits',
      'habit_logs',
      'expenses',
      'documents',
      'clipboard_items',
      'favorites',
      'settings',
    ];
    const tables: Record<string, unknown[]> = {};
    for (const t of tableNames) {
      tables[t] = await dbClient.query(`SELECT * FROM ${t};`);
    }
    return JSON.stringify({ version: 2, exportedAt: new Date().toISOString(), tables }, null, 2);
  },

  async restoreSqliteSnapshotJson(rawJson: string): Promise<{ restoredRows: number }> {
    const parsed = JSON.parse(rawJson) as { tables?: Record<string, Array<Record<string, SqlValue>>> };
    if (!parsed || typeof parsed !== 'object' || !parsed.tables) {
      throw new Error('Invalid Vyc Versa backup snapshot format.');
    }
    let restoredRows = 0;
    const ops: SqlOperation[] = [];
    const allowedTables = new Set([
      'tasks',
      'notes',
      'folders',
      'reminders',
      'events',
      'habits',
      'habit_logs',
      'expenses',
      'documents',
      'clipboard_items',
      'favorites',
      'settings',
    ]);

    for (const [table, rows] of Object.entries(parsed.tables)) {
      if (!allowedTables.has(table) || !Array.isArray(rows) || rows.length === 0) continue;
      for (const row of rows) {
        const cols = Object.keys(row).filter((c) => /^[a-z_]+$/i.test(c));
        if (cols.length === 0) continue;
        const placeholders = cols.map(() => '?').join(', ');
        ops.push({
          sql: `INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${placeholders});`,
          params: cols.map((c) => row[c] ?? null),
        });
        restoredRows++;
      }
    }

    if (ops.length > 0) {
      await dbClient.transaction(ops);
    }
    return { restoredRows };
  },
};
