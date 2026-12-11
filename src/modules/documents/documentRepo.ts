import { dbClient } from '../../database/dbClient';
import { DocumentRow } from '../../database/types';

export const MAX_DOCUMENT_BYTES = 50 * 1024 * 1024; // 50 MB safety limit

export type DocumentCategory = 'general' | 'work' | 'study' | 'receipts' | 'scans';

export interface DocumentRecord {
  id: string;
  folderId: string | null;
  name: string;
  mimeType: string;
  sizeBytes: number;
  uri: string | null;
  extractedText: string | null;
  category: DocumentCategory;
  isFavorite: boolean;
  lastOpenedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function mapDocRow(row: DocumentRow): DocumentRecord {
  return {
    id: row.id,
    folderId: row.folder_id ?? null,
    name: row.name,
    mimeType: row.mime_type,
    sizeBytes: Number(row.size_bytes || 0),
    uri: row.uri ?? null,
    extractedText: row.extracted_text ?? null,
    category: (row.category as DocumentCategory) || 'general',
    isFavorite: Boolean(row.is_favorite),
    lastOpenedAt: row.last_opened_at ?? null,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export function validateDocumentFile(file: { name: string; size: number }): string | null {
  if (!file.name.trim()) return 'File name is missing.';
  if (file.size <= 0) return `"${file.name}" is empty (0 bytes).`;
  if (file.size > MAX_DOCUMENT_BYTES) {
    return `"${file.name}" exceeds the 50 MB safe local processing limit.`;
  }
  return null;
}

/**
 * Applies a crisp monochrome high-contrast document scan filter to an image canvas.
 */
export function applyDocumentScanFilter(canvas: HTMLCanvasElement, mode: 'bw' | 'enhanced' = 'bw'): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    if (mode === 'bw') {
      // High-contrast scan curve preserving readable ink
      const boosted = lum > 165 ? 255 : lum < 85 ? 12 : Math.round(((lum - 85) / 80) * 243 + 12);
      data[i] = boosted;
      data[i + 1] = boosted;
      data[i + 2] = boosted;
    } else {
      const contrast = 1.28;
      data[i] = Math.min(255, Math.max(0, Math.round((data[i] - 128) * contrast + 134)));
      data[i + 1] = Math.min(255, Math.max(0, Math.round((data[i + 1] - 128) * contrast + 134)));
      data[i + 2] = Math.min(255, Math.max(0, Math.round((data[i + 2] - 128) * contrast + 134)));
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Attempts offline OCR using browser/WebView TextDetector API when available.
 */
export async function runOfflineImageOcr(
  source: HTMLImageElement | HTMLCanvasElement
): Promise<{ supported: boolean; text: string; engine: string }> {
  const win = typeof window !== 'undefined' ? (window as unknown as { TextDetector?: new () => { detect: (el: unknown) => Promise<Array<{ rawValue?: string }>> } }) : null;
  if (win?.TextDetector) {
    try {
      const detector = new win.TextDetector();
      const blocks = await detector.detect(source);
      const text = blocks
        .map((b) => (b.rawValue || '').trim())
        .filter(Boolean)
        .join('\n');
      return { supported: true, text, engine: 'Native TextDetector (Offline)' };
    } catch {
      // Fall through to honest unsupported response
    }
  }
  return {
    supported: false,
    text: '',
    engine: 'On-device TextDetector API is unavailable in this WebView/browser.',
  };
}

export const documentRepo = {
  async listDocuments(category?: DocumentCategory | 'all' | 'favorites'): Promise<DocumentRecord[]> {
    if (!dbClient.getStatus().initialized) return [];
    let sql = 'SELECT * FROM documents WHERE deleted_at IS NULL';
    const params: string[] = [];
    if (category === 'favorites') {
      sql += ' AND is_favorite = 1';
    } else if (category && category !== 'all') {
      sql += ' AND category = ?';
      params.push(category);
    }
    sql += ' ORDER BY COALESCE(last_opened_at, updated_at) DESC;';
    const rows = await dbClient.query<DocumentRow>(sql, params);
    return rows.map(mapDocRow);
  },

  async saveDocumentRecord(input: {
    id?: string;
    name: string;
    mimeType: string;
    sizeBytes: number;
    uri?: string | null;
    extractedText?: string | null;
    category?: DocumentCategory;
    isFavorite?: boolean;
  }): Promise<DocumentRecord> {
    const now = Date.now();
    const id = input.id || makeId('doc');
    const rec: DocumentRecord = {
      id,
      folderId: null,
      name: input.name.trim(),
      mimeType: input.mimeType || 'application/octet-stream',
      sizeBytes: Math.max(0, input.sizeBytes),
      uri: input.uri ?? null,
      extractedText: input.extractedText ? input.extractedText.slice(0, 60000) : null,
      category: input.category || 'general',
      isFavorite: Boolean(input.isFavorite),
      lastOpenedAt: now,
      createdAt: now,
      updatedAt: now,
    };

    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        `INSERT OR REPLACE INTO documents (
           id, folder_id, name, mime_type, size_bytes, uri, extracted_text,
           category, is_favorite, last_opened_at, created_at, updated_at, deleted_at
         ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL);`,
        [
          rec.id,
          rec.name,
          rec.mimeType,
          rec.sizeBytes,
          rec.uri,
          rec.extractedText,
          rec.category,
          rec.isFavorite ? 1 : 0,
          rec.lastOpenedAt,
          rec.createdAt,
          rec.updatedAt,
        ]
      );
    }
    return rec;
  },

  async toggleFavorite(id: string): Promise<DocumentRecord[]> {
    if (!dbClient.getStatus().initialized) return [];
    const rows = await dbClient.query<DocumentRow>('SELECT * FROM documents WHERE id = ? AND deleted_at IS NULL;', [id]);
    if (rows.length > 0) {
      const nextFav = rows[0].is_favorite ? 0 : 1;
      await dbClient.run('UPDATE documents SET is_favorite = ?, updated_at = ? WHERE id = ?;', [
        nextFav,
        Date.now(),
        id,
      ]);
    }
    return this.listDocuments();
  },

  async updateCategory(id: string, category: DocumentCategory): Promise<DocumentRecord[]> {
    if (!dbClient.getStatus().initialized) return [];
    await dbClient.run('UPDATE documents SET category = ?, updated_at = ? WHERE id = ?;', [
      category,
      Date.now(),
      id,
    ]);
    return this.listDocuments();
  },

  async deleteDocument(id: string): Promise<DocumentRecord[]> {
    if (!dbClient.getStatus().initialized) return [];
    const now = Date.now();
    await dbClient.run('UPDATE documents SET deleted_at = ?, updated_at = ? WHERE id = ?;', [now, now, id]);
    return this.listDocuments();
  },
};
