import assert from 'node:assert/strict';
import { toolWorkspaceActions } from '../toolWorkspaceActions';

function installMockLocalStorage() {
  const store = new Map<string, string>();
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

function runWorkspaceActionTests() {
  installMockLocalStorage();
  toolWorkspaceActions.clearAllForTests();

  const toolId = 'pdf-merger';

  // 1. Archive & Unarchive + Persistence
  const archRes = toolWorkspaceActions.archiveItem(toolId, 'PDF Merger', 'Merged 2 files');
  assert.equal(archRes.archived, true);
  assert.equal(toolWorkspaceActions.getItem(toolId, 'PDF Merger').archived, true);
  assert.equal(toolWorkspaceActions.getArchivedItems().length, 1);

  // Undo Archive -> restored to non-archived
  const undoArch = toolWorkspaceActions.undoLastAction(toolId);
  assert.equal(undoArch.ok, true);
  assert.equal(undoArch.undoneAction, 'archive');
  assert.equal(toolWorkspaceActions.getItem(toolId, 'PDF Merger').archived, false);

  // 2. Attach files & Remove attachment
  const attachRes = toolWorkspaceActions.attachFiles(
    toolId,
    [
      { name: 'report.pdf', size: 2048, type: 'application/pdf' },
      { name: 'notes.txt', size: 128, type: 'text/plain' },
    ],
    'PDF Merger'
  );
  assert.equal(attachRes.addedCount, 2);
  assert.equal(toolWorkspaceActions.getItem(toolId, 'PDF Merger').attachments.length, 2);

  // Undo Attach -> attachments reverted
  const undoAttach = toolWorkspaceActions.undoLastAction(toolId);
  assert.equal(undoAttach.ok, true);
  assert.equal(toolWorkspaceActions.getItem(toolId, 'PDF Merger').attachments.length, 0);

  // Re-attach 1 file for Delete + Undo verification
  toolWorkspaceActions.attachFiles(
    toolId,
    [{ name: 'final.pdf', size: 4096, type: 'application/pdf' }],
    'PDF Merger'
  );

  // 3. Folder create (empty/duplicate validation) & Move to Folder
  const emptyFolder = toolWorkspaceActions.createFolder('   ');
  assert.equal(emptyFolder.ok, false);
  const dupFolder = toolWorkspaceActions.createFolder('Work');
  assert.equal(dupFolder.ok, false);
  const newFolder = toolWorkspaceActions.createFolder('Client Docs');
  assert.equal(newFolder.ok, true);
  assert.ok(newFolder.folder);

  const moveRes = toolWorkspaceActions.moveToFolder(toolId, newFolder.folder.id, 'PDF Merger');
  assert.equal(moveRes.ok, true);
  assert.equal(moveRes.folderName, 'Client Docs');
  assert.equal(toolWorkspaceActions.getItem(toolId, 'PDF Merger').folderId, newFolder.folder.id);

  // Undo Folder Move -> returns to 'inbox'
  const undoMove = toolWorkspaceActions.undoLastAction(toolId);
  assert.equal(undoMove.ok, true);
  assert.equal(toolWorkspaceActions.getItem(toolId, 'PDF Merger').folderId, 'inbox');

  // 4. Delete & Undo Restore
  const delRes = toolWorkspaceActions.deleteItem(toolId, 'PDF Merger');
  assert.equal(delRes.item.deleted, true);
  assert.equal(toolWorkspaceActions.getItem(toolId, 'PDF Merger').deleted, true);
  assert.equal(toolWorkspaceActions.getItem(toolId, 'PDF Merger').attachments.length, 0);

  const undoDel = toolWorkspaceActions.undoLastAction(toolId);
  assert.equal(undoDel.ok, true);
  assert.equal(undoDel.undoneAction, 'delete');
  assert.equal(toolWorkspaceActions.getItem(toolId, 'PDF Merger').deleted, false);
  assert.equal(toolWorkspaceActions.getItem(toolId, 'PDF Merger').attachments.length, 1);

  // 5. Mark Sent
  const sentItem = toolWorkspaceActions.markSent(toolId, 'PDF Merger', 'Sent output');
  assert.ok(typeof sentItem.lastSentAt === 'number' && sentItem.lastSentAt > 0);
  assert.ok(toolWorkspaceActions.getItem(toolId, 'PDF Merger').lastSentAt);

  console.log('All workspace Archive, Attach, Delete, Folder, Undo & Send tests passed!');
}

runWorkspaceActionTests();
