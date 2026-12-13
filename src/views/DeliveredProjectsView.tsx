import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowUpRight,
  ExternalLink,
  Folder,
  Paperclip,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { EmptyState, ProjectStatusLabel } from '../components/StatusIndicators';
import { formatShortDate } from '../utils/time';

export const DeliveredProjectsView: React.FC = () => {
  const { data, openProjectWorkspace, changeProjectStatus } = useWorkspace();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const deliveredProjects = useMemo(() => {
    return data.projects.filter(
      (p) => p.status === 'Delivered' || p.status === 'Completed'
    );
  }, [data.projects]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    deliveredProjects.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ['All', ...Array.from(set).sort()];
  }, [deliveredProjects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deliveredProjects
      .filter((p) => {
        if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
        if (q) {
          const hay = `${p.title} ${p.description} ${p.category} ${p.finalNotes || ''} ${p.notes}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        (b.deliveredDate || b.completedDate || b.updatedAt).localeCompare(
          a.deliveredDate || a.completedDate || a.updatedAt
        )
      );
  }, [deliveredProjects, search, categoryFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-white tracking-tight">
          Delivered &amp; Completed Projects
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          Permanent archive of finished work preserving timelines, tasks, Drive folders, attachments, and retrospectives
        </p>
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search archived projects, delivery notes, categories..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 focus:outline-none"
          />
        </div>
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

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Archive className="w-5 h-5" />}
          title={
            deliveredProjects.length === 0
              ? 'No delivered projects archived yet'
              : 'No archived projects match your search'
          }
          description="When you mark a project as Completed or Delivered, it is permanently preserved here with its full history, tasks, notes, and Drive folder."
        />
      ) : (
        <div className="space-y-3.5">
          {filtered.map((project) => {
            const taskCount = data.tasks.filter((t) => t.projectId === project.id).length;
            return (
              <article
                key={project.id}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-5 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                      <ProjectStatusLabel status={project.status} />
                      <span aria-hidden="true">·</span>
                      <span>{project.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Completed {formatShortDate(project.completedDate || project.updatedAt)}
                      </span>
                      {project.deliveredDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Delivered {formatShortDate(project.deliveredDate)}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="text-base font-semibold text-zinc-950 dark:text-white mt-1.5">
                      {project.title}
                    </h2>
                    {project.description && (
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed max-w-3xl">
                        {project.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openProjectWorkspace(project.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      Inspect Archive <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => changeProjectStatus(project.id, 'In Progress')}
                      className="px-3 py-1.5 rounded-lg text-xs border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
                      title="Reopen project"
                    >
                      <RotateCcw className="w-3 h-3" /> Reopen
                    </button>
                  </div>
                </div>

                {project.finalNotes && (
                  <div className="rounded-lg bg-zinc-50 dark:bg-black border border-zinc-200/80 dark:border-zinc-800/80 p-3.5">
                    <p className="text-[11px] font-medium text-zinc-500 mb-1">
                      Final Delivery Notes
                    </p>
                    <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
                      {project.finalNotes}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-zinc-100 dark:border-zinc-900 text-xs text-zinc-500">
                  <span className="font-mono tabular-nums">{taskCount} tasks preserved</span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Paperclip className="w-3 h-3" /> {project.attachments.length} attachments
                  </span>
                  <span className="font-mono tabular-nums">
                    {project.activities.length} history entries
                  </span>
                  {project.driveFolderUrl && (
                    <a
                      href={project.driveFolderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 hover:underline ml-auto"
                    >
                      <Folder className="w-3.5 h-3.5" />
                      <span>{project.driveFolderName || 'Open Drive Folder'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
