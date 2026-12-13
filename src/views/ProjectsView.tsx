import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Columns3,
  ExternalLink,
  Folder,
  FolderKanban,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  PRIORITIES,
  Priority,
  Project,
  PROJECT_STATUSES,
  ProjectStatus,
} from '../types/workspace';
import {
  CountdownText,
  EmptyState,
  PriorityLabel,
  ProgressBar,
  ProjectStatusLabel,
} from '../components/StatusIndicators';
import { DriveFolderPickerModal } from '../components/DriveFolderPickerModal';
import { addDaysToDateString, formatShortDate, toDateInputValue } from '../utils/time';

type ViewMode = 'grid' | 'list' | 'kanban' | 'calendar';

interface ProjectFormState {
  id?: string;
  title: string;
  description: string;
  category: string;
  startDate: string;
  expectedDeliveryDate: string;
  priority: Priority;
  status: ProjectStatus;
  progress: number;
  autoProgress: boolean;
  driveFolderId?: string;
  driveFolderName?: string;
  driveFolderUrl?: string;
  notes: string;
}

const emptyForm = (): ProjectFormState => ({
  title: '',
  description: '',
  category: 'Product',
  startDate: toDateInputValue(),
  expectedDeliveryDate: addDaysToDateString(toDateInputValue(), 14),
  priority: 'Medium',
  status: 'In Progress',
  progress: 0,
  autoProgress: true,
  notes: '',
});

export const ProjectsView: React.FC<{
  autoOpenCreate?: boolean;
  onAutoOpenHandled?: () => void;
}> = ({ autoOpenCreate, onAutoOpenHandled }) => {
  const {
    data,
    addProject,
    updateProject,
    changeProjectStatus,
    deleteProject,
    openProjectWorkspace,
    getProjectProgress,
  } = useWorkspace();

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const [modalOpen, setModalOpen] = useState(Boolean(autoOpenCreate));
  const [form, setForm] = useState<ProjectFormState>(emptyForm);
  const [folderPickerOpen, setFolderPickerOpen] = useState(false);

  const [dragProjectId, setDragProjectId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<ProjectStatus | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  React.useEffect(() => {
    if (autoOpenCreate) {
      setForm(emptyForm());
      setModalOpen(true);
      onAutoOpenHandled?.();
    }
  }, [autoOpenCreate, onAutoOpenHandled]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    data.projects.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ['All', ...Array.from(set).sort()];
  }, [data.projects]);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.projects.filter((p) => {
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && p.priority !== priorityFilter) return false;
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (q) {
        const hay = `${p.title} ${p.description} ${p.category} ${p.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.projects, search, statusFilter, priorityFilter, categoryFilter]);

  const openCreateModal = () => {
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEditModal = (project: Project, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setForm({
      id: project.id,
      title: project.title,
      description: project.description,
      category: project.category,
      startDate: project.startDate,
      expectedDeliveryDate: project.expectedDeliveryDate,
      priority: project.priority,
      status: project.status,
      progress: project.progress,
      autoProgress: project.autoProgress,
      driveFolderId: project.driveFolderId,
      driveFolderName: project.driveFolderName,
      driveFolderUrl: project.driveFolderUrl,
      notes: project.notes,
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;

    if (form.id) {
      updateProject(
        form.id,
        {
          title: form.title.trim(),
          description: form.description.trim(),
          category: form.category.trim() || 'General',
          startDate: form.startDate,
          expectedDeliveryDate: form.expectedDeliveryDate,
          priority: form.priority,
          status: form.status,
          progress: form.progress,
          autoProgress: form.autoProgress,
          driveFolderId: form.driveFolderId,
          driveFolderName: form.driveFolderName,
          driveFolderUrl: form.driveFolderUrl,
          notes: form.notes,
        },
        'Updated project details'
      );
    } else {
      addProject({
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category.trim() || 'General',
        startDate: form.startDate,
        expectedDeliveryDate: form.expectedDeliveryDate,
        priority: form.priority,
        status: form.status,
        progress: form.progress,
        autoProgress: form.autoProgress,
        driveFolderId: form.driveFolderId,
        driveFolderName: form.driveFolderName,
        driveFolderUrl: form.driveFolderUrl,
        notes: form.notes,
      });
    }
    setModalOpen(false);
  };

  // Calendar Grid Helpers
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ dateStr: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = toDateInputValue(new Date(year, month, d));
      cells.push({ dateStr, dayNum: d });
    }
    return cells;
  }, [calendarMonth]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-zinc-950 dark:text-white tracking-tight">
            Projects
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            {data.projects.length} total projects · Manage timelines, tasks, status, and Google Drive folders
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* View Mode Segmented Switcher */}
          <div className="inline-flex items-center p-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-[#09090b]">
            {(
              [
                { id: 'grid', label: 'Grid', Icon: LayoutGrid },
                { id: 'list', label: 'List', Icon: List },
                { id: 'kanban', label: 'Kanban', Icon: Columns3 },
                { id: 'calendar', label: 'Calendar', Icon: CalendarIcon },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode(id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  viewMode === id
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> New Project
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects by title, description, category..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] text-zinc-800 dark:text-zinc-200 focus:outline-none"
          >
            <option value="All">All Statuses</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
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
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] text-zinc-800 dark:text-zinc-200 focus:outline-none"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? 'All Categories' : c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Empty State */}
      {filteredProjects.length === 0 && viewMode !== 'kanban' && viewMode !== 'calendar' ? (
        <EmptyState
          icon={<FolderKanban className="w-5 h-5" />}
          title={data.projects.length === 0 ? 'No projects created yet' : 'No matching projects'}
          description={
            data.projects.length === 0
              ? 'Start organizing your work by creating a project with deadlines, tasks, notes, and a Google Drive folder.'
              : 'Try adjusting your search query or status filters.'
          }
          actionLabel={data.projects.length === 0 ? 'Create First Project' : undefined}
          onAction={data.projects.length === 0 ? openCreateModal : undefined}
        />
      ) : null}

      {/* VIEW 1: GRID VIEW */}
      {viewMode === 'grid' && filteredProjects.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredProjects.map((project) => {
            const progress = getProjectProgress(project);
            const linkedTasks = data.tasks.filter((t) => t.projectId === project.id);
            const doneTasks = linkedTasks.filter((t) => t.status === 'Completed').length;
            return (
              <article
                key={project.id}
                onClick={() => openProjectWorkspace(project.id)}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] hover:border-zinc-300 dark:hover:border-zinc-700 p-5 flex flex-col justify-between cursor-pointer transition-colors group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {project.category || 'General'}
                      </p>
                      <h3 className="text-base font-semibold text-zinc-950 dark:text-white mt-0.5 truncate group-hover:underline">
                        {project.title}
                      </h3>
                    </div>
                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={(e) => openEditModal(project, e)}
                        className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900"
                        title="Edit project"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteProject(project.id)}
                        className="p-1.5 rounded-md text-zinc-400 hover:text-red-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                        title="Delete project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {project.description && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 line-clamp-2 leading-relaxed">
                      {project.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-4">
                    <ProjectStatusLabel status={project.status} />
                    <span className="text-zinc-300 dark:text-zinc-700">·</span>
                    <PriorityLabel priority={project.priority} />
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-900 space-y-3">
                  <ProgressBar value={progress} showLabel />
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                      {doneTasks}/{linkedTasks.length} tasks
                    </span>
                    <CountdownText
                      dateStr={project.expectedDeliveryDate}
                      completed={project.status === 'Completed' || project.status === 'Delivered'}
                      compact
                    />
                  </div>
                  {project.driveFolderUrl && (
                    <a
                      href={project.driveFolderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-100 truncate max-w-full"
                    >
                      <Folder className="w-3 h-3 shrink-0" />
                      <span className="truncate">{project.driveFolderName || 'Drive Folder'}</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* VIEW 2: LIST VIEW */}
      {viewMode === 'list' && filteredProjects.length > 0 && (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                <th className="py-3 px-4">Project</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4 w-40">Progress</th>
                <th className="py-3 px-4">Delivery</th>
                <th className="py-3 px-4">Countdown</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900 text-xs">
              {filteredProjects.map((project) => {
                const progress = getProjectProgress(project);
                return (
                  <tr
                    key={project.id}
                    onClick={() => openProjectWorkspace(project.id)}
                    className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4">
                      <p className="text-sm font-medium text-zinc-950 dark:text-zinc-100">
                        {project.title}
                      </p>
                      <p className="text-[11px] text-zinc-500">{project.category}</p>
                    </td>
                    <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={project.status}
                        onChange={(e) =>
                          changeProjectStatus(project.id, e.target.value as ProjectStatus)
                        }
                        className="bg-transparent text-xs font-medium text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 rounded-md px-2 py-1 focus:outline-none"
                      >
                        {PROJECT_STATUSES.map((s) => (
                          <option key={s} value={s} className="bg-white dark:bg-zinc-950">
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <PriorityLabel priority={project.priority} />
                    </td>
                    <td className="py-3 px-4">
                      <ProgressBar value={progress} showLabel />
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-zinc-600 dark:text-zinc-400">
                      {formatShortDate(project.expectedDeliveryDate)}
                    </td>
                    <td className="py-3 px-4">
                      <CountdownText
                        dateStr={project.expectedDeliveryDate}
                        completed={project.status === 'Completed' || project.status === 'Delivered'}
                        compact
                      />
                    </td>
                    <td
                      className="py-3 px-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1">
                        {project.driveFolderUrl && (
                          <a
                            href={project.driveFolderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                            title="Open Drive folder"
                          >
                            <Folder className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={(e) => openEditModal(project, e)}
                          className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteProject(project.id)}
                          className="p-1.5 rounded-md text-zinc-400 hover:text-red-500"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* VIEW 3: KANBAN VIEW (Drag & Drop) */}
      {viewMode === 'kanban' && (
        <div className="flex gap-4 overflow-x-auto pb-4 -mx-1 px-1">
          {PROJECT_STATUSES.map((status) => {
            const colProjects = filteredProjects.filter((p) => p.status === status);
            const isOver = dragOverStatus === status;
            return (
              <div
                key={status}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverStatus(status);
                }}
                onDragLeave={() => setDragOverStatus(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData('text/plain') || dragProjectId;
                  if (id) {
                    changeProjectStatus(id, status);
                  }
                  setDragProjectId(null);
                  setDragOverStatus(null);
                }}
                className={`w-72 shrink-0 rounded-xl border p-3.5 transition-colors flex flex-col min-h-[420px] ${
                  isOver
                    ? 'border-zinc-500 dark:border-zinc-400 bg-zinc-100/70 dark:bg-zinc-900/60'
                    : 'border-zinc-200 dark:border-zinc-800/90 bg-zinc-50/70 dark:bg-[#060608]'
                }`}
              >
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-200/80 dark:border-zinc-800/80">
                  <ProjectStatusLabel status={status} />
                  <span className="text-xs font-mono tabular-nums text-zinc-500">
                    {colProjects.length}
                  </span>
                </div>

                <div className="space-y-2.5 flex-1">
                  {colProjects.length === 0 ? (
                    <div className="py-8 text-center text-[11px] text-zinc-400 dark:text-zinc-600 border border-dashed border-zinc-200 dark:border-zinc-800/70 rounded-lg">
                      Drop project here
                    </div>
                  ) : (
                    colProjects.map((project) => {
                      const progress = getProjectProgress(project);
                      return (
                        <div
                          key={project.id}
                          draggable
                          onDragStart={(e) => {
                            setDragProjectId(project.id);
                            e.dataTransfer.setData('text/plain', project.id);
                          }}
                          onDragEnd={() => {
                            setDragProjectId(null);
                            setDragOverStatus(null);
                          }}
                          onClick={() => openProjectWorkspace(project.id)}
                          className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0d0d10] p-3.5 cursor-grab active:cursor-grabbing hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors"
                        >
                          <p className="text-[11px] text-zinc-500">{project.category}</p>
                          <h4 className="text-sm font-medium text-zinc-950 dark:text-zinc-100 mt-0.5 leading-snug">
                            {project.title}
                          </h4>
                          <div className="mt-3">
                            <ProgressBar value={progress} showLabel />
                          </div>
                          <div className="mt-3 flex items-center justify-between gap-2">
                            <PriorityLabel priority={project.priority} />
                            <CountdownText
                              dateStr={project.expectedDeliveryDate}
                              completed={
                                project.status === 'Completed' || project.status === 'Delivered'
                              }
                              compact
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 4: CALENDAR VIEW */}
      {viewMode === 'calendar' && (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
              {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setCalendarMonth(
                    new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
                  )
                }
                className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() =>
                  setCalendarMonth(
                    new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
                  )
                }
                className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div key={day} className="py-2 px-3 text-center">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-zinc-100 dark:divide-zinc-900">
            {calendarDays.map((cell, idx) => {
              const dueHere = cell.dateStr
                ? filteredProjects.filter((p) => p.expectedDeliveryDate === cell.dateStr)
                : [];
              const startsHere = cell.dateStr
                ? filteredProjects.filter((p) => p.startDate === cell.dateStr)
                : [];
              const isToday = cell.dateStr === toDateInputValue();

              return (
                <div
                  key={idx}
                  className={`min-h-[104px] p-2 ${
                    cell.dateStr
                      ? 'bg-white dark:bg-[#09090b]'
                      : 'bg-zinc-50/60 dark:bg-black/60'
                  }`}
                >
                  {cell.dayNum !== null && (
                    <>
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-mono tabular-nums ${
                          isToday
                            ? 'bg-zinc-950 text-white dark:bg-white dark:text-black font-semibold'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {cell.dayNum}
                      </span>
                      <div className="mt-1.5 space-y-1">
                        {dueHere.map((p) => (
                          <button
                            key={`due-${p.id}`}
                            type="button"
                            onClick={() => openProjectWorkspace(p.id)}
                            className="w-full text-left px-1.5 py-1 rounded text-[11px] bg-zinc-900 text-white dark:bg-zinc-100 dark:text-black truncate font-medium"
                            title={`Deadline: ${p.title}`}
                          >
                            Due: {p.title}
                          </button>
                        ))}
                        {startsHere.map((p) => (
                          <button
                            key={`start-${p.id}`}
                            type="button"
                            onClick={() => openProjectWorkspace(p.id)}
                            className="w-full text-left px-1.5 py-1 rounded text-[11px] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 truncate"
                            title={`Starts: ${p.title}`}
                          >
                            Start: {p.title}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Create / Edit Project Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-2xl rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
              <h2 className="text-base font-semibold text-zinc-950 dark:text-white">
                {form.id ? 'Edit Project' : 'New Project'}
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
                  Project Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Q1 Brand Architecture Overhaul"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Scope, goals, and key deliverables..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Category
                  </label>
                  <input
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="Product, Client, Engineering..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as ProjectStatus })
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
                  >
                    {PROJECT_STATUSES.map((s) => (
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Expected Delivery Date
                  </label>
                  <input
                    type="date"
                    value={form.expectedDeliveryDate}
                    onChange={(e) =>
                      setForm({ ...form, expectedDeliveryDate: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
                  />
                </div>
              </div>

              {/* Progress Mode */}
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-2.5">
                <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.autoProgress}
                    onChange={(e) =>
                      setForm({ ...form, autoProgress: e.target.checked })
                    }
                    className="accent-zinc-900 dark:accent-white"
                  />
                  <span>Auto-calculate progress from associated tasks</span>
                </label>
                {!form.autoProgress && (
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={form.progress}
                      onChange={(e) =>
                        setForm({ ...form, progress: Number(e.target.value) })
                      }
                      className="flex-1 accent-zinc-900 dark:accent-white"
                    />
                    <span className="text-xs font-mono tabular-nums w-10 text-right">
                      {form.progress}%
                    </span>
                  </div>
                )}
              </div>

              {/* Related Google Drive Folder */}
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Related Google Drive Folder
                </label>
                {form.driveFolderUrl ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black">
                    <div className="flex items-center gap-2 min-w-0">
                      <Folder className="w-4 h-4 text-zinc-500 shrink-0" />
                      <span className="text-xs text-zinc-900 dark:text-zinc-100 truncate">
                        {form.driveFolderName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          driveFolderId: undefined,
                          driveFolderName: undefined,
                          driveFolderUrl: undefined,
                        })
                      }
                      className="text-xs text-zinc-500 hover:text-red-500"
                    >
                      Unlink
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setFolderPickerOpen(true)}
                    className="w-full px-3 py-2 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 text-xs text-zinc-600 dark:text-zinc-400 hover:border-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <Folder className="w-3.5 h-3.5" /> Link Existing Google Drive Folder
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Important Notes
                </label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Key constraints, client contacts, architecture decisions..."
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
                className="px-4 py-2 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors"
              >
                {form.id ? 'Save Changes' : 'Create Project'}
              </button>
            </div>
          </form>
        </div>
      )}

      <DriveFolderPickerModal
        isOpen={folderPickerOpen}
        onClose={() => setFolderPickerOpen(false)}
        onSelect={(folder) =>
          setForm((prev) => ({
            ...prev,
            driveFolderId: folder.id,
            driveFolderName: folder.name,
            driveFolderUrl: folder.webViewLink,
          }))
        }
        title="Link Google Drive Folder to Project"
      />
    </div>
  );
};
