import { dbClient } from '../../database/dbClient';

export interface ClipboardItemRecord {
  id: string;
  content: string;
  label: string | null;
  isSnippet: boolean;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

interface RawClipboardRow {
  id: string;
  content: string;
  label: string | null;
  is_snippet: number;
  pinned: number;
  created_at: number;
  updated_at: number;
}

const FALLBACK_KEY = 'vyc_versa_clipboard_fallback_v1';

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `clip-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `clip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function readFallback(): ClipboardItemRecord[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ClipboardItemRecord[]) : [];
  } catch {
    return [];
  }
}

function writeFallback(items: ClipboardItemRecord[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(items.slice(0, 100)));
    }
  } catch {
    // ignore quota errors
  }
}

export const clipboardRepo = {
  async listItems(): Promise<ClipboardItemRecord[]> {
    if (!dbClient.getStatus().initialized) {
      return readFallback();
    }
    const rows = await dbClient.query<RawClipboardRow>(
      'SELECT * FROM clipboard_items WHERE deleted_at IS NULL ORDER BY pinned DESC, updated_at DESC LIMIT 120;'
    );
    return rows.map((r) => ({
      id: r.id,
      content: r.content,
      label: r.label ?? null,
      isSnippet: Boolean(r.is_snippet),
      pinned: Boolean(r.pinned),
      createdAt: Number(r.created_at),
      updatedAt: Number(r.updated_at),
    }));
  },

  async saveItem(input: {
    content: string;
    label?: string | null;
    isSnippet?: boolean;
    pinned?: boolean;
  }): Promise<ClipboardItemRecord> {
    const clean = input.content;
    if (!clean.trim()) {
      throw new Error('Cannot save empty clipboard text.');
    }
    const now = Date.now();
    const rec: ClipboardItemRecord = {
      id: makeId(),
      content: clean.slice(0, 20000),
      label: input.label?.trim() || null,
      isSnippet: Boolean(input.isSnippet),
      pinned: Boolean(input.pinned),
      createdAt: now,
      updatedAt: now,
    };

    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        `INSERT INTO clipboard_items (id, content, label, is_snippet, pinned, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL);`,
        [rec.id, rec.content, rec.label, rec.isSnippet ? 1 : 0, rec.pinned ? 1 : 0, now, now]
      );
    } else {
      const existing = readFallback();
      writeFallback([rec, ...existing]);
    }
    return rec;
  },

  async togglePin(id: string): Promise<ClipboardItemRecord[]> {
    const now = Date.now();
    if (dbClient.getStatus().initialized) {
      const rows = await dbClient.query<RawClipboardRow>(
        'SELECT * FROM clipboard_items WHERE id = ? AND deleted_at IS NULL;',
        [id]
      );
      if (rows.length > 0) {
        await dbClient.run('UPDATE clipboard_items SET pinned = ?, updated_at = ? WHERE id = ?;', [
          rows[0].pinned ? 0 : 1,
          now,
          id,
        ]);
      }
      return this.listItems();
    }
    const next = readFallback().map((item) =>
      item.id === id ? { ...item, pinned: !item.pinned, updatedAt: now } : item
    );
    writeFallback(next);
    return next;
  },

  async deleteItem(id: string): Promise<ClipboardItemRecord[]> {
    const now = Date.now();
    if (dbClient.getStatus().initialized) {
      await dbClient.run('UPDATE clipboard_items SET deleted_at = ?, updated_at = ? WHERE id = ?;', [
        now,
        now,
        id,
      ]);
      return this.listItems();
    }
    const next = readFallback().filter((item) => item.id !== id);
    writeFallback(next);
    return next;
  },

  async clearNonSnippets(): Promise<ClipboardItemRecord[]> {
    const now = Date.now();
    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        'UPDATE clipboard_items SET deleted_at = ?, updated_at = ? WHERE is_snippet = 0 AND pinned = 0;',
        [now, now]
      );
      return this.listItems();
    }
    const next = readFallback().filter((item) => item.isSnippet || item.pinned);
    writeFallback(next);
    return next;
  },
};
