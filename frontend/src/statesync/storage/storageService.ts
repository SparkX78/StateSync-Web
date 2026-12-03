import { WorkingStatePayload } from '../stateTypes';
import {
  buildWorkspaceId,
  CachedDataRecord,
  LocalSnapshotRecord,
  PendingOperationRecord,
  STORE_NAMES,
  SyncMetadataRecord,
  WorkspaceStateRecord,
} from './databaseSchema';
import {
  IndexedDBStorageError,
  isIndexedDBSupported,
  openStateSyncDB,
  requestToPromise,
  runTransaction,
} from './indexedDB';

const FORBIDDEN_KEYS = new Set([
  'password',
  'token',
  'jwt',
  'secret',
  'cardnumber',
  'card_number',
  'cvv',
  'cvc',
  'pin',
  'authorization',
  'credentials',
  'otp',
  'otpcode',
]);

export function sanitizeForStorage<T>(value: T): T {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForStorage(item)) as unknown as T;
  }
  const copy: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key.toLowerCase())) {
      continue;
    }
    copy[key] = sanitizeForStorage(val);
  }
  return copy as T;
}

/**
 * Executes a write operation and retries once after pruning old snapshots/acknowledged
 * operations if browser storage quota is exceeded.
 */
async function executeWithQuotaRetry<T>(
  workspaceId: string | null,
  operation: () => Promise<T>
): Promise<T> {
  try {
    return await operation();
  } catch (err) {
    if (err instanceof IndexedDBStorageError && err.isQuotaExceeded) {
      await pruneOldLocalHistory(workspaceId);
      return await operation();
    }
    throw err;
  }
}

async function pruneOldLocalHistory(workspaceId: string | null): Promise<void> {
  try {
    await runTransaction(
      [STORE_NAMES.LOCAL_SNAPSHOTS, STORE_NAMES.PENDING_OPERATIONS],
      'readwrite',
      async (stores) => {
        // Keep only the 10 newest snapshots
        const allSnaps = await requestToPromise<LocalSnapshotRecord[]>(
          stores[STORE_NAMES.LOCAL_SNAPSHOTS].getAll()
        );
        const filteredSnaps = workspaceId
          ? allSnaps.filter((s) => s.workspaceId === workspaceId)
          : allSnaps;
        filteredSnaps.sort((a, b) => b.version - a.version);
        const toDeleteSnaps = filteredSnaps.slice(10);
        for (const snap of toDeleteSnaps) {
          await requestToPromise(stores[STORE_NAMES.LOCAL_SNAPSHOTS].delete(snap.snapshotId));
        }

        // Remove already acknowledged operations
        const allOps = await requestToPromise<PendingOperationRecord[]>(
          stores[STORE_NAMES.PENDING_OPERATIONS].getAll()
        );
        for (const op of allOps) {
          if (op.status === 'ACKNOWLEDGED') {
            await requestToPromise(stores[STORE_NAMES.PENDING_OPERATIONS].delete(op.operationId));
          }
        }
      }
    );
  } catch {
    // Best-effort pruning; original quota error will be surfaced if retry still fails
  }
}

export const storageService = {
  isSupported(): boolean {
    return isIndexedDBSupported();
  },

  async initialize(): Promise<void> {
    if (!isIndexedDBSupported()) return;
    await openStateSyncDB();
  },

  async getWorkspaceState(
    userId: number,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<WorkspaceStateRecord | null> {
    if (!isIndexedDBSupported()) return null;
    const workspaceId = buildWorkspaceId(userId, workspaceKey);
    const record = await runTransaction(STORE_NAMES.WORKSPACE_STATES, 'readonly', async (stores) => {
      return await requestToPromise<WorkspaceStateRecord | undefined>(
        stores[STORE_NAMES.WORKSPACE_STATES].get(workspaceId)
      );
    });
    if (!record || record.userId !== userId) return null;
    return record;
  },

  async saveWorkspaceState(record: WorkspaceStateRecord): Promise<WorkspaceStateRecord> {
    const sanitized: WorkspaceStateRecord = {
      ...record,
      currentState: sanitizeForStorage(record.currentState),
    };
    await executeWithQuotaRetry(sanitized.workspaceId, () =>
      runTransaction(STORE_NAMES.WORKSPACE_STATES, 'readwrite', async (stores) => {
        await requestToPromise(stores[STORE_NAMES.WORKSPACE_STATES].put(sanitized));
      })
    );
    return sanitized;
  },

  async saveLocalSnapshot(snapshot: LocalSnapshotRecord): Promise<LocalSnapshotRecord> {
    const sanitized: LocalSnapshotRecord = {
      ...snapshot,
      stateData: sanitizeForStorage(snapshot.stateData),
    };
    await executeWithQuotaRetry(sanitized.workspaceId, () =>
      runTransaction(STORE_NAMES.LOCAL_SNAPSHOTS, 'readwrite', async (stores) => {
        await requestToPromise(stores[STORE_NAMES.LOCAL_SNAPSHOTS].put(sanitized));
        // Keep up to 30 snapshots per workspace to avoid unbounded growth
        const index = stores[STORE_NAMES.LOCAL_SNAPSHOTS].index('by_workspaceId');
        const wsSnaps = await requestToPromise<LocalSnapshotRecord[]>(
          index.getAll(sanitized.workspaceId)
        );
        if (wsSnaps.length > 30) {
          wsSnaps.sort((a, b) => b.version - a.version);
          for (const oldSnap of wsSnaps.slice(30)) {
            await requestToPromise(stores[STORE_NAMES.LOCAL_SNAPSHOTS].delete(oldSnap.snapshotId));
          }
        }
      })
    );
    return sanitized;
  },

  async getLatestLocalSnapshot(
    userId: number,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<LocalSnapshotRecord | null> {
    if (!isIndexedDBSupported()) return null;
    const workspaceId = buildWorkspaceId(userId, workspaceKey);
    const snaps = await runTransaction(STORE_NAMES.LOCAL_SNAPSHOTS, 'readonly', async (stores) => {
      const index = stores[STORE_NAMES.LOCAL_SNAPSHOTS].index('by_workspaceId');
      return await requestToPromise<LocalSnapshotRecord[]>(index.getAll(workspaceId));
    });
    const owned = snaps.filter((s) => s.userId === userId);
    if (owned.length === 0) return null;
    owned.sort((a, b) => b.version - a.version || b.createdAt.localeCompare(a.createdAt));
    return owned[0];
  },

  async getLocalSnapshots(
    userId: number,
    workspaceKey: string = 'chatakedar-web',
    limit: number = 20
  ): Promise<LocalSnapshotRecord[]> {
    if (!isIndexedDBSupported()) return [];
    const workspaceId = buildWorkspaceId(userId, workspaceKey);
    const snaps = await runTransaction(STORE_NAMES.LOCAL_SNAPSHOTS, 'readonly', async (stores) => {
      const index = stores[STORE_NAMES.LOCAL_SNAPSHOTS].index('by_workspaceId');
      return await requestToPromise<LocalSnapshotRecord[]>(index.getAll(workspaceId));
    });
    return snaps
      .filter((s) => s.userId === userId)
      .sort((a, b) => b.version - a.version || b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  },

  async putPendingOperation(op: PendingOperationRecord): Promise<PendingOperationRecord> {
    const sanitized: PendingOperationRecord = {
      ...op,
      operationPayload: sanitizeForStorage(op.operationPayload),
    };
    await executeWithQuotaRetry(sanitized.workspaceId, () =>
      runTransaction(STORE_NAMES.PENDING_OPERATIONS, 'readwrite', async (stores) => {
        await requestToPromise(stores[STORE_NAMES.PENDING_OPERATIONS].put(sanitized));
      })
    );
    return sanitized;
  },

  async getOperationsForWorkspace(
    userId: number,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<PendingOperationRecord[]> {
    if (!isIndexedDBSupported()) return [];
    const workspaceId = buildWorkspaceId(userId, workspaceKey);
    const ops = await runTransaction(STORE_NAMES.PENDING_OPERATIONS, 'readonly', async (stores) => {
      const index = stores[STORE_NAMES.PENDING_OPERATIONS].index('by_workspaceId');
      return await requestToPromise<PendingOperationRecord[]>(index.getAll(workspaceId));
    });
    return ops
      .filter((o) => o.userId === userId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  async deleteOperation(operationId: string): Promise<void> {
    if (!isIndexedDBSupported()) return;
    await runTransaction(STORE_NAMES.PENDING_OPERATIONS, 'readwrite', async (stores) => {
      await requestToPromise(stores[STORE_NAMES.PENDING_OPERATIONS].delete(operationId));
    });
  },

  async getSyncMetadata(
    userId: number,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<SyncMetadataRecord | null> {
    if (!isIndexedDBSupported()) return null;
    const workspaceId = buildWorkspaceId(userId, workspaceKey);
    const record = await runTransaction(STORE_NAMES.SYNC_METADATA, 'readonly', async (stores) => {
      return await requestToPromise<SyncMetadataRecord | undefined>(
        stores[STORE_NAMES.SYNC_METADATA].get(workspaceId)
      );
    });
    if (!record || record.userId !== userId) return null;
    return record;
  },

  async saveSyncMetadata(meta: SyncMetadataRecord): Promise<SyncMetadataRecord> {
    await executeWithQuotaRetry(meta.workspaceId, () =>
      runTransaction(STORE_NAMES.SYNC_METADATA, 'readwrite', async (stores) => {
        await requestToPromise(stores[STORE_NAMES.SYNC_METADATA].put(meta));
      })
    );
    return meta;
  },

  async putCachedData<T>(record: CachedDataRecord<T>): Promise<void> {
    if (!isIndexedDBSupported()) return;
    const sanitized: CachedDataRecord<T> = {
      ...record,
      data: sanitizeForStorage(record.data),
    };
    await executeWithQuotaRetry(null, () =>
      runTransaction(STORE_NAMES.CACHED_DATA, 'readwrite', async (stores) => {
        await requestToPromise(stores[STORE_NAMES.CACHED_DATA].put(sanitized));
      })
    );
  },

  async getCachedData<T>(cacheKey: string): Promise<CachedDataRecord<T> | null> {
    if (!isIndexedDBSupported()) return null;
    const record = await runTransaction(STORE_NAMES.CACHED_DATA, 'readonly', async (stores) => {
      return await requestToPromise<CachedDataRecord<T> | undefined>(
        stores[STORE_NAMES.CACHED_DATA].get(cacheKey)
      );
    });
    return record ?? null;
  },

  /**
   * Atomically persists workspace state + local snapshot + sync metadata in one IndexedDB transaction.
   */
  async persistWorkingStateCheckpoint(params: {
    userId: number;
    workspaceKey?: string;
    state: WorkingStatePayload;
    localVersion: number;
    serverVersion: number;
    snapshotType: 'FULL' | 'DELTA' | 'LOCAL_CHECKPOINT';
    captureReason: string;
    syncMetadata?: Partial<SyncMetadataRecord>;
  }): Promise<{
    workspaceRecord: WorkspaceStateRecord;
    snapshotRecord: LocalSnapshotRecord;
  }> {
    const workspaceKey = params.workspaceKey || 'chatakedar-web';
    const workspaceId = buildWorkspaceId(params.userId, workspaceKey);
    const now = new Date().toISOString();
    const sanitizedState = sanitizeForStorage(params.state);

    const workspaceRecord: WorkspaceStateRecord = {
      workspaceId,
      userId: params.userId,
      workspaceKey,
      currentState: sanitizedState,
      localVersion: params.localVersion,
      serverVersion: params.serverVersion,
      updatedAt: now,
    };

    const snapshotRecord: LocalSnapshotRecord = {
      snapshotId: `ls_${workspaceId}_v${params.localVersion}_${Date.now()}`,
      workspaceId,
      userId: params.userId,
      version: params.localVersion,
      stateData: sanitizedState,
      createdAt: now,
      snapshotType: params.snapshotType,
      captureReason: params.captureReason,
    };

    await executeWithQuotaRetry(workspaceId, () =>
      runTransaction(
        [STORE_NAMES.WORKSPACE_STATES, STORE_NAMES.LOCAL_SNAPSHOTS, STORE_NAMES.SYNC_METADATA],
        'readwrite',
        async (stores) => {
          await requestToPromise(stores[STORE_NAMES.WORKSPACE_STATES].put(workspaceRecord));
          await requestToPromise(stores[STORE_NAMES.LOCAL_SNAPSHOTS].put(snapshotRecord));

          const existingMeta = await requestToPromise<SyncMetadataRecord | undefined>(
            stores[STORE_NAMES.SYNC_METADATA].get(workspaceId)
          );
          const nextMeta: SyncMetadataRecord = {
            workspaceId,
            userId: params.userId,
            lastSuccessfulSync:
              params.syncMetadata?.lastSuccessfulSync !== undefined
                ? params.syncMetadata.lastSuccessfulSync
                : existingMeta?.lastSuccessfulSync ?? null,
            lastServerVersion:
              params.syncMetadata?.lastServerVersion ?? params.serverVersion,
            lastLocalVersion: params.localVersion,
            syncStatus:
              params.syncMetadata?.syncStatus ??
              existingMeta?.syncStatus ??
              'SYNC_PENDING',
            lastSyncError:
              params.syncMetadata?.lastSyncError !== undefined
                ? params.syncMetadata.lastSyncError
                : existingMeta?.lastSyncError ?? null,
            updatedAt: now,
          };
          await requestToPromise(stores[STORE_NAMES.SYNC_METADATA].put(nextMeta));
        }
      )
    );

    return { workspaceRecord, snapshotRecord };
  },
};
