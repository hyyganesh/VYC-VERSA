import React, { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCircle2, ChevronLeft, ChevronRight, Clock, Plus, Repeat, Trash2 } from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface } from '../../components/ToolShell';
import {
  CalendarEventRecord,
  productivityRepo,
  ReminderRecord,
  TaskRecurrence,
  TaskRecord,
} from './productivityRepo';

export const UnifiedCalendarPanel: React.FC<{
  initialSection?: 'calendar' | 'planner' | 'reminders';
  onLogHistory: (s: string) => void;
}> = ({ initialSection = 'calendar', onLogHistory }) => {
  const today = new Date();
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day'>('month');
  const [section, setSection] = useState<'calendar' | 'planner' | 'reminders'>(initialSection);
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState(today.getDate());

  const [events, setEvents] = useState<CalendarEventRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [reminders, setReminders] = useState<ReminderRecord[]>([]);

  const [evDate, setEvDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [evTime, setEvTime] = useState('09:00');
  const [evTitle, setEvTitle] = useState('');
  const [evNotes, setEvNotes] = useState('');
  const [evRecur, setEvRecur] = useState<TaskRecurrence>('none');
  const [evNotify, setEvNotify] = useState(true);

  const [remTitle, setRemTitle] = useState('');
  const [remAt, setRemAt] = useState('');
  const [remRecur, setRemRecur] = useState<TaskRecurrence>('none');

  const refreshAll = async () => {
    const [e, t, r] = await Promise.all([
      productivityRepo.listEvents(),
      productivityRepo.listTasks(),
      productivityRepo.listReminders(),
    ]);
    setEvents(e);
    setTasks(t);
    setReminders(r);
  };

  useEffect(() => {
    void refreshAll();
  }, []);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const clampedDay = Math.min(selectedDay, daysInMonth);
  const selectedDate = new Date(year, month, clampedDay);
  const selectedIso = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
  const firstWeekday = new Date(year, month, 1).getDay();
  const monthLabel = new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const weekDays = useMemo(() => {
    const start = new Date(selectedDate);
    start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      return { date: d, iso, label: d.toLocaleDateString('en-US', { weekday: 'short' }), day: d.getDate() };
    });
  }, [selectedDate]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventRecord[]>();
    for (const ev of events) {
      const list = map.get(ev.dateIso) ?? [];
      list.push(ev);
      map.set(ev.dateIso, list);
    }
    return map;
  }, [events]);

  const selectedDayEvents = eventsByDate.get(selectedIso) ?? [];
  const selectedDayTasks = useMemo(
    () =>
      tasks.filter((t) => {
        if (!t.dueAt) return false;
        const d = new Date(t.dueAt);
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        return iso === selectedIso;
      }),
    [tasks, selectedIso]
  );

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    await productivityRepo.createEvent({
      title: evTitle.trim(),
      dateIso: evDate,
      timeLabel: evTime,
      notes: evNotes.trim(),
      recurrenceRule: evRecur,
      withReminder: evNotify,
    });
    onLogHistory(`Scheduled "${evTitle.trim()}" on ${evDate}`);
    setEvTitle('');
    setEvNotes('');
    await refreshAll();
  };

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim() || !remAt) return;
    const triggerAt = Date.parse(remAt);
    if (!Number.isFinite(triggerAt)) return;
    await productivityRepo.createReminder({
      title: remTitle.trim(),
      triggerAt,
      recurrenceRule: remRecur,
    });
    onLogHistory(`Scheduled reminder "${remTitle.trim()}"`);
    setRemTitle('');
    setRemAt('');
    await refreshAll();
  };

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900 text-xs">
          {(
            [
              ['calendar', 'Calendar'],
              ['planner', 'Schedule Event'],
              ['reminders', `Reminders (${reminders.filter((r) => r.status === 'scheduled').length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`px-3 py-1 rounded-lg ${section === id ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {section === 'calendar' && (
          <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900 text-xs">
            {(['month', 'week', 'day'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`px-2.5 py-1 rounded-lg capitalize ${viewMode === m ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'}`}
              >
                {m}
              </button>
            ))}
          </div>
        )}
      </div>

      {section === 'calendar' && (
        <>
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => shiftMonth(-1)} className={MonoButtonSecondary} aria-label="Previous month">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="text-lg font-semibold">{monthLabel}</div>
            <button type="button" onClick={() => shiftMonth(1)} className={MonoButtonSecondary} aria-label="Next month">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {viewMode === 'month' && (
            <>
              <div className="grid grid-cols-7 gap-1.5 text-center text-xs text-neutral-500">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-1">{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: firstWeekday }).map((_, i) => <div key={`empty-${i}`} />)}
                {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
                  const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                  const count = (eventsByDate.get(iso) ?? []).length;
                  const isToday = day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
                  const isSelected = day === clampedDay;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => {
                        setSelectedDay(day);
                        setEvDate(iso);
                      }}
                      className={`min-h-[44px] rounded-xl font-mono text-sm tabular-nums flex flex-col items-center justify-center transition-colors ${
                        isSelected
                          ? 'bg-black text-white dark:bg-white dark:text-black font-bold'
                          : isToday
                            ? 'border border-black dark:border-white font-semibold'
                            : 'hover:bg-black/5 dark:hover:bg-white/10'
                      }`}
                    >
                      <span>{day}</span>
                      {count > 0 && <span className="w-1.5 h-1.5 rounded-full bg-current mt-0.5 opacity-80" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {viewMode === 'week' && (
            <div className="grid grid-cols-7 gap-1.5">
              {weekDays.map((w) => {
                const isSelected = w.iso === selectedIso;
                const count = (eventsByDate.get(w.iso) ?? []).length;
                return (
                  <button
                    key={w.iso}
                    type="button"
                    onClick={() => {
                      setYear(w.date.getFullYear());
                      setMonth(w.date.getMonth());
                      setSelectedDay(w.day);
                      setEvDate(w.iso);
                    }}
                    className={`py-3 rounded-xl flex flex-col items-center gap-1 text-xs font-mono ${
                      isSelected ? 'bg-black text-white dark:bg-white dark:text-black font-bold' : 'border border-black/10 dark:border-white/10'
                    }`}
                  >
                    <span>{w.label}</span>
                    <span className="text-base">{w.day}</span>
                    {count > 0 && <span className="text-[10px] opacity-75">{count} ev</span>}
                  </button>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-neutral-500">
              <span>{selectedDate.toDateString()}</span>
              <span>{selectedDayEvents.length} events · {selectedDayTasks.length} tasks due</span>
            </div>
            {selectedDayEvents.length === 0 && selectedDayTasks.length === 0 ? (
              <p className="text-xs text-neutral-500 py-2">Nothing scheduled on this day.</p>
            ) : (
              <div className="space-y-1.5">
                {selectedDayEvents.map((ev) => (
                  <div key={ev.id} className="p-2.5 rounded-xl border border-black/10 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-semibold">{ev.title}</div>
                      <div className="text-neutral-500">{ev.timeLabel || 'All day'}{ev.notes ? ` · ${ev.notes}` : ''}</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => setEvents(await productivityRepo.deleteEvent(ev.id))}
                      className="p-1 text-neutral-500 hover:text-black dark:hover:text-white"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {selectedDayTasks.map((t) => (
                  <div key={t.id} className="p-2.5 rounded-xl border border-black/10 dark:border-white/10 flex items-center gap-2 text-xs">
                    <CheckCircle2 className="w-3.5 h-3.5 text-neutral-500" />
                    <span className={t.status === 'done' ? 'line-through text-neutral-500' : ''}>{t.title}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {section === 'planner' && (
        <div className="space-y-4">
          <form onSubmit={handleAddEvent} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} className={MonoInputClass} />
            <input type="time" value={evTime} onChange={(e) => setEvTime(e.target.value)} className={MonoInputClass} />
            <input type="text" value={evTitle} onChange={(e) => setEvTitle(e.target.value)} placeholder="Event title" className={MonoInputClass} />
            <input type="text" value={evNotes} onChange={(e) => setEvNotes(e.target.value)} placeholder="Location or notes" className={MonoInputClass} />
            <select value={evRecur} onChange={(e) => setEvRecur(e.target.value as TaskRecurrence)} className={MonoInputClass}>
              <option value="none">One-time event</option>
              <option value="daily">Repeat Daily</option>
              <option value="weekly">Repeat Weekly</option>
              <option value="monthly">Repeat Monthly</option>
            </select>
            <label className="flex items-center gap-2 text-xs px-3 py-2 rounded-xl border border-black/12 dark:border-white/14">
              <input type="checkbox" checked={evNotify} onChange={(e) => setEvNotify(e.target.checked)} />
              <span>Schedule notification reminder</span>
            </label>
            <button type="submit" className={`${MonoButtonPrimary} sm:col-span-2`}>
              <Plus className="w-4 h-4" /> Schedule Event
            </button>
          </form>

          <div className="divide-y divide-black/10 dark:divide-white/10">
            {events.map((ev) => (
              <div key={ev.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-neutral-500 flex items-center gap-1.5">
                    <span>{ev.dateIso} · {ev.timeLabel || 'All day'}</span>
                    {ev.recurrenceRule !== 'none' && <Repeat className="w-3 h-3" />}
                    {ev.reminderId && <Bell className="w-3 h-3" />}
                  </div>
                  <div className="text-sm font-semibold">{ev.title}</div>
                  {ev.notes && <div className="text-xs text-neutral-500">{ev.notes}</div>}
                </div>
                <button
                  type="button"
                  onClick={async () => setEvents(await productivityRepo.deleteEvent(ev.id))}
                  aria-label="Remove event"
                  className="p-2 text-neutral-500 hover:text-black dark:hover:text-white"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === 'reminders' && (
        <div className="space-y-4">
          <form onSubmit={handleAddReminder} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input type="text" value={remTitle} onChange={(e) => setRemTitle(e.target.value)} placeholder="Reminder title..." className={MonoInputClass} />
            <input type="datetime-local" value={remAt} onChange={(e) => setRemAt(e.target.value)} className={MonoInputClass} />
            <div className="flex gap-2">
              <select value={remRecur} onChange={(e) => setRemRecur(e.target.value as TaskRecurrence)} className={MonoInputClass}>
                <option value="none">Once</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </select>
              <button type="submit" className={MonoButtonPrimary}>Set</button>
            </div>
          </form>

          {reminders.length === 0 ? (
            <p className="text-center py-6 text-sm text-neutral-500">No scheduled reminders yet.</p>
          ) : (
            <div className="divide-y divide-black/10 dark:divide-white/10">
              {reminders.map((rem) => (
                <div key={rem.id} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold">{rem.title}</div>
                    <div className="text-xs font-mono text-neutral-500 flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      <span>{new Date(rem.triggerAt).toLocaleString()}</span>
                      <span className="capitalize">· {rem.status}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {rem.status === 'scheduled' && (
                      <button
                        type="button"
                        onClick={async () => setReminders(await productivityRepo.updateReminderStatus(rem.id, 'snoozed'))}
                        className="px-2 py-1 rounded-lg border border-black/15 dark:border-white/15 text-xs"
                      >
                        +10m
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => setReminders(await productivityRepo.deleteReminder(rem.id))}
                      aria-label="Delete reminder"
                      className="p-2 text-neutral-500 hover:text-black dark:hover:text-white"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
