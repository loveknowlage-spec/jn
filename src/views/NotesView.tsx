import React, { useMemo, useRef, useState } from 'react';
import {
  Bold,
  CheckSquare,
  Code,
  ExternalLink,
  Eye,
  Heading2,
  Italic,
  Link2,
  List,
  Pencil,
  Pin,
  Plus,
  Quote,
  Search,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { EmptyState } from '../components/StatusIndicators';
import { formatRelativeTime, generateId } from '../utils/time';

function renderFormattedLine(line: string, index: number): React.ReactNode {
  const trimmed = line.trim();
  if (trimmed.startsWith('## ')) {
    return (
      <h3 key={index} className="text-base font-semibold text-zinc-950 dark:text-white mt-3 mb-1">
        {trimmed.slice(3)}
      </h3>
    );
  }
  if (trimmed.startsWith('> ')) {
    return (
      <blockquote
        key={index}
        className="pl-3 py-1 my-1.5 text-zinc-600 dark:text-zinc-400 italic bg-zinc-50 dark:bg-zinc-900/60 rounded-r-md"
      >
        {trimmed.slice(2)}
      </blockquote>
    );
  }
  if (trimmed.startsWith('- ')) {
    return (
      <li key={index} className="ml-4 list-disc text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
        {renderInlineTokens(trimmed.slice(2))}
      </li>
    );
  }
  if (trimmed === '') {
    return <div key={index} className="h-2.5" />;
  }
  return (
    <p key={index} className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
      {renderInlineTokens(line)}
    </p>
  );
}

function renderInlineTokens(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-zinc-950 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 font-mono text-xs text-zinc-900 dark:text-zinc-100"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const NotesView: React.FC = () => {
  const {
    data,
    addNote,
    updateNote,
    togglePinNote,
    deleteNote,
    openProjectWorkspace,
  } = useWorkspace();

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    data.notes[0]?.id || null
  );
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [previewMode, setPreviewMode] = useState(false);

  const [newCheckText, setNewCheckText] = useState('');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newTagText, setNewTagText] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    data.notes.forEach((n) => {
      if (n.category) set.add(n.category);
    });
    return ['All', ...Array.from(set).sort()];
  }, [data.notes]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.notes]
      .filter((n) => {
        if (categoryFilter !== 'All' && n.category !== categoryFilter) return false;
        if (q) {
          const hay = `${n.title} ${n.content} ${n.category} ${n.tags.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [data.notes, search, categoryFilter]);

  const activeNote =
    data.notes.find((n) => n.id === selectedNoteId) || filteredNotes[0] || null;

  const handleCreateNote = () => {
    const created = addNote({
      title: 'Untitled Note',
      content: '',
      category: categoryFilter !== 'All' ? categoryFilter : 'General',
      tags: [],
      pinned: false,
      checklist: [],
      links: [],
    });
    setSelectedNoteId(created.id);
    setPreviewMode(false);
  };

  const applyFormat = (prefix: string, suffix = '') => {
    if (!activeNote || !textareaRef.current) return;
    const el = textareaRef.current;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = activeNote.content.slice(start, end) || 'text';
    const next =
      activeNote.content.slice(0, start) +
      prefix +
      selected +
      suffix +
      activeNote.content.slice(end);
    updateNote(activeNote.id, { content: next });
    window.setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    }, 0);
  };

  const projectMap = useMemo(
    () => new Map(data.projects.map((p) => [p.id, p])),
    [data.projects]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-zinc-950 dark:text-white tracking-tight">
            Notes
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Rich-text notes, checklists, reference links, and project knowledge synced to Google Drive
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateNote}
          className="px-3.5 py-2 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" /> New Note
        </button>
      </div>

      {data.notes.length === 0 ? (
        <EmptyState
          icon={<StickyNote className="w-5 h-5" />}
          title="No notes yet"
          description="Capture ideas, instructions, checklists, and meeting notes. Pin important notes to keep them on your dashboard."
          actionLabel="Create First Note"
          onAction={handleCreateNote}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Notes Sidebar List */}
          <div className="lg:col-span-4 rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] overflow-hidden flex flex-col max-h-[76vh]">
            <div className="p-3 border-b border-zinc-200 dark:border-zinc-800 space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search notes & tags..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-100 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                      categoryFilter === cat
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-black'
                        : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-zinc-100 dark:divide-zinc-900 overflow-y-auto flex-1">
              {filteredNotes.length === 0 ? (
                <p className="p-6 text-center text-xs text-zinc-500">No matching notes.</p>
              ) : (
                filteredNotes.map((note) => {
                  const isSelected = activeNote?.id === note.id;
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => setSelectedNoteId(note.id)}
                      className={`w-full text-left p-3.5 transition-colors ${
                        isSelected
                          ? 'bg-zinc-100 dark:bg-zinc-900'
                          : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-medium text-zinc-950 dark:text-white truncate">
                          {note.title || 'Untitled Note'}
                        </h3>
                        {note.pinned && (
                          <Pin className="w-3 h-3 text-zinc-500 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 mt-1">
                        {note.content ||
                          (note.checklist.length > 0
                            ? `${note.checklist.filter((c) => c.done).length}/${note.checklist.length} checklist items`
                            : 'Empty note')}
                      </p>
                      <div className="flex items-center gap-2 mt-2 text-[11px] text-zinc-400">
                        <span>{note.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          {formatRelativeTime(note.updatedAt)}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Rich Note Editor */}
          {activeNote && (
            <div className="lg:col-span-8 rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] overflow-hidden flex flex-col">
              {/* Editor Top Bar */}
              <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-zinc-500 font-mono">
                  <span>Updated {formatRelativeTime(activeNote.updatedAt)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewMode((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors ${
                      previewMode
                        ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-black'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {previewMode ? (
                      <>
                        <Pencil className="w-3 h-3" /> Edit
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3" /> Preview
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePinNote(activeNote.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors ${
                      activeNote.pinned
                        ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-black'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    <Pin className="w-3 h-3" />
                    <span>{activeNote.pinned ? 'Pinned' : 'Pin'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNote(activeNote.id)}
                    className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-red-500"
                    title="Delete note"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-5">
                {/* Title */}
                <input
                  type="text"
                  value={activeNote.title}
                  onChange={(e) => updateNote(activeNote.id, { title: e.target.value })}
                  placeholder="Note title..."
                  className="w-full bg-transparent text-xl font-semibold text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none"
                />

                {/* Metadata Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-4 border-b border-zinc-100 dark:border-zinc-900">
                  <div>
                    <label className="block text-[11px] text-zinc-500 mb-1">
                      Folder / Category
                    </label>
                    <input
                      type="text"
                      value={activeNote.category}
                      onChange={(e) =>
                        updateNote(activeNote.id, { category: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-100 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-500 mb-1">
                      Attached Project
                    </label>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={activeNote.projectId || ''}
                        onChange={(e) =>
                          updateNote(activeNote.id, {
                            projectId: e.target.value || undefined,
                          })
                        }
                        className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-100 focus:outline-none"
                      >
                        <option value="">None</option>
                        {data.projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title}
                          </option>
                        ))}
                      </select>
                      {activeNote.projectId && projectMap.has(activeNote.projectId) && (
                        <button
                          type="button"
                          onClick={() => openProjectWorkspace(activeNote.projectId!)}
                          className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-950 dark:hover:text-white"
                          title="Open project"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-500 mb-1">Tags</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={newTagText}
                        onChange={(e) => setNewTagText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && newTagText.trim()) {
                            e.preventDefault();
                            const nextTags = Array.from(
                              new Set([...activeNote.tags, newTagText.trim()])
                            );
                            updateNote(activeNote.id, { tags: nextTags });
                            setNewTagText('');
                          }
                        }}
                        placeholder="Add tag + Enter"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-100 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {activeNote.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                    {activeNote.tags.map((tag) => (
                      <span key={tag} className="inline-flex items-center gap-1 font-mono">
                        #{tag}
                        <button
                          type="button"
                          onClick={() =>
                            updateNote(activeNote.id, {
                              tags: activeNote.tags.filter((t) => t !== tag),
                            })
                          }
                          className="text-zinc-400 hover:text-red-500"
                          aria-label={`Remove tag ${tag}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Rich Text Formatting Toolbar */}
                {!previewMode && (
                  <div className="flex flex-wrap items-center gap-1 p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black">
                    {[
                      { icon: Heading2, label: 'Heading', action: () => applyFormat('\n## ') },
                      { icon: Bold, label: 'Bold', action: () => applyFormat('**', '**') },
                      { icon: Italic, label: 'Italic', action: () => applyFormat('*', '*') },
                      { icon: List, label: 'Bullet List', action: () => applyFormat('\n- ') },
                      { icon: Quote, label: 'Quote', action: () => applyFormat('\n> ') },
                      { icon: Code, label: 'Inline Code', action: () => applyFormat('`', '`') },
                    ].map(({ icon: Icon, label, action }) => (
                      <button
                        key={label}
                        type="button"
                        onClick={action}
                        className="p-1.5 rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-900 hover:text-zinc-950 dark:hover:text-white transition-colors"
                        title={label}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Content Area or Formatted Preview */}
                {previewMode ? (
                  <div className="min-h-[200px] p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-black space-y-1">
                    {activeNote.content ? (
                      activeNote.content
                        .split('\n')
                        .map((line, idx) => renderFormattedLine(line, idx))
                    ) : (
                      <p className="text-xs text-zinc-400">No text content yet.</p>
                    )}
                  </div>
                ) : (
                  <textarea
                    ref={textareaRef}
                    rows={10}
                    value={activeNote.content}
                    onChange={(e) =>
                      updateNote(activeNote.id, { content: e.target.value })
                    }
                    placeholder="Write freely... Use the toolbar above for headings, bold, italics, quotes, lists, and code."
                    className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black p-4 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 leading-relaxed focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                  />
                )}

                {/* Checklist Section */}
                <div className="pt-3 border-t border-zinc-100 dark:border-zinc-900 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5">
                      <CheckSquare className="w-3.5 h-3.5 text-zinc-400" />
                      Checklist
                    </span>
                    {activeNote.checklist.length > 0 && (
                      <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                        {activeNote.checklist.filter((c) => c.done).length}/
                        {activeNote.checklist.length} done
                      </span>
                    )}
                  </div>

                  {activeNote.checklist.map((item) => (
                    <div key={item.id} className="flex items-center gap-2.5 text-xs">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() =>
                          updateNote(activeNote.id, {
                            checklist: activeNote.checklist.map((c) =>
                              c.id === item.id ? { ...c, done: !c.done } : c
                            ),
                          })
                        }
                        className="accent-zinc-900 dark:accent-white"
                      />
                      <span
                        className={`flex-1 ${
                          item.done
                            ? 'line-through text-zinc-400'
                            : 'text-zinc-800 dark:text-zinc-200'
                        }`}
                      >
                        {item.text}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateNote(activeNote.id, {
                            checklist: activeNote.checklist.filter(
                              (c) => c.id !== item.id
                            ),
                          })
                        }
                        className="text-zinc-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCheckText}
                      onChange={(e) => setNewCheckText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newCheckText.trim()) {
                          e.preventDefault();
                          updateNote(activeNote.id, {
                            checklist: [
                              ...activeNote.checklist,
                              {
                                id: generateId('chk'),
                                text: newCheckText.trim(),
                                done: false,
                              },
                            ],
                          });
                          setNewCheckText('');
                        }
                      }}
                      placeholder="Add checklist item..."
                      className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-100 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newCheckText.trim()) return;
                        updateNote(activeNote.id, {
                          checklist: [
                            ...activeNote.checklist,
                            {
                              id: generateId('chk'),
                              text: newCheckText.trim(),
                              done: false,
                            },
                          ],
                        });
                        setNewCheckText('');
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                    >
                      Add
                    </button>
                  </div>
                </div>

                {/* Reference Links Section */}
                <div className="pt-3 border-t border-zinc-100 dark:border-zinc-900 space-y-2.5">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-zinc-400" />
                    Links
                  </span>

                  {activeNote.links.map((lnk) => (
                    <div
                      key={lnk.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <a
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-zinc-800 dark:text-zinc-200 hover:underline inline-flex items-center gap-1.5 truncate"
                      >
                        <span className="truncate">{lnk.label}</span>
                        <ExternalLink className="w-3 h-3 shrink-0 text-zinc-400" />
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          updateNote(activeNote.id, {
                            links: activeNote.links.filter((l) => l.id !== lnk.id),
                          })
                        }
                        className="text-zinc-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newLinkLabel}
                      onChange={(e) => setNewLinkLabel(e.target.value)}
                      placeholder="Link label"
                      className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black"
                    />
                    <input
                      type="text"
                      value={newLinkUrl}
                      onChange={(e) => setNewLinkUrl(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newLinkUrl.trim()) return;
                        const url = newLinkUrl.startsWith('http')
                          ? newLinkUrl.trim()
                          : `https://${newLinkUrl.trim()}`;
                        updateNote(activeNote.id, {
                          links: [
                            ...activeNote.links,
                            {
                              id: generateId('nlk'),
                              label: newLinkLabel.trim() || url,
                              url,
                            },
                          ],
                        });
                        setNewLinkLabel('');
                        setNewLinkUrl('');
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                    >
                      Add Link
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
