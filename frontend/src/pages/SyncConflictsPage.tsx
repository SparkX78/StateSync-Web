import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  GitMerge,
  RefreshCw,
  Server,
  Smartphone,
  ShieldCheck,
  Clock,
  ArrowLeft,
} from 'lucide-react';
import { useStateSync } from '../statesync/useStateSync';
import { syncService } from '../statesync/sync/syncService';
import { ResolutionStrategy, WorkspaceConflict } from '../statesync/sync/syncTypes';
import { ActiveDevicesPanel } from '../components/ActiveDevicesPanel';

export const SyncConflictsPage: React.FC = () => {
  const {
    isOnline,
    serverVersion,
    localVersion,
    activeDevices,
    openConflicts,
    refreshDevices,
    refreshConflicts,
    resolveConflictById,
    synchronizing,
  } = useStateSync();

  const [allConflicts, setAllConflicts] = useState<WorkspaceConflict[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadConflicts = useCallback(async () => {
    if (!isOnline) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const list = await syncService.getConflicts(true);
      setAllConflicts(list);
      await refreshConflicts();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Unable to load synchronization conflicts.');
    } finally {
      setLoading(false);
    }
  }, [isOnline, refreshConflicts]);

  useEffect(() => {
    void loadConflicts();
  }, [loadConflicts, openConflicts.length, serverVersion]);

  const handleResolve = async (conflictId: number, strategy: ResolutionStrategy) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setResolvingId(conflictId);
    try {
      const res = await resolveConflictById(conflictId, strategy);
      if (res) {
        setSuccessMsg(res.message);
        await loadConflicts();
      } else {
        setErrorMsg('Could not resolve conflict. Please verify connectivity and retry.');
      }
    } finally {
      setResolvingId(null);
    }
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

  const formatValue = (val: unknown) => {
    if (val === null || val === undefined || val === '') return '—';
    if (typeof val === 'object') return JSON.stringify(val);
    return String(val);
  };

  const unresolved = allConflicts.filter((c) => c.status === 'OPEN');
  const resolvedHistory = allConflicts.filter((c) => c.status !== 'OPEN');

  const strategyMeta: Record<
    ResolutionStrategy,
    { label: string; desc: string; classes: string; icon: React.ReactNode }
  > = {
    KEEP_SERVER: {
      label: 'Keep Latest Server Version',
      desc: 'Accept the authoritative server state and discard conflicting stale local edits.',
      classes: 'bg-[#202020] hover:bg-black text-white',
      icon: <Server className="w-4 h-4" />,
    },
    KEEP_LOCAL: {
      label: 'Keep My Local Changes',
      desc: 'Apply your local working state & cart quantities as the new server version.',
      classes: 'bg-[#F46A0B] hover:bg-[#D94D00] text-white',
      icon: <Smartphone className="w-4 h-4" />,
    },
    MERGE_COMPATIBLE: {
      label: 'Merge Compatible Changes',
      desc: 'Preserve non-overlapping updates and take the deterministic max for shared cart items.',
      classes: 'bg-[#249B52] hover:bg-[#1D7D41] text-white',
      icon: <GitMerge className="w-4 h-4" />,
    },
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EEEEEE] pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#202020]">
              Sync Conflicts & Resolution
            </h1>
            <p className="text-xs text-[#777777]">
              Inspect cross-device version conflicts and converge safely without losing cart or checkout progress
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/sync-status"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#EEEEEE] hover:border-[#F46A0B] text-xs font-bold text-[#444444] rounded-xl transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Sync Status (v{serverVersion})</span>
          </Link>
          <button
            type="button"
            onClick={() => void loadConflicts()}
            disabled={!isOnline || loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#F46A0B] hover:bg-[#D94D00] disabled:bg-gray-400 text-white text-xs font-bold rounded-xl transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 bg-[#EBF8F0] border border-[#249B52]/30 rounded-2xl flex items-center gap-3 text-[#1D7A41] text-xs font-semibold">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 text-red-700 text-xs font-semibold">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Unresolved Conflicts Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold text-base text-[#202020]">
            Unresolved Conflicts ({unresolved.length})
          </h2>
          <span className="text-xs text-[#777777]">
            Local: <strong>v{localVersion}</strong> • Server: <strong className="text-[#F46A0B]">v{serverVersion}</strong>
          </span>
        </div>

        {loading ? (
          <div className="h-32 bg-gray-100 rounded-3xl animate-pulse" />
        ) : unresolved.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#EEEEEE] p-8 text-center space-y-2 shadow-sm">
            <ShieldCheck className="w-10 h-10 text-[#249B52] mx-auto" />
            <h3 className="font-extrabold text-base text-[#202020]">
              All Devices Synchronized
            </h3>
            <p className="text-xs text-[#777777] max-w-md mx-auto">
              There are no unresolved synchronization conflicts on your account. Your workspace and cart are aligned at server version v{serverVersion}.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {unresolved.map((conflict) => (
              <div
                key={conflict.id}
                data-testid={`conflict-card-${conflict.id}`}
                className="bg-white rounded-3xl border-2 border-red-200 p-6 shadow-sm space-y-5"
              >
                {/* Conflict Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EEEEEE] pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-red-100 text-red-700 uppercase">
                        Conflict Detected
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-[#444444]">
                        {conflict.conflictType.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <h3 className="font-extrabold text-base text-[#202020]">
                      Conflict #{conflict.id} — {conflict.sourceDeviceLabel || 'Another Session'}
                    </h3>
                    <p className="text-[11px] text-[#777777]">
                      Session: <span className="font-mono">{conflict.sourceSessionId || 'unknown'}</span> • Detected {formatDate(conflict.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-center">
                      <span className="block text-[10px] text-amber-700 font-semibold">Local Base</span>
                      <span className="font-extrabold text-amber-900">v{conflict.localVersion}</span>
                      <span className="block text-[9px] text-amber-700 mt-0.5">
                        {formatDate(conflict.localUpdatedAt)}
                      </span>
                    </div>
                    <div className="px-3 py-2 rounded-xl bg-[#FFF4ED] border border-[#F46A0B]/30 text-center">
                      <span className="block text-[10px] text-[#F46A0B] font-semibold">Server Latest</span>
                      <span className="font-extrabold text-[#8B1E0F]">v{conflict.serverVersion}</span>
                      <span className="block text-[9px] text-[#8B1E0F] mt-0.5">
                        {formatDate(conflict.serverUpdatedAt)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Conflicting Fields Table */}
                <div className="overflow-x-auto border border-[#EEEEEE] rounded-2xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FFFDFC] border-b border-[#EEEEEE] text-[#777777]">
                      <tr>
                        <th className="py-2.5 px-4 font-bold">Conflicting Field</th>
                        <th className="py-2.5 px-4 font-bold">Base (v{conflict.localVersion})</th>
                        <th className="py-2.5 px-4 font-bold text-[#F46A0B]">Your Local Changes</th>
                        <th className="py-2.5 px-4 font-bold text-[#202020]">Server Version (v{conflict.serverVersion})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEEEEE]">
                      {conflict.conflictingFields.map((field, idx) => (
                        <tr key={idx} className="hover:bg-gray-50/60">
                          <td className="py-3 px-4">
                            <span className="font-bold text-[#202020] block">{field.label}</span>
                            <span className="font-mono text-[10px] text-[#888888]">{field.path}</span>
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-[#777777]">
                            {formatValue(field.baseValue)}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] font-bold text-[#F46A0B] bg-orange-50/40">
                            {formatValue(field.localValue)}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] font-bold text-[#202020] bg-gray-50/60">
                            {formatValue(field.serverValue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Safe Resolution Choices */}
                <div className="space-y-3">
                  <p className="text-xs font-bold text-[#444444]">
                    Choose a safe resolution strategy (orders and payments are never auto-executed):
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {conflict.availableStrategies.map((strategy) => {
                      const meta = strategyMeta[strategy];
                      if (!meta) return null;
                      const isBusy = resolvingId === conflict.id || synchronizing;
                      return (
                        <button
                          key={strategy}
                          type="button"
                          disabled={isBusy || !isOnline}
                          data-testid={`resolve-${strategy}-${conflict.id}`}
                          onClick={() => void handleResolve(conflict.id, strategy)}
                          className={`p-4 rounded-2xl text-left space-y-1.5 transition-all shadow-sm disabled:opacity-50 ${meta.classes}`}
                        >
                          <div className="flex items-center gap-2 font-extrabold text-xs">
                            {meta.icon}
                            <span>{meta.label}</span>
                          </div>
                          <p className="text-[11px] opacity-90 leading-relaxed">{meta.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active Devices Panel */}
      <ActiveDevicesPanel devices={activeDevices} onRefresh={() => void refreshDevices()} />

      {/* Resolved Conflict History */}
      {resolvedHistory.length > 0 && (
        <section className="bg-white rounded-3xl border border-[#EEEEEE] p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-[#EEEEEE] pb-3">
            <Clock className="w-4 h-4 text-[#249B52]" />
            <h2 className="font-extrabold text-base text-[#202020]">
              Resolved Conflict History ({resolvedHistory.length})
            </h2>
          </div>

          <div className="space-y-2.5">
            {resolvedHistory.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl border border-[#EEEEEE] bg-[#FFFDFC] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-[#202020]">
                    Conflict #{item.id} ({item.conflictType.replace(/_/g, ' ')})
                  </span>
                  <p className="text-[11px] text-[#777777]">
                    v{item.localVersion} vs v{item.serverVersion} • Strategy:{' '}
                    <strong>{item.resolutionStrategy || item.status}</strong>
                    {item.resolvedVersion ? ` → Converged v${item.resolvedVersion}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#EBF8F0] text-[#249B52]">
                    {item.status}
                  </span>
                  <span className="text-[11px] text-[#888888]">
                    {formatDate(item.resolvedAt || item.createdAt)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
