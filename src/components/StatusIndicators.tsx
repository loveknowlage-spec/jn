import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Clock,
  PauseCircle,
  PlayCircle,
  Sparkles,
  XCircle,
  Flag,
  Send,
  Timer,
} from 'lucide-react';
import { Priority, ProjectStatus, TaskStatus } from '../types/workspace';
import { getCountdown } from '../utils/time';

export const GoogleSignInButton: React.FC<{
  onClick: () => void;
  loading?: boolean;
  label?: string;
  className?: string;
}> = ({ onClick, loading = false, label = 'Sign in with Google', className = '' }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className={`gsi-material-button whitespace-nowrap shrink-0 ${className}`}
    >
      <div className="gsi-material-button-content-wrapper">
        <div className="gsi-material-button-icon">
          <svg
            version="1.1"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 48 48"
            style={{ display: 'block', width: '18px', height: '18px' }}
          >
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
            <path fill="none" d="M0 0h48v48H0z" />
          </svg>
        </div>
        <span className="gsi-material-button-contents">
          {loading ? 'Connecting...' : label}
        </span>
      </div>
    </button>
  );
};

export const PriorityLabel: React.FC<{ priority: Priority }> = ({ priority }) => {
  const styles: Record<Priority, string> = {
    Critical: 'text-red-600 dark:text-red-400',
    High: 'text-amber-600 dark:text-amber-400',
    Medium: 'text-zinc-700 dark:text-zinc-300',
    Low: 'text-zinc-500 dark:text-zinc-500',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${styles[priority]}`}>
      <Flag className="w-3 h-3 shrink-0" />
      <span>{priority}</span>
    </span>
  );
};

export const ProjectStatusLabel: React.FC<{ status: ProjectStatus }> = ({ status }) => {
  const config: Record<ProjectStatus, { color: string; Icon: React.ComponentType<{ className?: string }> }> = {
    Upcoming: { color: 'text-sky-600 dark:text-sky-400', Icon: Clock },
    Planning: { color: 'text-indigo-600 dark:text-indigo-400', Icon: Sparkles },
    'In Progress': { color: 'text-emerald-600 dark:text-emerald-400', Icon: PlayCircle },
    'On Hold': { color: 'text-amber-600 dark:text-amber-400', Icon: PauseCircle },
    Pending: { color: 'text-orange-600 dark:text-orange-400', Icon: AlertCircle },
    Completed: { color: 'text-emerald-700 dark:text-emerald-400', Icon: CheckCircle2 },
    Delivered: { color: 'text-zinc-900 dark:text-zinc-100', Icon: Send },
    Cancelled: { color: 'text-zinc-500 dark:text-zinc-500', Icon: XCircle },
  };
  const { color, Icon } = config[status] || config['In Progress'];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
};

export const TaskStatusLabel: React.FC<{ status: TaskStatus }> = ({ status }) => {
  const config: Record<TaskStatus, { color: string; Icon: React.ComponentType<{ className?: string }> }> = {
    'Not Started': { color: 'text-zinc-500 dark:text-zinc-400', Icon: Circle },
    'In Progress': { color: 'text-sky-600 dark:text-sky-400', Icon: PlayCircle },
    Waiting: { color: 'text-amber-600 dark:text-amber-400', Icon: PauseCircle },
    Pending: { color: 'text-orange-600 dark:text-orange-400', Icon: AlertCircle },
    Completed: { color: 'text-emerald-600 dark:text-emerald-400', Icon: CheckCircle2 },
  };
  const { color, Icon } = config[status] || config['Not Started'];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
};

export const CountdownText: React.FC<{
  dateStr?: string;
  completed?: boolean;
  compact?: boolean;
}> = ({ dateStr, completed = false, compact = false }) => {
  if (completed) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3 h-3 shrink-0" />
        <span>Done</span>
      </span>
    );
  }
  const info = getCountdown(dateStr);
  const colorClass = info.isOverdue
    ? 'text-red-600 dark:text-red-400 font-medium'
    : info.isDueToday
      ? 'text-amber-600 dark:text-amber-400 font-medium'
      : info.isDueSoon
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-zinc-500 dark:text-zinc-400';

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums whitespace-nowrap ${colorClass}`}>
      <Timer className="w-3 h-3 shrink-0" />
      <span>{compact ? info.shortLabel : info.label}</span>
    </span>
  );
};

export const ProgressBar: React.FC<{
  value: number;
  size?: 'sm' | 'md';
  showLabel?: boolean;
}> = ({ value, size = 'sm', showLabel = false }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const heightClass = size === 'sm' ? 'h-1.5' : 'h-2';
  const fillClass =
    clamped >= 100
      ? 'bg-emerald-500'
      : 'bg-zinc-900 dark:bg-zinc-100';

  return (
    <div className="flex items-center gap-2.5 w-full">
      <div className={`flex-1 ${heightClass} rounded-full bg-zinc-200 dark:bg-zinc-800/90 overflow-hidden`}>
        <div
          className={`${heightClass} rounded-full transition-all duration-300 ${fillClass}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel && (
        <span className="text-xs font-mono tabular-nums text-zinc-600 dark:text-zinc-400 w-9 text-right shrink-0">
          {clamped}%
        </span>
      )}
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon, title, description, actionLabel, onAction }) => {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl bg-white/50 dark:bg-[#09090b]">
      <div className="w-11 h-11 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-400 mb-4">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-1.5">
        {title}
      </h3>
      <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm leading-relaxed mb-5">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="px-4 py-2 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
