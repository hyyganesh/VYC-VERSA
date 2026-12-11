import assert from 'node:assert/strict';
import { dbClient } from '../../database/dbClient';
import { createNodeSqliteDriver } from '../../database/drivers';
import { productivityRepo } from '../../modules/productivity/productivityRepo';
import { resolveConflictByTimestamp, syncEngine } from '../../modules/sync/syncEngine';
import { liveActivity } from '../../platform/liveActivity';
import { secureStorage } from '../../platform/secureStorage';

async function runSyncAndLiveActivityTests() {
  const driver = createNodeSqliteDriver(':memory:');
  await dbClient.resetForTests(driver);

  // 1. Conflict resolution never overwrites newer local data
  const localNewer = { id: 't1', title: 'Local newer title', updated_at: 2000 };
  const remoteOlder = { id: 't1', title: 'Remote stale title', updated_at: 1000 };
  const resKeepLocal = resolveConflictByTimestamp('tasks', localNewer, remoteOlder);
  assert.equal(resKeepLocal.takeRemote, false);
  assert.equal(resKeepLocal.winnerRecord.title, 'Local newer title');
  assert.equal(resKeepLocal.conflict?.winner, 'local');

  const remoteNewer = { id: 't1', title: 'Remote newer title', updated_at: 3000 };
  const resTakeRemote = resolveConflictByTimestamp('tasks', localNewer, remoteNewer);
  assert.equal(resTakeRemote.takeRemote, true);
  assert.equal(resTakeRemote.winnerRecord.title, 'Remote newer title');
  assert.equal(resTakeRemote.conflict?.winner, 'remote');

  // 2. Sync queue + Full SQLite Backup & Restore
  await productivityRepo.createTask({ title: 'Prepare v3.0 release', priority: 'high' });
  await syncEngine.enqueueChange('tasks', 't-sync-1', 'upsert', { title: 'Prepare v3.0 release' });
  assert.equal(await syncEngine.getPendingQueueCount(), 1);

  const backupJson = await syncEngine.exportSqliteSnapshotJson();
  assert.ok(backupJson.includes('Prepare v3.0 release'));

  // Reset database cleanly and restore from JSON backup
  const freshDriver = createNodeSqliteDriver(':memory:');
  await dbClient.resetForTests(freshDriver);
  assert.equal((await productivityRepo.listTasks()).length, 0);

  const restoreRes = await syncEngine.restoreSqliteSnapshotJson(backupJson);
  assert.ok(restoreRes.restoredRows >= 1);
  const restoredTasks = await productivityRepo.listTasks();
  assert.equal(restoredTasks.length, 1);
  assert.equal(restoredTasks[0].title, 'Prepare v3.0 release');

  // 3. Secure storage fallback
  await secureStorage.setItem('test_token', 'abc123');
  assert.equal(await secureStorage.getItem('test_token'), 'abc123');
  await secureStorage.removeItem('test_token');
  assert.equal(await secureStorage.getItem('test_token'), null);

  // 4. Live activity capabilities safe in non-native environment
  const caps = await liveActivity.getCapabilities();
  assert.equal(caps.platform, 'web');

  await freshDriver.close();
  console.log('All VycVersa 3.0 Phase 5 Sync, Conflict Resolution, Backup & Live Activity tests passed.');
}

void runSyncAndLiveActivityTests();
