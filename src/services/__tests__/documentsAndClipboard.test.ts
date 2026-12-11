import assert from 'node:assert/strict';
import { dbClient } from '../../database/dbClient';
import { createNodeSqliteDriver } from '../../database/drivers';
import { clipboardRepo } from '../../modules/clipboard/clipboardRepo';
import {
  documentRepo,
  MAX_DOCUMENT_BYTES,
  validateDocumentFile,
} from '../../modules/documents/documentRepo';
import { TOOL_CATEGORIES, TOOLS_REGISTRY } from '../../registry/toolsRegistry';

async function runDocumentsAndClipboardTests() {
  const driver = createNodeSqliteDriver(':memory:');
  await dbClient.resetForTests(driver);

  // 1. Registry category counts stay exact (no drift)
  const countsByCat = new Map<string, number>();
  for (const t of TOOLS_REGISTRY) {
    countsByCat.set(t.category, (countsByCat.get(t.category) ?? 0) + 1);
  }
  for (const cat of TOOL_CATEGORIES) {
    assert.equal(
      countsByCat.get(cat.id) ?? 0,
      cat.count,
      `Category ${cat.id} declared ${cat.count} but has ${countsByCat.get(cat.id) ?? 0}`
    );
  }

  // 2. Document validation & repository CRUD
  assert.ok(validateDocumentFile({ name: 'empty.pdf', size: 0 }) !== null);
  assert.ok(validateDocumentFile({ name: 'huge.pdf', size: MAX_DOCUMENT_BYTES + 1 }) !== null);
  assert.equal(validateDocumentFile({ name: 'notes.pdf', size: 2048 }), null);

  const doc = await documentRepo.saveDocumentRecord({
    name: 'Syllabus_2026.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 24576,
    extractedText: 'Algorithms and Data Structures',
    category: 'study',
  });
  assert.equal((await documentRepo.listDocuments('study')).length, 1);

  await documentRepo.toggleFavorite(doc.id);
  assert.equal((await documentRepo.listDocuments('favorites')).length, 1);

  await documentRepo.updateCategory(doc.id, 'work');
  assert.equal((await documentRepo.listDocuments('work')).length, 1);

  await documentRepo.deleteDocument(doc.id);
  assert.equal((await documentRepo.listDocuments('all')).length, 0);

  // 3. Clipboard History & Saved Snippets CRUD
  const clip = await clipboardRepo.saveItem({
    content: 'vycversa07@gmail.com',
    isSnippet: false,
    pinned: false,
  });
  const snippet = await clipboardRepo.saveItem({
    content: 'SELECT * FROM tasks WHERE deleted_at IS NULL;',
    label: 'Active Tasks SQL',
    isSnippet: true,
    pinned: true,
  });
  assert.equal((await clipboardRepo.listItems()).length, 2);

  // Clearing non-snippets preserves pinned/saved snippets while removing unpinned clipboard history
  const remaining = await clipboardRepo.clearNonSnippets();
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, snippet.id);

  await clipboardRepo.togglePin(clip.id); // no-op on deleted
  await clipboardRepo.deleteItem(snippet.id);
  assert.equal((await clipboardRepo.listItems()).length, 0);

  await driver.close();
  console.log('All VycVersa 3.0 Phase 3 Document Center, Clipboard & Registry tests passed.');
}

void runDocumentsAndClipboardTests();
