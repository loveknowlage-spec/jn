import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Code2,
  ExternalLink,
  Folder,
  GripVertical,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { DriveShortcut } from '../types/workspace';
import { DriveFolderPickerModal } from '../components/DriveFolderPickerModal';
import { EmptyState } from '../components/StatusIndicators';
import { formatRelativeTime } from '../utils/time';

const ICON_OPTIONS: Array<{
  id: DriveShortcut['icon'];
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'folder', label: 'Folder', Icon: Folder },
  { id: 'briefcase', label: 'Work', Icon: Briefcase },
  { id: 'code', label: 'Code', Icon: Code2 },
  { id: 'book', label: 'Docs', Icon: BookOpen },
  { id: 'layers', label: 'Design', Icon: Layers },
  { id: 'image', label: 'Media', Icon: ImageIcon },
  { id: 'archive', label: 'Archive', Icon: Archive },
  { id: 'star', label: 'Priority', Icon: Star },
];

const ACCENT_STYLES: Record<DriveShortcut['accent'], string> = {
  neutral: 'text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800',
  emerald: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  sky: 'text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/20',
  amber: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20',
  rose: 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20',
  violet: 'text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/20',
};

export const DriveShortcutsView: React.FC = () => {
  const {
    data,
    syncState,
    addDriveShortcut,
    updateDriveShortcut,
    removeDriveShortcut,
    reorderDriveShortcuts,
  } = useWorkspace();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [editingShortcut, setEditingShortcut] = useState<DriveShortcut | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const shortcuts = useMemo(
    () => [...data.shortcuts].sort((a, b) => a.order - b.order),
    [data.shortcuts]
  );

  const handleMove = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= shortcuts.length) return;
    const ids = shortcuts.map((s) => s.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    reorderDriveShortcuts(ids);
  };

  const handleDropOn = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const ids = shortcuts.map((s) => s.id);
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, draggedId);
    reorderDriveShortcuts(ids);
    setDraggedId(null);
  };

  const getIconComponent = (iconName: DriveShortcut['icon']) => {
    return ICON_OPTIONS.find((i) => i.id === iconName)?.Icon || Folder;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-zinc-950 dark:text-white tracking-tight">
            My Drive Shortcuts
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Direct one-click links to your existing Google Drive folders — referenced in place, never duplicated
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="px-3.5 py-2 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" /> Add Drive Folder
        </button>
      </div>

      {/* Built-in Workspace Storage Root Strip */}
      {syncState.folders && (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center shrink-0">
              <HardDrive className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-950 dark:text-white">
                Workspace Root · My Workspace/
              </p>
              <p className="text-[11px] text-zinc-500 truncate">
                Primary Google Drive storage for Projects, Plans, Notes, Tasks, Attachments, and App Data
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={syncState.folders.rootUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              Open My Workspace <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={syncState.folders.appDataUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg text-xs border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              App Data <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      )}

      {/* Shortcuts Grid */}
      {shortcuts.length === 0 ? (
        <EmptyState
          icon={<Folder className="w-5 h-5" />}
          title="No Google Drive folder shortcuts pinned yet"
          description="Select important folders from your Google Drive (clients, design assets, finances, references) to access them with a single click. Removing a shortcut never deletes the original Drive folder."
          actionLabel="Pick Your First Drive Folder"
          onAction={() => setPickerOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shortcuts.map((sc, idx) => {
            const IconComp = getIconComponent(sc.icon);
            return (
              <div
                key={sc.id}
                draggable
                onDragStart={() => setDraggedId(sc.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropOn(sc.id)}
                onDragEnd={() => setDraggedId(null)}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] hover:border-zinc-300 dark:hover:border-zinc-700 p-5 flex flex-col justify-between transition-colors group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                          ACCENT_STYLES[sc.accent] || ACCENT_STYLES.neutral
                        }`}
                      >
                        <IconComp className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-zinc-950 dark:text-white truncate">
                          {sc.name}
                        </h3>
                        <p className="text-[11px] text-zinc-500 font-mono">
                          Pinned {formatRelativeTime(sc.addedAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0 text-zinc-400">
                      <span
                        className="p-1 cursor-grab active:cursor-grabbing"
                        title="Drag to reorder"
                      >
                        <GripVertical className="w-3.5 h-3.5" />
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingShortcut(sc)}
                        className="p-1 rounded hover:text-zinc-950 dark:hover:text-white"
                        title="Customize shortcut"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeDriveShortcut(sc.id)}
                        className="p-1 rounded hover:text-red-500"
                        title="Remove shortcut (keeps original Drive folder)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {sc.note && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-3 line-clamp-2 leading-relaxed">
                      {sc.note}
                    </p>
                  )}
                </div>

                <div className="mt-5 pt-3.5 border-t border-zinc-100 dark:border-zinc-900 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      className="p-1 rounded border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-950 dark:hover:text-white disabled:opacity-30"
                      title="Move earlier"
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === shortcuts.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      className="p-1 rounded border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-950 dark:hover:text-white disabled:opacity-30"
                      title="Move later"
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  <a
                    href={sc.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    Open in Drive <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Drive Folder Picker */}
      <DriveFolderPickerModal
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(folder) => {
          addDriveShortcut({
            driveFolderId: folder.id,
            name: folder.name,
            webViewLink: folder.webViewLink,
            icon: 'folder',
            accent: 'neutral',
          });
        }}
        title="Add Folder to My Drive Shortcuts"
        subtitle="Browse your existing Google Drive folders and pin one for instant access. Folders are referenced directly, never copied."
      />

      {/* Customize Shortcut Modal */}
      {editingShortcut && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateDriveShortcut(editingShortcut.id, {
                name: editingShortcut.name.trim() || 'Drive Folder',
                icon: editingShortcut.icon,
                accent: editingShortcut.accent,
                note: editingShortcut.note?.trim() || undefined,
              });
              setEditingShortcut(null);
            }}
            className="w-full max-w-md rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                Customize Shortcut
              </h2>
              <button
                type="button"
                onClick={() => setEditingShortcut(null)}
                className="p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-zinc-500 mb-1">Display Label</label>
              <input
                type="text"
                value={editingShortcut.name}
                onChange={(e) =>
                  setEditingShortcut({ ...editingShortcut, name: e.target.value })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-500 mb-1.5">Icon</label>
              <div className="grid grid-cols-4 gap-2">
                {ICON_OPTIONS.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setEditingShortcut({ ...editingShortcut, icon: id })}
                    className={`py-2 px-2 rounded-lg border text-xs flex flex-col items-center gap-1 transition-colors ${
                      editingShortcut.icon === id
                        ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-black'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="text-[10px]">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-500 mb-1.5">Accent Tint</label>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(ACCENT_STYLES) as Array<DriveShortcut['accent']>).map(
                  (acc) => (
                    <button
                      key={acc}
                      type="button"
                      onClick={() =>
                        setEditingShortcut({ ...editingShortcut, accent: acc })
                      }
                      className={`px-3 py-1 rounded-md border text-xs capitalize ${
                        editingShortcut.accent === acc
                          ? 'ring-2 ring-zinc-900 dark:ring-white ' + ACCENT_STYLES[acc]
                          : ACCENT_STYLES[acc]
                      }`}
                    >
                      {acc}
                    </button>
                  )
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-500 mb-1">Note (Optional)</label>
              <input
                type="text"
                value={editingShortcut.note || ''}
                onChange={(e) =>
                  setEditingShortcut({ ...editingShortcut, note: e.target.value })
                }
                placeholder="e.g. Contracts & invoices for 2026"
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingShortcut(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs text-zinc-500"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-xs font-medium bg-zinc-950 text-white dark:bg-white dark:text-black"
              >
                Save Shortcut
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
