import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  Info,
  X,
  XCircle,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatRelativeTime } from '../utils/time';

export const ConfirmAndToastLayer: React.FC = () => {
  const {
    confirmDialog,
    closeConfirmDialog,
    toasts,
    dismissToast,
    syncState,
    resolveConflictUseCloud,
    resolveConflictKeepLocal,
  } = useWorkspace();
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    if (!confirmDialog) return;
    setBusy(true);
    try {
      await confirmDialog.onConfirm();
    } finally {
      setBusy(false);
      closeConfirmDialog();
    }
  };

  return (
    <>
      {/* Confirmation Dialog */}
      {confirmDialog?.isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
        >
          <div className="w-full max-w-md rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] p-6 shadow-2xl">
            <div className="flex items-start gap-3.5">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                  confirmDialog.destructive
                    ? 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'
                    : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <h2
                  id="confirm-dialog-title"
                  className="text-base font-semibold text-zinc-950 dark:text-zinc-100"
                >
                  {confirmDialog.title}
                </h2>
                <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {confirmDialog.message}
                </p>
                {confirmDialog.detail && (
                  <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3">
                    {confirmDialog.detail}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={closeConfirmDialog}
                disabled={busy}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
              >
                {confirmDialog.cancelLabel || 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={busy}
                className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
                  confirmDialog.destructive
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200'
                }`}
              >
                {busy ? 'Working...' : confirmDialog.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sync Conflict Resolution Dialog */}
      {syncState.status === 'conflict' && syncState.conflictDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-amber-500/30 bg-white dark:bg-[#09090b] p-6 shadow-2xl">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <CloudOff className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-100">
                  Google Drive Sync Conflict
                </h2>
                <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  Newer changes were saved to <span className="font-mono text-xs">{syncState.conflictDetail.fileKey}</span> in Google Drive ({formatRelativeTime(syncState.conflictDetail.remoteUpdatedAt)}). Choose how to proceed without losing data.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={resolveConflictUseCloud}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
              >
                Load Cloud Version
              </button>
              <button
                type="button"
                onClick={resolveConflictKeepLocal}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 transition-colors"
              >
                Backup Cloud &amp; Save My Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
          aria-live="polite"
        >
          {toasts.map((toast) => {
            const Icon =
              toast.type === 'success'
                ? CheckCircle2
                : toast.type === 'error'
                  ? XCircle
                  : toast.type === 'warning'
                    ? AlertTriangle
                    : Info;
            const iconColor =
              toast.type === 'success'
                ? 'text-emerald-600 dark:text-emerald-400'
                : toast.type === 'error'
                  ? 'text-red-600 dark:text-red-400'
                  : toast.type === 'warning'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-sky-600 dark:text-sky-400';
            return (
              <div
                key={toast.id}
                className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0d0d10] shadow-lg"
              >
                <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
                <p className="text-xs text-zinc-800 dark:text-zinc-200 flex-1 leading-snug">
                  {toast.message}
                </p>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 p-0.5"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
};
