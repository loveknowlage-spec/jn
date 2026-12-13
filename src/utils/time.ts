export interface CountdownInfo {
  label: string;
  shortLabel: string;
  isOverdue: boolean;
  isDueToday: boolean;
  isDueSoon: boolean; // within 3 days
  msRemaining: number;
  daysRemaining: number;
  hoursRemaining: number;
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function parseDateEndOfDay(dateStr: string): Date {
  if (!dateStr) return new Date(NaN);
  if (dateStr.includes('T')) {
    return new Date(dateStr);
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 23, 59, 59, 999);
}

export function toDateInputValue(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const base = dateStr ? parseDateEndOfDay(dateStr) : new Date();
  if (isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + days);
    return toDateInputValue(fallback);
  }
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return toDateInputValue(next);
}

export function getNextMondayString(): string {
  const now = new Date();
  const day = now.getDay();
  const daysUntilMonday = ((8 - day) % 7) || 7;
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilMonday);
  return toDateInputValue(next);
}

export function getCountdown(dateStr?: string, nowMs: number = Date.now()): CountdownInfo {
  if (!dateStr) {
    return {
      label: 'No deadline',
      shortLabel: '—',
      isOverdue: false,
      isDueToday: false,
      isDueSoon: false,
      msRemaining: Infinity,
      daysRemaining: Infinity,
      hoursRemaining: Infinity,
    };
  }

  const target = parseDateEndOfDay(dateStr);
  if (isNaN(target.getTime())) {
    return {
      label: 'Invalid date',
      shortLabel: '—',
      isOverdue: false,
      isDueToday: false,
      isDueSoon: false,
      msRemaining: Infinity,
      daysRemaining: Infinity,
      hoursRemaining: Infinity,
    };
  }

  const diffMs = target.getTime() - nowMs;
  const todayStr = toDateInputValue(new Date(nowMs));
  const targetDayStr = dateStr.slice(0, 10);
  const isDueToday = targetDayStr === todayStr && diffMs >= 0;

  if (diffMs < 0) {
    const absMs = Math.abs(diffMs);
    const totalHours = Math.floor(absMs / (1000 * 60 * 60));
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;

    let label = '';
    let shortLabel = '';
    if (days >= 1) {
      label = hours > 0 ? `Overdue by ${days}d ${hours}h` : `Overdue by ${days}d`;
      shortLabel = `-${days}d`;
    } else if (totalHours >= 1) {
      label = `Overdue by ${totalHours}h`;
      shortLabel = `-${totalHours}h`;
    } else {
      const mins = Math.max(1, Math.floor(absMs / (1000 * 60)));
      label = `Overdue by ${mins}m`;
      shortLabel = `-${mins}m`;
    }

    return {
      label,
      shortLabel,
      isOverdue: true,
      isDueToday: false,
      isDueSoon: false,
      msRemaining: diffMs,
      daysRemaining: -days,
      hoursRemaining: -totalHours,
    };
  }

  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;

  let label = '';
  let shortLabel = '';
  if (isDueToday) {
    label = totalHours > 0 ? `Due today (${totalHours}h left)` : 'Due today';
    shortLabel = `${Math.max(1, totalHours)}h left`;
  } else if (days >= 1) {
    label = days <= 3 && hours > 0 ? `${days}d ${hours}h remaining` : `${days}d remaining`;
    shortLabel = `${days}d left`;
  } else {
    label = `${Math.max(1, totalHours)}h remaining`;
    shortLabel = `${Math.max(1, totalHours)}h left`;
  }

  return {
    label,
    shortLabel,
    isOverdue: false,
    isDueToday,
    isDueSoon: days <= 3,
    msRemaining: diffMs,
    daysRemaining: days,
    hoursRemaining: totalHours,
  };
}

export function formatShortDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = parseDateEndOfDay(dateStr);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function formatFullDate(date: Date = new Date()): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelativeTime(isoStr?: string | null): string {
  if (!isoStr) return 'Never';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '—';
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatMinutes(mins: number): string {
  if (!mins || mins <= 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function getGreeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
