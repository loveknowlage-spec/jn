import React, { useMemo, useState } from 'react';
import {
  Archive,
  Bell,
  Calendar,
  CheckSquare,
  Clock,
  Cloud,
  CloudOff,
  Compass,
  Folder,
  FolderKanban,
  LayoutDashboard,
  Loader2,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  Settings,
  StickyNote,
  Sun,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { NavigationSection } from '../types/workspace';
import { DashboardView } from '../views/DashboardView';
import { ProjectsView } from '../views/ProjectsView';
import { ProjectWorkspaceView } from '../views/ProjectWorkspaceView';
import { TasksView } from '../views/TasksView';
import { PendingWorkView } from '../views/PendingWorkView';
import { PlansView } from '../views/PlansView';
import { DeliveredProjectsView } from '../views/DeliveredProjectsView';
import { NotesView } from '../views/NotesView';
import { DriveShortcutsView } from '../views/DriveShortcutsView';
import { CalendarView } from '../views/CalendarView';
import { SettingsView } from '../views/SettingsView';
import { QuickNoteModal } from './QuickNoteModal';
import { GlobalSearchModal } from './GlobalSearchModal';
import { NotificationsDrawer, useActiveAlerts } from './NotificationsDrawer';
import { DriveFolderPickerModal } from './DriveFolderPickerModal';
import { formatRelativeTime, getCountdown } from '../utils/time';

const NAV_ITEMS: Array<{
  id: NavigationSection;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', Icon: FolderKanban },
  { id: 'tasks', label: 'Tasks', Icon: CheckSquare },
  { id: 'pending', label: 'Pending Work', Icon: Clock },
  { id: 'plans', label: 'Plans', Icon: Compass },
  { id: 'delivered', label: 'Delivered Projects', Icon: Archive },
  { id: 'notes', label: 'Notes', Icon: StickyNote },
  { id: 'shortcuts', label: 'My Drive Shortcuts', Icon: Folder },
  { id: 'calendar', label: 'Calendar', Icon: Calendar },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export const AppShell: React.FC = () => {
  const {
    activeSection,
    setActiveSection,
    selectedProjectId,
    data,
    user,
    isConnected,
    isConnecting,
    connectGoogleDrive,
    syncState,
    manualSync,
    toggleTheme,
    setIsQuickNoteOpen,
    setIsSearchOpen,
    setIsNotificationsOpen,
    addDriveShortcut,
  } = useWorkspace();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [autoOpenProjectModal, setAutoOpenProjectModal] = useState(false);
  const [autoOpenTaskModal, setAutoOpenTaskModal] = useState(false);
  const [quickFolderPickerOpen, setQuickFolderPickerOpen] = useState(false);

  const activeAlerts = useActiveAlerts();

  const badgeCounts = useMemo(() => {
    const pendingTasks = data.tasks.filter((t) => t.status !== 'Completed').length;
    const overdueTasks = data.tasks.filter(
      (t) => t.status !== 'Completed' && getCountdown(t.dueDate).isOverdue
    ).length;
    const activeProjects = data.projects.filter(
      (p) => p.status !== 'Completed' && p.status !== 'Delivered' && p.status !== 'Cancelled'
    ).length;
    return {
      projects: activeProjects,
      tasks: pendingTasks,
      pending: overdueTasks > 0 ? overdueTasks : pendingTasks,
      shortcuts: data.shortcuts.length,
    };
  }, [data.projects, data.tasks, data.shortcuts.length]);

  const currentTitle = useMemo(() => {
    if (selectedProjectId) {
      const p = data.projects.find((item) => item.id === selectedProjectId);
      return p ? `Projects / ${p.title}` : 'Project Workspace';
    }
    return NAV_ITEMS.find((i) => i.id === activeSection)?.label || 'Dashboard';
  }, [activeSection, selectedProjectId, data.projects]);

  const handleNavClick = (section: NavigationSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = (isMobile = false) => {
    const collapsed = !isMobile && sidebarCollapsed;
    return (
      <div className="flex flex-col h-full bg-white dark:bg-[#050507] border-r border-zinc-200 dark:border-zinc-900">
        {/* Brand Row */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-900 shrink-0">
          {!collapsed && (
            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className="text-base font-bold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap shrink-0"
            >
              Meridian
            </button>
          )}
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              className={`p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors ${
                collapsed ? 'mx-auto' : ''
              }`}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeSection === id;
            const count =
              id === 'projects'
                ? badgeCounts.projects
                : id === 'tasks'
                  ? badgeCounts.tasks
                  : id === 'pending'
                    ? badgeCounts.pending
                    : id === 'shortcuts'
                      ? badgeCounts.shortcuts
                      : 0;

            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavClick(id)}
                title={collapsed ? label : undefined}
                className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-zinc-950 text-white dark:bg-zinc-900 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100/80 dark:hover:bg-zinc-900/50'
                } ${collapsed ? 'justify-center' : 'justify-between'}`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate">{label}</span>}
                </span>
                {!collapsed && count > 0 && (
                  <span
                    className={`text-[11px] font-mono tabular-nums ${
                      active ? 'text-zinc-300 dark:text-zinc-400' : 'text-zinc-400 dark:text-zinc-500'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Google Drive Sync & Account Area */}
        <div className="p-3 border-t border-zinc-200 dark:border-zinc-900 space-y-2.5 shrink-0">
          {isConnected && user ? (
            <div className="space-y-2">
              {!collapsed && (
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2 min-w-0">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'Account'}
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 rounded-full object-cover shrink-0 border border-zinc-200 dark:border-zinc-800"
                      />
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-zinc-800 text-white flex items-center justify-center text-[11px] font-semibold shrink-0">
                        {(user.displayName || user.email || 'U')[0].toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {user.displayName || 'Google Drive'}
                      </p>
                      <p className="text-[10px] font-mono text-zinc-500 truncate">
                        {syncState.status === 'syncing' || syncState.status === 'initializing'
                          ? 'Syncing Drive...'
                          : syncState.status === 'error'
                            ? 'Sync error'
                            : `Synced ${formatRelativeTime(syncState.lastSyncedAt)}`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => manualSync(false)}
                    disabled={syncState.status === 'syncing'}
                    className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 shrink-0"
                    title="Sync with Google Drive now"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        syncState.status === 'syncing' || syncState.status === 'initializing'
                          ? 'animate-spin'
                          : ''
                      }`}
                    />
                  </button>
                </div>
              )}
              {collapsed && (
                <button
                  type="button"
                  onClick={() => manualSync(false)}
                  className="w-full py-2 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  title="Sync with Google Drive"
                >
                  {syncState.status === 'syncing' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Cloud className="w-4 h-4 text-emerald-500" />
                  )}
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={connectGoogleDrive}
              disabled={isConnecting}
              className={`w-full py-2 px-3 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors flex items-center justify-center gap-2 whitespace-nowrap`}
              title="Connect Google Drive"
            >
              <CloudOff className="w-3.5 h-3.5 shrink-0" />
              {!collapsed && (
                <span>{isConnecting ? 'Connecting...' : 'Connect Drive'}</span>
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#fafafa] dark:bg-black text-zinc-950 dark:text-zinc-100">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[64px]' : 'w-[244px]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden bg-black/70 backdrop-blur-xs flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-64 max-w-[82vw] h-full"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Navigation Header */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-zinc-200 dark:border-zinc-900 bg-white/90 dark:bg-black/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-1.5 rounded-lg text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
              {currentTitle}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="h-8 px-2.5 sm:px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#09090b] text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              title="Global Search (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden lg:inline font-mono text-[10px] text-zinc-400">
                ⌘K
              </kbd>
            </button>

            {/* Quick Note Button (Accessible from every page) */}
            <button
              type="button"
              onClick={() => setIsQuickNoteOpen(true)}
              className="h-8 px-2.5 sm:px-3 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              title="Quick Note (Alt+N)"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Quick Note</span>
            </button>

            {/* Notifications / Reminders Trigger */}
            <button
              type="button"
              onClick={() => setIsNotificationsOpen(true)}
              className="relative h-8 w-8 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center justify-center transition-colors"
              aria-label="Reminders & Alerts"
              title="Reminders & Alerts"
            >
              <Bell className="w-3.5 h-3.5" />
              {activeAlerts.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-mono tabular-nums flex items-center justify-center">
                  {activeAlerts.length > 9 ? '9+' : activeAlerts.length}
                </span>
              )}
            </button>

            {/* Theme Switch */}
            <button
              type="button"
              onClick={toggleTheme}
              className="h-8 w-8 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center justify-center transition-colors"
              title={
                data.settings.theme === 'dark'
                  ? 'Switch to Light Mode'
                  : 'Switch to Pure Black Mode'
              }
              aria-label="Toggle theme"
            >
              {data.settings.theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {selectedProjectId ? (
            <ProjectWorkspaceView projectId={selectedProjectId} />
          ) : activeSection === 'dashboard' ? (
            <DashboardView
              onOpenNewProject={() => {
                setAutoOpenProjectModal(true);
                setActiveSection('projects');
              }}
              onOpenNewTask={() => {
                setAutoOpenTaskModal(true);
                setActiveSection('tasks');
              }}
              onOpenFolderPicker={() => setQuickFolderPickerOpen(true)}
            />
          ) : activeSection === 'projects' ? (
            <ProjectsView
              autoOpenCreate={autoOpenProjectModal}
              onAutoOpenHandled={() => setAutoOpenProjectModal(false)}
            />
          ) : activeSection === 'tasks' ? (
            <TasksView
              autoOpenCreate={autoOpenTaskModal}
              onAutoOpenHandled={() => setAutoOpenTaskModal(false)}
            />
          ) : activeSection === 'pending' ? (
            <PendingWorkView />
          ) : activeSection === 'plans' ? (
            <PlansView />
          ) : activeSection === 'delivered' ? (
            <DeliveredProjectsView />
          ) : activeSection === 'notes' ? (
            <NotesView />
          ) : activeSection === 'shortcuts' ? (
            <DriveShortcutsView />
          ) : activeSection === 'calendar' ? (
            <CalendarView />
          ) : (
            <SettingsView />
          )}
        </main>
      </div>

      {/* Global Overlays */}
      <QuickNoteModal />
      <GlobalSearchModal />
      <NotificationsDrawer />
      <DriveFolderPickerModal
        isOpen={quickFolderPickerOpen}
        onClose={() => setQuickFolderPickerOpen(false)}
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
      />
    </div>
  );
};
