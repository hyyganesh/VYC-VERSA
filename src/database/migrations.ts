import { DATABASE_MIGRATIONS } from './schema';
import { DbMigrationDefinition, SchemaMigrationRecord, SqlDriver } from './types';

function simpleChecksum(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export async function detectCurrentSchemaVersion(driver: SqlDriver): Promise<number> {
  const tableRows = await driver.query<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations';"
  );
  if (tableRows.length === 0) return 0;
  const rows = await driver.query<{ max_ver: number | null }>(
    'SELECT MAX(version) AS max_ver FROM schema_migrations;'
  );
  return Number(rows[0]?.max_ver ?? 0);
}

export async function runSequentialMigrations(
  driver: SqlDriver,
  migrations: DbMigrationDefinition[] = DATABASE_MIGRATIONS
): Promise<{ previousVersion: number; currentVersion: number; applied: number[] }> {
  const sorted = [...migrations].sort((a, b) => a.version - b.version);
  const previousVersion = await detectCurrentSchemaVersion(driver);
  const latestTarget = sorted[sorted.length - 1]?.version ?? 0;

  if (previousVersion >= latestTarget) {
    return { previousVersion, currentVersion: previousVersion, applied: [] };
  }

  // Create a recoverable pre-upgrade backup when upgrading an already-initialized database.
  if (previousVersion > 0) {
    await driver.createBackup(`pre_v${latestTarget}`);
  }

  const appliedVersions = new Set<number>();
  if (previousVersion > 0) {
    const existing = await driver.query<SchemaMigrationRecord>(
      'SELECT version, name, applied_at, checksum FROM schema_migrations;'
    );
    existing.forEach((r) => appliedVersions.add(Number(r.version)));
  }

  const newlyApplied: number[] = [];
  for (const mig of sorted) {
    if (appliedVersions.has(mig.version)) continue;

    // Split DDL/DML into individual statements so any failure inside transaction rolls back cleanly.
    const statements = mig.sql
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((sql) => ({ sql: `${sql};` }));

    statements.push({
      sql: 'INSERT INTO schema_migrations (version, name, applied_at, checksum) VALUES (?, ?, ?, ?);',
      params: [mig.version, mig.name, Date.now(), simpleChecksum(mig.sql)],
    } as unknown as { sql: string });

    await driver.transaction(statements);
    newlyApplied.push(mig.version);
  }

  const currentVersion = await detectCurrentSchemaVersion(driver);
  return { previousVersion, currentVersion, applied: newlyApplied };
}
