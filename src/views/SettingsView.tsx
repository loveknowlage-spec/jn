import React, { useRef, useState } from 'react';
import {
  Bell,
  Cloud,
  Download,
  ExternalLink,
  Folder,
  HardDrive,
  History,
  LogOut,
  Moon,
  RefreshCw,
  RotateCcw,
  Sun,
  Upload,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { GoogleSignInButton } from '../components/StatusIndicators';
import { formatBytes, formatRelativeTime } from '../utils/time';
import { DEFAULT_SETTINGS, WorkspaceData } from '../types/workspace';

export const SettingsView: React.FC = () => {
  const {
    user,
    isConnected,
    isConnecting,
    connectGoogleDrive,
    disconnectGoogleDrive,
    syncState,
    manualSync,
    backups,
    createManualBackup,
    restoreFromBackup,
    data,
    updateSettings,
    setDataFromImport,
    setActiveSection,
    pushToast,
  } = useWorkspace();

  const [creatingBackup, setCreatingBackup] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      schemaVersion: 1,
      workspace: data,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `meridian-workspace-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('success', 'Exported complete workspace backup as JSON.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const raw = parsed?.workspace || parsed?.data || parsed;
      const imported: WorkspaceData = {
        projects: Array.isArray(raw.projects) ? raw.projects : [],
        tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
        plans: Array.isArray(raw.plans) ? raw.plans : [],
        notes: Array.isArray(raw.notes) ? raw.notes : [],
        shortcuts: Array.isArray(raw.shortcuts) ? raw.shortcuts : [],
        reminders: Array.isArray(raw.reminders) ? raw.reminders : [],
        activities: Array.isArray(raw.activities) ? raw.activities : [],
        settings: { ...DEFAULT_SETTINGS, ...(raw.settings || {}) },
      };
      setDataFromImport(imported);
    } catch {
      pushToast('error', 'Invalid JSON backup file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-white tracking-tight">
          Settings
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          Google account connection, Google Drive storage, synchronization, appearance, reminders, and JSON backups
        </p>
      </div>

      {/* 1. Google Account & Drive Connection */}
      <section className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100 dark:border-zinc-900">
          <div className="flex items-center gap-3">
            <HardDrive className="w-5 h-5 text-zinc-700 dark:text-zinc-300" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                Google Account &amp; Drive Storage
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Primary storage backend inside your own Google Drive
              </p>
            </div>
          </div>

          {isConnected ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={connectGoogleDrive}
                disabled={isConnecting}
                className="px-3 py-1.5 rounded-lg text-xs border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                Reconnect
              </button>
              <button
                type="button"
                onClick={disconnectGoogleDrive}
                className="px-3 py-1.5 rounded-lg text-xs border border-zinc-200 dark:border-zinc-800 text-red-600 dark:text-red-400 hover:bg-red-500/10 inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" /> Disconnect
              </button>
            </div>
          ) : (
            <GoogleSignInButton
              onClick={connectGoogleDrive}
              loading={isConnecting}
              label="Sign in with Google"
            />
          )}
        </div>

        {isConnected && user ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Google Account'}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full border border-zinc-200 dark:border-zinc-800 object-cover"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-zinc-900 text-white dark:bg-zinc-100 dark:text-black flex items-center justify-center text-sm font-semibold">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div>
                <p className="text-sm font-medium text-zinc-950 dark:text-white">
                  {user.displayName || 'Google Account'}
                </p>
                <p className="text-xs text-zinc-500 font-mono">{user.email}</p>
              </div>
            </div>

            {/* Drive Storage Folder Map */}
            {syncState.folders && (
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Google Drive Storage Architecture
                    </p>
                    <p className="text-[11px] font-mono text-zinc-500 mt-0.5">
                      My Workspace / App Data / projects.json · tasks.json · plans.json · notes.json · workspace-settings.json
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={syncState.folders.rootUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-md text-xs border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] hover:border-zinc-400 inline-flex items-center gap-1"
                    >
                      Open Root <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={syncState.folders.appDataUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-md text-xs border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] hover:border-zinc-400 inline-flex items-center gap-1"
                    >
                      App Data <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono text-zinc-500 pt-2 border-t border-zinc-200/80 dark:border-zinc-800/80">
                  <span>/Projects</span>
                  <span>/Plans</span>
                  <span>/Notes</span>
                  <span>/Tasks</span>
                  <span>/Completed Projects</span>
                  <span>/Attachments</span>
                  <span>/App Data</span>
                  <span>/App Data/Backups</span>
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            Currently operating in temporary local browser cache. Sign in with Google above to store all workspace data persistently in your own Google Drive and access it across sessions and devices.
          </p>
        )}
      </section>

      {/* 2. Synchronization & Cloud Backups */}
      <section className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-zinc-900">
          <div className="flex items-center gap-3">
            <Cloud className="w-5 h-5 text-zinc-700 dark:text-zinc-300" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
                Synchronization &amp; Version History
              </h2>
              <p className="text-xs text-zinc-500 font-mono mt-0.5">
                Last synchronized: {formatRelativeTime(syncState.lastSyncedAt)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => manualSync(false)}
              disabled={!isConnected || syncState.status === 'syncing'}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-950 text-white dark:bg-white dark:text-black hover:opacity-90 disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${syncState.status === 'syncing' ? 'animate-spin' : ''}`}
              />
              Sync Now
            </button>
            <button
              type="button"
              onClick={async () => {
                setCreatingBackup(true);
                try {
                  await createManualBackup();
                } finally {
                  setCreatingBackup(false);
                }
              }}
              disabled={!isConnected || creatingBackup}
              className="px-3.5 py-1.5 rounded-lg text-xs border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              <History className="w-3.5 h-3.5" />
              {creatingBackup ? 'Saving...' : 'Save Snapshot'}
            </button>
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
              Automatic Synchronization
            </p>
            <p className="text-[11px] text-zinc-500">
              Automatically save every creation, edit, and deletion to Google Drive with retry protection
            </p>
          </div>
          <input
            type="checkbox"
            checked={data.settings.autoSync}
            onChange={(e) => updateSettings({ autoSync: e.target.checked })}
            className="w-4 h-4 accent-zinc-900 dark:accent-white"
          />
        </label>

        {syncState.errorMessage && (
          <p className="text-xs text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-3">
            {syncState.errorMessage}
          </p>
        )}

        {/* Drive Backup Snapshots */}
        {isConnected && (
          <div className="pt-3 border-t border-zinc-100 dark:border-zinc-900 space-y-2.5">
            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Google Drive Recovery Snapshots ({backups.length})
            </p>
            {backups.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No snapshots created yet. Click &quot;Save Snapshot&quot; above to store a timestamped recovery point in Google Drive.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg">
                {backups.slice(0, 6).map((b) => (
                  <div
                    key={b.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-zinc-800 dark:text-zinc-200 truncate">
                        {b.name}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {formatRelativeTime(b.createdTime)} · {formatBytes(Number(b.size))}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => restoreFromBackup(b)}
                      className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 inline-flex items-center gap-1 shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" /> Restore
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. Connected Folder Shortcuts Management */}
      <section className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Folder className="w-5 h-5 text-zinc-700 dark:text-zinc-300" />
          <div>
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
              Connected Drive Shortcuts
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5 font-mono tabular-nums">
              {data.shortcuts.length} pinned Google Drive {data.shortcuts.length === 1 ? 'folder' : 'folders'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActiveSection('shortcuts')}
          className="px-3.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
        >
          Manage Shortcuts
        </button>
      </section>

      {/* 4. Theme & Dashboard Customization */}
      <section className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-6 space-y-5">
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-white pb-3 border-b border-zinc-100 dark:border-zinc-900">
          Appearance &amp; Dashboard Customization
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
              Color Theme
            </p>
            <p className="text-[11px] text-zinc-500">
              Switch between Pure Black OLED Mode and Crisp Light Mode
            </p>
          </div>
          <div className="inline-flex p-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-black">
            <button
              type="button"
              onClick={() => updateSettings({ theme: 'dark' })}
              className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 ${
                data.settings.theme === 'dark'
                  ? 'bg-zinc-950 text-white dark:bg-zinc-800'
                  : 'text-zinc-500'
              }`}
            >
              <Moon className="w-3.5 h-3.5" /> Pure Black
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ theme: 'light' })}
              className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 ${
                data.settings.theme === 'light'
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-500'
              }`}
            >
              <Sun className="w-3.5 h-3.5" /> Light
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
              Preferred Display Name
            </p>
            <p className="text-[11px] text-zinc-500">
              Personalize your homepage greeting
            </p>
          </div>
          <input
            type="text"
            value={data.settings.displayNameOverride}
            onChange={(e) =>
              updateSettings({ displayNameOverride: e.target.value })
            }
            placeholder={user?.displayName?.split(' ')[0] || 'Your name'}
            className="w-full sm:w-56 px-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-950 dark:text-zinc-100 focus:outline-none"
          />
        </div>

        <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-900">
          {[
            {
              key: 'showChartsOnDashboard' as const,
              label: 'Show Productivity Chart on Dashboard',
            },
            {
              key: 'showPinnedNotesOnDashboard' as const,
              label: 'Show Pinned Notes on Dashboard',
            },
            {
              key: 'showShortcutsOnDashboard' as const,
              label: 'Show My Drive Shortcuts on Dashboard',
            },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between gap-3 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer"
            >
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={data.settings[item.key]}
                onChange={(e) =>
                  updateSettings({ [item.key]: e.target.checked })
                }
                className="w-4 h-4 accent-zinc-900 dark:accent-white"
              />
            </label>
          ))}
        </div>
      </section>

      {/* 5. Reminder Preferences */}
      <section className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-6 space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-100 dark:border-zinc-900">
          <Bell className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
            Reminder &amp; Notification Preferences
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
              Upcoming Deadline Lead Time (Days)
            </p>
            <p className="text-[11px] text-zinc-500">
              Alert inside the workspace when project or task deadlines are within this many days
            </p>
          </div>
          <input
            type="number"
            min={1}
            max={14}
            value={data.settings.reminderLeadDays}
            onChange={(e) =>
              updateSettings({
                reminderLeadDays: Math.max(1, Math.min(14, Number(e.target.value) || 3)),
              })
            }
            className="w-20 px-3 py-1.5 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black"
          />
        </div>

        <label className="flex items-center justify-between gap-3 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
          <span>Show overdue task &amp; deadline alerts in Reminders panel</span>
          <input
            type="checkbox"
            checked={data.settings.showOverdueAlerts}
            onChange={(e) => updateSettings({ showOverdueAlerts: e.target.checked })}
            className="w-4 h-4 accent-zinc-900 dark:accent-white"
          />
        </label>

        <p className="text-[11px] text-zinc-500 pt-1">
          Note: Reminders and alerts are evaluated live inside the website while open. No background push notifications are sent when the website is closed.
        </p>
      </section>

      {/* 6. Export & Import JSON Backup */}
      <section className="rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#09090b] p-6 space-y-4">
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-white pb-3 border-b border-zinc-100 dark:border-zinc-900">
          Export &amp; Local Backup
        </h2>
        <p className="text-xs text-zinc-500 leading-relaxed">
          Download a complete JSON snapshot of your projects, tasks, plans, notes, shortcuts, reminders, and settings at any time, or restore from a previously exported file.
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="px-4 py-2 rounded-lg text-xs font-medium bg-zinc-950 text-white dark:bg-white dark:text-black hover:opacity-90 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export All Data as JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 inline-flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" /> Import JSON Backup
          </button>
        </div>
      </section>
    </div>
  );
};
