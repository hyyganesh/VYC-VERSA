import { dbClient } from '../../database/dbClient';
import { storageService } from '../../services/storage';
import { HistoryEntry } from '../../types/tool';

export type DashboardCardId =
  | 'today-overview'
  | 'active-timer'
  | 'productivity-stats'
  | 'recent-activity';

export type QuickActionId =
  | 'upload-file'
  | 'file-studio'
  | 'photos-pdf'
  | 'image-lab'
  | 'qr-studio'
  | 'tasks'
  | 'notes'
  | 'calendar'
  | 'countdown';

export interface DashboardPreferences {
  cardOrder: DashboardCardId[];
  hiddenCards: DashboardCardId[];
  quickActions: QuickActionId[];
}

export interface DashboardSnapshot {
  pendingTasksCount: number;
  highPriorityTasksCount: number;
  upcomingEventsCount: number;
  upcomingRemindersCount: number;
  notesCount: number;
  habitsCount: number;
  activeTimerLabel: string | null;
  activeTimerRemainingMs: number | null;
  activeTimerStatus: 'running' | 'paused' | null;
  recentActivities: HistoryEntry[];
}

const DASHBOARD_PREFS_KEY = 'vyc_versa_dashboard_prefs_v1';

export const DEFAULT_DASHBOARD_PREFS: DashboardPreferences = {
  cardOrder: ['today-overview', 'active-timer', 'productivity-stats', 'recent-activity'],
  hiddenCards: [],
  quickActions: ['upload-file', 'file-studio', 'photos-pdf', 'image-lab', 'qr-studio', 'tasks', 'notes'],
};

export const ALL_QUICK_ACTIONS: Array<{ id: QuickActionId; label: string; toolId?: string; categoryId?: string }> = [
  { id: 'upload-file', label: 'Upload File', toolId: 'images-to-pdf' },
  { id: 'file-studio', label: 'File Studio', categoryId: 'file' },
  { id: 'photos-pdf', label: 'Photos → PDFs', toolId: 'images-to-pdf' },
  { id: 'image-lab', label: 'Image Lab', categoryId: 'image' },
  { id: 'qr-studio', label: 'QR Studio', toolId: 'qr-code-generator' },
  { id: 'tasks', label: 'Tasks', toolId: 'todo-list' },
  { id: 'notes', label: 'Notes', toolId: 'notes' },
  { id: 'calendar', label: 'Planner', toolId: 'date-planner' },
  { id: 'countdown', label: 'Timer', toolId: 'countdown-timer' },
];

export const DASHBOARD_CARD_LABELS: Record<DashboardCardId, string> = {
  'today-overview': "Today's Tasks & Upcoming",
  'active-timer': 'Active Timer Status',
  'productivity-stats': 'Productivity Overview',
  'recent-activity': 'Recent Activity',
};

export function getDashboardPreferences(): DashboardPreferences {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(DASHBOARD_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DashboardPreferences>;
        const validIds = new Set<DashboardCardId>(DEFAULT_DASHBOARD_PREFS.cardOrder);
        const order = Array.isArray(parsed.cardOrder)
          ? parsed.cardOrder.filter((id): id is DashboardCardId => validIds.has(id))
          : [];
        DEFAULT_DASHBOARD_PREFS.cardOrder.forEach((id) => {
          if (!order.includes(id)) order.push(id);
        });
        const hidden = Array.isArray(parsed.hiddenCards)
          ? parsed.hiddenCards.filter((id): id is DashboardCardId => validIds.has(id))
          : [];
        const validActions = new Set<QuickActionId>(ALL_QUICK_ACTIONS.map((a) => a.id));
        const quickActions =
          Array.isArray(parsed.quickActions) && parsed.quickActions.length > 0
            ? parsed.quickActions.filter((id): id is QuickActionId => validActions.has(id))
            : DEFAULT_DASHBOARD_PREFS.quickActions;
        return { cardOrder: order, hiddenCards: hidden, quickActions };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_DASHBOARD_PREFS };
}

export function saveDashboardPreferences(prefs: DashboardPreferences): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DASHBOARD_PREFS_KEY, JSON.stringify(prefs));
    }
  } catch {
    // ignore
  }
  if (dbClient.getStatus().initialized) {
    void dbClient
      .run('INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES (?, ?, ?);', [
        'dashboard_prefs_v1',
        JSON.stringify(prefs),
        Date.now(),
      ])
      .catch(() => {});
  }
}

function readTimerSnapshot(): {
  label: string | null;
  remainingMs: number | null;
  status: 'running' | 'paused' | null;
} {
  try {
    if (typeof localStorage === 'undefined') {
      return { label: null, remainingMs: null, status: null };
    }
    const cdRaw = localStorage.getItem('vyc_countdown_timer_v1');
    if (cdRaw) {
      const cd = JSON.parse(cdRaw) as { running?: boolean; paused?: boolean; endTimestamp?: number; remainingMs?: number };
      if (cd.running && cd.endTimestamp) {
        const rem = Math.max(0, cd.endTimestamp - Date.now());
        if (rem > 0) return { label: 'Countdown Timer', remainingMs: rem, status: 'running' };
      }
      if (cd.paused && typeof cd.remainingMs === 'number' && cd.remainingMs > 0) {
        return { label: 'Countdown Timer', remainingMs: cd.remainingMs, status: 'paused' };
      }
    }
    const pomoRaw = localStorage.getItem('vyc_pomodoro_timer_v1');
    if (pomoRaw) {
      const pm = JSON.parse(pomoRaw) as { running?: boolean; mode?: string; endTimestamp?: number };
      if (pm.running && pm.endTimestamp) {
        const rem = Math.max(0, pm.endTimestamp - Date.now());
        if (rem > 0) {
          return {
            label: pm.mode === 'break' ? 'Focus Break' : 'Pomodoro Focus',
            remainingMs: rem,
            status: 'running',
          };
        }
      }
    }
  } catch {
    // ignore timer parse errors
  }
  return { label: null, remainingMs: null, status: null };
}

export async function loadDashboardSnapshot(): Promise<DashboardSnapshot> {
  const timer = readTimerSnapshot();
  const recentActivities = storageService.getHistory().slice(0, 4);

  if (dbClient.getStatus().initialized) {
    try {
      const [tasksRes, highRes, eventsRes, remRes, notesRes, habitsRes] = await Promise.all([
        dbClient.query<{ c: number }>(
          "SELECT COUNT(*) AS c FROM tasks WHERE deleted_at IS NULL AND status != 'done';"
        ),
        dbClient.query<{ c: number }>(
          "SELECT COUNT(*) AS c FROM tasks WHERE deleted_at IS NULL AND status != 'done' AND priority = 'high';"
        ),
        dbClient.query<{ c: number }>(
          'SELECT COUNT(*) AS c FROM events WHERE deleted_at IS NULL AND start_at >= ?;',
          [Date.now() - 86_400_000]
        ),
        dbClient.query<{ c: number }>(
          "SELECT COUNT(*) AS c FROM reminders WHERE deleted_at IS NULL AND status = 'scheduled' AND trigger_at >= ?;",
          [Date.now()]
        ),
        dbClient.query<{ c: number }>('SELECT COUNT(*) AS c FROM notes WHERE deleted_at IS NULL;'),
        dbClient.query<{ c: number }>('SELECT COUNT(*) AS c FROM habits WHERE deleted_at IS NULL;'),
      ]);

      return {
        pendingTasksCount: Number(tasksRes[0]?.c ?? 0),
        highPriorityTasksCount: Number(highRes[0]?.c ?? 0),
        upcomingEventsCount: Number(eventsRes[0]?.c ?? 0),
        upcomingRemindersCount: Number(remRes[0]?.c ?? 0),
        notesCount: Number(notesRes[0]?.c ?? 0),
        habitsCount: Number(habitsRes[0]?.c ?? 0),
        activeTimerLabel: timer.label,
        activeTimerRemainingMs: timer.remainingMs,
        activeTimerStatus: timer.status,
        recentActivities,
      };
    } catch {
      // Fallback below
    }
  }

  const todos = storageService.getTodos();
  const notes = storageService.getNotes();
  const habits = storageService.getHabits();
  const events = storageService.getEvents();

  return {
    pendingTasksCount: todos.filter((t) => !t.done).length,
    highPriorityTasksCount: todos.filter((t) => !t.done && t.priority === 'high').length,
    upcomingEventsCount: events.length,
    upcomingRemindersCount: 0,
    notesCount: notes.length,
    habitsCount: habits.length,
    activeTimerLabel: timer.label,
    activeTimerRemainingMs: timer.remainingMs,
    activeTimerStatus: timer.status,
    recentActivities,
  };
}
