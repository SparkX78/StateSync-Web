import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  X,
  ArrowRight,
  Info,
} from 'lucide-react';
import { useStateSync } from '../statesync/useStateSync';

export const SyncNotificationBanner: React.FC = () => {
  const { syncNotification, dismissSyncNotification, openConflicts } = useStateSync();

  useEffect(() => {
    if (!syncNotification) return;
    if (syncNotification.type === 'conflict') return; // keep conflict banner visible until resolved/dismissed
    const timer = window.setTimeout(() => {
      dismissSyncNotification();
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [syncNotification, dismissSyncNotification]);

  if (!syncNotification && openConflicts.length === 0) {
    return null;
  }

  const showPersistentConflictBar = !syncNotification && openConflicts.length > 0;
  const activeToast = syncNotification;

  if (showPersistentConflictBar) {
    return (
      <div
        data-testid="conflict-alert-banner"
        className="bg-red-50 border-b border-red-200 px-4 py-2.5 text-xs text-red-900"
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
            <span className="font-bold">
              {openConflicts.length} synchronization conflict(s) detected across your devices.
            </span>
          </div>
          <Link
            to="/sync-conflicts"
            className="inline-flex items-center gap-1 px-3 py-1 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg transition-colors"
          >
            <span>Review & Resolve</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  if (!activeToast) return null;

  const styles =
    activeToast.type === 'conflict'
      ? 'bg-red-50 border-red-200 text-red-900'
      : activeToast.type === 'success'
      ? 'bg-[#EBF8F0] border-[#249B52]/30 text-[#1D7A41]'
      : activeToast.type === 'warning'
      ? 'bg-amber-50 border-amber-200 text-amber-900'
      : 'bg-[#FFF4ED] border-[#F46A0B]/30 text-[#8B1E0F]';

  const Icon =
    activeToast.type === 'conflict'
      ? AlertTriangle
      : activeToast.type === 'success'
      ? CheckCircle2
      : activeToast.type === 'warning'
      ? Info
      : RefreshCw;

  return (
    <div
      data-testid="sync-notification-banner"
      className={`border-b px-4 py-2.5 text-xs transition-all ${styles}`}
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Icon className="w-4 h-4 flex-shrink-0" />
          <div>
            <span className="font-extrabold mr-2">{activeToast.title}:</span>
            <span className="font-medium">{activeToast.message}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeToast.actionRoute && (
            <Link
              to={activeToast.actionRoute}
              className="inline-flex items-center gap-1 px-3 py-1 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg transition-colors"
            >
              <span>{activeToast.actionLabel || 'Open'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
          <button
            type="button"
            onClick={dismissSyncNotification}
            aria-label="Dismiss notification"
            className="p-1 rounded-lg hover:bg-black/5 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
