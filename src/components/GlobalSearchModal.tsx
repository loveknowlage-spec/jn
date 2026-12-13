import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckSquare,
  Compass,
  ExternalLink,
  Folder,
  FolderKanban,
  Search,
  StickyNote,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

type ResultFilter = 'all' | 'project' | 'task' | 'plan' | 'note' | 'delivered' | 'shortcut';

interface SearchResultItem {
  id: string;
  type: Exclude<ResultFilter, 'all'>;
  title: string;
  subtitle: string;
  url?: string;
  onOpen: () => void;
}

export const GlobalSearchModal: React.FC = () => {
  const {
    isSearchOpen,
    setIsSearchOpen,
    data,
    setActiveSection,
    openProjectWorkspace,
  } = useWorkspace();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ResultFilter>('all');

  const results = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const items: SearchResultItem[] = [];

    data.projects.forEach((p) => {
      const isDelivered = p.status === 'Delivered' || p.status === 'Completed';
      const type: SearchResultItem['type'] = isDelivered ? 'delivered' : 'project';
      const hay = `${p.title} ${p.description} ${p.category} ${p.status} ${p.notes} ${p.finalNotes || ''}`.toLowerCase();
      if (!q || hay.includes(q)) {
        items.push({
          id: `p-${p.id}`,
          type,
          title: p.title,
          subtitle: `${p.status} · ${p.category} · ${p.priority} priority`,
          onOpen: () => {
            openProjectWorkspace(p.id);
            setIsSearchOpen(false);
          },
        });
      }
    });

    data.tasks.forEach((t) => {
      const hay = `${t.title} ${t.description} ${t.status} ${t.notes} ${t.assignee || ''} ${t.waitingFor || ''}`.toLowerCase();
      if (!q || hay.includes(q)) {
        items.push({
          id: `t-${t.id}`,
          type: 'task',
          title: t.title,
          subtitle: `${t.assignee ? `Working: ${t.assignee} · ` : ''}${t.status} · ${t.priority} priority · Due ${t.dueDate || 'unset'}`,
          onOpen: () => {
            setActiveSection('tasks');
            setIsSearchOpen(false);
          },
        });
      }
    });

    data.plans.forEach((pl) => {
      const hay = `${pl.title} ${pl.description} ${pl.category} ${pl.notes} ${pl.requiredResources.join(' ')}`.toLowerCase();
      if (!q || hay.includes(q)) {
        items.push({
          id: `pl-${pl.id}`,
          type: 'plan',
          title: pl.title,
          subtitle: `${pl.category} · Target start ${pl.expectedStartDate || 'TBD'}`,
          onOpen: () => {
            setActiveSection('plans');
            setIsSearchOpen(false);
          },
        });
      }
    });

    data.notes.forEach((n) => {
      const hay = `${n.title} ${n.content} ${n.category} ${n.tags.join(' ')}`.toLowerCase();
      if (!q || hay.includes(q)) {
        items.push({
          id: `n-${n.id}`,
          type: 'note',
          title: n.title,
          subtitle: `${n.category}${n.tags.length > 0 ? ' · #' + n.tags.join(' #') : ''}`,
          onOpen: () => {
            setActiveSection('notes');
            setIsSearchOpen(false);
          },
        });
      }
    });

    data.shortcuts.forEach((sc) => {
      const hay = `${sc.name} ${sc.note || ''}`.toLowerCase();
      if (!q || hay.includes(q)) {
        items.push({
          id: `sc-${sc.id}`,
          type: 'shortcut',
          title: sc.name,
          subtitle: sc.note || 'Google Drive Folder Shortcut',
          url: sc.webViewLink,
          onOpen: () => {
            setActiveSection('shortcuts');
            setIsSearchOpen(false);
          },
        });
      }
    });

    return items.filter((item) => filter === 'all' || item.type === filter).slice(0, 30);
  }, [data, query, filter, openProjectWorkspace, setActiveSection, setIsSearchOpen]);

  if (!isSearchOpen) return null;

  const getTypeIcon = (type: SearchResultItem['type']) => {
    switch (type) {
      case 'project':
        return FolderKanban;
      case 'delivered':
        return Archive;
      case 'task':
        return CheckSquare;
      case 'plan':
        return Compass;
      case 'note':
        return StickyNote;
      case 'shortcut':
        return Folder;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 p-4 bg-black/75 backdrop-blur-xs"
      onClick={() => setIsSearchOpen(false)}
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] shadow-2xl overflow-hidden flex flex-col max-h-[75vh]"
      >
        {/* Input Row */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setIsSearchOpen(false);
            }}
            placeholder="Search projects, tasks, plans, notes, delivered archive, or Drive shortcuts..."
            className="flex-1 bg-transparent text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setIsSearchOpen(false)}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Type Filters */}
        <div className="px-4 py-2 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-1 overflow-x-auto bg-zinc-50/70 dark:bg-black/50">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'project', label: 'Projects' },
              { id: 'task', label: 'Tasks' },
              { id: 'plan', label: 'Plans' },
              { id: 'note', label: 'Notes' },
              { id: 'delivered', label: 'Delivered' },
              { id: 'shortcut', label: 'Drive Shortcuts' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                filter === tab.id
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-black'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-900 flex-1">
          {results.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              No matching records found across your workspace.
            </div>
          ) : (
            results.map((item) => {
              const Icon = getTypeIcon(item.type);
              return (
                <div
                  key={item.id}
                  onClick={item.onOpen}
                  className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 text-zinc-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-950 dark:text-zinc-100 truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-zinc-500 truncate">{item.subtitle}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-zinc-400 capitalize">
                      {item.type}
                    </span>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="p-1 text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                        title="Open in Google Drive"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
