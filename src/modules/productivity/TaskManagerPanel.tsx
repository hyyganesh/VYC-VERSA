import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Calendar, Check, ChevronDown, ChevronRight, Plus, Repeat, Trash2 } from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface } from '../../components/ToolShell';
import { productivityRepo, TaskRecurrence, TaskRecord } from './productivityRepo';

const TASK_CATEGORIES = ['General', 'Work', 'Study', 'Personal', 'Health'];

export const TaskManagerPanel: React.FC<{ onLogHistory: (s: string) => void }> = ({ onLogHistory }) => {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [category, setCategory] = useState('General');
  const [dueDate, setDueDate] = useState('');
  const [recurrence, setRecurrence] = useState<TaskRecurrence>('none');
  const [reminderLocal, setReminderLocal] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'done' | 'high'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'priority' | 'due'>('newest');
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [subtaskDraft, setSubtaskDraft] = useState('');

  useEffect(() => {
    void productivityRepo.listTasks().then(setTasks);
  }, []);

  const rootTasks = useMemo(() => tasks.filter((t) => !t.parentTaskId), [tasks]);
  const subtasksByParent = useMemo(() => {
    const map = new Map<string, TaskRecord[]>();
    for (const t of tasks) {
      if (!t.parentTaskId) continue;
      const list = map.get(t.parentTaskId) ?? [];
      list.push(t);
      map.set(t.parentTaskId, list);
    }
    return map;
  }, [tasks]);

  const visibleTasks = useMemo(() => {
    const filtered = rootTasks.filter((t) => {
      if (filter === 'active') return t.status !== 'done';
      if (filter === 'done') return t.status === 'done';
      if (filter === 'high') return t.status !== 'done' && t.priority === 'high';
      return true;
    });
    const priorityRank = { high: 0, medium: 1, low: 2 };
    return [...filtered].sort((a, b) => {
      if (sortBy === 'priority') return priorityRank[a.priority] - priorityRank[b.priority];
      if (sortBy === 'due') return (a.dueAt ?? Number.MAX_SAFE_INTEGER) - (b.dueAt ?? Number.MAX_SAFE_INTEGER);
      return b.createdAt - a.createdAt;
    });
  }, [rootTasks, filter, sortBy]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const dueAt = dueDate ? Date.parse(`${dueDate}T23:59:00`) : null;
    const reminderAt = reminderLocal ? Date.parse(reminderLocal) : null;
    await productivityRepo.createTask({
      title: title.trim(),
      priority,
      categoryId: category,
      dueAt: dueAt && Number.isFinite(dueAt) ? dueAt : null,
      recurrenceRule: recurrence,
      reminderAt: reminderAt && Number.isFinite(reminderAt) ? reminderAt : null,
    });
    onLogHistory(`Created task "${title.trim()}"`);
    setTitle('');
    setDueDate('');
    setReminderLocal('');
    setRecurrence('none');
    setTasks(await productivityRepo.listTasks());
  };

  const handleAddSubtask = async (parentId: string) => {
    if (!subtaskDraft.trim()) return;
    await productivityRepo.createTask({
      title: subtaskDraft.trim(),
      priority: 'medium',
      parentTaskId: parentId,
    });
    setSubtaskDraft('');
    setTasks(await productivityRepo.listTasks());
  };

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <form onSubmit={handleAdd} className="space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a new task..."
            className={MonoInputClass}
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
            className={`${MonoInputClass} sm:w-32`}
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <button type="submit" className={MonoButtonPrimary}>
            <Plus className="w-4 h-4" /> Add
          </button>
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="text-xs font-medium text-neutral-500 hover:text-black dark:hover:text-white inline-flex items-center gap-1"
          >
            {showAdvanced ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            <span>Due date, category, repeat & reminder</span>
          </button>
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={MonoInputClass}>
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">Due Date</label>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={MonoInputClass} />
            </div>
            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">Repeat</label>
              <select value={recurrence} onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)} className={MonoInputClass}>
                <option value="none">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">Reminder</label>
              <input type="datetime-local" value={reminderLocal} onChange={(e) => setReminderLocal(e.target.value)} className={MonoInputClass} />
            </div>
          </div>
        )}
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900">
          {(['all', 'active', 'done', 'high'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-2.5 py-1 rounded-lg capitalize ${filter === f ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'}`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'priority' | 'due')}
            aria-label="Sort tasks"
            className="px-2.5 py-1 rounded-lg border border-black/12 dark:border-white/14 bg-transparent text-xs"
          >
            <option value="newest">Newest</option>
            <option value="priority">Priority</option>
            <option value="due">Due Date</option>
          </select>
          <span className="font-mono text-neutral-500">
            {rootTasks.filter((t) => t.status !== 'done').length} remaining
          </span>
        </div>
      </div>

      {visibleTasks.length === 0 ? (
        <p className="py-8 text-center text-sm text-neutral-500">No tasks in this view.</p>
      ) : (
        <div className="divide-y divide-black/10 dark:divide-white/10">
          {visibleTasks.map((item) => {
            const done = item.status === 'done';
            const subs = subtasksByParent.get(item.id) ?? [];
            const isExpanded = expandedTaskId === item.id;
            return (
              <div key={item.id} className="py-3 space-y-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={async () => setTasks(await productivityRepo.toggleTaskStatus(item.id))}
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                      done
                        ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
                        : 'border-black/25 dark:border-white/25'
                    }`}
                  >
                    {done && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedTaskId(isExpanded ? null : item.id)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className={`text-sm ${done ? 'line-through text-neutral-500' : ''}`}>{item.title}</div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-500 mt-0.5">
                      <span className="capitalize">{item.priority}</span>
                      {item.categoryId && <span>· {item.categoryId}</span>}
                      {item.dueAt && (
                        <span className="inline-flex items-center gap-1">
                          · <Calendar className="w-3 h-3" /> {new Date(item.dueAt).toLocaleDateString()}
                        </span>
                      )}
                      {item.recurrenceRule !== 'none' && (
                        <span className="inline-flex items-center gap-1 capitalize">
                          · <Repeat className="w-3 h-3" /> {item.recurrenceRule}
                        </span>
                      )}
                      {item.reminderId && <Bell className="w-3 h-3" />}
                      {subs.length > 0 && (
                        <span>
                          · {subs.filter((s) => s.status === 'done').length}/{subs.length} subtasks
                        </span>
                      )}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={async () => setTasks(await productivityRepo.deleteTask(item.id))}
                    aria-label="Delete task"
                    className="p-2 text-neutral-500 hover:text-black dark:hover:text-white"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {isExpanded && (
                  <div className="pl-9 space-y-2">
                    {subs.map((sub) => {
                      const subDone = sub.status === 'done';
                      return (
                        <div key={sub.id} className="flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={async () => setTasks(await productivityRepo.toggleTaskStatus(sub.id))}
                            className={`w-4 h-4 rounded border flex items-center justify-center ${
                              subDone ? 'bg-black text-white dark:bg-white dark:text-black' : 'border-black/25 dark:border-white/25'
                            }`}
                          >
                            {subDone && <Check className="w-3 h-3" />}
                          </button>
                          <span className={`flex-1 ${subDone ? 'line-through text-neutral-500' : ''}`}>{sub.title}</span>
                          <button
                            type="button"
                            onClick={async () => setTasks(await productivityRepo.deleteTask(sub.id))}
                            className="text-neutral-400 hover:text-black dark:hover:text-white"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={subtaskDraft}
                        onChange={(e) => setSubtaskDraft(e.target.value)}
                        placeholder="Add subtask..."
                        className={`${MonoInputClass} text-xs py-1.5`}
                      />
                      <button type="button" onClick={() => void handleAddSubtask(item.id)} className={MonoButtonSecondary}>
                        Add
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
