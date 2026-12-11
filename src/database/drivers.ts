import { Capacitor, registerPlugin } from '@capacitor/core';
import { SqlDriver, SqlOperation, SqlRunResult, SqlValue } from './types';

interface VycSqlitePluginInterface {
  execute(options: { statements: string }): Promise<{ executed: number }>;
  run(options: { sql: string; params?: SqlValue[] }): Promise<SqlRunResult>;
  query(options: { sql: string; params?: SqlValue[] }): Promise<{ rows: Record<string, SqlValue>[] }>;
  executeBatch(options: { operations: SqlOperation[] }): Promise<{ statements: number }>;
  backup(options: { label: string }): Promise<{ path: string; size: number }>;
  restore(options: { path: string }): Promise<{ restored: boolean }>;
}

const VycSqlite = registerPlugin<VycSqlitePluginInterface>('VycSqlite');

const IDB_NAME = 'vyc_versa_sqlite_store';
const IDB_STORE = 'snapshots';
const IDB_KEY = 'vyc_versa_db_v1';

async function loadIdbBytes(): Promise<Uint8Array | null> {
  if (typeof indexedDB === 'undefined') return null;
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const getReq = tx.objectStore(IDB_STORE).get(IDB_KEY);
          getReq.onsuccess = () => {
            const val = getReq.result;
            db.close();
            if (val instanceof Uint8Array) resolve(val);
            else if (val instanceof ArrayBuffer) resolve(new Uint8Array(val));
            else resolve(null);
          };
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
        } catch {
          db.close();
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveIdbBytes(bytes: Uint8Array, key = IDB_KEY): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(bytes, key);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            resolve();
          };
        } catch {
          db.close();
          resolve();
        }
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function createNativeSqliteDriver(): SqlDriver {
  return {
    kind: 'native',
    async init() {
      await VycSqlite.execute({ statements: 'PRAGMA foreign_keys = ON;' });
    },
    async execute(statements) {
      await VycSqlite.execute({ statements });
    },
    async run(sql, params = []) {
      return VycSqlite.run({ sql, params });
    },
    async query<T = Record<string, SqlValue>>(sql: string, params: SqlValue[] = []): Promise<T[]> {
      const res = await VycSqlite.query({ sql, params });
      return (res.rows || []) as unknown as T[];
    },
    async transaction(operations) {
      await VycSqlite.executeBatch({ operations });
    },
    async createBackup(label) {
      const res = await VycSqlite.backup({ label });
      return { kind: 'native-file', location: res.path, size: res.size };
    },
    async close() {
      // Managed natively on lifecycle destroy
    },
  };
}

export function createWebSqlJsDriver(): SqlDriver {
  let db: import('sql.js').Database | null = null;
  let persistTimer: number | null = null;

  const schedulePersist = () => {
    if (!db || typeof window === 'undefined') return;
    if (persistTimer) window.clearTimeout(persistTimer);
    persistTimer = window.setTimeout(() => {
      if (db) {
        void saveIdbBytes(db.export());
      }
    }, 120);
  };

  return {
    kind: 'web-sqljs',
    async init() {
      if (db) return;
      const sqlModule = await import('sql.js');
      const initSqlJs = sqlModule.default;
      const SQL = await initSqlJs({
        locateFile: () => '/sql-wasm.wasm',
      });
      const existing = await loadIdbBytes();
      db = existing ? new SQL.Database(existing) : new SQL.Database();
      db.run('PRAGMA foreign_keys = ON;');
    },
    async execute(statements) {
      if (!db) throw new Error('Web SQLite database is not initialized.');
      db.exec(statements);
      await saveIdbBytes(db.export());
    },
    async run(sql, params = []) {
      if (!db) throw new Error('Web SQLite database is not initialized.');
      const stmt = db.prepare(sql);
      try {
        stmt.bind(params);
        stmt.step();
      } finally {
        stmt.free();
      }
      const changes = db.getRowsModified();
      const rowRes = db.exec('SELECT last_insert_rowid() AS id;');
      const lastId = Number(rowRes[0]?.values?.[0]?.[0] ?? 0);
      schedulePersist();
      return { changes, lastInsertRowId: lastId };
    },
    async query<T = Record<string, SqlValue>>(sql: string, params: SqlValue[] = []): Promise<T[]> {
      if (!db) throw new Error('Web SQLite database is not initialized.');
      const stmt = db.prepare(sql);
      const rows: T[] = [];
      try {
        stmt.bind(params);
        while (stmt.step()) {
          rows.push(stmt.getAsObject() as T);
        }
      } finally {
        stmt.free();
      }
      return rows;
    },
    async transaction(operations) {
      if (!db) throw new Error('Web SQLite database is not initialized.');
      db.run('BEGIN IMMEDIATE TRANSACTION;');
      try {
        for (const op of operations) {
          const stmt = db.prepare(op.sql);
          try {
            if (op.params && op.params.length > 0) {
              stmt.bind(op.params);
            }
            stmt.step();
          } finally {
            stmt.free();
          }
        }
        db.run('COMMIT;');
        await saveIdbBytes(db.export());
      } catch (err) {
        try {
          db.run('ROLLBACK;');
        } catch {
          // ignore rollback error
        }
        throw err;
      }
    },
    async createBackup(label) {
      if (!db) throw new Error('Web SQLite database is not initialized.');
      const bytes = db.export();
      const safe = label.replace(/[^a-zA-Z0-9_-]/g, '_');
      const key = `vyc_versa_backup_${safe}_${Date.now()}`;
      await saveIdbBytes(bytes, key);
      return { kind: 'indexeddb-snapshot', location: key, size: bytes.byteLength };
    },
    async close() {
      if (db) {
        await saveIdbBytes(db.export());
        db.close();
        db = null;
      }
    },
  };
}

export function createNodeSqliteDriver(dbPath = ':memory:'): SqlDriver {
  let db: {
    exec: (sql: string) => void;
    prepare: (sql: string) => {
      run: (...params: SqlValue[]) => { changes: number | bigint; lastInsertRowid: number | bigint };
      all: (...params: SqlValue[]) => unknown[];
    };
    close: () => void;
  } | null = null;

  return {
    kind: 'node-sqlite',
    async init() {
      if (db) return;
      const mod = await import('node:sqlite');
      db = new mod.DatabaseSync(dbPath);
      db.exec('PRAGMA foreign_keys = ON;');
    },
    async execute(statements) {
      if (!db) throw new Error('Node SQLite database is not initialized.');
      db.exec(statements);
    },
    async run(sql, params = []) {
      if (!db) throw new Error('Node SQLite database is not initialized.');
      const res = db.prepare(sql).run(...params);
      return {
        changes: Number(res.changes || 0),
        lastInsertRowId: Number(res.lastInsertRowid || 0),
      };
    },
    async query<T = Record<string, SqlValue>>(sql: string, params: SqlValue[] = []): Promise<T[]> {
      if (!db) throw new Error('Node SQLite database is not initialized.');
      return db.prepare(sql).all(...params) as T[];
    },
    async transaction(operations) {
      if (!db) throw new Error('Node SQLite database is not initialized.');
      db.exec('BEGIN IMMEDIATE;');
      try {
        for (const op of operations) {
          db.prepare(op.sql).run(...(op.params || []));
        }
        db.exec('COMMIT;');
      } catch (err) {
        try {
          db.exec('ROLLBACK;');
        } catch {
          // ignore
        }
        throw err;
      }
    },
    async createBackup(label) {
      return { kind: 'memory', location: `${dbPath}:${label}`, size: 0 };
    },
    async close() {
      if (db) {
        db.close();
        db = null;
      }
    },
  };
}

export function createDefaultDriver(): SqlDriver {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return createNodeSqliteDriver(':memory:');
  }
  if (Capacitor.isNativePlatform()) {
    return createNativeSqliteDriver();
  }
  return createWebSqlJsDriver();
}
