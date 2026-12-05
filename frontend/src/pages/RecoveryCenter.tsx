import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock3, Database, Eye, HardDrive, History, Loader2, RefreshCw, Server, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStateSync } from '../statesync/useStateSync';
import { recoveryService, LocalRecoveryBundle } from '../statesync/recovery/recoveryService';
import { stateSyncService } from '../statesync/stateSyncService';
import { SnapshotDetail, SnapshotHistoryItem } from '../statesync/stateTypes';

const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleString() : 'Not available';

export const RecoveryCenter: React.FC = () => {
  const { user } = useAuth();
  const sync = useStateSync();
  const navigate = useNavigate();
  const [bundle, setBundle] = useState<LocalRecoveryBundle | null>(null);
  const [snapshots, setSnapshots] = useState<SnapshotHistoryItem[]>([]);
  const [detail, setDetail] = useState<SnapshotDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setError('');
    const [localResult, historyResult] = await Promise.allSettled([
      recoveryService.loadLocalRecoveryBundle(user.id),
      stateSyncService.getHistory(0, 10),
    ]);
    if (localResult.status === 'fulfilled') setBundle(localResult.value);
    else setError('Local recovery information could not be read. Your saved work has not been changed.');
    if (historyResult.status === 'fulfilled') setSnapshots(historyResult.value.snapshots || []);
    else setError((current) => current || 'Server history is unavailable. Showing any valid local recovery information.');
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  const inspect = async (id: number) => {
    setBusy(true); setError('');
    try { setDetail(await stateSyncService.getSnapshotById(id)); }
    catch (e: any) { setError(e?.response?.data?.message || 'Snapshot could not be inspected.'); }
    finally { setBusy(false); }
  };

  const restore = async (snapshot: SnapshotHistoryItem) => {
    const hasNewer = snapshot.version < sync.serverVersion;
    const pending = sync.pendingCount > 0;
    const warning = `${hasNewer ? `Restoring v${snapshot.version} will replace the current working context (server v${sync.serverVersion}). ` : ''}${pending ? `${sync.pendingCount} pending local operation(s) will remain queued and will not be discarded. Review them before syncing. ` : ''}Continue?`;
    if ((hasNewer || pending) && !window.confirm(warning)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await sync.recoverSnapshotById(snapshot.id, 'RECOVERY_CENTER_RESTORE');
      if (!result) throw new Error(sync.lastError || 'Restore failed. Your existing recovery points remain available.');
      setDetail(null);
      setNotice(`Recovered workspace version ${result.recoveredVersion}. No order or payment was submitted.`);
      await load();
    } catch (e: any) { setError(e.message || 'Restore failed. Your existing recovery points remain available.'); }
    finally { setBusy(false); }
  };

  const latest = snapshots[0];
  const previous = snapshots[1];
  const localVersion = bundle?.workspaceRecord?.localVersion ?? sync.localVersion;
  const serverVersion = sync.serverVersion;
  const isOnline = sync.isOnline;
  const hasConflicts = sync.openConflicts.length > 0;

  return <div className="max-w-6xl mx-auto space-y-6">
    <section className="rounded-3xl bg-gradient-to-r from-[#202020] to-[#3A2418] text-white p-6 sm:p-9">
      <p className="text-xs uppercase tracking-[.2em] text-orange-300 font-bold">StateSync X</p>
      <div className="mt-2 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div><h1 className="text-3xl sm:text-4xl font-extrabold">Recovery Center</h1><p className="mt-2 text-white/75">Pick up your saved food ordering progress safely.</p></div>
        <button onClick={() => void load()} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 font-semibold disabled:opacity-50"><RefreshCw className="w-4 h-4"/>Refresh status</button>
      </div>
    </section>

    {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}
    {notice && <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{notice}</div>}

    <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <Metric icon={<Database/>} label="Workspace version" value={`v${Math.max(localVersion, serverVersion)}`} detail={`Server v${serverVersion} · Local v${localVersion}`}/>
      <Metric icon={isOnline ? <Wifi/> : <WifiOff/>} label="Connection" value={isOnline ? 'Online' : 'Offline'} detail={sync.lastSuccessfulSync ? `Last sync ${dateLabel(sync.lastSuccessfulSync)}` : 'No successful sync recorded'}/>
      <Metric icon={<HardDrive/>} label="Local save" value={bundle?.workspaceRecord ? 'Available' : 'None yet'} detail={dateLabel(bundle?.workspaceRecord?.updatedAt)}/>
      <Metric icon={hasConflicts ? <AlertTriangle/> : <CheckCircle2/>} label="Needs attention" value={`${sync.pendingCount} pending · ${sync.openConflicts.length} conflicts`} detail={sync.failedCount ? `${sync.failedCount} failed operation(s)` : 'Queued work is retained locally'}/>
    </section>

    {hasConflicts && <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"><span>Resolve the open synchronization conflicts before choosing a recovery point.</span><Link className="font-bold underline" to="/sync-conflicts">Review conflicts</Link></div>}

    <section className="grid lg:grid-cols-[1.15fr_.85fr] gap-5">
      <div className="rounded-2xl border border-[#EAE5E1] bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2"><History className="w-5 h-5 text-[#F46A0B]"/><h2 className="text-xl font-bold">Available recovery points</h2></div>
        <p className="text-sm text-gray-500 mt-1">Server snapshots are account-owned and restored through the validated backend.</p>
        {snapshots.length === 0 ? <p className="mt-6 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">No server snapshots are available yet. Continue ordering and StateSync will save your working progress.</p> : <div className="mt-4 divide-y divide-gray-100">
          {snapshots.map((s, index) => <article key={s.id} className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div><div className="flex items-center gap-2"><strong>Version {s.version}</strong><span className="rounded-full bg-orange-50 text-orange-700 px-2 py-0.5 text-[10px] font-bold">{s.snapshotType}</span>{index === 0 && <span className="text-[10px] text-green-700 font-bold">LATEST</span>}</div><p className="text-xs text-gray-500 mt-1">{dateLabel(s.createdAt)} · {s.captureReason.split('_').join(' ')}</p><p className="text-xs text-gray-600 mt-1">{s.summary?.currentStage || 'Saved workspace'}{s.summary?.cartItemCount ? ` · ${s.summary.cartItemCount} cart item(s)` : ''}</p></div>
            <div className="flex gap-2"><button onClick={() => void inspect(s.id)} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-bold hover:bg-gray-50"><Eye className="w-3.5 h-3.5"/>Inspect</button><button onClick={() => void restore(s)} disabled={busy || hasConflicts} className="rounded-lg bg-[#F46A0B] px-3 py-2 text-xs font-bold text-white disabled:opacity-40">Restore</button></div>
          </article>)}
        </div>}
        {detail && <div className="mt-3 rounded-xl border border-orange-200 bg-orange-50/50 p-4"><div className="flex justify-between items-center"><h3 className="font-bold">Inspecting version {detail.version}</h3><button onClick={() => setDetail(null)} className="text-sm underline">Close</button></div><p className="text-xs text-gray-600 mt-1">{dateLabel(detail.createdAt)} · {detail.captureReason.split('_').join(' ')}</p><pre className="mt-3 max-h-72 overflow-auto rounded-lg bg-white p-3 text-[11px]">{JSON.stringify(detail.reconstructedState, null, 2)}</pre><button onClick={() => { const s = snapshots.find(x => x.id === detail.id); if (s) void restore(s); }} disabled={busy || hasConflicts} className="mt-3 rounded-lg bg-[#F46A0B] px-4 py-2 text-sm font-bold text-white disabled:opacity-40">Restore this version</button></div>}
        {busy && <div className="mt-3 flex items-center gap-2 text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin"/>Working…</div>}
        <Link className="mt-4 inline-flex text-sm font-bold text-[#D95600] hover:underline" to="/workspace-history">Open full workspace history →</Link>
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-[#EAE5E1] bg-white p-5 sm:p-6"><h2 className="text-xl font-bold">Your session</h2><p className="mt-2 text-sm text-gray-600">{bundle?.latestSnapshot ? `Local progress saved ${dateLabel(bundle.latestSnapshot.createdAt)}.` : latest ? `Latest server save ${dateLabel(latest.createdAt)}.` : 'No unfinished session is available to restore yet.'}</p>{bundle?.cachedCart && <p className="mt-3 text-sm text-gray-700">Cached cart: {bundle.cachedCart.items?.length || 0} item type(s).</p>}<div className="mt-5 flex flex-col gap-2"><button onClick={() => navigate(bundle?.workspaceRecord?.currentState.navigation.currentRoute || latest?.summary?.currentRoute || '/')} className="rounded-xl bg-[#F46A0B] px-4 py-3 text-sm font-bold text-white">Continue current session</button>{latest && <button disabled={hasConflicts || busy} onClick={() => void restore(latest)} className="rounded-xl border border-gray-200 px-4 py-3 text-sm font-bold hover:bg-gray-50 disabled:opacity-40">Restore latest snapshot</button>}{previous && <button disabled={hasConflicts || busy} onClick={() => void restore(previous)} className="rounded-xl border border-gray-200 px-4 py-3 text-sm font-bold hover:bg-gray-50 disabled:opacity-40">Restore previous snapshot</button>}<button onClick={() => { if (sync.pendingCount && !window.confirm(`${sync.pendingCount} pending operation(s) will stay saved in the queue. Start a fresh browsing session?`)) return; sync.dismissRecoveryPrompt(); navigate('/'); }} className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-500 hover:bg-gray-50">Start fresh</button></div></div>
        <div className="rounded-2xl bg-[#FFF6EF] p-5"><div className="flex items-center gap-2 font-bold text-[#7A360D]"><Clock3 className="w-4 h-4"/>Recovery is safe</div><p className="mt-2 text-sm text-[#714C39]">Restoring brings back ordering context only. It never places an order or submits payment. Pending offline operations stay queued until acknowledged.</p></div>
        <div className="rounded-2xl border border-[#EAE5E1] bg-white p-5"><div className="flex items-center gap-2 font-bold"><Server className="w-4 h-4 text-[#F46A0B]"/>Saved state</div><p className="mt-2 text-xs text-gray-600">Server: {serverVersion ? `version ${serverVersion}` : 'no version yet'} · Local IndexedDB: {localVersion ? `version ${localVersion}` : 'no version yet'}</p><Link to="/sync-status" className="mt-3 inline-block text-sm font-bold text-[#D95600] hover:underline">View sync details →</Link></div>
      </div>
    </section>
  </div>;
};

const Metric: React.FC<{icon: React.ReactNode; label: string; value: string; detail: string}> = ({icon,label,value,detail}) => <div className="rounded-2xl border border-[#EAE5E1] bg-white p-4"><div className="flex items-center gap-2 text-[#E15F0A] [&>svg]:w-4 [&>svg]:h-4">{icon}<span className="text-xs font-bold text-gray-500">{label}</span></div><p className="mt-2 font-extrabold text-lg">{value}</p><p className="mt-1 text-xs text-gray-500">{detail}</p></div>;
