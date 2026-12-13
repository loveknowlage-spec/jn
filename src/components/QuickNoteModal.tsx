import React, { useState } from 'react';
import { CheckSquare, Pin, Plus, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { generateId } from '../utils/time';
import { NoteChecklistItem } from '../types/workspace';

export const QuickNoteModal: React.FC = () => {
  const { isQuickNoteOpen, setIsQuickNoteOpen, addNote, data } = useWorkspace();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Quick Capture');
  const [tagsText, setTagsText] = useState('');
  const [projectId, setProjectId] = useState('');
  const [pinned, setPinned] = useState(true);
  const [checklist, setChecklist] = useState<NoteChecklistItem[]>([]);
  const [newCheckItem, setNewCheckItem] = useState('');

  if (!isQuickNoteOpen) return null;

  const reset = () => {
    setTitle('');
    setContent('');
    setCategory('Quick Capture');
    setTagsText('');
    setProjectId('');
    setPinned(true);
    setChecklist([]);
    setNewCheckItem('');
  };

  const handleAddCheckItem = () => {
    if (!newCheckItem.trim()) return;
    setChecklist((prev) => [
      ...prev,
      { id: generateId('chk'), text: newCheckItem.trim(), done: false },
    ]);
    setNewCheckItem('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim() && checklist.length === 0) return;

    addNote({
      title: title.trim() || 'Untitled Quick Note',
      content: content.trim(),
      category: category.trim() || 'Quick Capture',
      tags: tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      pinned,
      projectId: projectId || undefined,
      checklist,
      links: [],
    });
    reset();
    setIsQuickNoteOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSave}
        className="w-full max-w-lg rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
              Quick Note
            </h2>
            <span className="text-xs text-zinc-400">· Saves to Drive automatically</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPinned((p) => !p)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                pinned
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-black'
                  : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900'
              }`}
              title="Pin to Dashboard"
            >
              <Pin className="w-3 h-3" />
              <span>{pinned ? 'Pinned' : 'Pin'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsQuickNoteOpen(false)}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              aria-label="Close Quick Note"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-3.5 max-h-[70vh] overflow-y-auto">
          <input
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note title..."
            className="w-full bg-transparent text-base font-semibold text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
          />

          <textarea
            rows={5}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Capture an idea, meeting note, instruction, or reminder..."
            className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black p-3 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 resize-none leading-relaxed"
          />

          {/* Quick Checklist */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <CheckSquare className="w-3.5 h-3.5 text-zinc-400" />
              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Checklist
              </span>
            </div>
            {checklist.map((item) => (
              <div key={item.id} className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() =>
                    setChecklist((prev) =>
                      prev.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c))
                    )
                  }
                  className="rounded border-zinc-300 dark:border-zinc-700 accent-zinc-900 dark:accent-white"
                />
                <span
                  className={`flex-1 ${
                    item.done ? 'line-through text-zinc-400' : 'text-zinc-800 dark:text-zinc-200'
                  }`}
                >
                  {item.text}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setChecklist((prev) => prev.filter((c) => c.id !== item.id))
                  }
                  className="text-zinc-400 hover:text-red-500"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newCheckItem}
                onChange={(e) => setNewCheckItem(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCheckItem();
                  }
                }}
                placeholder="Add checklist item..."
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCheckItem}
                className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Add
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <div>
              <label className="block text-[11px] text-zinc-500 mb-1">Category</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-100 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-500 mb-1">Tags (comma separated)</label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="idea, meeting"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-100 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-500 mb-1">Attach to Project</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-100 focus:outline-none"
              >
                <option value="">None</option>
                {data.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-black/40">
          <button
            type="button"
            onClick={() => setIsQuickNoteOpen(false)}
            className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-900 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors"
          >
            Save Note
          </button>
        </div>
      </form>
    </div>
  );
};
