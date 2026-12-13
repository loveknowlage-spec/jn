export type Priority = 'Low' | 'Medium' | 'High' | 'Critical';

export type ProjectStatus =
  | 'Upcoming'
  | 'Planning'
  | 'In Progress'
  | 'On Hold'
  | 'Pending'
  | 'Completed'
  | 'Delivered'
  | 'Cancelled';

export type TaskStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Waiting'
  | 'Pending'
  | 'Completed';

export type NavigationSection =
  | 'dashboard'
  | 'projects'
  | 'tasks'
  | 'pending'
  | 'plans'
  | 'delivered'
  | 'notes'
  | 'shortcuts'
  | 'calendar'
  | 'settings';

export interface ProjectAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes?: number;
  driveFileId?: string;
  url: string;
  uploadedAt: string;
}

export interface ActivityEntry {
  id: string;
  timestamp: string;
  action: string;
  entityType: 'project' | 'task' | 'plan' | 'note' | 'shortcut' | 'sync';
  entityId?: string;
  entityTitle?: string;
  detail?: string;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  category: string;
  startDate: string; // YYYY-MM-DD
  expectedDeliveryDate: string; // YYYY-MM-DD
  completedDate?: string;
  deliveredDate?: string;
  priority: Priority;
  status: ProjectStatus;
  progress: number; // 0-100
  autoProgress: boolean; // compute progress from associated tasks when true
  driveFolderId?: string;
  driveFolderName?: string;
  driveFolderUrl?: string;
  notes: string;
  finalNotes?: string;
  attachments: ProjectAttachment[];
  activities: ActivityEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  projectId?: string;
  assignee?: string;
  priority: Priority;
  dueDate: string; // YYYY-MM-DD or ISO datetime
  status: TaskStatus;
  estimatedMinutes: number;
  actualMinutes: number;
  waitingFor?: string;
  notes: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlanLink {
  id: string;
  title: string;
  url: string;
}

export interface Plan {
  id: string;
  title: string;
  description: string;
  expectedStartDate: string;
  expectedCompletionDate: string;
  priority: Priority;
  category: string;
  requiredResources: string[];
  estimatedBudget?: number;
  budgetCurrency?: string;
  notes: string;
  referenceLinks: PlanLink[];
  convertedProjectId?: string;
  convertedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface NoteLink {
  id: string;
  label: string;
  url: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  pinned: boolean;
  projectId?: string;
  checklist: NoteChecklistItem[];
  links: NoteLink[];
  createdAt: string;
  updatedAt: string;
}

export interface DriveShortcut {
  id: string;
  driveFolderId: string;
  name: string;
  webViewLink: string;
  icon: 'folder' | 'briefcase' | 'code' | 'book' | 'archive' | 'layers' | 'star' | 'image';
  accent: 'neutral' | 'emerald' | 'sky' | 'amber' | 'rose' | 'violet';
  note?: string;
  order: number;
  addedAt: string;
}

export interface CustomReminder {
  id: string;
  title: string;
  dueAt: string; // ISO string
  linkedType?: 'project' | 'task' | 'plan' | 'note';
  linkedId?: string;
  dismissed: boolean;
  createdAt: string;
}

export interface WorkspaceSettings {
  theme: 'dark' | 'light';
  autoSync: boolean;
  reminderLeadDays: number;
  showOverdueAlerts: boolean;
  showChartsOnDashboard: boolean;
  showPinnedNotesOnDashboard: boolean;
  showShortcutsOnDashboard: boolean;
  displayNameOverride: string;
  dismissedAlertIds: string[];
}

export interface WorkspaceData {
  projects: Project[];
  tasks: Task[];
  plans: Plan[];
  notes: Note[];
  shortcuts: DriveShortcut[];
  reminders: CustomReminder[];
  activities: ActivityEntry[];
  settings: WorkspaceSettings;
}

export interface DriveFolderMap {
  rootId: string;
  rootUrl: string;
  projectsId: string;
  plansId: string;
  notesId: string;
  tasksId: string;
  completedProjectsId: string;
  attachmentsId: string;
  appDataId: string;
  appDataUrl: string;
  backupsId: string;
}

export interface DriveBackupEntry {
  id: string;
  name: string;
  createdTime: string;
  size?: string;
  webViewLink?: string;
}

export interface DriveEnvelope<T> {
  schemaVersion: number;
  updatedAt: string;
  revision: number;
  data: T;
}

export interface SyncState {
  status: 'idle' | 'initializing' | 'syncing' | 'synced' | 'error' | 'conflict' | 'offline-cache';
  lastSyncedAt: string | null;
  errorMessage: string | null;
  retryCount: number;
  pendingChanges: boolean;
  folders: DriveFolderMap | null;
  revisions: Record<string, number>;
  conflictDetail?: {
    fileKey: string;
    localUpdatedAt: string;
    remoteUpdatedAt: string;
  };
}

export interface ConfirmDialogState {
  isOpen: boolean;
  title: string;
  message: string;
  detail?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}

export const PROJECT_STATUSES: ProjectStatus[] = [
  'Upcoming',
  'Planning',
  'In Progress',
  'On Hold',
  'Pending',
  'Completed',
  'Delivered',
  'Cancelled',
];

export const TASK_STATUSES: TaskStatus[] = [
  'Not Started',
  'In Progress',
  'Waiting',
  'Pending',
  'Completed',
];

export const PRIORITIES: Priority[] = ['Low', 'Medium', 'High', 'Critical'];

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  theme: 'dark',
  autoSync: true,
  reminderLeadDays: 3,
  showOverdueAlerts: true,
  showChartsOnDashboard: true,
  showPinnedNotesOnDashboard: true,
  showShortcutsOnDashboard: true,
  displayNameOverride: '',
  dismissedAlertIds: [],
};

export const EMPTY_WORKSPACE_DATA: WorkspaceData = {
  projects: [],
  tasks: [],
  plans: [],
  notes: [],
  shortcuts: [],
  reminders: [],
  activities: [],
  settings: DEFAULT_SETTINGS,
};
