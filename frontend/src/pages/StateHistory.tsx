import React, { useEffect, useState } from 'react';
import {
  History,
  RotateCcw,
  Layers,
  Clock,
  CheckCircle2,
  Code2,
  BookmarkCheck,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { stateSyncService } from '../statesync/stateSyncService';
import { useStateSync } from '../statesync/useStateSync';
import { SnapshotDetail, SnapshotHistoryPage } from '../statesync/stateTypes';

export const StateHistory: React.FC = () => {
  const {
    currentVersion,
    syncStatus,
    lastSavedAt,
    lastError,
    captureCheckpoint,
    recoverSnapshotById,
  } = useStateSync();

  const [historyPage, setHistoryPage] = useState<SnapshotHistoryPage | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [restoringId, setRestoringId] = useState<number | null>(null);
  const [savingCheckpoint, setSavingCheckpoint] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [inspectedDetail, setInspectedDetail] = useState<SnapshotDetail | null>(null);
  const [inspectLoadingId, setInspectLoadingId] = useState<number | null>(null);

  const loadHistory = async (pageNum: number) => {
    try {
      setLoading(true);
      setErrorMsg('');
      const data = await stateSyncService.getHistory(pageNum, 10);
      setHistoryPage(data);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to load snapshot history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory(page);
  }, [page, currentVersion]);

  const handleManualCheckpoint = async () => {
    try {
      setSavingCheckpoint(true);
      await captureCheckpoint('MANUAL_CHECKPOINT', true);
      await loadHistory(0);
      setPage(0);
    } finally {
      setSavingCheckpoint(false);
    }
  };

  const handleRestore = async (snapshotId: number) => {
    try {
      setRestoringId(snapshotId);
      await recoverSnapshotById(snapshotId, 'HISTORY_RESTORE');
    } finally {
      setRestoringId(null);
    }
  };

  const handleInspect = async (snapshotId: number) => {
    if (inspectedDetail?.id === snapshotId) {
      setInspectedDetail(null);
      return;
    }
    try {
      setInspectLoadingId(snapshotId);
      const detail = await stateSyncService.getSnapshotById(snapshotId);
      setInspectedDetail(detail);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to reconstruct snapshot details');
    } finally {
      setInspectLoadingId(null);
    }
  };

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    try {
      return new Date(dateStr).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EEEEEE] pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFF4ED] text-[#F46A0B] flex items-center justify-center">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#202020]">
              StateSync X — Snapshot History
            </h1>
            <p className="text-xs text-[#777777]">
              Versioned working-state checkpoints, delta changes, and session restoration
            </p>
          </div>
        </div>

        <button
          onClick={handleManualCheckpoint}
          disabled={savingCheckpoint}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#F46A0B] hover:bg-[#D94D00] disabled:bg-gray-400 text-white font-bold text-xs rounded-xl shadow-sm transition-colors"
        >
          <BookmarkCheck className="w-4 h-4" />
          <span>{savingCheckpoint ? 'Saving Checkpoint...' : 'Create Full Checkpoint'}</span>
        </button>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#EEEEEE] p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#777777]">
            <Layers className="w-4 h-4 text-[#F46A0B]" />
            <span>Current Workspace Version</span>
          </div>
          <p className="text-2xl font-extrabold text-[#202020] mt-2">
            v{historyPage?.currentVersion ?? currentVersion}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#EEEEEE] p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#777777]">
            <Clock className="w-4 h-4 text-[#F46A0B]" />
            <span>Latest Snapshot Timestamp</span>
          </div>
          <p className="text-sm font-bold text-[#202020] mt-2">
            {formatDate(historyPage?.latestSnapshotAt || lastSavedAt)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#EEEEEE] p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#777777]">
            <CheckCircle2 className="w-4 h-4 text-[#249B52]" />
            <span>Total Saved Snapshots</span>
          </div>
          <div className="flex items-baseline justify-between mt-2">
            <p className="text-2xl font-extrabold text-[#202020]">
              {historyPage?.totalSnapshots ?? 0}
            </p>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FFF4ED] text-[#F46A0B]">
              {syncStatus.toUpperCase()}
            </span>
          </div>
        </div>
      </div>

      {(errorMsg || lastError) && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 text-red-700 text-xs">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg || lastError}</span>
        </div>
      )}

      {/* Snapshot Timeline List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white rounded-2xl border border-[#EEEEEE] p-5 h-24 animate-pulse" />
          ))}
        </div>
      ) : !historyPage || historyPage.snapshots.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#EEEEEE] p-12 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#FFF4ED] text-[#F46A0B] flex items-center justify-center mx-auto">
            <History className="w-7 h-7" />
          </div>
          <h3 className="font-bold text-base text-[#202020]">No Snapshots Recorded Yet</h3>
          <p className="text-xs text-[#777777] max-w-md mx-auto">
            Browse restaurants, add items to your cart, or visit checkout to automatically capture versioned StateSync X snapshots.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {historyPage.snapshots.map((item) => {
            const isFull = item.snapshotType === 'FULL';
            const isExpanded = inspectedDetail?.id === item.id;
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-[#EEEEEE] p-4 sm:p-5 shadow-sm space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-sm text-[#202020]">
                        Version v{item.version}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          isFull
                            ? 'bg-[#FFF4ED] text-[#F46A0B] border-[#F46A0B]/20'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {isFull ? 'Full' : 'Delta'}
                      </span>
                      {!isFull && item.changeCount > 0 && (
                        <span className="text-[11px] text-[#777777] font-medium">
                          ({item.changeCount} {item.changeCount === 1 ? 'change' : 'changes'})
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-semibold text-[#444444]">
                      Reason: <span className="text-[#202020]">{item.captureReason}</span>
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#777777]">
                      <span>{formatDate(item.createdAt)}</span>
                      {item.summary?.currentRoute && (
                        <span>• Route: {item.summary.currentRoute}</span>
                      )}
                      {item.summary?.currentStage && (
                        <span>• Stage: {item.summary.currentStage}</span>
                      )}
                      {typeof item.summary?.cartItemCount === 'number' && (
                        <span>• Cart items: {item.summary.cartItemCount}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-center">
                    <button
                      onClick={() => handleInspect(item.id)}
                      disabled={inspectLoadingId === item.id}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#EEEEEE] hover:border-gray-300 text-xs font-bold text-[#444444] rounded-xl hover:bg-gray-50 transition-colors"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>{isExpanded ? 'Hide State' : 'Inspect'}</span>
                    </button>

                    <button
                      onClick={() => handleRestore(item.id)}
                      disabled={restoringId === item.id}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F46A0B] hover:bg-[#D94D00] disabled:bg-gray-400 text-white text-xs font-bold rounded-xl shadow-sm transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{restoringId === item.id ? 'Restoring...' : 'Restore'}</span>
                    </button>
                  </div>
                </div>

                {isExpanded && inspectedDetail && (
                  <div className="border-t border-[#EEEEEE] pt-3 space-y-3 text-xs">
                    {inspectedDetail.deltaChanges?.changes &&
                      inspectedDetail.deltaChanges.changes.length > 0 && (
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
                          <p className="font-bold text-slate-800">
                            Delta Changes from v{item.version - 1} → v{item.version}
                          </p>
                          <div className="space-y-1">
                            {inspectedDetail.deltaChanges.changes.map((c, idx) => (
                              <div key={idx} className="font-mono text-[11px] text-slate-700">
                                <span className="font-bold text-[#F46A0B]">[{c.op}]</span> {c.path}:{' '}
                                <span className="text-red-600">{JSON.stringify(c.oldValue)}</span> →{' '}
                                <span className="text-green-700">{JSON.stringify(c.newValue)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                    <div className="bg-[#FFFDFC] border border-[#EEEEEE] rounded-xl p-3">
                      <p className="font-bold text-[#202020] mb-1.5">
                        Reconstructed State JSON (v{inspectedDetail.version})
                      </p>
                      <pre className="text-[11px] font-mono text-[#444444] overflow-x-auto max-h-64">
                        {JSON.stringify(inspectedDetail.reconstructedState, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Pagination */}
          {historyPage.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="inline-flex items-center gap-1 px-4 py-2 border border-[#EEEEEE] rounded-xl text-xs font-bold text-[#444444] disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <span className="text-xs font-semibold text-[#777777]">
                Page {page + 1} of {historyPage.totalPages}
              </span>
              <button
                onClick={() => setPage((p) => (p + 1 < historyPage.totalPages ? p + 1 : p))}
                disabled={page + 1 >= historyPage.totalPages}
                className="inline-flex items-center gap-1 px-4 py-2 border border-[#EEEEEE] rounded-xl text-xs font-bold text-[#444444] disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
