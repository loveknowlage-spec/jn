import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  Clock,
  FolderKanban,
  PauseCircle,
  Search,
  User,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { PRIORITIES, TASK_STATUSES } from '../types/workspace';
import {
  CountdownText,
  EmptyState,
  PriorityLabel,
  ProgressBar,
  ProjectStatusLabel,
  TaskStatusLabel,
} from '../components/StatusIndicators';
import {
  addDaysToDateString,
  formatShortDate,
  getCountdown,
  getNextMondayString,
  toDateInputValue,
} from '../utils/time';

type DeadlineFilter = 'All' | 'Overdue' | 'Today' | 'ThisWeek' | 'Later';

export const PendingWorkView: React.FC = () => {
  const {
    data,
    toggleTaskComplete,
    rescheduleTask,
    openProjectWorkspace,
    getProjectProgress,
  } = useWorkspace();

  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilter>('All');
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [customDate, setCustomDate] = useState(toDateInputValue());

  const projectMap = useMemo(
    () => new Map(data.projects.map((p) => [p.id, p])),
    [data.projects]
  );

  const allPendingTasks = useMemo(
    () => data.tasks.filter((t) => t.status !== 'Completed'),
    [data.tasks]
  );

  const counts = useMemo(() => {
    const overdue = allPendingTasks.filter((t) => getCountdown(t.dueDate).isOverdue).length;
    const waiting = allPendingTasks.filter((t) => t.status === 'Waiting').length;
    const pendingStatus = allPendingTasks.filter((t) => t.status === 'Pending').length;
    const incompleteProjects = data.projects.filter((p) => {
      if (p.status === 'Completed' || p.status === 'Delivered' || p.status === 'Cancelled') {
        return false;
      }
      const hasOpenTasks = data.tasks.some(
        (t) => t.projectId === p.id && t.status !== 'Completed'
      );
      return p.status === 'Pending' || p.status === 'On Hold' || hasOpenTasks || getProjectProgress(p) < 100;
    });
    return {
      overdue,
      waiting,
      pendingStatus,
      incompleteProjects,
    };
  }, [allPendingTasks, data.projects, data.tasks, getProjectProgress]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allPendingTasks
      .filter((t) => {
        if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
        if (statusFilter !== 'All' && t.status !== statusFilter) return false;
        if (projectFilter !== 'All' && (t.projectId || '') !== projectFilter) return false;

        const cd = getCountdown(t.dueDate);
        if (deadlineFilter === 'Overdue' && !cd.isOverdue) return false;
        if (deadlineFilter === 'Today' && !cd.isDueToday) return false;
        if (
          deadlineFilter === 'ThisWeek' &&
          (cd.isOverdue || cd.daysRemaining > 7)
        ) {
          return false;
        }
        if (deadlineFilter === 'Later' && (cd.isOverdue || cd.daysRemaining <= 7)) {
          return false;
        }

        if (q) {
          const pName = t.projectId ? projectMap.get(t.projectId)?.title || '' : '';
          const hay = `${t.title} ${t.description} ${t.assignee || ''} ${t.waitingFor || ''} ${pName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => getCountdown(a.dueDate).msRemaining - getCountdown(b.dueDate).msRemaining);
  }, [
    allPendingTasks,
    priorityFilter,
    statusFilter,
    projectFilter,
    deadlineFilter,
    search,
    projectMap,
  ]);

  const handleQuickReschedule = (taskId: string, targetDate: string) => {
    rescheduleTask(taskId, targetDate);
    setRescheduleId(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-white tracking-tight">
          Pending Work
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          Consolidated queue of unfinished tasks, waiting dependencies, overdue items, and incomplete projects
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: 'Overdue Tasks',
            value: counts.overdue,
            alert: counts.overdue > 0,
            onClick: () => setDeadlineFilter(deadlineFilter === 'Overdue' ? 'All' : 'Overdue'),
          },
          {
            label: 'Waiting on Someone',
            value: counts.waiting,
            alert: false,
            onClick: () => setStatusFilter(statusFilter === 'Waiting' ? 'All' : 'Waiting'),
          },
          {
            label: 'Unfinished Tasks',
            value: allPendingTasks.length,
            alert: false,
            onClick: () => {
              setDeadlineFilter('All');
              setStatusFilter('All');
            },
          },
          {
            label: 'Incomplete Projects',
            value: counts.incompleteProjects.length,
            alert: false,
            onClick: () => {},
          },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            className="text-left rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-4 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
          >
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{item.label}</p>
            <p
              className={`text-2xl font-semibold font-mono tabular-nums mt-1.5 ${
                item.alert
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-zinc-950 dark:text-white'
              }`}
            >
              {item.value}
            </p>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter pending work..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={deadlineFilter}
            onChange={(e) => setDeadlineFilter(e.target.value as DeadlineFilter)}
            className="px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] text-zinc-800 dark:text-zinc-200 focus:outline-none"
          >
            <option value="All">All Deadlines</option>
            <option value="Overdue">Overdue Only</option>
            <option value="Today">Due Today</option>
            <option value="ThisWeek">Next 7 Days</option>
            <option value="Later">Later</option>
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] text-zinc-800 dark:text-zinc-200 focus:outline-none"
          >
            <option value="All">All Priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] text-zinc-800 dark:text-zinc-200 focus:outline-none"
          >
            <option value="All">All Open Statuses</option>
            {TASK_STATUSES.filter((s) => s !== 'Completed').map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] text-zinc-800 dark:text-zinc-200 focus:outline-none"
          >
            <option value="All">All Projects</option>
            {data.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Pending Tasks Queue with Reschedule */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
          Pending &amp; Overdue Tasks ({filteredTasks.length})
        </h2>

        {filteredTasks.length === 0 ? (
          <EmptyState
            icon={<Clock className="w-5 h-5" />}
            title="No pending tasks matching your filters"
            description="Everything in this queue is cleared or completed."
          />
        ) : (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] divide-y divide-zinc-100 dark:divide-zinc-900">
            {filteredTasks.map((task) => {
              const cd = getCountdown(task.dueDate);
              const project = task.projectId ? projectMap.get(task.projectId) : undefined;
              const isRescheduling = rescheduleId === task.id;
              return (
                <div key={task.id} className="p-4 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleTaskComplete(task.id)}
                        className="mt-0.5 w-4 h-4 rounded border border-zinc-300 dark:border-zinc-700 hover:border-zinc-950 dark:hover:border-white flex items-center justify-center shrink-0"
                        title="Complete task"
                      >
                        <Check className="w-3 h-3 opacity-0 hover:opacity-60" />
                      </button>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-medium text-zinc-950 dark:text-zinc-100">
                            {task.title}
                          </h3>
                          {cd.isOverdue && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                              <AlertCircle className="w-3 h-3" /> Delayed
                            </span>
                          )}
                          {task.status === 'Waiting' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                              <PauseCircle className="w-3 h-3" />
                              {task.waitingFor ? `Waiting: ${task.waitingFor}` : 'Waiting'}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-zinc-500">
                          <PriorityLabel priority={task.priority} />
                          <span aria-hidden="true">·</span>
                          <TaskStatusLabel status={task.status} />
                          {task.assignee && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-medium text-zinc-900 dark:text-zinc-100">
                                <User className="w-3 h-3 text-zinc-500" />
                                Working: {task.assignee}
                              </span>
                            </>
                          )}
                          {project && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => openProjectWorkspace(project.id)}
                                className="hover:text-zinc-950 dark:hover:text-white hover:underline"
                              >
                                {project.title}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pl-7 lg:pl-0 shrink-0">
                      <div className="text-left lg:text-right">
                        <CountdownText dateStr={task.dueDate} />
                        <p className="text-[11px] font-mono text-zinc-500">
                          {formatShortDate(task.dueDate)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (isRescheduling) {
                            setRescheduleId(null);
                          } else {
                            setRescheduleId(task.id);
                            setCustomDate(
                              cd.isOverdue ? toDateInputValue() : task.dueDate || toDateInputValue()
                            );
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <CalendarClock className="w-3.5 h-3.5" /> Reschedule
                      </button>
                    </div>
                  </div>

                  {/* Inline Reschedule Bar */}
                  {isRescheduling && (
                    <div className="ml-7 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black flex flex-wrap items-center gap-2">
                      <span className="text-xs text-zinc-500 mr-1">Move deadline to:</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleQuickReschedule(task.id, addDaysToDateString(toDateInputValue(), 1))
                        }
                        className="px-2.5 py-1 rounded-md text-xs border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] hover:border-zinc-400"
                      >
                        Tomorrow
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleQuickReschedule(task.id, addDaysToDateString(toDateInputValue(), 3))
                        }
                        className="px-2.5 py-1 rounded-md text-xs border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] hover:border-zinc-400"
                      >
                        +3 Days
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickReschedule(task.id, getNextMondayString())}
                        className="px-2.5 py-1 rounded-md text-xs border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] hover:border-zinc-400"
                      >
                        Next Monday
                      </button>
                      <div className="flex items-center gap-1.5 ml-auto">
                        <input
                          type="date"
                          value={customDate}
                          onChange={(e) => setCustomDate(e.target.value)}
                          className="px-2 py-1 text-xs font-mono rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b]"
                        />
                        <button
                          type="button"
                          onClick={() => handleQuickReschedule(task.id, customDate)}
                          className="px-3 py-1 rounded-md text-xs font-medium bg-zinc-950 text-white dark:bg-white dark:text-black"
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Projects with Incomplete Work */}
      <section className="space-y-3 pt-2">
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
          Projects with Incomplete Work ({counts.incompleteProjects.length})
        </h2>
        {counts.incompleteProjects.length === 0 ? (
          <EmptyState
            icon={<FolderKanban className="w-5 h-5" />}
            title="All active projects are complete"
            description="Projects that have unfinished tasks, pending status, or remaining progress will appear here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {counts.incompleteProjects.map((project) => {
              const openTaskCount = data.tasks.filter(
                (t) => t.projectId === project.id && t.status !== 'Completed'
              ).length;
              const progress = getProjectProgress(project);
              return (
                <div
                  key={project.id}
                  onClick={() => openProjectWorkspace(project.id)}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] hover:border-zinc-300 dark:hover:border-zinc-700 p-4 cursor-pointer transition-colors space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-zinc-950 dark:text-white truncate">
                        {project.title}
                      </h3>
                      <div className="flex items-center gap-2 mt-1 text-xs text-zinc-500">
                        <ProjectStatusLabel status={project.status} />
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {openTaskCount} pending tasks
                        </span>
                      </div>
                    </div>
                    <CountdownText dateStr={project.expectedDeliveryDate} compact />
                  </div>
                  <ProgressBar value={progress} showLabel />
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
