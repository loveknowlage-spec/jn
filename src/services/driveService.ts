import {
  DEFAULT_SETTINGS,
  DriveBackupEntry,
  DriveEnvelope,
  DriveFolderMap,
  EMPTY_WORKSPACE_DATA,
  ProjectAttachment,
  WorkspaceData,
} from '../types/workspace';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

export interface DriveFolderItem {
  id: string;
  name: string;
  webViewLink: string;
  modifiedTime?: string;
  shared?: boolean;
  parents?: string[];
  folderColorRgb?: string;
}

export class DriveAuthError extends Error {
  constructor(message = 'Your Google Drive session has expired. Please reconnect your Google account.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export class DriveConflictError extends Error {
  fileKey: string;
  localUpdatedAt: string;
  remoteUpdatedAt: string;

  constructor(fileKey: string, localUpdatedAt: string, remoteUpdatedAt: string) {
    super(`Remote changes detected in ${fileKey}`);
    this.name = 'DriveConflictError';
    this.fileKey = fileKey;
    this.localUpdatedAt = localUpdatedAt;
    this.remoteUpdatedAt = remoteUpdatedAt;
  }
}

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  maxRetries = 3
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, options);
      if (res.status === 401) {
        throw new DriveAuthError();
      }
      if (res.status === 429 || res.status >= 500) {
        if (attempt < maxRetries) {
          const delay = Math.min(1000 * Math.pow(2, attempt), 6000);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
      }
      return res;
    } catch (err) {
      if (err instanceof DriveAuthError) throw err;
      lastError = err;
      if (attempt < maxRetries) {
        const delay = Math.min(1000 * Math.pow(2, attempt), 6000);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Network error while communicating with Google Drive.');
}

function escapeQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function findFolder(
  token: string,
  name: string,
  parentId?: string
): Promise<{ id: string; webViewLink: string } | null> {
  const clauses = [
    `mimeType='${FOLDER_MIME}'`,
    `name='${escapeQueryValue(name)}'`,
    'trashed=false',
  ];
  if (parentId) {
    clauses.push(`'${parentId}' in parents`);
  } else {
    clauses.push(`'root' in parents`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    fields: 'files(id,name,webViewLink)',
    spaces: 'drive',
    pageSize: '5',
  });

  const res = await fetchWithRetry(`${DRIVE_API}/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Drive search failed (${res.status}): ${errText}`);
  }

  const json = await res.json();
  const match = json.files?.[0];
  if (!match) return null;
  return {
    id: match.id,
    webViewLink: match.webViewLink || `https://drive.google.com/drive/folders/${match.id}`,
  };
}

async function createFolder(
  token: string,
  name: string,
  parentId?: string
): Promise<{ id: string; webViewLink: string }> {
  const metadata: Record<string, unknown> = {
    name,
    mimeType: FOLDER_MIME,
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const res = await fetchWithRetry(`${DRIVE_API}/files?fields=id,name,webViewLink`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(metadata),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Failed to create folder "${name}" (${res.status}): ${errText}`);
  }

  const file = await res.json();
  return {
    id: file.id,
    webViewLink: file.webViewLink || `https://drive.google.com/drive/folders/${file.id}`,
  };
}

async function findOrCreateFolder(
  token: string,
  name: string,
  parentId?: string
): Promise<{ id: string; webViewLink: string }> {
  const existing = await findFolder(token, name, parentId);
  if (existing) return existing;
  return createFolder(token, name, parentId);
}

/**
 * Ensures the complete "My Workspace/" folder architecture exists in Google Drive:
 * My Workspace/
 *   ├── Projects/
 *   ├── Plans/
 *   ├── Notes/
 *   ├── Tasks/
 *   ├── Completed Projects/
 *   ├── Attachments/
 *   └── App Data/
 *         └── Backups/
 */
export async function ensureWorkspaceFolders(token: string): Promise<DriveFolderMap> {
  const root = await findOrCreateFolder(token, 'My Workspace');

  const [projects, plans, notes, tasks, completedProjects, attachments, appData] =
    await Promise.all([
      findOrCreateFolder(token, 'Projects', root.id),
      findOrCreateFolder(token, 'Plans', root.id),
      findOrCreateFolder(token, 'Notes', root.id),
      findOrCreateFolder(token, 'Tasks', root.id),
      findOrCreateFolder(token, 'Completed Projects', root.id),
      findOrCreateFolder(token, 'Attachments', root.id),
      findOrCreateFolder(token, 'App Data', root.id),
    ]);

  const backups = await findOrCreateFolder(token, 'Backups', appData.id);

  return {
    rootId: root.id,
    rootUrl: root.webViewLink,
    projectsId: projects.id,
    plansId: plans.id,
    notesId: notes.id,
    tasksId: tasks.id,
    completedProjectsId: completedProjects.id,
    attachmentsId: attachments.id,
    appDataId: appData.id,
    appDataUrl: appData.webViewLink,
    backupsId: backups.id,
  };
}

async function findJsonFile(
  token: string,
  parentId: string,
  fileName: string
): Promise<{ id: string; modifiedTime?: string } | null> {
  const params = new URLSearchParams({
    q: `'${parentId}' in parents and name='${escapeQueryValue(fileName)}' and trashed=false`,
    fields: 'files(id,name,modifiedTime)',
    spaces: 'drive',
    pageSize: '5',
  });

  const res = await fetchWithRetry(`${DRIVE_API}/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.files?.[0] || null;
}

async function readJsonFile<T>(
  token: string,
  fileId: string
): Promise<DriveEnvelope<T> | null> {
  const res = await fetchWithRetry(`${DRIVE_API}/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  try {
    const parsed = await res.json();
    if (parsed && typeof parsed === 'object' && 'data' in parsed && 'revision' in parsed) {
      return parsed as DriveEnvelope<T>;
    }
    return {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      revision: 1,
      data: parsed as T,
    };
  } catch {
    return null;
  }
}

async function writeJsonFile<T>(
  token: string,
  parentId: string,
  fileName: string,
  data: T,
  knownRevision: number,
  forceOverwrite = false
): Promise<{ fileId: string; revision: number; updatedAt: string }> {
  const existing = await findJsonFile(token, parentId, fileName);
  const nowIso = new Date().toISOString();

  if (existing && !forceOverwrite && knownRevision > 0) {
    const remote = await readJsonFile<T>(token, existing.id);
    if (remote && remote.revision > knownRevision) {
      throw new DriveConflictError(fileName, nowIso, remote.updatedAt);
    }
  }

  const nextRevision = knownRevision + 1;
  const envelope: DriveEnvelope<T> = {
    schemaVersion: 1,
    updatedAt: nowIso,
    revision: nextRevision,
    data,
  };
  const jsonBody = JSON.stringify(envelope, null, 2);

  if (existing) {
    const res = await fetchWithRetry(
      `${DRIVE_UPLOAD_API}/files/${existing.id}?uploadType=media&fields=id,modifiedTime`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: jsonBody,
      }
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Failed to update ${fileName} (${res.status}): ${errText}`);
    }
    return { fileId: existing.id, revision: nextRevision, updatedAt: nowIso };
  }

  const boundary = 'meridian_drive_boundary_' + Date.now().toString(36);
  const metadata = JSON.stringify({
    name: fileName,
    mimeType: 'application/json',
    parents: [parentId],
  });

  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    metadata,
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    jsonBody,
    `--${boundary}--`,
  ].join('\r\n');

  const res = await fetchWithRetry(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,modifiedTime`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Failed to create ${fileName} (${res.status}): ${errText}`);
  }
  const created = await res.json();
  return { fileId: created.id, revision: nextRevision, updatedAt: nowIso };
}

interface WorkspaceSettingsFilePayload {
  settings: WorkspaceData['settings'];
  shortcuts: WorkspaceData['shortcuts'];
  reminders: WorkspaceData['reminders'];
  activities: WorkspaceData['activities'];
}

export async function loadWorkspaceFromDrive(
  token: string,
  folders: DriveFolderMap
): Promise<{
  data: WorkspaceData;
  revisions: Record<string, number>;
  hasRemoteData: boolean;
}> {
  const [projectsFile, tasksFile, plansFile, notesFile, settingsFile] = await Promise.all([
    findJsonFile(token, folders.appDataId, 'projects.json'),
    findJsonFile(token, folders.appDataId, 'tasks.json'),
    findJsonFile(token, folders.appDataId, 'plans.json'),
    findJsonFile(token, folders.appDataId, 'notes.json'),
    findJsonFile(token, folders.appDataId, 'workspace-settings.json'),
  ]);

  const hasRemoteData = Boolean(
    projectsFile || tasksFile || plansFile || notesFile || settingsFile
  );

  const [projectsEnv, tasksEnv, plansEnv, notesEnv, settingsEnv] = await Promise.all([
    projectsFile ? readJsonFile<WorkspaceData['projects']>(token, projectsFile.id) : null,
    tasksFile ? readJsonFile<WorkspaceData['tasks']>(token, tasksFile.id) : null,
    plansFile ? readJsonFile<WorkspaceData['plans']>(token, plansFile.id) : null,
    notesFile ? readJsonFile<WorkspaceData['notes']>(token, notesFile.id) : null,
    settingsFile
      ? readJsonFile<WorkspaceSettingsFilePayload>(token, settingsFile.id)
      : null,
  ]);

  const revisions: Record<string, number> = {
    'projects.json': projectsEnv?.revision ?? 0,
    'tasks.json': tasksEnv?.revision ?? 0,
    'plans.json': plansEnv?.revision ?? 0,
    'notes.json': notesEnv?.revision ?? 0,
    'workspace-settings.json': settingsEnv?.revision ?? 0,
  };

  const data: WorkspaceData = {
    projects: Array.isArray(projectsEnv?.data) ? projectsEnv.data : EMPTY_WORKSPACE_DATA.projects,
    tasks: Array.isArray(tasksEnv?.data) ? tasksEnv.data : EMPTY_WORKSPACE_DATA.tasks,
    plans: Array.isArray(plansEnv?.data) ? plansEnv.data : EMPTY_WORKSPACE_DATA.plans,
    notes: Array.isArray(notesEnv?.data) ? notesEnv.data : EMPTY_WORKSPACE_DATA.notes,
    shortcuts: Array.isArray(settingsEnv?.data?.shortcuts) ? settingsEnv.data.shortcuts : [],
    reminders: Array.isArray(settingsEnv?.data?.reminders) ? settingsEnv.data.reminders : [],
    activities: Array.isArray(settingsEnv?.data?.activities) ? settingsEnv.data.activities : [],
    settings: {
      ...DEFAULT_SETTINGS,
      ...(settingsEnv?.data?.settings ?? {}),
    },
  };

  return { data, revisions, hasRemoteData };
}

export async function syncWorkspaceToDrive(
  token: string,
  folders: DriveFolderMap,
  data: WorkspaceData,
  revisions: Record<string, number>,
  forceOverwrite = false
): Promise<{ revisions: Record<string, number>; syncedAt: string }> {
  const settingsPayload: WorkspaceSettingsFilePayload = {
    settings: data.settings,
    shortcuts: data.shortcuts,
    reminders: data.reminders,
    activities: data.activities.slice(0, 200),
  };

  const [pRes, tRes, plRes, nRes, sRes] = await Promise.all([
    writeJsonFile(token, folders.appDataId, 'projects.json', data.projects, revisions['projects.json'] || 0, forceOverwrite),
    writeJsonFile(token, folders.appDataId, 'tasks.json', data.tasks, revisions['tasks.json'] || 0, forceOverwrite),
    writeJsonFile(token, folders.appDataId, 'plans.json', data.plans, revisions['plans.json'] || 0, forceOverwrite),
    writeJsonFile(token, folders.appDataId, 'notes.json', data.notes, revisions['notes.json'] || 0, forceOverwrite),
    writeJsonFile(
      token,
      folders.appDataId,
      'workspace-settings.json',
      settingsPayload,
      revisions['workspace-settings.json'] || 0,
      forceOverwrite
    ),
  ]);

  return {
    revisions: {
      'projects.json': pRes.revision,
      'tasks.json': tRes.revision,
      'plans.json': plRes.revision,
      'notes.json': nRes.revision,
      'workspace-settings.json': sRes.revision,
    },
    syncedAt: new Date().toISOString(),
  };
}

export async function createBackupSnapshot(
  token: string,
  folders: DriveFolderMap,
  data: WorkspaceData,
  label = 'snapshot'
): Promise<DriveBackupEntry> {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `workspace-backup-${label}-${stamp}.json`;
  const boundary = 'meridian_backup_' + Date.now().toString(36);
  const metadata = JSON.stringify({
    name: fileName,
    mimeType: 'application/json',
    parents: [folders.backupsId],
  });
  const body = JSON.stringify(
    {
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      label,
      data,
    },
    null,
    2
  );

  const multipart = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    metadata,
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    body,
    `--${boundary}--`,
  ].join('\r\n');

  const res = await fetchWithRetry(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,createdTime,size,webViewLink`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipart,
    }
  );
  if (!res.ok) {
    throw new Error('Could not create backup snapshot in Google Drive.');
  }
  return await res.json();
}

export async function listBackups(
  token: string,
  folders: DriveFolderMap
): Promise<DriveBackupEntry[]> {
  const params = new URLSearchParams({
    q: `'${folders.backupsId}' in parents and trashed=false`,
    fields: 'files(id,name,createdTime,size,webViewLink)',
    orderBy: 'createdTime desc',
    pageSize: '20',
  });
  const res = await fetchWithRetry(`${DRIVE_API}/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return [];
  const json = await res.json();
  return json.files || [];
}

export async function readBackupSnapshot(
  token: string,
  fileId: string
): Promise<WorkspaceData> {
  const res = await fetchWithRetry(`${DRIVE_API}/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Could not download backup file from Google Drive.');
  }
  const parsed = await res.json();
  const payload = parsed?.data ? parsed.data : parsed;
  return {
    projects: Array.isArray(payload.projects) ? payload.projects : [],
    tasks: Array.isArray(payload.tasks) ? payload.tasks : [],
    plans: Array.isArray(payload.plans) ? payload.plans : [],
    notes: Array.isArray(payload.notes) ? payload.notes : [],
    shortcuts: Array.isArray(payload.shortcuts) ? payload.shortcuts : [],
    reminders: Array.isArray(payload.reminders) ? payload.reminders : [],
    activities: Array.isArray(payload.activities) ? payload.activities : [],
    settings: { ...DEFAULT_SETTINGS, ...(payload.settings || {}) },
  };
}

/**
 * Creates a dedicated folder for a project inside My Workspace/Projects/
 */
export async function createProjectFolderInDrive(
  token: string,
  folders: DriveFolderMap,
  projectTitle: string
): Promise<{ id: string; name: string; webViewLink: string }> {
  const cleanName = projectTitle.trim() || 'Untitled Project';
  const created = await findOrCreateFolder(token, cleanName, folders.projectsId);
  return {
    id: created.id,
    name: cleanName,
    webViewLink: created.webViewLink,
  };
}

/**
 * Uploads a real file attachment into My Workspace/Attachments/ (separate from JSON data)
 */
export async function uploadAttachmentToDrive(
  token: string,
  folders: DriveFolderMap,
  file: File
): Promise<ProjectAttachment> {
  const metadata = {
    name: file.name,
    parents: [folders.attachmentsId],
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', file);

  const res = await fetchWithRetry(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: form,
    }
  );

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Attachment upload failed (${res.status}): ${text}`);
  }

  const uploaded = await res.json();
  return {
    id: `att_${Date.now().toString(36)}`,
    name: uploaded.name || file.name,
    mimeType: uploaded.mimeType || file.type || 'application/octet-stream',
    sizeBytes: uploaded.size ? Number(uploaded.size) : file.size,
    driveFileId: uploaded.id,
    url: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
    uploadedAt: new Date().toISOString(),
  };
}

/**
 * Lists existing Google Drive folders using drive.metadata.readonly
 * for My Drive Shortcuts and linking folders to projects (references only — never duplicates).
 */
export async function listDriveFolders(
  token: string,
  options?: { parentId?: string; search?: string; pageSize?: number }
): Promise<DriveFolderItem[]> {
  const clauses = [`mimeType='${FOLDER_MIME}'`, 'trashed=false'];
  if (options?.search && options.search.trim()) {
    clauses.push(`name contains '${escapeQueryValue(options.search.trim())}'`);
  } else if (options?.parentId) {
    clauses.push(`'${options.parentId}' in parents`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    fields: 'files(id,name,webViewLink,modifiedTime,shared,parents,folderColorRgb)',
    orderBy: options?.search ? 'name' : 'modifiedTime desc',
    pageSize: String(options?.pageSize || 50),
    spaces: 'drive',
  });

  const res = await fetchWithRetry(`${DRIVE_API}/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Could not browse Google Drive folders (${res.status}): ${errText}`);
  }

  const json = await res.json();
  const files = Array.isArray(json.files) ? json.files : [];
  return files.map((f: DriveFolderItem) => ({
    id: f.id,
    name: f.name,
    webViewLink: f.webViewLink || `https://drive.google.com/drive/folders/${f.id}`,
    modifiedTime: f.modifiedTime,
    shared: f.shared,
    parents: f.parents,
    folderColorRgb: f.folderColorRgb,
  }));
}
