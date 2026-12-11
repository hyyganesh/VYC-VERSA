import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileText,
  History,
  SlidersHorizontal,
  Timer,
  X,
} from 'lucide-react';
import {
  ALL_QUICK_ACTIONS,
  DASHBOARD_CARD_LABELS,
  DashboardCardId,
  DashboardPreferences,
  DashboardSnapshot,
  getDashboardPreferences,
  loadDashboardSnapshot,
  QuickActionId,
  saveDashboardPreferences,
} from './dashboardService';
import { ToolCategoryId } from '../../types/tool';

interface SmartDashboardSectionProps {
  onOpenToolById: (toolId: string) => void;
  onSelectCategory: (categoryId: ToolCategoryId) => void;
}

function formatMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const SmartDashboardSection: React.FC<SmartDashboardSectionProps> = ({
  onOpenToolById,
  onSelectCategory,
}) => {
  const [prefs, setPrefs] = useState<DashboardPreferences>(() => getDashboardPreferences());
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [customizing, setCustomizing] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void loadDashboardSnapshot().then((data) => {
        if (active) setSnapshot(data);
      });
    };
    refresh();
    const id = window.setInterval(refresh, 5000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  const updatePrefs = (next: DashboardPreferences) => {
    setPrefs(next);
    saveDashboardPreferences(next);
  };

  const toggleCard = (id: DashboardCardId) => {
    const hidden = prefs.hiddenCards.includes(id)
      ? prefs.hiddenCards.filter((x) => x !== id)
      : [...prefs.hiddenCards, id];
    updatePrefs({ ...prefs, hiddenCards: hidden });
  };

  const moveCard = (id: DashboardCardId, dir: -1 | 1) => {
    const idx = prefs.cardOrder.indexOf(id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= prefs.cardOrder.length) return;
    const copy = [...prefs.cardOrder];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    updatePrefs({ ...prefs, cardOrder: copy });
  };

  const toggleQuickAction = (id: QuickActionId) => {
    const exists = prefs.quickActions.includes(id);
    const nextActions = exists
      ? prefs.quickActions.filter((a) => a !== id)
      : [...prefs.quickActions, id];
    if (nextActions.length === 0) return;
    updatePrefs({ ...prefs, quickActions: nextActions });
  };

  const visibleCards = prefs.cardOrder.filter((id) => !prefs.hiddenCards.includes(id));

  if (!snapshot) return null;

  const renderCard = (id: DashboardCardId) => {
    if (id === 'today-overview') {
      return (
        <button
          key={id}
          type="button"
          onClick={() => onOpenToolById('todo-list')}
          className="vyc-glass-card vyc-bounce text-left rounded-[20px] bg-neutral-50 dark:bg-[#0D0D0D] border border-black/10 dark:border-white/12 hover:border-black/35 dark:hover:border-white/35 p-4 space-y-2"
        >
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" /> Today&apos;s Tasks
            </span>
            <span className="font-mono">{snapshot.upcomingEventsCount} events</span>
          </div>
          <div className="text-xl font-bold text-black dark:text-white tabular-nums">
            {snapshot.pendingTasksCount} pending
          </div>
          <div className="text-xs text-neutral-500">
            {snapshot.highPriorityTasksCount > 0
              ? `${snapshot.highPriorityTasksCount} high priority · ${snapshot.upcomingRemindersCount} reminders`
              : `${snapshot.upcomingRemindersCount} upcoming reminders`}
          </div>
        </button>
      );
    }

    if (id === 'active-timer') {
      return (
        <button
          key={id}
          type="button"
          onClick={() => onOpenToolById(snapshot.activeTimerLabel?.includes('Pomodoro') ? 'pomodoro-timer' : 'countdown-timer')}
          className="vyc-glass-card vyc-bounce text-left rounded-[20px] bg-neutral-50 dark:bg-[#0D0D0D] border border-black/10 dark:border-white/12 hover:border-black/35 dark:hover:border-white/35 p-4 space-y-2"
        >
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Timer className="w-3.5 h-3.5" /> Active Timer
            </span>
            <span className="font-mono uppercase">{snapshot.activeTimerStatus || 'Ready'}</span>
          </div>
          <div className="text-xl font-bold text-black dark:text-white font-mono tabular-nums">
            {snapshot.activeTimerRemainingMs ? formatMs(snapshot.activeTimerRemainingMs) : '00:00'}
          </div>
          <div className="text-xs text-neutral-500 truncate">
            {snapshot.activeTimerLabel || 'Tap to start Countdown or Focus'}
          </div>
        </button>
      );
    }

    if (id === 'productivity-stats') {
      return (
        <button
          key={id}
          type="button"
          onClick={() => onOpenToolById('notes')}
          className="vyc-glass-card vyc-bounce text-left rounded-[20px] bg-neutral-50 dark:bg-[#0D0D0D] border border-black/10 dark:border-white/12 hover:border-black/35 dark:hover:border-white/35 p-4 space-y-2"
        >
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <FileText className="w-3.5 h-3.5" /> Workspace
            </span>
            <span className="font-mono">{snapshot.habitsCount} habits</span>
          </div>
          <div className="text-xl font-bold text-black dark:text-white tabular-nums">
            {snapshot.notesCount} notes
          </div>
          <div className="text-xs text-neutral-500">
            Local-first SQLite workspace
          </div>
        </button>
      );
    }

    return (
      <button
        key={id}
        type="button"
        onClick={() => onSelectCategory('productivity')}
        className="vyc-glass-card vyc-bounce text-left rounded-[20px] bg-neutral-50 dark:bg-[#0D0D0D] border border-black/10 dark:border-white/12 hover:border-black/35 dark:hover:border-white/35 p-4 space-y-2"
      >
        <div className="flex items-center justify-between text-xs text-neutral-500">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <History className="w-3.5 h-3.5" /> Recent Activity
          </span>
          <span className="font-mono">{snapshot.recentActivities.length} items</span>
        </div>
        <div className="text-sm font-semibold text-black dark:text-white truncate">
          {snapshot.recentActivities[0]?.toolName || 'Ready to start'}
        </div>
        <div className="text-xs text-neutral-500 truncate">
          {snapshot.recentActivities[0]?.summary || 'Open any tool or planner'}
        </div>
      </button>
    );
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
          <CalendarClock className="w-3.5 h-3.5" />
          <span>
            {new Date().toLocaleDateString(undefined, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}{' '}
            ·{' '}
            {new Date().toLocaleTimeString(undefined, {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setCustomizing((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
        >
          {customizing ? <X className="w-3.5 h-3.5" /> : <SlidersHorizontal className="w-3.5 h-3.5" />}
          <span>{customizing ? 'Done' : 'Customize'}</span>
        </button>
      </div>

      {customizing && (
        <div className="vyc-glass-card rounded-2xl border border-black/12 dark:border-white/15 bg-neutral-50 dark:bg-[#0D0D0D] p-4 space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-neutral-500">
              Dashboard Cards (Reorder or Hide)
            </div>
            <div className="space-y-1.5">
              {prefs.cardOrder.map((cardId, idx) => {
                const isHidden = prefs.hiddenCards.includes(cardId);
                return (
                  <div
                    key={cardId}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-black/10 dark:border-white/10"
                  >
                    <span className="text-xs font-medium text-black dark:text-white">
                      {DASHBOARD_CARD_LABELS[cardId]}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveCard(cardId, -1)}
                        aria-label={`Move ${DASHBOARD_CARD_LABELS[cardId]} up`}
                        className="p-1.5 rounded-lg text-neutral-500 hover:text-black dark:hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === prefs.cardOrder.length - 1}
                        onClick={() => moveCard(cardId, 1)}
                        aria-label={`Move ${DASHBOARD_CARD_LABELS[cardId]} down`}
                        className="p-1.5 rounded-lg text-neutral-500 hover:text-black dark:hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCard(cardId)}
                        aria-label={isHidden ? 'Show card' : 'Hide card'}
                        className="p-1.5 rounded-lg text-neutral-500 hover:text-black dark:hover:text-white"
                      >
                        {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-neutral-500">
              Quick Actions
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_QUICK_ACTIONS.map((action) => {
                const active = prefs.quickActions.includes(action.id);
                return (
                  <button
                    key={action.id}
                    type="button"
                    onClick={() => toggleQuickAction(action.id)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-black text-white dark:bg-white dark:text-black border-transparent'
                        : 'border-black/15 dark:border-white/15 text-neutral-500'
                    }`}
                  >
                    {action.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {visibleCards.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {visibleCards.map((id) => renderCard(id))}
        </div>
      )}
    </section>
  );
};
