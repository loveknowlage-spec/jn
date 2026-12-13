import React, { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatShortDate, toDateInputValue } from '../utils/time';
import { PriorityLabel } from '../components/StatusIndicators';

interface CalendarEvent {
  id: string;
  title: string;
  dateStr: string;
  kind: 'project-due' | 'project-start' | 'task' | 'plan' | 'reminder';
  completed?: boolean;
  entityId: string;
  priority?: 'Low' | 'Medium' | 'High' | 'Critical';
}

export const CalendarView: React.FC = () => {
  const {
    data,
    openProjectWorkspace,
    toggleTaskComplete,
    addTask,
    addCustomReminder,
  } = useWorkspace();

  const [monthDate, setMonthDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<string>(toDateInputValue());
  const [quickTitle, setQuickTitle] = useState('');
  const [quickKind, setQuickKind] = useState<'task' | 'reminder'>('task');

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    const addEvent = (ev: CalendarEvent) => {
      if (!ev.dateStr) return;
      const key = ev.dateStr.slice(0, 10);
      const list = map.get(key) || [];
      list.push(ev);
      map.set(key, list);
    };

    data.projects.forEach((p) => {
      if (p.expectedDeliveryDate) {
        addEvent({
          id: `pdue-${p.id}`,
          title: p.title,
          dateStr: p.expectedDeliveryDate,
          kind: 'project-due',
          completed: p.status === 'Completed' || p.status === 'Delivered',
          entityId: p.id,
          priority: p.priority,
        });
      }
      if (p.startDate && p.startDate !== p.expectedDeliveryDate) {
        addEvent({
          id: `pstart-${p.id}`,
          title: `Start: ${p.title}`,
          dateStr: p.startDate,
          kind: 'project-start',
          entityId: p.id,
        });
      }
    });

    data.tasks.forEach((t) => {
      if (t.dueDate) {
        addEvent({
          id: `task-${t.id}`,
          title: t.title,
          dateStr: t.dueDate,
          kind: 'task',
          completed: t.status === 'Completed',
          entityId: t.id,
          priority: t.priority,
        });
      }
    });

    data.plans
      .filter((pl) => !pl.convertedProjectId && pl.expectedStartDate)
      .forEach((pl) => {
        addEvent({
          id: `plan-${pl.id}`,
          title: `Plan: ${pl.title}`,
          dateStr: pl.expectedStartDate,
          kind: 'plan',
          entityId: pl.id,
          priority: pl.priority,
        });
      });

    data.reminders
      .filter((r) => !r.dismissed)
      .forEach((r) => {
        addEvent({
          id: `rem-${r.id}`,
          title: r.title,
          dateStr: r.dueAt,
          kind: 'reminder',
          entityId: r.id,
        });
      });

    return map;
  }, [data.projects, data.tasks, data.plans, data.reminders]);

  const cells = useMemo(() => {
    const y = monthDate.getFullYear();
    const m = monthDate.getMonth();
    const firstDow = new Date(y, m, 1).getDay();
    const days = new Date(y, m + 1, 0).getDate();
    const out: Array<{ dateStr: string | null; day: number | null }> = [];
    for (let i = 0; i < firstDow; i++) out.push({ dateStr: null, day: null });
    for (let d = 1; d <= days; d++) {
      out.push({ dateStr: toDateInputValue(new Date(y, m, d)), day: d });
    }
    return out;
  }, [monthDate]);

  const selectedEvents = eventsByDate.get(selectedDate) || [];
  const todayStr = toDateInputValue();

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    if (quickKind === 'task') {
      addTask({
        title: quickTitle.trim(),
        description: '',
        priority: 'Medium',
        dueDate: selectedDate,
        status: 'Not Started',
        estimatedMinutes: 30,
        actualMinutes: 0,
        notes: '',
      });
    } else {
      addCustomReminder({
        title: quickTitle.trim(),
        dueAt: `${selectedDate}T09:00:00`,
      });
    }
    setQuickTitle('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-white tracking-tight">
          Calendar
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          Unified timeline of project deadlines, tasks, upcoming plans, and custom reminders
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Monthly Grid */}
        <div className="xl:col-span-8 rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
              {monthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setMonthDate(new Date(monthDate.getFullYear(), monthDate.getMonth() - 1, 1))
                }
                className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDate(toDateInputValue(now));
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() =>
                  setMonthDate(new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 1))
                }
                className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2 text-center">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-zinc-100 dark:divide-zinc-900">
            {cells.map((cell, idx) => {
              const items = cell.dateStr ? eventsByDate.get(cell.dateStr) || [] : [];
              const isToday = cell.dateStr === todayStr;
              const isSelected = cell.dateStr === selectedDate;

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!cell.dateStr}
                  onClick={() => cell.dateStr && setSelectedDate(cell.dateStr)}
                  className={`min-h-[96px] p-2 text-left align-top transition-colors flex flex-col ${
                    !cell.dateStr
                      ? 'bg-zinc-50/50 dark:bg-black/60 cursor-default'
                      : isSelected
                        ? 'bg-zinc-100 dark:bg-zinc-900/90'
                        : 'bg-white dark:bg-[#09090b] hover:bg-zinc-50 dark:hover:bg-zinc-900/40'
                  }`}
                >
                  {cell.day !== null && (
                    <>
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-mono tabular-nums ${
                          isToday
                            ? 'bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold'
                            : 'text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {cell.day}
                      </span>
                      <div className="mt-1.5 space-y-1 w-full">
                        {items.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className={`text-[10px] px-1.5 py-0.5 rounded truncate ${
                              ev.kind === 'project-due'
                                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-black font-medium'
                                : ev.kind === 'reminder'
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : ev.completed
                                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 line-through'
                                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200'
                            }`}
                          >
                            {ev.title}
                          </div>
                        ))}
                        {items.length > 2 && (
                          <p className="text-[10px] font-mono text-zinc-400 pl-1">
                            +{items.length - 2} more
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Agenda & Quick Add */}
        <aside className="xl:col-span-4 rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5 space-y-5">
          <div className="pb-4 border-b border-zinc-100 dark:border-zinc-900">
            <p className="text-[11px] font-mono text-zinc-500">Selected Date</p>
            <h2 className="text-base font-semibold text-zinc-950 dark:text-white mt-0.5">
              {formatShortDate(selectedDate)}
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5 font-mono tabular-nums">
              {selectedEvents.length} scheduled {selectedEvents.length === 1 ? 'item' : 'items'}
            </p>
          </div>

          {selectedEvents.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">
              No deadlines or reminders on this date.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-900">
              {selectedEvents.map((ev) => (
                <div key={ev.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {ev.kind === 'task' ? (
                      <button
                        type="button"
                        onClick={() => toggleTaskComplete(ev.entityId)}
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          ev.completed
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-zinc-300 dark:border-zinc-700'
                        }`}
                      >
                        {ev.completed && <Check className="w-3 h-3" />}
                      </button>
                    ) : ev.kind === 'reminder' ? (
                      <Bell className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                    ) : null}

                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (ev.kind === 'project-due' || ev.kind === 'project-start') {
                            openProjectWorkspace(ev.entityId);
                          }
                        }}
                        className={`text-sm font-medium text-left block truncate ${
                          ev.completed
                            ? 'line-through text-zinc-400'
                            : 'text-zinc-900 dark:text-zinc-100'
                        } ${
                          ev.kind === 'project-due' || ev.kind === 'project-start'
                            ? 'hover:underline'
                            : 'cursor-default'
                        }`}
                      >
                        {ev.title}
                      </button>
                      <div className="flex items-center gap-2 text-[11px] text-zinc-500 mt-0.5">
                        <span className="capitalize">
                          {ev.kind === 'project-due'
                            ? 'Project Deadline'
                            : ev.kind === 'project-start'
                              ? 'Project Start'
                              : ev.kind}
                        </span>
                        {ev.priority && (
                          <>
                            <span aria-hidden="true">·</span>
                            <PriorityLabel priority={ev.priority} />
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quick Add for Selected Day */}
          <form
            onSubmit={handleQuickCreate}
            className="pt-4 border-t border-zinc-100 dark:border-zinc-900 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Schedule on {formatShortDate(selectedDate)}
              </span>
              <div className="inline-flex rounded-md border border-zinc-200 dark:border-zinc-800 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setQuickKind('task')}
                  className={`px-2 py-0.5 rounded ${
                    quickKind === 'task'
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-black'
                      : 'text-zinc-500'
                  }`}
                >
                  Task
                </button>
                <button
                  type="button"
                  onClick={() => setQuickKind('reminder')}
                  className={`px-2 py-0.5 rounded ${
                    quickKind === 'reminder'
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-black'
                      : 'text-zinc-500'
                  }`}
                >
                  Reminder
                </button>
              </div>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder={
                  quickKind === 'task' ? 'New task title...' : 'New reminder title...'
                }
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-950 text-white dark:bg-white dark:text-black inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </form>
        </aside>
      </div>
    </div>
  );
};
