import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  Clock,
  Pencil,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  PRIORITIES,
  Priority,
  Task,
  TASK_STATUSES,
  TaskStatus,
} from '../types/workspace';
import {
  CountdownText,
  EmptyState,
  PriorityLabel,
  TaskStatusLabel,
} from '../components/StatusIndicators';
import {
  addDaysToDateString,
  formatMinutes,
  formatShortDate,
  getCountdown,
  toDateInputValue,
} from '../utils/time';

interface TaskFormState {
  id?: string;
  title: string;
  description: string;
  projectId: string;
  assignee: string;
  priority: Priority;
  dueDate: string;
  status: TaskStatus;
  estimatedMinutes: number;
  actualMinutes: number;
  waitingFor: string;
  notes: string;
}

const emptyTaskForm = (): TaskFormState => ({
  title: '',
  description: '',
  projectId: '',
  assignee: '',
  priority: 'Medium',
  dueDate: addDaysToDateString(toDateInputValue(), 2),
  status: 'Not Started',
  estimatedMinutes: 60,
  actualMinutes: 0,
  waitingFor: '',
  notes: '',
});

export const TasksView: React.FC<{
  autoOpenCreate?: boolean;
  onAutoOpenHandled?: () => void;
}> = ({ autoOpenCreate, onAutoOpenHandled }) => {
  const {
    data,
    addTask,
    updateTask,
    toggleTaskComplete,
    deleteTask,
    openProjectWorkspace,
  } = useWorkspace();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');
  const [projectFilter, setProjectFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(Boolean(autoOpenCreate));
  const [form, setForm] = useState<TaskFormState>(emptyTaskForm);

  React.useEffect(() => {
    if (autoOpenCreate) {
      setForm(emptyTaskForm());
      setModalOpen(true);
      onAutoOpenHandled?.();
    }
  }, [autoOpenCreate, onAutoOpenHandled]);

  const projectMap = useMemo(
    () => new Map(data.projects.map((p) => [p.id, p])),
    [data.projects]
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.tasks
      .filter((t) => {
        if (statusFilter !== 'All' && t.status !== statusFilter) return false;
        if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
        if (projectFilter === 'Standalone' && t.projectId) return false;
        if (
          projectFilter !== 'All' &&
          projectFilter !== 'Standalone' &&
          t.projectId !== projectFilter
        ) {
          return false;
        }
        if (q) {
          const projTitle = t.projectId ? projectMap.get(t.projectId)?.title || '' : '';
          const hay = `${t.title} ${t.description} ${t.notes} ${t.assignee || ''} ${t.waitingFor || ''} ${projTitle}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'Completed' && b.status !== 'Completed') return 1;
        if (a.status !== 'Completed' && b.status === 'Completed') return -1;
        return getCountdown(a.dueDate).msRemaining - getCountdown(b.dueDate).msRemaining;
      });
  }, [data.tasks, search, statusFilter, priorityFilter, projectFilter, projectMap]);

  const knownAssignees = useMemo(() => {
    const names = new Set<string>();
    data.tasks.forEach((t) => {
      if (t.assignee?.trim()) names.add(t.assignee.trim());
    });
    return Array.from(names).sort();
  }, [data.tasks]);

  const openEdit = (task: Task) => {
    setForm({
      id: task.id,
      title: task.title,
      description: task.description,
      projectId: task.projectId || '',
      assignee: task.assignee || '',
      priority: task.priority,
      dueDate: task.dueDate,
      status: task.status,
      estimatedMinutes: task.estimatedMinutes,
      actualMinutes: task.actualMinutes,
      waitingFor: task.waitingFor || '',
      notes: task.notes,
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      projectId: form.projectId || undefined,
      assignee: form.assignee.trim() || undefined,
      priority: form.priority,
      dueDate: form.dueDate,
      status: form.status,
      estimatedMinutes: Math.max(0, Number(form.estimatedMinutes) || 0),
      actualMinutes: Math.max(0, Number(form.actualMinutes) || 0),
      waitingFor: form.waitingFor.trim() || undefined,
      notes: form.notes.trim(),
    };
    if (form.id) {
      updateTask(form.id, payload);
    } else {
      addTask(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-zinc-950 dark:text-white tracking-tight">
            Tasks
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 font-mono tabular-nums">
            {data.tasks.filter((t) => t.status !== 'Completed').length} open ·{' '}
            {data.tasks.filter((t) => t.status === 'Completed').length} completed
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setForm(emptyTaskForm());
            setModalOpen(true);
          }}
          className="px-3.5 py-2 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" /> New Task
        </button>
      </div>

      {/* Status Segmented Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {['All', ...TASK_STATUSES].map((st) => {
          const count =
            st === 'All'
              ? data.tasks.length
              : data.tasks.filter((t) => t.status === st).length;
          const active = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap inline-flex items-center gap-2 ${
                active
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-black'
                  : 'border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
              }`}
            >
              <span>{st}</span>
              <span className="font-mono text-[11px] opacity-75 tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks, notes, or associated projects..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
          />
        </div>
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
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] text-zinc-800 dark:text-zinc-200 focus:outline-none"
        >
          <option value="All">All Projects</option>
          <option value="Standalone">Standalone Tasks</option>
          {data.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </div>

      {/* Tasks List */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="w-5 h-5" />}
          title={data.tasks.length === 0 ? 'No tasks yet' : 'No matching tasks'}
          description={
            data.tasks.length === 0
              ? 'Create standalone tasks or link them to projects with deadlines, time estimates, and countdown tracking.'
              : 'Adjust your filters or search term to see more tasks.'
          }
          actionLabel={data.tasks.length === 0 ? 'Create First Task' : undefined}
          onAction={
            data.tasks.length === 0
              ? () => {
                  setForm(emptyTaskForm());
                  setModalOpen(true);
                }
              : undefined
          }
        />
      ) : (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] divide-y divide-zinc-100 dark:divide-zinc-900">
          {filteredTasks.map((task) => {
            const done = task.status === 'Completed';
            const project = task.projectId ? projectMap.get(task.projectId) : undefined;
            return (
              <div
                key={task.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => toggleTaskComplete(task.id)}
                    className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                      done
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-zinc-300 dark:border-zinc-700 hover:border-zinc-950 dark:hover:border-white'
                    }`}
                    aria-label={done ? 'Mark incomplete' : 'Mark completed'}
                  >
                    {done && <Check className="w-3 h-3" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <h3
                        className={`text-sm font-medium ${
                          done
                            ? 'line-through text-zinc-400 dark:text-zinc-600'
                            : 'text-zinc-950 dark:text-zinc-100'
                        }`}
                      >
                        {task.title}
                      </h3>
                      {project && (
                        <button
                          type="button"
                          onClick={() => openProjectWorkspace(project.id)}
                          className="text-xs text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-100 hover:underline"
                        >
                          / {project.title}
                        </button>
                      )}
                    </div>
                    {task.description && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-1">
                        {task.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-zinc-500">
                      <PriorityLabel priority={task.priority} />
                      <span aria-hidden="true">·</span>
                      <TaskStatusLabel status={task.status} />
                      {task.assignee && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-medium text-zinc-900 dark:text-zinc-100">
                            <User className="w-3 h-3 text-zinc-500" />
                            <span>Working: {task.assignee}</span>
                          </span>
                        </>
                      )}
                      {task.waitingFor && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-600 dark:text-amber-400">
                            Waiting on {task.waitingFor}
                          </span>
                        </>
                      )}
                      {(task.estimatedMinutes > 0 || task.actualMinutes > 0) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Clock className="w-3 h-3" />
                            Est {formatMinutes(task.estimatedMinutes)}
                            {task.actualMinutes > 0
                              ? ` / Actual ${formatMinutes(task.actualMinutes)}`
                              : ''}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0 pl-7 lg:pl-0">
                  <div className="text-left lg:text-right">
                    <CountdownText dateStr={task.dueDate} completed={done} />
                    <p className="text-[11px] font-mono text-zinc-500 mt-0.5">
                      Due {formatShortDate(task.dueDate)}
                    </p>
                  </div>

                  <select
                    value={task.status}
                    onChange={(e) =>
                      updateTask(task.id, { status: e.target.value as TaskStatus })
                    }
                    className="px-2 py-1 text-xs rounded-md border border-zinc-200 dark:border-zinc-800 bg-transparent text-zinc-800 dark:text-zinc-200 focus:outline-none"
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s} value={s} className="bg-white dark:bg-zinc-950">
                        {s}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(task)}
                      className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900"
                      title="Edit task"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      className="p-1.5 rounded-md text-zinc-400 hover:text-red-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                      title="Delete task"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Task Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-xl rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
              <h2 className="text-base font-semibold text-zinc-950 dark:text-white">
                {form.id ? 'Edit Task' : 'New Task'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Task Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Finalize technical specification"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Who is Working on This Task
                </label>
                <input
                  type="text"
                  list="meridian-task-assignees"
                  value={form.assignee}
                  onChange={(e) => setForm({ ...form, assignee: e.target.value })}
                  placeholder="e.g. Alex, Sarah, Me (highlighted on Dashboard)"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
                />
                <datalist id="meridian-task-assignees">
                  {knownAssignees.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Associated Project (Optional)
                  </label>
                  <select
                    value={form.projectId}
                    onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
                  >
                    <option value="">Standalone Task</option>
                    {data.projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as TaskStatus })
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Priority
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value as Priority })
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {form.status === 'Waiting' && (
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Waiting For (Person / Dependency)
                  </label>
                  <input
                    type="text"
                    value={form.waitingFor}
                    onChange={(e) => setForm({ ...form, waitingFor: e.target.value })}
                    placeholder="e.g. Client approval on wireframes"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Estimated Time (minutes)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={15}
                    value={form.estimatedMinutes}
                    onChange={(e) =>
                      setForm({ ...form, estimatedMinutes: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Actual Time Spent (minutes)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={5}
                    value={form.actualMinutes}
                    onChange={(e) =>
                      setForm({ ...form, actualMinutes: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-black/40">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-900"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
              >
                {form.id ? 'Save Changes' : 'Create Task'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
