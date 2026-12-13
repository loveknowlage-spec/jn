import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { User } from 'firebase/auth';
import {
  ActivityEntry,
  ConfirmDialogState,
  CustomReminder,
  DEFAULT_SETTINGS,
  DriveBackupEntry,
  DriveShortcut,
  EMPTY_WORKSPACE_DATA,
  NavigationSection,
  Note,
  Plan,
  Project,
  ProjectAttachment,
  ProjectStatus,
  SyncState,
  Task,
  TaskStatus,
  WorkspaceData,
  WorkspaceSettings,
} from '../types/workspace';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from '../services/authService';
import {
  createBackupSnapshot,
  createProjectFolderInDrive,
  DriveAuthError,
  DriveConflictError,
  ensureWorkspaceFolders,
  listBackups,
  loadWorkspaceFromDrive,
  readBackupSnapshot,
  syncWorkspaceToDrive,
  uploadAttachmentToDrive,
} from '../services/driveService';
import { generateId, toDateInputValue } from '../utils/time';

const CACHE_STORAGE_KEY = 'meridian_workspace_cache_v1';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

interface WorkspaceContextValue {
  // Navigation
  activeSection: NavigationSection;
  setActiveSection: (section: NavigationSection) => void;
  selectedProjectId: string | null;
  openProjectWorkspace: (projectId: string) => void;
  closeProjectWorkspace: () => void;

  // Auth
  user: User | null;
  accessToken: string | null;
  isConnected: boolean;
  isConnecting: boolean;
  connectGoogleDrive: () => Promise<void>;
  disconnectGoogleDrive: () => Promise<void>;

  // Sync
  syncState: SyncState;
  manualSync: (forceOverwrite?: boolean) => Promise<void>;
  resolveConflictUseCloud: () => Promise<void>;
  resolveConflictKeepLocal: () => Promise<void>;
  backups: DriveBackupEntry[];
  refreshBackups: () => Promise<void>;
  createManualBackup: () => Promise<void>;
  restoreFromBackup: (backup: DriveBackupEntry) => void;

  // Data
  data: WorkspaceData;
  setDataFromImport: (imported: WorkspaceData) => void;
  getProjectProgress: (project: Project) => number;

  // CRUD: Projects
  addProject: (input: Omit<Project, 'id' | 'activities' | 'attachments' | 'createdAt' | 'updatedAt'> & { attachments?: ProjectAttachment[] }) => Project;
  updateProject: (id: string, patch: Partial<Project>, activityDetail?: string) => void;
  changeProjectStatus: (id: string, status: ProjectStatus) => void;
  deleteProject: (id: string) => void;
  archiveDeliveredProject: (id: string, finalNotes?: string) => void;
  createDriveFolderForProject: (projectId: string) => Promise<void>;
  attachFileToProject: (projectId: string, file: File) => Promise<void>;
  addLinkAttachmentToProject: (projectId: string, name: string, url: string) => void;
  removeProjectAttachment: (projectId: string, attachmentId: string) => void;

  // CRUD: Tasks
  addTask: (input: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  toggleTaskComplete: (id: string) => void;
  rescheduleTask: (id: string, newDueDate: string) => void;
  deleteTask: (id: string) => void;

  // CRUD: Plans
  addPlan: (input: Omit<Plan, 'id' | 'createdAt' | 'updatedAt'>) => Plan;
  updatePlan: (id: string, patch: Partial<Plan>) => void;
  deletePlan: (id: string) => void;
  convertPlanToProject: (planId: string) => Project | null;

  // CRUD: Notes
  addNote: (input: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => Note;
  updateNote: (id: string, patch: Partial<Note>) => void;
  togglePinNote: (id: string) => void;
  deleteNote: (id: string) => void;

  // CRUD: Drive Shortcuts
  addDriveShortcut: (input: Omit<DriveShortcut, 'id' | 'order' | 'addedAt'>) => DriveShortcut;
  updateDriveShortcut: (id: string, patch: Partial<DriveShortcut>) => void;
  removeDriveShortcut: (id: string) => void;
  reorderDriveShortcuts: (orderedIds: string[]) => void;

  // CRUD: Custom Reminders
  addCustomReminder: (input: Omit<CustomReminder, 'id' | 'dismissed' | 'createdAt'>) => void;
  dismissCustomReminder: (id: string) => void;
  deleteCustomReminder: (id: string) => void;
  dismissSystemAlert: (alertId: string) => void;

  // Settings
  updateSettings: (patch: Partial<WorkspaceSettings>) => void;
  toggleTheme: () => void;

  // Global modals / overlays
  isQuickNoteOpen: boolean;
  setIsQuickNoteOpen: (open: boolean) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  isNotificationsOpen: boolean;
  setIsNotificationsOpen: (open: boolean) => void;
  confirmDialog: ConfirmDialogState | null;
  requestConfirmation: (config: Omit<ConfirmDialogState, 'isOpen'>) => void;
  closeConfirmDialog: () => void;
  toasts: ToastItem[];
  pushToast: (type: ToastItem['type'], message: string) => void;
  dismissToast: (id: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function loadLocalCache(): WorkspaceData {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return EMPTY_WORKSPACE_DATA;
    const parsed = JSON.parse(raw);
    return {
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      plans: Array.isArray(parsed.plans) ? parsed.plans : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      shortcuts: Array.isArray(parsed.shortcuts) ? parsed.shortcuts : [],
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
    };
  } catch {
    return EMPTY_WORKSPACE_DATA;
  }
}

function saveLocalCache(data: WorkspaceData): void {
  try {
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in performance cache
  }
}

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<WorkspaceData>(() => loadLocalCache());
  const [activeSection, setActiveSectionState] = useState<NavigationSection>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);

  const [syncState, setSyncState] = useState<SyncState>({
    status: 'offline-cache',
    lastSyncedAt: null,
    errorMessage: null,
    retryCount: 0,
    pendingChanges: false,
    folders: null,
    revisions: {},
  });

  const [backups, setBackups] = useState<DriveBackupEntry[]>([]);
  const [isQuickNoteOpen, setIsQuickNoteOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dataRef = useRef(data);
  dataRef.current = data;

  const syncStateRef = useRef(syncState);
  syncStateRef.current = syncState;

  const syncTimerRef = useRef<number | null>(null);
  const isSyncingRef = useRef(false);

  const pushToast = useCallback((type: ToastItem['type'], message: string) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const requestConfirmation = useCallback((config: Omit<ConfirmDialogState, 'isOpen'>) => {
    setConfirmDialog({ ...config, isOpen: true });
  }, []);

  const closeConfirmDialog = useCallback(() => {
    setConfirmDialog(null);
  }, []);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (data.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [data.settings.theme]);

  // Local performance cache update
  useEffect(() => {
    saveLocalCache(data);
  }, [data]);

  // Global keyboard shortcuts: Cmd/Ctrl+K for Search, Alt+N for Quick Note
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      } else if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setIsQuickNoteOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const setActiveSection = useCallback((section: NavigationSection) => {
    setActiveSectionState(section);
    setSelectedProjectId(null);
  }, []);

  const openProjectWorkspace = useCallback((projectId: string) => {
    setSelectedProjectId(projectId);
    setActiveSectionState('projects');
  }, []);

  const closeProjectWorkspace = useCallback(() => {
    setSelectedProjectId(null);
  }, []);

  const performSync = useCallback(
    async (forceOverwrite = false, silent = false) => {
      const token = getAccessToken();
      const folders = syncStateRef.current.folders;
      if (!token || !folders) return;
      if (isSyncingRef.current) return;

      isSyncingRef.current = true;
      setSyncState((prev) => ({
        ...prev,
        status: 'syncing',
        errorMessage: null,
      }));

      try {
        const result = await syncWorkspaceToDrive(
          token,
          folders,
          dataRef.current,
          syncStateRef.current.revisions,
          forceOverwrite
        );

        setSyncState((prev) => ({
          ...prev,
          status: 'synced',
          lastSyncedAt: result.syncedAt,
          errorMessage: null,
          retryCount: 0,
          pendingChanges: false,
          revisions: result.revisions,
          conflictDetail: undefined,
        }));
        if (!silent) {
          pushToast('success', 'Workspace synchronized with Google Drive.');
        }
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearAccessToken();
          setAccessToken(null);
          setSyncState((prev) => ({
            ...prev,
            status: 'error',
            errorMessage: err.message,
          }));
          pushToast('warning', 'Google Drive session expired. Please reconnect.');
        } else if (err instanceof DriveConflictError) {
          setSyncState((prev) => ({
            ...prev,
            status: 'conflict',
            errorMessage: `Newer version detected in Google Drive (${err.fileKey}).`,
            conflictDetail: {
              fileKey: err.fileKey,
              localUpdatedAt: err.localUpdatedAt,
              remoteUpdatedAt: err.remoteUpdatedAt,
            },
          }));
          pushToast('warning', 'Sync conflict detected. Choose how to resolve it.');
        } else {
          const message =
            err instanceof Error ? err.message : 'Synchronization failed.';
          setSyncState((prev) => ({
            ...prev,
            status: 'error',
            errorMessage: message,
            retryCount: prev.retryCount + 1,
          }));
          if (!silent) {
            pushToast('error', `Sync failed: ${message}`);
          }
        }
      } finally {
        isSyncingRef.current = false;
      }
    },
    [pushToast]
  );

  const scheduleAutoSync = useCallback(() => {
    setSyncState((prev) => ({ ...prev, pendingChanges: true }));
    if (!getAccessToken() || !syncStateRef.current.folders) return;
    if (!dataRef.current.settings.autoSync) return;

    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      performSync(false, true);
    }, 1200);
  }, [performSync]);

  const mutateData = useCallback(
    (updater: (prev: WorkspaceData) => WorkspaceData, activity?: Omit<ActivityEntry, 'id' | 'timestamp'>) => {
      setData((prev) => {
        const next = updater(prev);
        if (activity) {
          const entry: ActivityEntry = {
            id: generateId('act'),
            timestamp: new Date().toISOString(),
            ...activity,
          };
          return {
            ...next,
            activities: [entry, ...next.activities].slice(0, 200),
          };
        }
        return next;
      });
      scheduleAutoSync();
    },
    [scheduleAutoSync]
  );

  // Initialize Drive workspace after sign-in
  const initializeDriveWorkspace = useCallback(
    async (token: string) => {
      setSyncState((prev) => ({
        ...prev,
        status: 'initializing',
        errorMessage: null,
      }));
      try {
        const folders = await ensureWorkspaceFolders(token);
        const loaded = await loadWorkspaceFromDrive(token, folders);
        const remoteBackups = await listBackups(token, folders);
        setBackups(remoteBackups);

        const localHasItems =
          dataRef.current.projects.length > 0 ||
          dataRef.current.tasks.length > 0 ||
          dataRef.current.plans.length > 0 ||
          dataRef.current.notes.length > 0 ||
          dataRef.current.shortcuts.length > 0;

        if (loaded.hasRemoteData) {
          setData(loaded.data);
          setSyncState({
            status: 'synced',
            lastSyncedAt: new Date().toISOString(),
            errorMessage: null,
            retryCount: 0,
            pendingChanges: false,
            folders,
            revisions: loaded.revisions,
          });
          pushToast('success', 'Loaded your workspace from Google Drive.');
        } else {
          // Brand new Google Drive workspace — write current (or empty) data to App Data/
          const syncRes = await syncWorkspaceToDrive(
            token,
            folders,
            dataRef.current,
            loaded.revisions,
            true
          );
          setSyncState({
            status: 'synced',
            lastSyncedAt: syncRes.syncedAt,
            errorMessage: null,
            retryCount: 0,
            pendingChanges: false,
            folders,
            revisions: syncRes.revisions,
          });
          pushToast(
            'success',
            localHasItems
              ? 'Created My Workspace/ in Google Drive and synced your local items.'
              : 'Initialized My Workspace/ folder structure in Google Drive.'
          );
        }
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearAccessToken();
          setAccessToken(null);
        }
        const message =
          err instanceof Error ? err.message : 'Failed to initialize Google Drive workspace.';
        setSyncState((prev) => ({
          ...prev,
          status: 'error',
          errorMessage: message,
        }));
        pushToast('error', message);
      }
    },
    [pushToast]
  );

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser, token) => {
        setUser(authedUser);
        setAccessToken(token);
      },
      (authedUser) => {
        setUser(authedUser);
        setAccessToken(null);
        setSyncState((prev) => ({
          ...prev,
          status: 'offline-cache',
          folders: null,
        }));
      }
    );
    return unsubscribe;
  }, []);

  const connectGoogleDrive = useCallback(async () => {
    setIsConnecting(true);
    try {
      const session = await googleSignIn();
      setUser(session.user);
      setAccessToken(session.accessToken);
      await initializeDriveWorkspace(session.accessToken);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or failed.';
      if (!msg.includes('popup-closed-by-user')) {
        pushToast('error', msg);
      }
    } finally {
      setIsConnecting(false);
    }
  }, [initializeDriveWorkspace, pushToast]);

  const disconnectGoogleDrive = useCallback(async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setBackups([]);
    setSyncState({
      status: 'offline-cache',
      lastSyncedAt: null,
      errorMessage: null,
      retryCount: 0,
      pendingChanges: false,
      folders: null,
      revisions: {},
    });
    pushToast('info', 'Disconnected from Google Drive.');
  }, [pushToast]);

  const manualSync = useCallback(
    async (forceOverwrite = false) => {
      if (!getAccessToken()) {
        pushToast('warning', 'Connect your Google Drive account to synchronize.');
        return;
      }
      if (!syncStateRef.current.folders) {
        const token = getAccessToken();
        if (token) await initializeDriveWorkspace(token);
        return;
      }
      await performSync(forceOverwrite, false);
    },
    [initializeDriveWorkspace, performSync, pushToast]
  );

  const resolveConflictUseCloud = useCallback(async () => {
    const token = getAccessToken();
    const folders = syncStateRef.current.folders;
    if (!token || !folders) return;
    try {
      setSyncState((prev) => ({ ...prev, status: 'syncing' }));
      const loaded = await loadWorkspaceFromDrive(token, folders);
      setData(loaded.data);
      setSyncState((prev) => ({
        ...prev,
        status: 'synced',
        lastSyncedAt: new Date().toISOString(),
        errorMessage: null,
        pendingChanges: false,
        revisions: loaded.revisions,
        conflictDetail: undefined,
      }));
      pushToast('success', 'Loaded latest version from Google Drive.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to load cloud version.');
    }
  }, [pushToast]);

  const resolveConflictKeepLocal = useCallback(async () => {
    const token = getAccessToken();
    const folders = syncStateRef.current.folders;
    if (!token || !folders) return;
    try {
      // Save cloud snapshot first so nothing is lost
      const remote = await loadWorkspaceFromDrive(token, folders);
      await createBackupSnapshot(token, folders, remote.data, 'pre-conflict');
      await performSync(true, false);
      const updatedBackups = await listBackups(token, folders);
      setBackups(updatedBackups);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Conflict resolution failed.');
    }
  }, [performSync, pushToast]);

  const refreshBackups = useCallback(async () => {
    const token = getAccessToken();
    const folders = syncStateRef.current.folders;
    if (!token || !folders) return;
    const list = await listBackups(token, folders);
    setBackups(list);
  }, []);

  const createManualBackup = useCallback(async () => {
    const token = getAccessToken();
    const folders = syncStateRef.current.folders;
    if (!token || !folders) {
      pushToast('warning', 'Connect Google Drive first to store cloud backups.');
      return;
    }
    try {
      await createBackupSnapshot(token, folders, dataRef.current, 'manual');
      await refreshBackups();
      pushToast('success', 'Backup snapshot saved to My Workspace/App Data/Backups/.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Backup failed.');
    }
  }, [pushToast, refreshBackups]);

  const restoreFromBackup = useCallback(
    (backup: DriveBackupEntry) => {
      requestConfirmation({
        title: 'Restore Workspace Backup?',
        message: `Restore "${backup.name}" from Google Drive?`,
        detail:
          'A safety backup of your current workspace will be saved automatically before restoring.',
        confirmLabel: 'Restore Backup',
        destructive: true,
        onConfirm: async () => {
          const token = getAccessToken();
          const folders = syncStateRef.current.folders;
          if (!token || !folders) return;
          try {
            await createBackupSnapshot(token, folders, dataRef.current, 'pre-restore');
            const restored = await readBackupSnapshot(token, backup.id);
            setData(restored);
            dataRef.current = restored;
            await performSync(true, false);
            await refreshBackups();
            pushToast('success', 'Workspace restored from backup.');
          } catch (err) {
            pushToast('error', err instanceof Error ? err.message : 'Restore failed.');
          }
        },
      });
    },
    [performSync, pushToast, refreshBackups, requestConfirmation]
  );

  const setDataFromImport = useCallback(
    (imported: WorkspaceData) => {
      requestConfirmation({
        title: 'Import Workspace JSON?',
        message: 'Replace your current workspace data with the imported JSON file?',
        detail: `Contains ${imported.projects.length} projects, ${imported.tasks.length} tasks, ${imported.plans.length} plans, and ${imported.notes.length} notes.`,
        confirmLabel: 'Import & Sync',
        destructive: true,
        onConfirm: () => {
          setData(imported);
          dataRef.current = imported;
          scheduleAutoSync();
          pushToast('success', 'Workspace imported successfully.');
        },
      });
    },
    [pushToast, requestConfirmation, scheduleAutoSync]
  );

  const getProjectProgress = useCallback(
    (project: Project): number => {
      if (project.status === 'Completed' || project.status === 'Delivered') {
        return 100;
      }
      if (!project.autoProgress) {
        return Math.max(0, Math.min(100, project.progress));
      }
      const linked = data.tasks.filter((t) => t.projectId === project.id);
      if (linked.length === 0) return Math.max(0, Math.min(100, project.progress));
      const completed = linked.filter((t) => t.status === 'Completed').length;
      return Math.round((completed / linked.length) * 100);
    },
    [data.tasks]
  );

  // --- PROJECT CRUD ---
  const addProject = useCallback(
    (
      input: Omit<Project, 'id' | 'activities' | 'attachments' | 'createdAt' | 'updatedAt'> & {
        attachments?: ProjectAttachment[];
      }
    ): Project => {
      const now = new Date().toISOString();
      const id = generateId('proj');
      const createdActivity: ActivityEntry = {
        id: generateId('act'),
        timestamp: now,
        action: 'Project created',
        entityType: 'project',
        entityId: id,
        entityTitle: input.title,
        detail: `Status: ${input.status} · Priority: ${input.priority}`,
      };
      const project: Project = {
        ...input,
        id,
        attachments: input.attachments || [],
        activities: [createdActivity],
        createdAt: now,
        updatedAt: now,
      };
      mutateData(
        (prev) => ({
          ...prev,
          projects: [project, ...prev.projects],
        }),
        {
          action: 'Created project',
          entityType: 'project',
          entityId: id,
          entityTitle: project.title,
        }
      );
      pushToast('success', `Project "${project.title}" created.`);
      return project;
    },
    [mutateData, pushToast]
  );

  const updateProject = useCallback(
    (id: string, patch: Partial<Project>, activityDetail?: string) => {
      const now = new Date().toISOString();
      mutateData((prev) => {
        const target = prev.projects.find((p) => p.id === id);
        if (!target) return prev;
        const entry: ActivityEntry | null = activityDetail
          ? {
              id: generateId('act'),
              timestamp: now,
              action: activityDetail,
              entityType: 'project',
              entityId: id,
              entityTitle: patch.title || target.title,
            }
          : null;
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === id
              ? {
                  ...p,
                  ...patch,
                  updatedAt: now,
                  activities: entry ? [entry, ...p.activities].slice(0, 80) : p.activities,
                }
              : p
          ),
        };
      });
    },
    [mutateData]
  );

  const changeProjectStatus = useCallback(
    (id: string, status: ProjectStatus) => {
      const now = new Date().toISOString();
      const today = toDateInputValue();
      mutateData(
        (prev) => {
          const target = prev.projects.find((p) => p.id === id);
          if (!target) return prev;
          const patch: Partial<Project> = { status };
          if (status === 'Completed' && !target.completedDate) {
            patch.completedDate = today;
            patch.progress = 100;
          }
          if (status === 'Delivered') {
            patch.completedDate = target.completedDate || today;
            patch.deliveredDate = target.deliveredDate || today;
            patch.progress = 100;
          }
          const entry: ActivityEntry = {
            id: generateId('act'),
            timestamp: now,
            action: `Status changed to ${status}`,
            entityType: 'project',
            entityId: id,
            entityTitle: target.title,
          };
          return {
            ...prev,
            projects: prev.projects.map((p) =>
              p.id === id
                ? {
                    ...p,
                    ...patch,
                    updatedAt: now,
                    activities: [entry, ...p.activities].slice(0, 80),
                  }
                : p
            ),
          };
        },
        {
          action: `Moved project to ${status}`,
          entityType: 'project',
          entityId: id,
          entityTitle: dataRef.current.projects.find((p) => p.id === id)?.title,
        }
      );
    },
    [mutateData]
  );

  const archiveDeliveredProject = useCallback(
    (id: string, finalNotes?: string) => {
      const target = dataRef.current.projects.find((p) => p.id === id);
      if (!target) return;
      const today = toDateInputValue();
      const now = new Date().toISOString();
      mutateData(
        (prev) => ({
          ...prev,
          projects: prev.projects.map((p): Project => {
            if (p.id !== id) return p;
            const archiveEntry: ActivityEntry = {
              id: generateId('act'),
              timestamp: now,
              action: 'Archived as Delivered',
              entityType: 'project',
              entityId: id,
              entityTitle: p.title,
            };
            return {
              ...p,
              status: 'Delivered',
              progress: 100,
              completedDate: p.completedDate || today,
              deliveredDate: today,
              finalNotes: finalNotes ?? p.finalNotes,
              updatedAt: now,
              activities: [archiveEntry, ...p.activities].slice(0, 80),
            };
          }),
        }),
        {
          action: 'Delivered & archived project',
          entityType: 'project',
          entityId: id,
          entityTitle: target.title,
        }
      );
      pushToast('success', `"${target.title}" archived to Delivered Projects.`);
    },
    [mutateData, pushToast]
  );

  const deleteProject = useCallback(
    (id: string) => {
      const target = dataRef.current.projects.find((p) => p.id === id);
      if (!target) return;
      const linkedTaskCount = dataRef.current.tasks.filter((t) => t.projectId === id).length;
      requestConfirmation({
        title: 'Delete Project?',
        message: `Permanently delete "${target.title}" from your workspace?`,
        detail:
          linkedTaskCount > 0
            ? `${linkedTaskCount} associated task(s) will remain in Tasks as standalone items. Any linked Google Drive folder will not be deleted.`
            : 'Any linked Google Drive folder will remain intact in Google Drive.',
        confirmLabel: 'Delete Project',
        destructive: true,
        onConfirm: () => {
          mutateData(
            (prev) => ({
              ...prev,
              projects: prev.projects.filter((p) => p.id !== id),
              tasks: prev.tasks.map((t) =>
                t.projectId === id ? { ...t, projectId: undefined } : t
              ),
              notes: prev.notes.map((n) =>
                n.projectId === id ? { ...n, projectId: undefined } : n
              ),
            }),
            {
              action: 'Deleted project',
              entityType: 'project',
              entityId: id,
              entityTitle: target.title,
            }
          );
          if (selectedProjectId === id) {
            setSelectedProjectId(null);
          }
          pushToast('info', `Project "${target.title}" deleted.`);
        },
      });
    },
    [mutateData, pushToast, requestConfirmation, selectedProjectId]
  );

  const createDriveFolderForProject = useCallback(
    async (projectId: string) => {
      const token = getAccessToken();
      const folders = syncStateRef.current.folders;
      const project = dataRef.current.projects.find((p) => p.id === projectId);
      if (!project) return;
      if (!token || !folders) {
        pushToast('warning', 'Connect Google Drive first to create a project folder.');
        return;
      }
      try {
        const created = await createProjectFolderInDrive(token, folders, project.title);
        updateProject(
          projectId,
          {
            driveFolderId: created.id,
            driveFolderName: created.name,
            driveFolderUrl: created.webViewLink,
          },
          `Created Drive folder "${created.name}"`
        );
        pushToast('success', `Folder "${created.name}" created inside My Workspace/Projects/.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Could not create Drive folder.');
      }
    },
    [pushToast, updateProject]
  );

  const attachFileToProject = useCallback(
    async (projectId: string, file: File) => {
      const token = getAccessToken();
      const folders = syncStateRef.current.folders;
      const project = dataRef.current.projects.find((p) => p.id === projectId);
      if (!project) return;
      if (!token || !folders) {
        pushToast('warning', 'Connect Google Drive to upload file attachments to My Workspace/Attachments/.');
        return;
      }
      try {
        const attachment = await uploadAttachmentToDrive(token, folders, file);
        updateProject(
          projectId,
          { attachments: [attachment, ...project.attachments] },
          `Uploaded attachment "${attachment.name}"`
        );
        pushToast('success', `Uploaded "${attachment.name}" to My Workspace/Attachments/.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Upload failed.');
      }
    },
    [pushToast, updateProject]
  );

  const addLinkAttachmentToProject = useCallback(
    (projectId: string, name: string, url: string) => {
      const project = dataRef.current.projects.find((p) => p.id === projectId);
      if (!project) return;
      const attachment: ProjectAttachment = {
        id: generateId('att'),
        name: name.trim() || url,
        mimeType: 'text/uri-list',
        url: url.startsWith('http') ? url : `https://${url}`,
        uploadedAt: new Date().toISOString(),
      };
      updateProject(
        projectId,
        { attachments: [attachment, ...project.attachments] },
        `Added reference "${attachment.name}"`
      );
      pushToast('success', 'Link attachment added.');
    },
    [pushToast, updateProject]
  );

  const removeProjectAttachment = useCallback(
    (projectId: string, attachmentId: string) => {
      const project = dataRef.current.projects.find((p) => p.id === projectId);
      const att = project?.attachments.find((a) => a.id === attachmentId);
      if (!project || !att) return;
      requestConfirmation({
        title: 'Remove Attachment?',
        message: `Remove "${att.name}" from "${project.title}"?`,
        detail: 'This removes the link from the project record. Files in Google Drive are preserved.',
        confirmLabel: 'Remove',
        destructive: true,
        onConfirm: () => {
          updateProject(
            projectId,
            { attachments: project.attachments.filter((a) => a.id !== attachmentId) },
            `Removed attachment "${att.name}"`
          );
          pushToast('info', 'Attachment removed.');
        },
      });
    },
    [pushToast, requestConfirmation, updateProject]
  );

  // --- TASK CRUD ---
  const addTask = useCallback(
    (input: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Task => {
      const now = new Date().toISOString();
      const task: Task = {
        ...input,
        id: generateId('task'),
        completedAt: input.status === 'Completed' ? now : undefined,
        createdAt: now,
        updatedAt: now,
      };
      mutateData(
        (prev) => ({
          ...prev,
          tasks: [task, ...prev.tasks],
        }),
        {
          action: 'Created task',
          entityType: 'task',
          entityId: task.id,
          entityTitle: task.title,
        }
      );
      pushToast('success', `Task "${task.title}" added.`);
      return task;
    },
    [mutateData, pushToast]
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      const now = new Date().toISOString();
      mutateData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          if (t.id !== id) return t;
          const nextStatus: TaskStatus = patch.status ?? t.status;
          return {
            ...t,
            ...patch,
            completedAt:
              nextStatus === 'Completed'
                ? t.completedAt || now
                : undefined,
            updatedAt: now,
          };
        }),
      }));
    },
    [mutateData]
  );

  const toggleTaskComplete = useCallback(
    (id: string) => {
      const target = dataRef.current.tasks.find((t) => t.id === id);
      if (!target) return;
      const completing = target.status !== 'Completed';
      const now = new Date().toISOString();
      mutateData(
        (prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === id
              ? {
                  ...t,
                  status: completing ? 'Completed' : 'In Progress',
                  completedAt: completing ? now : undefined,
                  updatedAt: now,
                }
              : t
          ),
        }),
        {
          action: completing ? 'Completed task' : 'Reopened task',
          entityType: 'task',
          entityId: id,
          entityTitle: target.title,
        }
      );
    },
    [mutateData]
  );

  const rescheduleTask = useCallback(
    (id: string, newDueDate: string) => {
      const target = dataRef.current.tasks.find((t) => t.id === id);
      if (!target) return;
      updateTask(id, { dueDate: newDueDate });
      pushToast('info', `Rescheduled "${target.title}" to ${newDueDate}.`);
    },
    [pushToast, updateTask]
  );

  const deleteTask = useCallback(
    (id: string) => {
      const target = dataRef.current.tasks.find((t) => t.id === id);
      if (!target) return;
      requestConfirmation({
        title: 'Delete Task?',
        message: `Permanently delete "${target.title}"?`,
        confirmLabel: 'Delete Task',
        destructive: true,
        onConfirm: () => {
          mutateData(
            (prev) => ({
              ...prev,
              tasks: prev.tasks.filter((t) => t.id !== id),
            }),
            {
              action: 'Deleted task',
              entityType: 'task',
              entityId: id,
              entityTitle: target.title,
            }
          );
          pushToast('info', 'Task deleted.');
        },
      });
    },
    [mutateData, pushToast, requestConfirmation]
  );

  // --- PLAN CRUD ---
  const addPlan = useCallback(
    (input: Omit<Plan, 'id' | 'createdAt' | 'updatedAt'>): Plan => {
      const now = new Date().toISOString();
      const plan: Plan = {
        ...input,
        id: generateId('plan'),
        createdAt: now,
        updatedAt: now,
      };
      mutateData(
        (prev) => ({
          ...prev,
          plans: [plan, ...prev.plans],
        }),
        {
          action: 'Created plan',
          entityType: 'plan',
          entityId: plan.id,
          entityTitle: plan.title,
        }
      );
      pushToast('success', `Plan "${plan.title}" saved.`);
      return plan;
    },
    [mutateData, pushToast]
  );

  const updatePlan = useCallback(
    (id: string, patch: Partial<Plan>) => {
      const now = new Date().toISOString();
      mutateData((prev) => ({
        ...prev,
        plans: prev.plans.map((pl) =>
          pl.id === id ? { ...pl, ...patch, updatedAt: now } : pl
        ),
      }));
    },
    [mutateData]
  );

  const deletePlan = useCallback(
    (id: string) => {
      const target = dataRef.current.plans.find((p) => p.id === id);
      if (!target) return;
      requestConfirmation({
        title: 'Delete Plan?',
        message: `Remove "${target.title}" from your future plans?`,
        confirmLabel: 'Delete Plan',
        destructive: true,
        onConfirm: () => {
          mutateData(
            (prev) => ({
              ...prev,
              plans: prev.plans.filter((p) => p.id !== id),
            }),
            {
              action: 'Deleted plan',
              entityType: 'plan',
              entityId: id,
              entityTitle: target.title,
            }
          );
          pushToast('info', 'Plan deleted.');
        },
      });
    },
    [mutateData, pushToast, requestConfirmation]
  );

  const convertPlanToProject = useCallback(
    (planId: string): Project | null => {
      const plan = dataRef.current.plans.find((p) => p.id === planId);
      if (!plan) return null;

      const resourceSection =
        plan.requiredResources.length > 0
          ? `\n\nRequired Resources:\n${plan.requiredResources.map((r) => `- ${r}`).join('\n')}`
          : '';
      const budgetSection =
        plan.estimatedBudget !== undefined && plan.estimatedBudget > 0
          ? `\n\nEstimated Budget: ${plan.budgetCurrency || 'USD'} ${plan.estimatedBudget.toLocaleString()}`
          : '';
      const combinedNotes = `${plan.notes || ''}${resourceSection}${budgetSection}`.trim();

      const attachments: ProjectAttachment[] = plan.referenceLinks.map((link) => ({
        id: generateId('att'),
        name: link.title || link.url,
        mimeType: 'text/uri-list',
        url: link.url,
        uploadedAt: new Date().toISOString(),
      }));

      const project = addProject({
        title: plan.title,
        description: plan.description,
        category: plan.category || 'General',
        startDate: plan.expectedStartDate || toDateInputValue(),
        expectedDeliveryDate: plan.expectedCompletionDate || toDateInputValue(),
        priority: plan.priority,
        status: 'In Progress',
        progress: 0,
        autoProgress: true,
        notes: combinedNotes,
        attachments,
      });

      updatePlan(planId, {
        convertedProjectId: project.id,
        convertedAt: new Date().toISOString(),
      });

      pushToast('success', `Converted "${plan.title}" into an active project.`);
      return project;
    },
    [addProject, pushToast, updatePlan]
  );

  // --- NOTE CRUD ---
  const addNote = useCallback(
    (input: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>): Note => {
      const now = new Date().toISOString();
      const note: Note = {
        ...input,
        id: generateId('note'),
        createdAt: now,
        updatedAt: now,
      };
      mutateData(
        (prev) => ({
          ...prev,
          notes: [note, ...prev.notes],
        }),
        {
          action: 'Created note',
          entityType: 'note',
          entityId: note.id,
          entityTitle: note.title,
        }
      );
      pushToast('success', `Note "${note.title}" saved.`);
      return note;
    },
    [mutateData, pushToast]
  );

  const updateNote = useCallback(
    (id: string, patch: Partial<Note>) => {
      const now = new Date().toISOString();
      mutateData((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          n.id === id ? { ...n, ...patch, updatedAt: now } : n
        ),
      }));
    },
    [mutateData]
  );

  const togglePinNote = useCallback(
    (id: string) => {
      const target = dataRef.current.notes.find((n) => n.id === id);
      if (!target) return;
      updateNote(id, { pinned: !target.pinned });
    },
    [updateNote]
  );

  const deleteNote = useCallback(
    (id: string) => {
      const target = dataRef.current.notes.find((n) => n.id === id);
      if (!target) return;
      requestConfirmation({
        title: 'Delete Note?',
        message: `Permanently delete "${target.title}"?`,
        confirmLabel: 'Delete Note',
        destructive: true,
        onConfirm: () => {
          mutateData(
            (prev) => ({
              ...prev,
              notes: prev.notes.filter((n) => n.id !== id),
            }),
            {
              action: 'Deleted note',
              entityType: 'note',
              entityId: id,
              entityTitle: target.title,
            }
          );
          pushToast('info', 'Note deleted.');
        },
      });
    },
    [mutateData, pushToast, requestConfirmation]
  );

  // --- DRIVE SHORTCUTS CRUD ---
  const addDriveShortcut = useCallback(
    (input: Omit<DriveShortcut, 'id' | 'order' | 'addedAt'>): DriveShortcut => {
      const existing = dataRef.current.shortcuts.find(
        (s) => s.driveFolderId === input.driveFolderId
      );
      if (existing) {
        pushToast('info', `"${input.name}" is already in My Drive Shortcuts.`);
        return existing;
      }
      const shortcut: DriveShortcut = {
        ...input,
        id: generateId('sc'),
        order: dataRef.current.shortcuts.length,
        addedAt: new Date().toISOString(),
      };
      mutateData(
        (prev) => ({
          ...prev,
          shortcuts: [...prev.shortcuts, shortcut],
        }),
        {
          action: 'Pinned Drive folder shortcut',
          entityType: 'shortcut',
          entityId: shortcut.id,
          entityTitle: shortcut.name,
        }
      );
      pushToast('success', `Pinned "${shortcut.name}" to My Drive Shortcuts.`);
      return shortcut;
    },
    [mutateData, pushToast]
  );

  const updateDriveShortcut = useCallback(
    (id: string, patch: Partial<DriveShortcut>) => {
      mutateData((prev) => ({
        ...prev,
        shortcuts: prev.shortcuts.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }));
    },
    [mutateData]
  );

  const removeDriveShortcut = useCallback(
    (id: string) => {
      const target = dataRef.current.shortcuts.find((s) => s.id === id);
      if (!target) return;
      requestConfirmation({
        title: 'Remove Drive Shortcut?',
        message: `Remove "${target.name}" from your dashboard shortcuts?`,
        detail:
          'Safe operation: this only removes the shortcut card. The original folder and its files in Google Drive will NOT be deleted or modified.',
        confirmLabel: 'Remove Shortcut',
        destructive: true,
        onConfirm: () => {
          mutateData(
            (prev) => ({
              ...prev,
              shortcuts: prev.shortcuts
                .filter((s) => s.id !== id)
                .map((s, idx) => ({ ...s, order: idx })),
            }),
            {
              action: 'Removed Drive shortcut',
              entityType: 'shortcut',
              entityId: id,
              entityTitle: target.name,
            }
          );
          pushToast('info', `Removed "${target.name}" shortcut.`);
        },
      });
    },
    [mutateData, pushToast, requestConfirmation]
  );

  const reorderDriveShortcuts = useCallback(
    (orderedIds: string[]) => {
      mutateData((prev) => {
        const map = new Map(prev.shortcuts.map((s) => [s.id, s]));
        const next: DriveShortcut[] = [];
        orderedIds.forEach((id, index) => {
          const item = map.get(id);
          if (item) next.push({ ...item, order: index });
        });
        prev.shortcuts.forEach((s) => {
          if (!orderedIds.includes(s.id)) {
            next.push({ ...s, order: next.length });
          }
        });
        return { ...prev, shortcuts: next };
      });
    },
    [mutateData]
  );

  // --- REMINDERS ---
  const addCustomReminder = useCallback(
    (input: Omit<CustomReminder, 'id' | 'dismissed' | 'createdAt'>) => {
      const reminder: CustomReminder = {
        ...input,
        id: generateId('rem'),
        dismissed: false,
        createdAt: new Date().toISOString(),
      };
      mutateData((prev) => ({
        ...prev,
        reminders: [reminder, ...prev.reminders],
      }));
      pushToast('success', 'Reminder scheduled.');
    },
    [mutateData, pushToast]
  );

  const dismissCustomReminder = useCallback(
    (id: string) => {
      mutateData((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) =>
          r.id === id ? { ...r, dismissed: true } : r
        ),
      }));
    },
    [mutateData]
  );

  const deleteCustomReminder = useCallback(
    (id: string) => {
      mutateData((prev) => ({
        ...prev,
        reminders: prev.reminders.filter((r) => r.id !== id),
      }));
    },
    [mutateData]
  );

  const dismissSystemAlert = useCallback(
    (alertId: string) => {
      mutateData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          dismissedAlertIds: Array.from(
            new Set([...prev.settings.dismissedAlertIds, alertId])
          ),
        },
      }));
    },
    [mutateData]
  );

  // --- SETTINGS ---
  const updateSettings = useCallback(
    (patch: Partial<WorkspaceSettings>) => {
      mutateData((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [mutateData]
  );

  const toggleTheme = useCallback(() => {
    mutateData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  }, [mutateData]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      activeSection,
      setActiveSection,
      selectedProjectId,
      openProjectWorkspace,
      closeProjectWorkspace,
      user,
      accessToken,
      isConnected: Boolean(user && accessToken),
      isConnecting,
      connectGoogleDrive,
      disconnectGoogleDrive,
      syncState,
      manualSync,
      resolveConflictUseCloud,
      resolveConflictKeepLocal,
      backups,
      refreshBackups,
      createManualBackup,
      restoreFromBackup,
      data,
      setDataFromImport,
      getProjectProgress,
      addProject,
      updateProject,
      changeProjectStatus,
      deleteProject,
      archiveDeliveredProject,
      createDriveFolderForProject,
      attachFileToProject,
      addLinkAttachmentToProject,
      removeProjectAttachment,
      addTask,
      updateTask,
      toggleTaskComplete,
      rescheduleTask,
      deleteTask,
      addPlan,
      updatePlan,
      deletePlan,
      convertPlanToProject,
      addNote,
      updateNote,
      togglePinNote,
      deleteNote,
      addDriveShortcut,
      updateDriveShortcut,
      removeDriveShortcut,
      reorderDriveShortcuts,
      addCustomReminder,
      dismissCustomReminder,
      deleteCustomReminder,
      dismissSystemAlert,
      updateSettings,
      toggleTheme,
      isQuickNoteOpen,
      setIsQuickNoteOpen,
      isSearchOpen,
      setIsSearchOpen,
      isNotificationsOpen,
      setIsNotificationsOpen,
      confirmDialog,
      requestConfirmation,
      closeConfirmDialog,
      toasts,
      pushToast,
      dismissToast,
    }),
    [
      activeSection,
      setActiveSection,
      selectedProjectId,
      openProjectWorkspace,
      closeProjectWorkspace,
      user,
      accessToken,
      isConnecting,
      connectGoogleDrive,
      disconnectGoogleDrive,
      syncState,
      manualSync,
      resolveConflictUseCloud,
      resolveConflictKeepLocal,
      backups,
      refreshBackups,
      createManualBackup,
      restoreFromBackup,
      data,
      setDataFromImport,
      getProjectProgress,
      addProject,
      updateProject,
      changeProjectStatus,
      deleteProject,
      archiveDeliveredProject,
      createDriveFolderForProject,
      attachFileToProject,
      addLinkAttachmentToProject,
      removeProjectAttachment,
      addTask,
      updateTask,
      toggleTaskComplete,
      rescheduleTask,
      deleteTask,
      addPlan,
      updatePlan,
      deletePlan,
      convertPlanToProject,
      addNote,
      updateNote,
      togglePinNote,
      deleteNote,
      addDriveShortcut,
      updateDriveShortcut,
      removeDriveShortcut,
      reorderDriveShortcuts,
      addCustomReminder,
      dismissCustomReminder,
      deleteCustomReminder,
      dismissSystemAlert,
      updateSettings,
      toggleTheme,
      isQuickNoteOpen,
      isSearchOpen,
      isNotificationsOpen,
      confirmDialog,
      requestConfirmation,
      closeConfirmDialog,
      toasts,
      pushToast,
      dismissToast,
    ]
  );

  return (
    <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
  );
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
}
