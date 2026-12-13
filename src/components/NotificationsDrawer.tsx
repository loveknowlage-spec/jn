import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  Check,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatShortDate, getCountdown, toDateInputValue } from '../utils/time';

export interface WorkspaceAlert {
  id: string;
  severity: 'overdue' | 'upcoming' | 'custom';
  title: string;
  subtitle: string;
  dueDate: string;
  onNavigate?: () => void;
  isCustom?: boolean;
  customId?: string;
}

export function useActiveAlerts(): WorkspaceAlert[] {
  const { data, openProjectWorkspace, setActiveSection, setIsNotificationsOpen } =
    useWorkspace();

  return useMemo(() => {
    const alerts: WorkspaceAlert[] = [];
    const leadDays = data.settings.reminderLeadDays || 3;
    const dismissed = new Set(data.settings.dismissedAlertIds || []);

    // Overdue & Upcoming Tasks
    data.tasks
      .filter((t) => t.status !== 'Completed' && t.dueDate)
      .forEach((t) => {
        const cd = getCountdown(t.dueDate);
        const alertId = `task-alert-${t.id}-${t.dueDate}`;
        if (dismissed.has(alertId)) return;

        if (cd.isOverdue && data.settings.showOverdueAlerts) {
          alerts.push({
            id: alertId,
            severity: 'overdue',
            title: `Overdue Task: ${t.title}`,
            subtitle: `${cd.label} · ${t.priority} priority`,
            dueDate: t.dueDate,
            onNavigate: () => {
              setActiveSection('pending');
              setIsNotificationsOpen(false);
            },
          });
        } else if (!cd.isOverdue && cd.daysRemaining <= leadDays) {
          alerts.push({
            id: alertId,
            severity: 'upcoming',
            title: `Upcoming Task: ${t.title}`,
            subtitle: `${cd.label} · Due ${formatShortDate(t.dueDate)}`,
            dueDate: t.dueDate,
            onNavigate: () => {
              setActiveSection('tasks');
              setIsNotificationsOpen(false);
            },
          });
        }
      });

    // Upcoming & Overdue Project Deadlines
    data.projects
      .filter(
        (p) =>
          p.status !== 'Completed' &&
          p.status !== 'Delivered' &&
          p.status !== 'Cancelled' &&
          p.expectedDeliveryDate
      )
      .forEach((p) => {
        const cd = getCountdown(p.expectedDeliveryDate);
        const alertId = `proj-alert-${p.id}-${p.expectedDeliveryDate}`;
        if (dismissed.has(alertId)) return;

        if (cd.isOverdue && data.settings.showOverdueAlerts) {
          alerts.push({
            id: alertId,
            severity: 'overdue',
            title: `Project Past Delivery: ${p.title}`,
            subtitle: `${cd.label} · ${p.status}`,
            dueDate: p.expectedDeliveryDate,
            onNavigate: () => {
              openProjectWorkspace(p.id);
              setIsNotificationsOpen(false);
            },
          });
        } else if (!cd.isOverdue && cd.daysRemaining <= leadDays) {
          alerts.push({
            id: alertId,
            severity: 'upcoming',
            title: `Project Deadline: ${p.title}`,
            subtitle: `${cd.label} · Delivery ${formatShortDate(p.expectedDeliveryDate)}`,
            dueDate: p.expectedDeliveryDate,
            onNavigate: () => {
              openProjectWorkspace(p.id);
              setIsNotificationsOpen(false);
            },
          });
        }
      });

    // Custom Reminders
    data.reminders
      .filter((r) => !r.dismissed)
      .forEach((r) => {
        const cd = getCountdown(r.dueAt);
        alerts.push({
          id: `custom-${r.id}`,
          severity: cd.isOverdue ? 'overdue' : 'custom',
          title: r.title,
          subtitle: `Custom reminder · ${formatShortDate(r.dueAt)} (${cd.shortLabel})`,
          dueDate: r.dueAt,
          isCustom: true,
          customId: r.id,
        });
      });

    return alerts.sort(
      (a, b) => getCountdown(a.dueDate).msRemaining - getCountdown(b.dueDate).msRemaining
    );
  }, [data, openProjectWorkspace, setActiveSection, setIsNotificationsOpen]);
}

export const NotificationsDrawer: React.FC = () => {
  const {
    isNotificationsOpen,
    setIsNotificationsOpen,
    addCustomReminder,
    dismissCustomReminder,
    deleteCustomReminder,
    dismissSystemAlert,
  } = useWorkspace();

  const alerts = useActiveAlerts();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(toDateInputValue());

  if (!isNotificationsOpen) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addCustomReminder({
      title: title.trim(),
      dueAt: `${date || toDateInputValue()}T09:00:00`,
    });
    setTitle('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
      onClick={() => setIsNotificationsOpen(false)}
      role="dialog"
      aria-modal="true"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-white dark:bg-[#09090b] border-l border-zinc-200 dark:border-zinc-800 flex flex-col shadow-2xl"
      >
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-zinc-600 dark:text-zinc-300" />
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
              Reminders &amp; Alerts
            </h2>
            <span className="text-xs font-mono tabular-nums text-zinc-500">
              ({alerts.length})
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsNotificationsOpen(false)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
            aria-label="Close reminders"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Add Custom Reminder */}
        <form
          onSubmit={handleAdd}
          className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-black/40 space-y-2.5"
        >
          <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Add Custom Reminder
          </p>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Send invoice to client"
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] text-zinc-950 dark:text-zinc-100 focus:outline-none"
          />
          <div className="flex gap-2">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="flex-1 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b]"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-950 text-white dark:bg-white dark:text-black inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </form>

        {/* Active Alerts List */}
        <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-900">
          {alerts.length === 0 ? (
            <div className="p-10 text-center text-xs text-zinc-500">
              No active reminders or upcoming deadline alerts.
            </div>
          ) : (
            alerts.map((alert) => (
              <div
                key={alert.id}
                className="p-4 flex items-start justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-900/40 transition-colors"
              >
                <div
                  onClick={alert.onNavigate}
                  className={`flex items-start gap-2.5 min-w-0 flex-1 ${
                    alert.onNavigate ? 'cursor-pointer' : ''
                  }`}
                >
                  {alert.severity === 'overdue' ? (
                    <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                  ) : (
                    <CalendarClock className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-zinc-950 dark:text-zinc-100 leading-snug">
                      {alert.title}
                    </p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">{alert.subtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {alert.isCustom && alert.customId ? (
                    <>
                      <button
                        type="button"
                        onClick={() => dismissCustomReminder(alert.customId!)}
                        className="p-1 rounded text-zinc-400 hover:text-emerald-500"
                        title="Mark done"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCustomReminder(alert.customId!)}
                        className="p-1 rounded text-zinc-400 hover:text-red-500"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => dismissSystemAlert(alert.id)}
                      className="p-1 rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                      title="Dismiss alert"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="px-4 py-3 border-t border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-500">
          In-app reminder engine · Evaluated live while Meridian is open.
        </div>
      </aside>
    </div>
  );
};
