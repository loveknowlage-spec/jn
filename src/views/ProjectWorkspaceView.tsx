import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Check,
  ExternalLink,
  FileText,
  Folder,
  FolderPlus,
  History,
  Link2,
  Paperclip,
  Plus,
  StickyNote,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  PRIORITIES,
  Priority,
  PROJECT_STATUSES,
  ProjectStatus,
  TASK_STATUSES,
  TaskStatus,
} from '../types/workspace';
import {
  CountdownText,
  PriorityLabel,
  ProgressBar,
  ProjectStatusLabel,
  TaskStatusLabel,
} from '../components/StatusIndicators';
import { DriveFolderPickerModal } from '../components/DriveFolderPickerModal';
import {
  formatBytes,
  formatRelativeTime,
  formatShortDate,
  getCountdown,
  toDateInputValue,
} from '../utils/time';

export const ProjectWorkspaceView: React.FC<{ projectId: string }> = ({ projectId }) => {
  const {
    data,
    closeProjectWorkspace,
    updateProject,
    changeProjectStatus,
    deleteProject,
    archiveDeliveredProject,
    createDriveFolderForProject,
    attachFileToProject,
    addLinkAttachmentToProject,
    removeProjectAttachment,
    addTask,
    toggleTaskComplete,
    updateTask,
    deleteTask,
    addNote,
    getProjectProgress,
    isConnected,
  } = useWorkspace();

  const project = data.projects.find((p) => p.id === projectId);

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [newTaskDue, setNewTaskDue] = useState(toDateInputValue());
  const [newTaskPriority, setNewTaskPriority] = useState<Priority>('Medium');

  const [notesDraft, setNotesDraft] = useState(project?.notes || '');
  const [finalNotesDraft, setFinalNotesDraft] = useState(project?.finalNotes || '');
  const [notesSavedIndicator, setNotesSavedIndicator] = useState(false);

  const [folderPickerOpen, setFolderPickerOpen] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  const [linkName, setLinkName] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const associatedTasks = useMemo(
    () =>
      data.tasks
        .filter((t) => t.projectId === projectId)
        .sort((a, b) => {
          if (a.status === 'Completed' && b.status !== 'Completed') return 1;
          if (a.status !== 'Completed' && b.status === 'Completed') return -1;
          return getCountdown(a.dueDate).msRemaining - getCountdown(b.dueDate).msRemaining;
        }),
    [data.tasks, projectId]
  );

  const pendingTasks = useMemo(
    () => associatedTasks.filter((t) => t.status !== 'Completed'),
    [associatedTasks]
  );

  const linkedNotes = useMemo(
    () => data.notes.filter((n) => n.projectId === projectId),
    [data.notes, projectId]
  );

  if (!project) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm text-zinc-500">Project not found.</p>
        <button
          type="button"
          onClick={closeProjectWorkspace}
          className="mt-4 px-4 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800"
        >
          Back to Projects
        </button>
      </div>
    );
  }

  const progress = getProjectProgress(project);
  const isArchived = project.status === 'Delivered' || project.status === 'Completed';

  const handleQuickAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    addTask({
      title: newTaskTitle.trim(),
      description: '',
      projectId: project.id,
      assignee: newTaskAssignee.trim() || undefined,
      priority: newTaskPriority,
      dueDate: newTaskDue || project.expectedDeliveryDate || toDateInputValue(),
      status: 'Not Started',
      estimatedMinutes: 60,
      actualMinutes: 0,
      notes: '',
    });
    setNewTaskTitle('');
    setNewTaskAssignee('');
  };

  const handleSaveNotes = () => {
    updateProject(
      project.id,
      { notes: notesDraft, finalNotes: finalNotesDraft },
      'Updated project notes'
    );
    setNotesSavedIndicator(true);
    window.setTimeout(() => setNotesSavedIndicator(false), 1800);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      await attachFileToProject(project.id, file);
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCreateDriveFolder = async () => {
    setCreatingFolder(true);
    try {
      await createDriveFolderForProject(project.id);
    } finally {
      setCreatingFolder(false);
    }
  };

  // Timeline progress percentage between start and expected delivery
  const timelinePercent = (() => {
    const start = new Date(project.startDate).getTime();
    const end = new Date(project.expectedDeliveryDate).getTime();
    if (isNaN(start) || isNaN(end) || end <= start) return 50;
    const now = Date.now();
    return Math.max(0, Math.min(100, Math.round(((now - start) / (end - start)) * 100)));
  })();

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-200 dark:border-zinc-900">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={closeProjectWorkspace}
            className="mt-0.5 p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors shrink-0"
            aria-label="Back to Projects"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span>{project.category || 'General'}</span>
              <span aria-hidden="true">·</span>
              <span>Created {formatShortDate(project.createdAt)}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold text-zinc-950 dark:text-white tracking-tight mt-0.5">
              {project.title}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={project.status}
            onChange={(e) =>
              changeProjectStatus(project.id, e.target.value as ProjectStatus)
            }
            className="px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 focus:outline-none"
          >
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          {!isArchived && (
            <button
              type="button"
              onClick={() => archiveDeliveredProject(project.id, finalNotesDraft)}
              className="px-3.5 py-2 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Archive className="w-3.5 h-3.5" /> Deliver &amp; Archive
            </button>
          )}

          <button
            type="button"
            onClick={() => deleteProject(project.id)}
            className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-red-500 hover:border-red-500/40 transition-colors"
            title="Delete project"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Summary & Timeline Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Overview & Progress */}
        <section className="lg:col-span-2 rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5 space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-3 mb-2">
              <ProjectStatusLabel status={project.status} />
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <PriorityLabel priority={project.priority} />
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <CountdownText
                dateStr={project.expectedDeliveryDate}
                completed={isArchived}
              />
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
              {project.description || 'No project description provided yet.'}
            </p>
          </div>

          {/* Progress Tracker */}
          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-900 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Progress Tracker
              </h2>
              <label className="inline-flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={project.autoProgress}
                  onChange={(e) =>
                    updateProject(project.id, { autoProgress: e.target.checked })
                  }
                  className="accent-zinc-900 dark:accent-white"
                />
                <span>Auto from tasks</span>
              </label>
            </div>
            <ProgressBar value={progress} size="md" showLabel />
            {!project.autoProgress && (
              <input
                type="range"
                min={0}
                max={100}
                value={project.progress}
                onChange={(e) =>
                  updateProject(project.id, { progress: Number(e.target.value) })
                }
                className="w-full accent-zinc-900 dark:accent-white"
              />
            )}
          </div>

          {/* Project Timeline */}
          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-900">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                Project Timeline
              </span>
              <span className="font-mono text-zinc-500 tabular-nums">
                {timelinePercent}% elapsed
              </span>
            </div>
            <div className="relative h-2 rounded-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden">
              <div
                className="h-2 rounded-full bg-zinc-400 dark:bg-zinc-600"
                style={{ width: `${timelinePercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between mt-2 text-xs font-mono tabular-nums text-zinc-500">
              <span>Start: {formatShortDate(project.startDate)}</span>
              {project.deliveredDate ? (
                <span className="text-emerald-600 dark:text-emerald-400">
                  Delivered: {formatShortDate(project.deliveredDate)}
                </span>
              ) : (
                <span>Target Delivery: {formatShortDate(project.expectedDeliveryDate)}</span>
              )}
            </div>
          </div>
        </section>

        {/* Google Drive Folder Shortcut & Pending Summary */}
        <section className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5 flex flex-col justify-between space-y-5">
          <div>
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 mb-3">
              Google Drive Folder
            </h2>
            {project.driveFolderUrl ? (
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3.5 bg-zinc-50 dark:bg-black space-y-3">
                <div className="flex items-center gap-2.5">
                  <Folder className="w-5 h-5 text-zinc-700 dark:text-zinc-300 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-950 dark:text-white truncate">
                      {project.driveFolderName || 'Project Folder'}
                    </p>
                    <p className="text-[11px] text-zinc-500">Linked Google Drive folder</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={project.driveFolderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-1.5 px-3 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    Open Folder <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setFolderPickerOpen(true)}
                    className="py-1.5 px-2.5 rounded-lg text-xs border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  >
                    Change
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setFolderPickerOpen(true)}
                  className="w-full py-2 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors inline-flex items-center justify-center gap-2"
                >
                  <Folder className="w-3.5 h-3.5" /> Link Existing Drive Folder
                </button>
                <button
                  type="button"
                  onClick={handleCreateDriveFolder}
                  disabled={creatingFolder || !isConnected}
                  className="w-full py-2 px-3 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  {creatingFolder ? 'Creating...' : 'Create in My Workspace/Projects'}
                </button>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-900 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[11px] text-zinc-500">Pending Work</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-zinc-950 dark:text-white mt-0.5">
                {pendingTasks.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500">Completed Tasks</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                {associatedTasks.length - pendingTasks.length}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Main Content Split: Tasks + Attachments | Notes + Activity History */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Associated Tasks & Attachments */}
        <div className="xl:col-span-7 space-y-6">
          {/* Associated Tasks */}
          <section className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-100 dark:border-zinc-900">
              <div>
                <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  Associated Tasks &amp; Pending Work
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5 font-mono tabular-nums">
                  {pendingTasks.length} pending · {associatedTasks.length} total
                </p>
              </div>
            </div>

            {/* Quick Add Task Form */}
            <form
              onSubmit={handleQuickAddTask}
              className="mt-4 flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add a task for this project..."
                className="flex-1 px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
              />
              <input
                type="text"
                value={newTaskAssignee}
                onChange={(e) => setNewTaskAssignee(e.target.value)}
                placeholder="Who's working"
                className="sm:w-32 px-2.5 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
              />
              <input
                type="date"
                value={newTaskDue}
                onChange={(e) => setNewTaskDue(e.target.value)}
                className="px-2.5 py-2 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
              />
              <select
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value as Priority)}
                className="px-2.5 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 inline-flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </form>

            {associatedTasks.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-500">
                No tasks assigned to this project yet.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-900 mt-4">
                {associatedTasks.map((task) => {
                  const done = task.status === 'Completed';
                  return (
                    <div
                      key={task.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => toggleTaskComplete(task.id)}
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            done
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-zinc-300 dark:border-zinc-700 hover:border-zinc-900 dark:hover:border-white'
                          }`}
                        >
                          {done && <Check className="w-3 h-3" />}
                        </button>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-medium truncate ${
                              done
                                ? 'line-through text-zinc-400 dark:text-zinc-600'
                                : 'text-zinc-900 dark:text-zinc-100'
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            <PriorityLabel priority={task.priority} />
                            <span className="text-zinc-300 dark:text-zinc-700">·</span>
                            <TaskStatusLabel status={task.status} />
                            {task.assignee && (
                              <>
                                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                                  <User className="w-3 h-3 text-zinc-500" />
                                  {task.assignee}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <CountdownText dateStr={task.dueDate} completed={done} compact />
                        <select
                          value={task.status}
                          onChange={(e) =>
                            updateTask(task.id, { status: e.target.value as TaskStatus })
                          }
                          className="text-[11px] bg-transparent border border-zinc-200 dark:border-zinc-800 rounded px-1.5 py-1 text-zinc-700 dark:text-zinc-300 focus:outline-none"
                        >
                          {TASK_STATUSES.map((s) => (
                            <option key={s} value={s} className="bg-white dark:bg-zinc-950">
                              {s}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => deleteTask(task.id)}
                          className="p-1 text-zinc-400 hover:text-red-500"
                          title="Delete task"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Attachments */}
          <section className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-zinc-100 dark:border-zinc-900">
              <div className="flex items-center gap-2">
                <Paperclip className="w-4 h-4 text-zinc-500" />
                <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  Attachments
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowLinkInput((v) => !v)}
                  className="px-2.5 py-1.5 rounded-lg text-xs border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 inline-flex items-center gap-1"
                >
                  <Link2 className="w-3.5 h-3.5" /> Add Link
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingFile}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-950 text-white dark:bg-white dark:text-black hover:opacity-90 inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingFile ? 'Uploading...' : 'Upload to Drive'}
                </button>
              </div>
            </div>

            {showLinkInput && (
              <div className="mt-3 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={linkName}
                  onChange={(e) => setLinkName(e.target.value)}
                  placeholder="Label (e.g. Figma Specs)"
                  className="flex-1 px-2.5 py-1.5 text-xs rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b]"
                />
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 px-2.5 py-1.5 text-xs rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!linkUrl.trim()) return;
                    addLinkAttachmentToProject(project.id, linkName, linkUrl.trim());
                    setLinkName('');
                    setLinkUrl('');
                    setShowLinkInput(false);
                  }}
                  className="px-3 py-1.5 rounded-md text-xs font-medium bg-zinc-950 text-white dark:bg-white dark:text-black"
                >
                  Save
                </button>
              </div>
            )}

            {project.attachments.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">
                No attachments yet. Uploaded files are stored in My Workspace/Attachments/.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-900 mt-2">
                {project.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-zinc-400 shrink-0" />
                      <div className="min-w-0">
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:underline truncate block"
                        >
                          {att.name}
                        </a>
                        <p className="text-[11px] text-zinc-500 font-mono">
                          {formatBytes(att.sizeBytes)} · {formatRelativeTime(att.uploadedAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <a
                        href={att.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => removeProjectAttachment(project.id, att.id)}
                        className="p-1.5 text-zinc-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Notes & Activity History */}
        <div className="xl:col-span-5 space-y-6">
          {/* Important Project Notes */}
          <section className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-900">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                Important Notes
              </h2>
              <button
                type="button"
                onClick={handleSaveNotes}
                className="px-3 py-1 rounded-md text-xs font-medium bg-zinc-950 text-white dark:bg-white dark:text-black hover:opacity-90"
              >
                {notesSavedIndicator ? 'Saved' : 'Save Notes'}
              </button>
            </div>

            <textarea
              rows={6}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Decisions, deliverables, requirements, meeting notes..."
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black p-3 text-xs text-zinc-900 dark:text-zinc-100 leading-relaxed focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
            />

            <div>
              <label className="block text-[11px] font-medium text-zinc-500 mb-1.5">
                Delivery / Retrospective Notes
              </label>
              <textarea
                rows={3}
                value={finalNotesDraft}
                onChange={(e) => setFinalNotesDraft(e.target.value)}
                placeholder="Final handoff summary, lessons learned, archive notes..."
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black p-3 text-xs text-zinc-900 dark:text-zinc-100 leading-relaxed focus:outline-none"
              />
            </div>

            {/* Linked Notes from Notes Module */}
            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-900">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400 inline-flex items-center gap-1.5">
                  <StickyNote className="w-3.5 h-3.5" /> Linked Workspace Notes ({linkedNotes.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    addNote({
                      title: `${project.title} — Note`,
                      content: '',
                      category: project.category || 'Project Notes',
                      tags: [project.category || 'project'].filter(Boolean),
                      pinned: false,
                      projectId: project.id,
                      checklist: [],
                      links: [],
                    })
                  }
                  className="text-xs text-zinc-500 hover:text-zinc-950 dark:hover:text-white"
                >
                  + New Linked Note
                </button>
              </div>
              {linkedNotes.length > 0 && (
                <div className="space-y-1.5">
                  {linkedNotes.map((n) => (
                    <div
                      key={n.id}
                      className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-black text-xs"
                    >
                      <p className="font-medium text-zinc-900 dark:text-zinc-100">{n.title}</p>
                      <p className="text-zinc-500 line-clamp-1 mt-0.5">{n.content || 'No content'}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Activity History */}
          <section className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5">
            <div className="flex items-center gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-900">
              <History className="w-4 h-4 text-zinc-500" />
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                Project Activity History
              </h2>
            </div>

            {project.activities.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">
                No activity recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-900 mt-1 max-h-72 overflow-y-auto">
                {project.activities.map((entry) => (
                  <div
                    key={entry.id}
                    className="py-2.5 flex items-start justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="text-zinc-800 dark:text-zinc-200 font-medium">
                        {entry.action}
                      </p>
                      {entry.detail && (
                        <p className="text-[11px] text-zinc-500 mt-0.5">{entry.detail}</p>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-zinc-400 shrink-0">
                      {formatRelativeTime(entry.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <DriveFolderPickerModal
        isOpen={folderPickerOpen}
        onClose={() => setFolderPickerOpen(false)}
        onSelect={(folder) =>
          updateProject(
            project.id,
            {
              driveFolderId: folder.id,
              driveFolderName: folder.name,
              driveFolderUrl: folder.webViewLink,
            },
            `Linked Drive folder "${folder.name}"`
          )
        }
        title={`Link Drive Folder to "${project.title}"`}
      />
    </div>
  );
};
