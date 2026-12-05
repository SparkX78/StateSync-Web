import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  RefreshCw,
  Wifi,
  WifiOff,
  HardDrive,
  Server,
  Clock,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Database,
  History,
  Layers,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStateSync } from '../statesync/useStateSync';
import { ActiveDevicesPanel } from '../components/ActiveDevicesPanel';
import {
  LocalSnapshotRecord,
  PendingOperationRecord,
} from '../statesync/storage/databaseSchema';
import { storageService } from '../statesync/storage/storageService';
import { operationQueue } from '../statesync/offline/operationQueue';
import { syncService } from '../statesync/sync/syncService';
import { SyncStatusResponse } from '../statesync/sync/syncTypes';

export const SyncStatusPage: React.FC = () => {
  const { user } = useAuth();
  const {
    isOnline,
    wsStatus,
    globalDisplayStatus,
    localVersion,
    serverVersion,
    lastLocalSaveAt,
    lastSuccessfulSync,
    pendingCount,
    failedCount,
    synchronizing,
    lastError,
    activeDevices,
    openConflicts,
    syncNow,
    refreshQueueCounts,
    refreshDevices,
  } = useStateSync();

  const [operations, setOperations] = useState<PendingOperationRecord[]>([]);
  const [localSnapshots, setLocalSnapshots] = useState<LocalSnapshotRecord[]>([]);
  const [serverStatus, setServerStatus] = useState<SyncStatusResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [serverFetchError, setServerFetchError] = useState<string | null>(null);

  const loadAllData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setServerFetchError(null);
    try {
      const [ops, snaps] = await Promise.all([
        operationQueue.getAllOperations(user.id),
        storageService.getLocalSnapshots(user.id, 'chatakedar-web', 10),
      ]);
      setOperations(ops);
      setLocalSnapshots(snaps);

      if (isOnline) {
        try {
          const status = await syncService.getStatus('chatakedar-web');
          setServerStatus(status);
        } catch (err: any) {
          setServerFetchError(
            err?.response?.data?.message || 'Unable to fetch server sync status right now.'
          );
        }
      }
    } finally {
      setLoading(false);
    }
  }, [user, isOnline]);

  useEffect(() => {
    void loadAllData();
  }, [loadAllData, localVersion, serverVersion, pendingCount, failedCount, synchronizing]);

  const handleManualSync = async () => {
    await syncNow(failedCount > 0);
    await loadAllData();
  };

  const handleDiscardOp = async (operationId: string) => {
    await operationQueue.discardOperation(operationId);
    await refreshQueueCounts();
    await loadAllData();
  };

  const formatDate = (iso?: string | null) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
    } catch {
      return iso;
    }
  };

  const pendingOps = operations.filter(
    (o) => o.status === 'PENDING' || o.status === 'SYNCING' || o.status === 'PROCESSED'
  );
  const failedOps = operations.filter(
    (o) => o.status === 'FAILED' || o.status === 'CONFLICT'
  );
  const acknowledgedOps = operations
    .filter((o) => o.status === 'ACKNOWLEDGED')
    .slice()
    .reverse();

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EEEEEE] pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFF4ED] text-[#F46A0B] flex items-center justify-center">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#202020]">
              StateSync X — Offline & Synchronization Status
            </h1>
            <p className="text-xs text-[#777777]">
              Live IndexedDB persistence, pending operation queue, and backend reconciliation status
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/sync-conflicts"
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 border text-xs font-bold rounded-xl transition-colors ${
              openConflicts.length > 0
                ? 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100'
                : 'border-[#EEEEEE] hover:border-[#F46A0B] text-[#444444]'
            }`}
          >
            <AlertTriangle className={`w-3.5 h-3.5 ${openConflicts.length > 0 ? 'text-red-600' : 'text-[#F46A0B]'}`} />
            <span>
              Conflicts{openConflicts.length > 0 ? ` (${openConflicts.length})` : ''}
            </span>
          </Link>

          <Link
            to="/state-history"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 border border-[#EEEEEE] hover:border-[#F46A0B] text-xs font-bold text-[#444444] rounded-xl transition-colors"
          >
            <History className="w-3.5 h-3.5 text-[#F46A0B]" />
            <span>Snapshot History</span>
          </Link>

          <button
            type="button"
            onClick={() => void handleManualSync()}
            disabled={synchronizing || !isOnline}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#F46A0B] hover:bg-[#D94D00] disabled:bg-gray-400 text-white font-bold text-xs rounded-xl shadow-sm transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${synchronizing ? 'animate-spin' : ''}`} />
            <span>
              {synchronizing
                ? 'Synchronizing...'
                : !isOnline
                ? 'Offline (Sync Queued)'
                : failedCount > 0
                ? 'Retry & Sync Now'
                : 'Sync Now'}
            </span>
          </button>
        </div>
      </div>

      {/* Top Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Connectivity */}
        <div className="bg-white rounded-2xl border border-[#EEEEEE] p-5 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#777777]">
            {isOnline ? (
              <Wifi className="w-4 h-4 text-[#249B52]" />
            ) : (
              <WifiOff className="w-4 h-4 text-slate-600" />
            )}
            <span>Connectivity</span>
          </div>
          <p
            className={`text-lg font-extrabold ${
              isOnline ? 'text-[#249B52]' : 'text-slate-700'
            }`}
          >
            {isOnline ? 'ONLINE' : 'OFFLINE'}
          </p>
          <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FFF4ED] text-[#F46A0B]">
            {globalDisplayStatus.replace(/_/g, ' ')}
          </span>
          <p className="text-[11px] text-[#777777]">
            WebSocket: <strong className="text-[#202020]">{wsStatus}</strong>
          </p>
        </div>

        {/* Versions */}
        <div className="bg-white rounded-2xl border border-[#EEEEEE] p-5 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#777777]">
            <Layers className="w-4 h-4 text-[#F46A0B]" />
            <span>Workspace Versions</span>
          </div>
          <div className="flex items-baseline gap-4">
            <div>
              <span className="text-[11px] text-[#777777] block">Local (IDB)</span>
              <span className="text-xl font-extrabold text-[#202020]">v{localVersion}</span>
            </div>
            <div>
              <span className="text-[11px] text-[#777777] block">Server (PG)</span>
              <span className="text-xl font-extrabold text-[#F46A0B]">
                v{serverStatus?.serverVersion ?? serverVersion}
              </span>
            </div>
          </div>
        </div>

        {/* Last Local Save */}
        <div className="bg-white rounded-2xl border border-[#EEEEEE] p-5 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#777777]">
            <HardDrive className="w-4 h-4 text-blue-600" />
            <span>Last Local Save</span>
          </div>
          <p className="text-xs font-bold text-[#202020] leading-relaxed">
            {formatDate(lastLocalSaveAt)}
          </p>
          <p className="text-[11px] text-[#777777]">
            {localSnapshots.length} local snapshot(s) in IndexedDB
          </p>
        </div>

        {/* Last Successful Sync */}
        <div className="bg-white rounded-2xl border border-[#EEEEEE] p-5 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#777777]">
            <Server className="w-4 h-4 text-[#249B52]" />
            <span>Last Server Sync</span>
          </div>
          <p className="text-xs font-bold text-[#202020] leading-relaxed">
            {formatDate(serverStatus?.lastSuccessfulSync || lastSuccessfulSync)}
          </p>
          <p className="text-[11px] text-[#777777]">
            Pending: <strong>{pendingOps.length}</strong> • Failed: <strong>{failedOps.length}</strong>
          </p>
        </div>
      </div>

      {(lastError || serverFetchError) && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 text-red-700 text-xs">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{lastError || serverFetchError}</span>
        </div>
      )}

      {/* Active Devices & Sessions */}
      <ActiveDevicesPanel devices={activeDevices} onRefresh={() => void refreshDevices()} />

      {/* Pending & Failed Operations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending Queue */}
        <div className="bg-white rounded-3xl border border-[#EEEEEE] p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              <h2 className="font-extrabold text-base text-[#202020]">
                Pending Operations ({pendingOps.length})
              </h2>
            </div>
          </div>

          {loading ? (
            <div className="h-24 bg-gray-100 rounded-2xl animate-pulse" />
          ) : pendingOps.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#777777] space-y-1">
              <CheckCircle2 className="w-6 h-6 text-[#249B52] mx-auto" />
              <p className="font-semibold text-[#444444]">No pending operations in queue</p>
              <p>All offline changes have been acknowledged by the server.</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {pendingOps.map((op) => (
                <div
                  key={op.operationId}
                  className="p-3.5 rounded-2xl border border-[#EEEEEE] bg-[#FFFDFC] space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-[#202020]">{op.operationType}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                      {op.status}
                    </span>
                  </div>
                  <p className="font-mono text-[10px] text-[#777777] truncate">
                    ID: {op.operationId}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-[#666666]">
                    <span>Base v{op.baseVersion} • Retries: {op.retryCount}</span>
                    <span>{formatDate(op.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Failed / Conflicted Operations */}
        <div className="bg-white rounded-3xl border border-[#EEEEEE] p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600" />
              <h2 className="font-extrabold text-base text-[#202020]">
                Failed & Conflicted Operations ({failedOps.length})
              </h2>
            </div>
          </div>

          {failedOps.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#777777]">
              No failed or conflicted operations.
            </div>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {failedOps.map((op) => (
                <div
                  key={op.operationId}
                  className="p-3.5 rounded-2xl border border-red-200 bg-red-50/50 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-red-900">{op.operationType}</span>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700">
                        {op.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleDiscardOp(op.operationId)}
                        title="Discard failed operation"
                        className="text-red-500 hover:text-red-700 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {op.lastError && (
                    <p className="text-[11px] text-red-700 font-medium">{op.lastError}</p>
                  )}
                  <p className="font-mono text-[10px] text-[#777777] truncate">
                    ID: {op.operationId}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Synchronization History (Local Acknowledged + Server Sync Log) */}
      <div className="bg-white rounded-3xl border border-[#EEEEEE] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-3">
          <h2 className="font-extrabold text-base text-[#202020]">
            Synchronization History
          </h2>
          <span className="text-xs font-semibold text-[#777777]">
            {serverStatus
              ? `Server Ack: ${serverStatus.acknowledgedOperationsCount} • Local Ack: ${acknowledgedOps.length}`
              : `Local Ack: ${acknowledgedOps.length}`}
          </span>
        </div>

        {(serverStatus?.recentOperations?.length ?? 0) > 0 ? (
          <div className="divide-y divide-[#EEEEEE]">
            {serverStatus!.recentOperations.map((op) => (
              <div
                key={op.operationId}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#202020]">{op.operationType}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        op.status === 'ACKNOWLEDGED' || op.status === 'PROCESSED'
                          ? 'bg-[#EBF8F0] text-[#249B52]'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {op.status}
                    </span>
                  </div>
                  <p className="font-mono text-[10px] text-[#777777]">
                    {op.operationId} • base v{op.baseVersion}
                    {op.resultingVersion != null ? ` → v${op.resultingVersion}` : ''}
                  </p>
                  {op.errorMessage && (
                    <p className="text-[11px] text-red-600 mt-0.5">{op.errorMessage}</p>
                  )}
                </div>
                <span className="text-[11px] text-[#777777]">
                  {formatDate(op.acknowledgedAt || op.processedAt || op.createdAt)}
                </span>
              </div>
            ))}
          </div>
        ) : acknowledgedOps.length > 0 ? (
          <div className="divide-y divide-[#EEEEEE]">
            {acknowledgedOps.map((op) => (
              <div
                key={op.operationId}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-[#202020]">{op.operationType}</span>
                  <p className="font-mono text-[10px] text-[#777777]">{op.operationId}</p>
                </div>
                <span className="text-[11px] text-[#249B52] font-bold">
                  ACKNOWLEDGED ({formatDate(op.updatedAt || op.createdAt)})
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#777777] py-4 text-center">
            No synchronized operation history recorded yet.
          </p>
        )}
      </div>
    </div>
  );
};
