import { createDefaultDriver } from './drivers';
import { migrateLegacyLocalStorageToSqlite } from './legacyMigrator';
import { runSequentialMigrations } from './migrations';
import { LegacyMigrationReport, SqlDriver, SqlOperation, SqlRunResult, SqlValue } from './types';

export interface DbBootstrapStatus {
  initialized: boolean;
  driverKind: SqlDriver['kind'];
  schemaVersion: number;
  appliedMigrations: number[];
  legacyMigration: LegacyMigrationReport | null;
  error?: string;
}

class VycDatabaseClient {
  private driver: SqlDriver | null = null;
  private initPromise: Promise<DbBootstrapStatus> | null = null;
  private status: DbBootstrapStatus = {
    initialized: false,
    driverKind: 'web-sqljs',
    schemaVersion: 0,
    appliedMigrations: [],
    legacyMigration: null,
  };

  async init(customDriver?: SqlDriver): Promise<DbBootstrapStatus> {
    if (customDriver) {
      this.driver = customDriver;
      this.initPromise = null;
    }
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const driver = this.driver ?? createDefaultDriver();
      this.driver = driver;
      await driver.init();
      const mig = await runSequentialMigrations(driver);
      const legacy = await migrateLegacyLocalStorageToSqlite(driver);
      this.status = {
        initialized: true,
        driverKind: driver.kind,
        schemaVersion: mig.currentVersion,
        appliedMigrations: mig.applied,
        legacyMigration: legacy,
      };
      return this.status;
    })().catch((err) => {
      this.status = {
        initialized: false,
        driverKind: this.driver?.kind ?? 'web-sqljs',
        schemaVersion: 0,
        appliedMigrations: [],
        legacyMigration: null,
        error: err instanceof Error ? err.message : 'Database initialization failed',
      };
      throw err;
    });

    return this.initPromise;
  }

  getStatus(): DbBootstrapStatus {
    return this.status;
  }

  async getDriver(): Promise<SqlDriver> {
    if (!this.status.initialized) {
      await this.init();
    }
    if (!this.driver) {
      throw new Error('SQLite driver unavailable.');
    }
    return this.driver;
  }

  async query<T = Record<string, SqlValue>>(sql: string, params: SqlValue[] = []): Promise<T[]> {
    const d = await this.getDriver();
    return d.query<T>(sql, params);
  }

  async run(sql: string, params: SqlValue[] = []): Promise<SqlRunResult> {
    const d = await this.getDriver();
    return d.run(sql, params);
  }

  async transaction(operations: SqlOperation[]): Promise<void> {
    const d = await this.getDriver();
    return d.transaction(operations);
  }

  async createBackup(label = 'manual'): Promise<{ kind: string; location: string; size: number }> {
    const d = await this.getDriver();
    return d.createBackup(label);
  }

  async resetForTests(driver?: SqlDriver): Promise<DbBootstrapStatus> {
    if (this.driver) {
      await this.driver.close();
    }
    this.driver = driver ?? null;
    this.initPromise = null;
    this.status = {
      initialized: false,
      driverKind: this.driver?.kind ?? 'node-sqlite',
      schemaVersion: 0,
      appliedMigrations: [],
      legacyMigration: null,
    };
    return this.init(driver);
  }
}

export const dbClient = new VycDatabaseClient();
