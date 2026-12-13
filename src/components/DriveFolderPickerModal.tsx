import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronRight,
  ExternalLink,
  Folder,
  FolderOpen,
  HardDrive,
  Loader2,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { DriveFolderItem, listDriveFolders } from '../services/driveService';
import { formatRelativeTime } from '../utils/time';
import { GoogleSignInButton } from './StatusIndicators';

declare global {
  interface Window {
    gapi?: {
      load: (name: string, callback: () => void) => void;
    };
    google?: {
      picker?: {
        PickerBuilder: new () => {
          addView: (view: unknown) => unknown;
          setOAuthToken: (token: string) => unknown;
          setCallback: (cb: (data: { action: string; docs?: Array<{ id: string; name: string; url?: string }> }) => void) => unknown;
          setOrigin: (origin: string) => unknown;
          build: () => { setVisible: (v: boolean) => void };
        };
        DocsView: new (viewId?: unknown) => {
          setIncludeFolders: (v: boolean) => unknown;
          setSelectFolderEnabled: (v: boolean) => unknown;
          setMimeTypes: (mime: string) => unknown;
        };
        ViewId: {
          FOLDERS: unknown;
          DOCS: unknown;
        };
        Action: {
          PICKED: string;
        };
      };
    };
  }
}

interface DriveFolderPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (folder: { id: string; name: string; webViewLink: string }) => void;
  title?: string;
  subtitle?: string;
}

export const DriveFolderPickerModal: React.FC<DriveFolderPickerModalProps> = ({
  isOpen,
  onClose,
  onSelect,
  title = 'Select a Google Drive Folder',
  subtitle = 'Link directly to an existing Google Drive folder without duplicating its contents.',
}) => {
  const { accessToken, isConnected, isConnecting, connectGoogleDrive, pushToast } =
    useWorkspace();
  const [folders, setFolders] = useState<DriveFolderItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [breadcrumbs, setBreadcrumbs] = useState<Array<{ id: string | undefined; name: string }>>([
    { id: undefined, name: 'All Folders' },
  ]);

  const currentParentId = breadcrumbs[breadcrumbs.length - 1]?.id;

  const fetchFolders = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const results = await listDriveFolders(accessToken, {
        parentId: search.trim() ? undefined : currentParentId,
        search: search.trim() || undefined,
        pageSize: 60,
      });
      setFolders(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Google Drive folders.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, currentParentId, search]);

  useEffect(() => {
    if (!isOpen || !accessToken) return;
    const timer = window.setTimeout(() => {
      fetchFolders();
    }, search ? 260 : 0);
    return () => window.clearTimeout(timer);
  }, [isOpen, accessToken, fetchFolders, search]);

  const openGoogleNativePicker = () => {
    if (!accessToken) return;
    if (!window.gapi) {
      pushToast('info', 'Use the live folder browser below to pick any Drive folder.');
      return;
    }
    window.gapi.load('picker', () => {
      const pickerNs = window.google?.picker;
      if (!pickerNs) {
        pushToast('info', 'Native Google Picker unavailable here — use the folder list below.');
        return;
      }
      try {
        const pickerOrigin =
          window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
            ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
            : window.location.origin;

        const folderView = new pickerNs.DocsView(pickerNs.ViewId.FOLDERS);
        folderView.setIncludeFolders(true);
        folderView.setSelectFolderEnabled(true);
        folderView.setMimeTypes('application/vnd.google-apps.folder');

        const builder = new pickerNs.PickerBuilder();
        builder.addView(folderView);
        builder.setOAuthToken(accessToken);
        builder.setOrigin(pickerOrigin);
        builder.setCallback((data) => {
          if (data.action === pickerNs.Action.PICKED && data.docs?.[0]) {
            const doc = data.docs[0];
            onSelect({
              id: doc.id,
              name: doc.name,
              webViewLink: doc.url || `https://drive.google.com/drive/folders/${doc.id}`,
            });
            onClose();
          }
        });
        const picker = builder.build();
        picker.setVisible(true);
      } catch {
        pushToast('info', 'Use the built-in Google Drive folder browser below.');
      }
    });
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-zinc-200 dark:border-zinc-800">
          <div>
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-100">
              {title}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
            aria-label="Close folder picker"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isConnected ? (
          <div className="p-10 flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 mb-4">
              <HardDrive className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
              Connect Google Drive to Browse Folders
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mt-1.5 mb-6 leading-relaxed">
              Sign in with Google to browse your existing Drive folders and link them directly to your workspace.
            </p>
            <GoogleSignInButton
              onClick={connectGoogleDrive}
              loading={isConnecting}
              label="Connect Google Drive"
            />
          </div>
        ) : (
          <>
            {/* Search + Native Picker Bar */}
            <div className="px-6 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search folders across your Google Drive..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                />
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={fetchFolders}
                  className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
                  title="Refresh folders"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={openGoogleNativePicker}
                  className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors whitespace-nowrap"
                >
                  Google Picker
                </button>
              </div>
            </div>

            {/* Breadcrumbs */}
            {!search.trim() && (
              <div className="px-6 py-2.5 bg-zinc-50 dark:bg-black/60 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-1.5 overflow-x-auto text-xs">
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={crumb.id || 'root'}>
                    {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />}
                    <button
                      type="button"
                      onClick={() => setBreadcrumbs(breadcrumbs.slice(0, idx + 1))}
                      className={`whitespace-nowrap transition-colors ${
                        idx === breadcrumbs.length - 1
                          ? 'font-semibold text-zinc-900 dark:text-zinc-100'
                          : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {crumb.name}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            )}

            {/* Folder List */}
            <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-900 min-h-[280px]">
              {loading ? (
                <div className="flex items-center justify-center py-16 gap-2.5 text-xs text-zinc-500">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading folders from Google Drive...</span>
                </div>
              ) : error ? (
                <div className="p-8 text-center">
                  <p className="text-xs text-red-600 dark:text-red-400 mb-3">{error}</p>
                  <button
                    type="button"
                    onClick={fetchFolders}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  >
                    Try Again
                  </button>
                </div>
              ) : folders.length === 0 ? (
                <div className="p-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  No folders found in this location.
                </div>
              ) : (
                folders.map((folder) => (
                  <div
                    key={folder.id}
                    className="flex items-center justify-between gap-3 px-6 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <Folder className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSearch('');
                            setBreadcrumbs((prev) => [
                              ...prev,
                              { id: folder.id, name: folder.name },
                            ]);
                          }}
                          className="text-sm font-medium text-zinc-900 dark:text-zinc-100 hover:underline truncate block text-left"
                          title="Open subfolders"
                        >
                          {folder.name}
                        </button>
                        <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                          <span>Modified {formatRelativeTime(folder.modifiedTime)}</span>
                          {folder.shared && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <Users className="w-3 h-3" /> Shared
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSearch('');
                          setBreadcrumbs((prev) => [
                            ...prev,
                            { id: folder.id, name: folder.name },
                          ]);
                        }}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                        title="Browse inside folder"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={folder.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                        title="Open in Google Drive"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          onSelect({
                            id: folder.id,
                            name: folder.name,
                            webViewLink: folder.webViewLink,
                          });
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors whitespace-nowrap"
                      >
                        Select
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
