import { dbClient } from '../../database/dbClient';
import { CATEGORY_MAP, searchTools, TOOL_CATEGORIES, TOOL_MAP } from '../../registry/toolsRegistry';
import { NoteItem, PlannerEvent, TodoItem, ToolCategoryId, ToolDefinition } from '../../types/tool';

export type SearchResultDomain =
  | 'tool'
  | 'category'
  | 'task'
  | 'note'
  | 'event'
  | 'reminder'
  | 'document'
  | 'setting'
  | 'activity';

export type SearchFilterDomain = 'all' | SearchResultDomain;

export interface UniversalSearchResult {
  id: string;
  domain: SearchResultDomain;
  title: string;
  subtitle: string;
  badge: string;
  score: number;
  iconName?: string;
  tool?: ToolDefinition;
  categoryId?: ToolCategoryId;
  settingSection?: string;
}

interface SettingSearchEntry {
  id: string;
  title: string;
  subtitle: string;
  keywords: string[];
  section: string;
}

const SETTING_SEARCH_ENTRIES: SettingSearchEntry[] = [
  {
    id: 'set-themes',
    title: 'Appearance & Color Themes',
    subtitle: 'Spider-Man, Iron Man, Midnight Blue, Monochrome, Dark/Light mode',
    keywords: ['theme', 'dark', 'light', 'color', 'spider', 'iron', 'monochrome', 'aurora', 'crimson'],
    section: 'themes',
  },
  {
    id: 'set-fonts',
    title: 'Fonts & Dot Matrix Typography',
    subtitle: 'Switch Default, Dot Matrix, Cursive, Mono, and adjust font scale',
    keywords: ['font', 'dot matrix', 'cursive', 'size', 'typography', 'text'],
    section: 'fonts',
  },
  {
    id: 'set-glass',
    title: 'Visual Experience & Liquid Glass',
    subtitle: 'Glass preset, transparency, blur intensity, floating dock animations',
    keywords: ['glass', 'blur', 'transparency', 'animation', 'liquid'],
    section: 'visual',
  },
  {
    id: 'set-notifications',
    title: 'Notifications & Sound Effects',
    subtitle: 'System alerts, timer channels, notification chime styles',
    keywords: ['notification', 'sound', 'alert', 'chime', 'timer'],
    section: 'notifications',
  },
  {
    id: 'set-backup',
    title: 'Backup, Export & Local Storage',
    subtitle: 'Export JSON backup, SQLite status, wipe local data',
    keywords: ['backup', 'export', 'storage', 'sqlite', 'data', 'wipe', 'reset'],
    section: 'backup',
  },
  {
    id: 'set-feedback',
    title: 'Send Feedback & Support',
    subtitle: 'Report bugs or request features to vycversa07@gmail.com',
    keywords: ['feedback', 'support', 'bug', 'email', 'contact'],
    section: 'feedback',
  },
  {
    id: 'set-updates',
    title: 'App Updates & Version Info',
    subtitle: 'Check GitHub releases and installed version details',
    keywords: ['update', 'version', 'release', 'apk', 'github'],
    section: 'updates',
  },
];

function scoreTextMatch(qLower: string, text: string, extra = ''): number {
  const t = text.toLowerCase();
  const e = extra.toLowerCase();
  if (t === qLower) return 120;
  if (t.startsWith(qLower)) return 95;
  if (t.includes(qLower)) return 75;
  if (e.includes(qLower)) return 55;
  return 0;
}

function readLocalFallback<T>(key: string): T[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export async function searchUniversal(
  rawQuery: string,
  options?: {
    filter?: SearchFilterDomain;
    favoriteIds?: string[];
    recentIds?: string[];
    limit?: number;
  }
): Promise<UniversalSearchResult[]> {
  const q = rawQuery.trim();
  const filter = options?.filter ?? 'all';
  const favoriteIds = options?.favoriteIds ?? [];
  const limit = options?.limit ?? 30;

  if (!q) return [];
  const qLower = q.toLowerCase();
  const results: UniversalSearchResult[] = [];
  const favSet = new Set(favoriteIds);

  // 1. Tools
  if (filter === 'all' || filter === 'tool') {
    const matchedTools = searchTools(q, favoriteIds).slice(0, 18);
    matchedTools.forEach((tool, idx) => {
      results.push({
        id: `tool:${tool.id}`,
        domain: 'tool',
        title: tool.name,
        subtitle: `${CATEGORY_MAP[tool.category]?.shortName || tool.category} · ${tool.description}`,
        badge: favSet.has(tool.id) ? 'Favorite' : tool.offline ? 'Offline' : 'Live',
        score: 140 - idx + (favSet.has(tool.id) ? 15 : 0),
        iconName: tool.iconName,
        tool,
      });
    });
  }

  // 2. Categories
  if (filter === 'all' || filter === 'category') {
    for (const cat of TOOL_CATEGORIES) {
      const s = scoreTextMatch(qLower, cat.name, `${cat.shortName} ${cat.description}`);
      if (s > 0) {
        results.push({
          id: `cat:${cat.id}`,
          domain: 'category',
          title: cat.name,
          subtitle: `${cat.count} tools · ${cat.description}`,
          badge: 'Category',
          score: s + 10,
          iconName: cat.iconName,
          categoryId: cat.id,
        });
      }
    }
  }

  // 3. Settings
  if (filter === 'all' || filter === 'setting') {
    for (const entry of SETTING_SEARCH_ENTRIES) {
      const s = scoreTextMatch(qLower, entry.title, `${entry.subtitle} ${entry.keywords.join(' ')}`);
      if (s > 0) {
        results.push({
          id: `setting:${entry.id}`,
          domain: 'setting',
          title: entry.title,
          subtitle: entry.subtitle,
          badge: 'Settings',
          score: s,
          settingSection: entry.section,
        });
      }
    }
  }

  // 4. Local SQLite Records (Tasks, Notes, Events, Reminders, Documents) with safe fallback
  const needDbRecords =
    filter === 'all' ||
    filter === 'task' ||
    filter === 'note' ||
    filter === 'event' ||
    filter === 'reminder' ||
    filter === 'document';

  if (needDbRecords) {
    const likePattern = `%${qLower}%`;
    const dbReady = dbClient.getStatus().initialized;

    if (dbReady) {
      try {
        if (filter === 'all' || filter === 'task') {
          const rows = await dbClient.query<{ id: string; title: string; priority: string; status: string }>(
            `SELECT id, title, priority, status FROM tasks
             WHERE deleted_at IS NULL AND (LOWER(title) LIKE ? OR LOWER(description) LIKE ?)
             ORDER BY updated_at DESC LIMIT 8;`,
            [likePattern, likePattern]
          );
          rows.forEach((row) => {
            results.push({
              id: `task:${row.id}`,
              domain: 'task',
              title: row.title,
              subtitle: `Task · ${row.priority} priority · ${row.status}`,
              badge: 'Task',
              score: scoreTextMatch(qLower, row.title) + 12,
              tool: TOOL_MAP['todo-list'],
            });
          });
        }

        if (filter === 'all' || filter === 'note') {
          const rows = await dbClient.query<{ id: string; title: string; plain_text: string }>(
            `SELECT id, title, plain_text FROM notes
             WHERE deleted_at IS NULL AND (LOWER(title) LIKE ? OR LOWER(plain_text) LIKE ?)
             ORDER BY is_pinned DESC, updated_at DESC LIMIT 8;`,
            [likePattern, likePattern]
          );
          rows.forEach((row) => {
            results.push({
              id: `note:${row.id}`,
              domain: 'note',
              title: row.title || 'Untitled Note',
              subtitle: (row.plain_text || '').slice(0, 90) || 'Saved note',
              badge: 'Note',
              score: scoreTextMatch(qLower, row.title, row.plain_text) + 10,
              tool: TOOL_MAP['notes'],
            });
          });
        }

        if (filter === 'all' || filter === 'event') {
          const rows = await dbClient.query<{ id: string; title: string; date_iso: string; time_label: string }>(
            `SELECT id, title, date_iso, time_label FROM events
             WHERE deleted_at IS NULL AND (LOWER(title) LIKE ? OR LOWER(notes) LIKE ?)
             ORDER BY start_at ASC LIMIT 8;`,
            [likePattern, likePattern]
          );
          rows.forEach((row) => {
            results.push({
              id: `event:${row.id}`,
              domain: 'event',
              title: row.title,
              subtitle: `${row.date_iso} ${row.time_label}`.trim() || 'Scheduled event',
              badge: 'Event',
              score: scoreTextMatch(qLower, row.title) + 8,
              tool: TOOL_MAP['date-planner'],
            });
          });
        }

        if (filter === 'all' || filter === 'reminder') {
          const rows = await dbClient.query<{ id: string; title: string; trigger_at: number; status: string }>(
            `SELECT id, title, trigger_at, status FROM reminders
             WHERE deleted_at IS NULL AND LOWER(title) LIKE ?
             ORDER BY trigger_at ASC LIMIT 6;`,
            [likePattern]
          );
          rows.forEach((row) => {
            results.push({
              id: `reminder:${row.id}`,
              domain: 'reminder',
              title: row.title,
              subtitle: `Reminder · ${new Date(Number(row.trigger_at)).toLocaleString()}`,
              badge: 'Reminder',
              score: scoreTextMatch(qLower, row.title) + 8,
              tool: TOOL_MAP['countdown-timer'],
            });
          });
        }

        if (filter === 'all' || filter === 'document') {
          const rows = await dbClient.query<{ id: string; name: string; mime_type: string }>(
            `SELECT id, name, mime_type FROM documents
             WHERE deleted_at IS NULL AND (LOWER(name) LIKE ? OR LOWER(COALESCE(extracted_text, '')) LIKE ?)
             ORDER BY updated_at DESC LIMIT 8;`,
            [likePattern, likePattern]
          );
          rows.forEach((row) => {
            results.push({
              id: `doc:${row.id}`,
              domain: 'document',
              title: row.name,
              subtitle: row.mime_type || 'Local document',
              badge: 'Doc',
              score: scoreTextMatch(qLower, row.name) + 6,
              tool: TOOL_MAP['document-viewer'],
            });
          });
        }
      } catch {
        // Fallback below if query fails during startup
      }
    } else {
      // Pre-SQLite fallback reading localStorage directly
      if (filter === 'all' || filter === 'task') {
        for (const t of readLocalFallback<TodoItem>('vyc_versa_todos')) {
          const s = scoreTextMatch(qLower, t.text);
          if (s > 0) {
            results.push({
              id: `task:${t.id}`,
              domain: 'task',
              title: t.text,
              subtitle: `Task · ${t.priority} · ${t.done ? 'done' : 'active'}`,
              badge: 'Task',
              score: s + 10,
              tool: TOOL_MAP['todo-list'],
            });
          }
        }
      }
      if (filter === 'all' || filter === 'note') {
        for (const n of readLocalFallback<NoteItem>('vyc_versa_notes')) {
          const s = scoreTextMatch(qLower, n.title, n.content);
          if (s > 0) {
            results.push({
              id: `note:${n.id}`,
              domain: 'note',
              title: n.title || 'Untitled Note',
              subtitle: (n.content || '').slice(0, 90),
              badge: 'Note',
              score: s + 8,
              tool: TOOL_MAP['notes'],
            });
          }
        }
      }
      if (filter === 'all' || filter === 'event') {
        for (const ev of readLocalFallback<PlannerEvent>('vyc_versa_events')) {
          const s = scoreTextMatch(qLower, ev.title, ev.notes);
          if (s > 0) {
            results.push({
              id: `event:${ev.id}`,
              domain: 'event',
              title: ev.title,
              subtitle: `${ev.date} ${ev.time}`.trim(),
              badge: 'Event',
              score: s + 6,
              tool: TOOL_MAP['date-planner'],
            });
          }
        }
      }
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}
