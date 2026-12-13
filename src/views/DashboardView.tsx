import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  CheckSquare,
  ExternalLink,
  Folder,
  FolderKanban,
  HardDrive,
  Pin,
  Plus,
  StickyNote,
  User,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  CountdownText,
  EmptyState,
  GoogleSignInButton,
  PriorityLabel,
  ProgressBar,
  ProjectStatusLabel,
} from '../components/StatusIndicators';
import {
  formatFullDate,
  formatRelativeTime,
  formatShortDate,
  getCountdown,
  getGreeting,
  toDateInputValue,
} from '../utils/time';

interface DashboardViewProps {
  onOpenNewProject: () => void;
  onOpenNewTask: () => void;
  onOpenFolderPicker: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onOpenNewProject,
  onOpenNewTask,
  onOpenFolderPicker,
}) => {
  const {
    data,
    user,
    isConnected,
    isConnecting,
    connectGoogleDrive,
    setActiveSection,
    openProjectWorkspace,
    toggleTaskComplete,
    updateTask,
    setIsQuickNoteOpen,
    getProjectProgress,
  } = useWorkspace();

  const [workerFilter, setWorkerFilter] = useState<string>('All');
  const [editingAssigneeId, setEditingAssigneeId] = useState<string | null>(null);
  const [assigneeDraft, setAssigneeDraft] = useState('');

  const todayStr = toDateInputValue();
  const displayName =
    data.settings.displayNameOverride.trim() ||
    user?.displayName?.split(' ')[0] ||
    'Commander';

  const stats = useMemo(() => {
    const activeProjects = data.projects.filter(
      (p) => p.status === 'In Progress' || p.status === 'Planning' || p.status === 'Pending'
    ).length;
    const upcomingProjects =
      data.projects.filter((p) => p.status === 'Upcoming').length +
      data.plans.filter((pl) => !pl.convertedProjectId).length;
    const pendingTasks = data.tasks.filter((t) => t.status !== 'Completed').length;
    const completedProjects = data.projects.filter(
      (p) => p.status === 'Completed' || p.status === 'Delivered'
    ).length;
    const overdueTasks = data.tasks.filter(
      (t) => t.status !== 'Completed' && getCountdown(t.dueDate).isOverdue
    ).length;

    return {
      activeProjects,
      upcomingProjects,
      pendingTasks,
      completedProjects,
      overdueTasks,
    };
  }, [data.projects, data.tasks, data.plans]);

  const weeklyChartData = useMemo(() => {
    const days: Array<{ label: string; dateKey: string; completed: number }> = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const dateKey = toDateInputValue(d);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const completed = data.tasks.filter(
        (t) => t.status === 'Completed' && t.completedAt?.slice(0, 10) === dateKey
      ).length;
      days.push({ label, dateKey, completed });
    }
    return days;
  }, [data.tasks]);

  const tasksCompletedThisWeek = useMemo(
    () => weeklyChartData.reduce((acc, d) => acc + d.completed, 0),
    [weeklyChartData]
  );

  const avgProjectCompletion = useMemo(() => {
    const active = data.projects.filter((p) => p.status !== 'Cancelled');
    if (active.length === 0) return 0;
    const total = active.reduce((sum, p) => sum + getProjectProgress(p), 0);
    return Math.round(total / active.length);
  }, [data.projects, getProjectProgress]);

  const activeWorkers = useMemo(() => {
    const names = new Set<string>();
    data.tasks.forEach((t) => {
      if (t.status !== 'Completed' && t.assignee?.trim()) {
        names.add(t.assignee.trim());
      }
    });
    return Array.from(names).sort();
  }, [data.tasks]);

  const focusTasks = useMemo(() => {
    const openTasks = data.tasks.filter((t) => t.status !== 'Completed');
    const filtered =
      workerFilter === 'All'
        ? openTasks
        : openTasks.filter((t) => (t.assignee || '').trim() === workerFilter);

    const scoreTask = (t: (typeof openTasks)[number]) => {
      const cd = getCountdown(t.dueDate);
      let score = 0;
      if (t.status === 'In Progress') score += 40;
      if (t.assignee?.trim()) score += 25;
      if (cd.isOverdue) score += 30;
      if (cd.isDueToday) score += 20;
      if (t.priority === 'Critical') score += 15;
      if (t.priority === 'High') score += 10;
      return score;
    };

    return [...filtered]
      .sort((a, b) => {
        const diff = scoreTask(b) - scoreTask(a);
        if (diff !== 0) return diff;
        return getCountdown(a.dueDate).msRemaining - getCountdown(b.dueDate).msRemaining;
      })
      .slice(0, 10);
  }, [data.tasks, workerFilter]);

  const upcomingDeadlines = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      type: 'Project' | 'Task';
      dueDate: string;
      priority: 'Low' | 'Medium' | 'High' | 'Critical';
      projectId?: string;
    }> = [];

    data.projects
      .filter(
        (p) =>
          p.status !== 'Completed' &&
          p.status !== 'Delivered' &&
          p.status !== 'Cancelled' &&
          p.expectedDeliveryDate
      )
      .forEach((p) =>
        items.push({
          id: p.id,
          title: p.title,
          type: 'Project',
          dueDate: p.expectedDeliveryDate,
          priority: p.priority,
          projectId: p.id,
        })
      );

    data.tasks
      .filter((t) => t.status !== 'Completed' && t.dueDate)
      .forEach((t) =>
        items.push({
          id: t.id,
          title: t.title,
          type: 'Task',
          dueDate: t.dueDate,
          priority: t.priority,
          projectId: t.projectId,
        })
      );

    return items
      .sort(
        (a, b) =>
          getCountdown(a.dueDate).msRemaining - getCountdown(b.dueDate).msRemaining
      )
      .slice(0, 6);
  }, [data.projects, data.tasks]);

  const pinnedNotes = useMemo(
    () => data.notes.filter((n) => n.pinned).slice(0, 4),
    [data.notes]
  );

  const sortedShortcuts = useMemo(
    () => [...data.shortcuts].sort((a, b) => a.order - b.order).slice(0, 6),
    [data.shortcuts]
  );

  const productivityMessage = useMemo(() => {
    if (stats.overdueTasks > 0) {
      return `You have ${stats.overdueTasks} overdue ${stats.overdueTasks === 1 ? 'task' : 'tasks'} and ${stats.activeProjects} active ${stats.activeProjects === 1 ? 'project' : 'projects'} requiring attention today.`;
    }
    if (focusTasks.length > 0) {
      return `${focusTasks.length} priority ${focusTasks.length === 1 ? 'item is' : 'items are'} queued for today. Clear your top focus items to maintain momentum.`;
    }
    if (stats.activeProjects > 0) {
      return `All deadlines are on schedule across ${stats.activeProjects} active ${stats.activeProjects === 1 ? 'project' : 'projects'}.`;
    }
    return 'Your workspace is clear and ready. Create a project, capture a plan, or link your Google Drive folders to begin.';
  }, [focusTasks.length, stats.activeProjects, stats.overdueTasks]);

  const projectMap = useMemo(
    () => new Map(data.projects.map((p) => [p.id, p])),
    [data.projects]
  );

  const isDark = data.settings.theme === 'dark';

  return (
    <div className="space-y-8">
      {/* Google Drive Connection Banner when not connected */}
      {!isConnected && (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-800 dark:text-zinc-200 shrink-0">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                Connect Google Drive as Your Primary Storage Backend
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-2xl leading-relaxed">
                Sign in with Google to automatically create <span className="font-mono text-zinc-700 dark:text-zinc-300">My Workspace/</span> in your Drive, sync projects, tasks, plans, and notes as structured JSON, and pin existing Drive folders for one-click access.
              </p>
            </div>
          </div>
          <GoogleSignInButton
            onClick={connectGoogleDrive}
            loading={isConnecting}
            label="Connect Google Drive"
          />
        </div>
      )}

      {/* Welcome & Quick Actions */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-zinc-200 dark:border-zinc-900">
        <div>
          <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
            {formatFullDate()}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950 dark:text-white mt-1.5 text-balance">
            {getGreeting()}, {displayName}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1.5 max-w-2xl leading-relaxed">
            {productivityMessage}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenNewProject}
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> New Project
          </button>
          <button
            type="button"
            onClick={onOpenNewTask}
            className="px-3.5 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <CheckSquare className="w-3.5 h-3.5" /> New Task
          </button>
          <button
            type="button"
            onClick={() => setIsQuickNoteOpen(true)}
            className="px-3.5 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <StickyNote className="w-3.5 h-3.5" /> Quick Note
          </button>
          <button
            type="button"
            onClick={onOpenFolderPicker}
            className="px-3.5 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Folder className="w-3.5 h-3.5" /> Add Drive Shortcut
          </button>
        </div>
      </section>

      {/* 5 Live Statistics Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {[
          {
            label: 'Active Projects',
            value: stats.activeProjects,
            sub: 'In progress & planning',
            onClick: () => setActiveSection('projects'),
            alert: false,
          },
          {
            label: 'Upcoming Projects',
            value: stats.upcomingProjects,
            sub: 'Scheduled & planned',
            onClick: () => setActiveSection('plans'),
            alert: false,
          },
          {
            label: 'Pending Tasks',
            value: stats.pendingTasks,
            sub: 'Open workload',
            onClick: () => setActiveSection('tasks'),
            alert: false,
          },
          {
            label: 'Completed Projects',
            value: stats.completedProjects,
            sub: 'Delivered & archived',
            onClick: () => setActiveSection('delivered'),
            alert: false,
          },
          {
            label: 'Overdue Tasks',
            value: stats.overdueTasks,
            sub: stats.overdueTasks > 0 ? 'Requires reschedule' : 'All on track',
            onClick: () => setActiveSection('pending'),
            alert: stats.overdueTasks > 0,
          },
        ].map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={card.onClick}
            className="text-left rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] hover:border-zinc-300 dark:hover:border-zinc-700 p-4 transition-colors group"
          >
            <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
              {card.label}
            </p>
            <p
              className={`text-3xl font-semibold font-mono tabular-nums mt-2 tracking-tight ${
                card.alert
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-zinc-950 dark:text-white'
              }`}
            >
              {card.value}
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-500 mt-1.5 flex items-center justify-between">
              <span className="truncate">{card.sub}</span>
              <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </p>
          </button>
        ))}
      </section>

      {/* Main Two-Column Grid: Today's Focus + Productivity Overview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Highlighted Tasks & Who Is Working */}
        <section className="xl:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-zinc-900">
            <div>
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                Today&apos;s Focus &amp; Active Tasks
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Highlighted active tasks showing who is working on each item
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('tasks')}
              className="text-xs text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-100 inline-flex items-center gap-1 whitespace-nowrap"
            >
              All tasks <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {activeWorkers.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pt-3 pb-1">
              {['All', ...activeWorkers].map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setWorkerFilter(name)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                    workerFilter === name
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-black'
                      : 'border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                  }`}
                >
                  {name === 'All' ? 'Everyone' : name}
                </button>
              ))}
            </div>
          )}

          {focusTasks.length === 0 ? (
            <div className="py-10 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                No active tasks queued right now
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 mb-4">
                Create a task and assign who is working on it to highlight it here.
              </p>
              <button
                type="button"
                onClick={onOpenNewTask}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                Create Task
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 mt-3">
              {focusTasks.map((task) => {
                const project = task.projectId ? projectMap.get(task.projectId) : undefined;
                const isWorkingNow = task.status === 'In Progress';
                const workerName = task.assignee?.trim();
                const workerInitials = workerName
                  ? workerName
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase() || '')
                      .join('')
                  : '';
                const isEditingWorker = editingAssigneeId === task.id;

                return (
                  <div
                    key={task.id}
                    className={`rounded-lg border px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors group ${
                      isWorkingNow
                        ? 'border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-[#121216]'
                        : 'border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-[#0c0c0f]'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleTaskComplete(task.id)}
                        className="mt-0.5 w-4 h-4 rounded border border-zinc-300 dark:border-zinc-700 hover:border-zinc-900 dark:hover:border-white flex items-center justify-center shrink-0 transition-colors"
                        title="Mark completed"
                        aria-label={`Complete ${task.title}`}
                      >
                        <Check className="w-3 h-3 opacity-0 group-hover:opacity-60 text-zinc-900 dark:text-white" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <p className="text-sm font-semibold text-zinc-950 dark:text-white truncate">
                            {task.title}
                          </p>
                          {isWorkingNow && (
                            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              · Active
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                          <PriorityLabel priority={task.priority} />
                          {project && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => openProjectWorkspace(project.id)}
                                className="hover:text-zinc-900 dark:hover:text-zinc-100 hover:underline truncate max-w-[160px]"
                              >
                                {project.title}
                              </button>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{task.status}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 pl-7 sm:pl-0 shrink-0">
                      {/* Highlighted Worker / Assignee */}
                      {isEditingWorker ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            updateTask(task.id, {
                              assignee: assigneeDraft.trim() || undefined,
                            });
                            setEditingAssigneeId(null);
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={assigneeDraft}
                            onChange={(e) => setAssigneeDraft(e.target.value)}
                            onBlur={() => {
                              updateTask(task.id, {
                                assignee: assigneeDraft.trim() || undefined,
                              });
                              setEditingAssigneeId(null);
                            }}
                            placeholder="Name..."
                            className="w-28 px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-black text-zinc-950 dark:text-white focus:outline-none"
                          />
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAssigneeId(task.id);
                            setAssigneeDraft(task.assignee || '');
                          }}
                          title="Click to change who is working on this task"
                          className="inline-flex items-center gap-2 text-left hover:opacity-80 transition-opacity"
                        >
                          {workerName ? (
                            <>
                              <span className="w-6 h-6 rounded-full bg-zinc-900 text-white dark:bg-zinc-100 dark:text-black text-[10px] font-semibold flex items-center justify-center shrink-0">
                                {workerInitials}
                              </span>
                              <div className="leading-tight">
                                <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                                  Working
                                </p>
                                <p className="text-xs font-semibold text-zinc-950 dark:text-white max-w-[110px] truncate">
                                  {workerName}
                                </p>
                              </div>
                            </>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200">
                              <User className="w-3.5 h-3.5" />
                              <span>Assign</span>
                            </span>
                          )}
                        </button>
                      )}

                      <div className="shrink-0 text-right">
                        <CountdownText dateStr={task.dueDate} compact />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Productivity Overview & Chart */}
        {data.settings.showChartsOnDashboard && (
          <section className="xl:col-span-5 rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-zinc-100 dark:border-zinc-900">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                    Productivity Overview
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Last 7 days task completion velocity
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                  {tasksCompletedThisWeek} done this week
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 py-4 border-b border-zinc-100 dark:border-zinc-900">
                <div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Tasks Remaining
                  </p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-zinc-950 dark:text-white mt-0.5">
                    {stats.pendingTasks}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Avg. Project Progress
                  </p>
                  <div className="mt-2">
                    <ProgressBar value={avgProjectCompletion} showLabel />
                  </div>
                </div>
              </div>
            </div>

            <div className="h-44 mt-4 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChartData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: isDark ? '#71717a' : '#71717a', fontSize: 11 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: isDark ? '#71717a' : '#71717a', fontSize: 11 }}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)' }}
                    contentStyle={{
                      backgroundColor: isDark ? '#09090b' : '#ffffff',
                      border: `1px solid ${isDark ? '#27272a' : '#e4e4e7'}`,
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: isDark ? '#f4f4f5' : '#09090b',
                    }}
                  />
                  <Bar
                    dataKey="completed"
                    name="Completed tasks"
                    fill={isDark ? '#f4f4f5' : '#18181b'}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}
      </div>

      {/* Active Projects + Upcoming Deadlines */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Active Projects Overview */}
        <section className="xl:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-100 dark:border-zinc-900">
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
              Active Projects
            </h2>
            <button
              type="button"
              onClick={() => setActiveSection('projects')}
              className="text-xs text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-100 inline-flex items-center gap-1"
            >
              View all <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {data.projects.filter(
            (p) => p.status !== 'Completed' && p.status !== 'Delivered' && p.status !== 'Cancelled'
          ).length === 0 ? (
            <div className="pt-4">
              <EmptyState
                icon={<FolderKanban className="w-5 h-5" />}
                title="No active projects yet"
                description="Create your first project to track milestones, associated tasks, deadlines, and linked Google Drive folders."
                actionLabel="Create First Project"
                onAction={onOpenNewProject}
              />
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-900 mt-1">
              {data.projects
                .filter(
                  (p) =>
                    p.status !== 'Completed' &&
                    p.status !== 'Delivered' &&
                    p.status !== 'Cancelled'
                )
                .slice(0, 5)
                .map((project) => {
                  const progress = getProjectProgress(project);
                  const taskCount = data.tasks.filter((t) => t.projectId === project.id).length;
                  return (
                    <div
                      key={project.id}
                      onClick={() => openProjectWorkspace(project.id)}
                      className="py-3.5 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900/40 -mx-5 px-5 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-medium text-zinc-950 dark:text-zinc-100 truncate">
                            {project.title}
                          </h3>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                            <ProjectStatusLabel status={project.status} />
                            <span aria-hidden="true">·</span>
                            <span>{project.category || 'General'}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{taskCount} tasks</span>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <CountdownText dateStr={project.expectedDeliveryDate} compact />
                          <p className="text-[11px] font-mono text-zinc-500 mt-0.5">
                            {formatShortDate(project.expectedDeliveryDate)}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2.5">
                        <ProgressBar value={progress} showLabel />
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </section>

        {/* Upcoming Deadlines */}
        <section className="xl:col-span-5 rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-100 dark:border-zinc-900">
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
              Upcoming Deadlines
            </h2>
            <button
              type="button"
              onClick={() => setActiveSection('calendar')}
              className="text-xs text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-100 inline-flex items-center gap-1"
            >
              Calendar <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No upcoming deadlines scheduled.
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-900 mt-1">
              {upcomingDeadlines.map((item) => (
                <div
                  key={`${item.type}-${item.id}`}
                  onClick={() =>
                    item.type === 'Project' && item.projectId
                      ? openProjectWorkspace(item.projectId)
                      : setActiveSection('tasks')
                  }
                  className="py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900/40 -mx-5 px-5 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 flex items-center gap-2">
                      <span>{item.type}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatShortDate(item.dueDate)}
                      </span>
                    </p>
                  </div>
                  <CountdownText dateStr={item.dueDate} compact />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Row: My Drive Shortcuts + Pinned Notes + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* My Drive Shortcuts Quick Access */}
        {data.settings.showShortcutsOnDashboard && (
          <section className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-100 dark:border-zinc-900">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                My Drive Shortcuts
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('shortcuts')}
                className="text-xs text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-100"
              >
                Manage
              </button>
            </div>
            {sortedShortcuts.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-3">
                  Pin important Google Drive folders for instant one-click access.
                </p>
                <button
                  type="button"
                  onClick={onOpenFolderPicker}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  Add Drive Folder
                </button>
              </div>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-900 mt-1">
                {sortedShortcuts.map((sc) => (
                  <a
                    key={sc.id}
                    href={sc.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 flex items-center justify-between gap-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-900/40 -mx-5 px-5 transition-colors group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Folder className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
                      <span className="text-sm text-zinc-900 dark:text-zinc-100 truncate">
                        {sc.name}
                      </span>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Pinned Notes */}
        {data.settings.showPinnedNotesOnDashboard && (
          <section className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-100 dark:border-zinc-900">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                Pinned Notes
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('notes')}
                className="text-xs text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-100"
              >
                All notes
              </button>
            </div>
            {pinnedNotes.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-3">
                  Pin key notes or checklists to keep them visible here.
                </p>
                <button
                  type="button"
                  onClick={() => setIsQuickNoteOpen(true)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  Capture Quick Note
                </button>
              </div>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-900 mt-1">
                {pinnedNotes.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => setActiveSection('notes')}
                    className="w-full text-left py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900/40 -mx-5 px-5 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {note.title}
                      </span>
                      <Pin className="w-3 h-3 text-zinc-400 shrink-0" />
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 mt-1 leading-relaxed">
                      {note.content ||
                        (note.checklist.length > 0
                          ? `${note.checklist.filter((c) => c.done).length}/${note.checklist.length} checklist items completed`
                          : 'Empty note')}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Recent Activities */}
        <section className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-100 dark:border-zinc-900">
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
              Recent Activity
            </h2>
            <CalendarClock className="w-3.5 h-3.5 text-zinc-400" />
          </div>
          {data.activities.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
              Actions across projects, tasks, plans, and notes will be recorded here.
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-900 mt-1">
              {data.activities.slice(0, 6).map((act) => (
                <div key={act.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-zinc-800 dark:text-zinc-200 leading-snug">
                      <span className="font-medium">{act.action}</span>
                      {act.entityTitle ? ` · ${act.entityTitle}` : ''}
                    </p>
                    {act.detail && (
                      <p className="text-[11px] text-zinc-500 mt-0.5 truncate">{act.detail}</p>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-zinc-400 shrink-0">
                    {formatRelativeTime(act.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Hidden reference so todayStr stays utilized for any date checks */}
      <span className="sr-only">{todayStr}</span>
    </div>
  );
};
