import React, { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { MonoButtonPrimary, MonoInputClass, MonoSurface } from '../../components/ToolShell';
import { HabitWithLogs, productivityRepo } from './productivityRepo';

const HABIT_CATEGORIES = ['General', 'Health', 'Study', 'Work', 'Mindfulness'];

export const HabitTrackerPanel: React.FC = () => {
  const [habits, setHabits] = useState<HabitWithLogs[]>([]);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('General');
  const [targetPerWeek, setTargetPerWeek] = useState(5);

  useEffect(() => {
    void productivityRepo.listHabits().then(setHabits);
  }, []);

  const last7Days = useMemo(() => {
    const out: Array<{ iso: string; label: string }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      out.push({
        iso: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString('en-US', { weekday: 'narrow' }),
      });
    }
    return out;
  }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const next = await productivityRepo.createHabit(name.trim(), category, targetPerWeek);
    setHabits(next);
    setName('');
  };

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <form onSubmit={add} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New daily habit (e.g. Read 20 pages)"
          className={`${MonoInputClass} sm:col-span-2`}
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={MonoInputClass}>
          {HABIT_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            value={targetPerWeek}
            onChange={(e) => setTargetPerWeek(Number(e.target.value))}
            aria-label="Weekly goal"
            className={MonoInputClass}
          >
            {[3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>{n}x/wk</option>
            ))}
          </select>
          <button type="submit" className={MonoButtonPrimary}>Add</button>
        </div>
      </form>

      {habits.length === 0 ? (
        <p className="text-center py-6 text-sm text-neutral-500">
          Add your first habit to start tracking daily streaks and weekly goals.
        </p>
      ) : (
        <div className="space-y-4">
          {habits.map((habit) => {
            const set = new Set(habit.completedDates);
            let streak = 0;
            for (let i = 0; i < 365; i++) {
              const d = new Date();
              d.setDate(d.getDate() - i);
              if (set.has(d.toISOString().slice(0, 10))) streak++;
              else break;
            }
            const weeklyCount = last7Days.filter((d) => set.has(d.iso)).length;
            const weeklyPct = Math.min(100, Math.round((weeklyCount / Math.max(1, habit.targetPerWeek)) * 100));

            return (
              <div key={habit.id} className="p-4 rounded-xl border border-black/10 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold truncate">{habit.name}</span>
                      <span className="px-2 py-0.5 rounded-full bg-black/8 dark:bg-white/10 text-[10px]">
                        {habit.category}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-neutral-500 mt-0.5">
                      {streak} day streak · {weeklyCount}/{habit.targetPerWeek} this week ({weeklyPct}%)
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => setHabits(await productivityRepo.deleteHabit(habit.id))}
                    aria-label="Delete habit"
                    className="p-1.5 text-neutral-500 hover:text-black dark:hover:text-white"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                  <div className="h-full bg-black dark:bg-white transition-all" style={{ width: `${weeklyPct}%` }} />
                </div>

                <div className="grid grid-cols-7 gap-2">
                  {last7Days.map((day) => {
                    const checked = set.has(day.iso);
                    return (
                      <button
                        key={day.iso}
                        type="button"
                        onClick={async () => setHabits(await productivityRepo.toggleHabitDate(habit.id, day.iso))}
                        className={`min-h-[42px] rounded-xl text-xs font-mono flex flex-col items-center justify-center transition-colors ${
                          checked
                            ? 'bg-black text-white dark:bg-white dark:text-black font-semibold'
                            : 'border border-black/12 dark:border-white/12 text-neutral-500'
                        }`}
                      >
                        <span>{day.label}</span>
                        <span className="text-[10px] opacity-70">{day.iso.slice(8)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
