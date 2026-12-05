import { connectivityService } from '../offline/connectivityService';
import { offlineCache } from '../offline/offlineCache';
import { operationQueue } from '../offline/operationQueue';
import { getDeviceLabel, getOrCreateSessionId } from '../stateCapture';
import { buildWorkspaceId, PendingOperationRecord } from '../storage/databaseSchema';
import { storageService } from '../storage/storageService';
import { syncService } from './syncService';
import { SyncPushResponse, SyncRunOutcome } from './syncTypes';

let activeSyncPromise: Promise<SyncRunOutcome> | null = null;

export const syncManager = {
  isSyncInProgress(): boolean {
    return activeSyncPromise !== null;
  },

  async syncPendingOperations(params: {
    userId: number;
    workspaceKey?: string;
    includeFailed?: boolean;
  }): Promise<SyncRunOutcome> {
    if (activeSyncPromise) {
      return activeSyncPromise;
    }

    activeSyncPromise = this.executeSync(params).finally(() => {
      activeSyncPromise = null;
    });

    return activeSyncPromise;
  },

  async executeSync(params: {
    userId: number;
    workspaceKey?: string;
    includeFailed?: boolean;
  }): Promise<SyncRunOutcome> {
    const { userId, includeFailed = false } = params;
    const workspaceKey = params.workspaceKey || 'chatakedar-web';
    const workspaceId = buildWorkspaceId(userId, workspaceKey);

    if (!connectivityService.isOnline()) {
      const meta = await storageService.getSyncMetadata(userId, workspaceKey);
      return {
        status: 'OFFLINE',
        syncedCount: 0,
        failedCount: 0,
        conflictCount: 0,
        serverVersion: meta?.lastServerVersion ?? 0,
        lastSuccessfulSync: meta?.lastSuccessfulSync ?? null,
      };
    }

    if (includeFailed) {
      await operationQueue.retryFailedOperations(userId, workspaceKey);
    }

    const wsRecord = await storageService.getWorkspaceState(userId, workspaceKey);
    const existingMeta = await storageService.getSyncMetadata(userId, workspaceKey);
    const knownServerVersion =
      existingMeta?.lastServerVersion ?? wsRecord?.serverVersion ?? 0;

    const pendingOps = await operationQueue.getPendingOperations(userId, workspaceKey);

    let syncedCount = 0;
    let failedCount = 0;
    let conflictCount = 0;
    let latestServerVersion = knownServerVersion;
    let lastSuccessfulSync = existingMeta?.lastSuccessfulSync ?? null;
    let errorMessage: string | undefined;
    let pushRes: SyncPushResponse | null = null;

    if (pendingOps.length > 0) {
      // Mark as SYNCING in IndexedDB before network call
      const syncingOps: PendingOperationRecord[] = [];
      for (const op of pendingOps) {
        syncingOps.push(await operationQueue.updateOperationStatus(op, 'SYNCING'));
      }

      try {
        pushRes = await syncService.pushOperations({
          workspaceKey,
          lastKnownServerVersion: knownServerVersion,
          sessionId: getOrCreateSessionId(),
          deviceLabel: getDeviceLabel(),
          localState: wsRecord?.currentState,
          operations: syncingOps.map((op) => ({
            operationId: op.operationId,
            operationType: op.operationType,
            operationPayload: op.operationPayload,
            baseVersion: op.baseVersion,
            serverBaseVersion: op.serverBaseVersion,
            createdAt: op.createdAt,
          })),
        });
        connectivityService.reportBackendReachable();
      } catch (err: any) {
        if (connectivityService.isNetworkError(err)) {
          // Network dropped mid-sync: restore to PENDING so nothing is lost
          for (const op of syncingOps) {
            await operationQueue.updateOperationStatus(op, 'PENDING', {
              incrementRetry: true,
              error: 'Network interrupted during synchronization',
            });
          }
          connectivityService.reportNetworkFailure();
          return {
            status: 'OFFLINE',
            syncedCount: 0,
            failedCount: 0,
            conflictCount: 0,
            serverVersion: knownServerVersion,
            lastSuccessfulSync,
            errorMessage: 'Network unavailable; operations remain queued locally.',
          };
        }

        // Server responded with 409 or 400 containing structured SyncPushResponse
        if (err.response?.data?.data?.results) {
          connectivityService.reportBackendReachable();
          pushRes = err.response.data.data as SyncPushResponse;
          errorMessage = err.response.data.message;
        } else {
          connectivityService.reportBackendReachable();
          const serverMsg =
            err.response?.data?.message || err.message || 'Synchronization request failed';
          for (const op of syncingOps) {
            await operationQueue.updateOperationStatus(op, 'FAILED', {
              incrementRetry: true,
              error: serverMsg,
            });
          }
          await storageService.saveSyncMetadata({
            workspaceId,
            userId,
            lastSuccessfulSync,
            lastServerVersion: knownServerVersion,
            lastLocalVersion: wsRecord?.localVersion ?? 0,
            syncStatus: 'SYNC_FAILED',
            lastSyncError: serverMsg,
            updatedAt: new Date().toISOString(),
          });
          return {
            status: 'FAILED',
            syncedCount: 0,
            failedCount: syncingOps.length,
            conflictCount: 0,
            serverVersion: knownServerVersion,
            lastSuccessfulSync,
            errorMessage: serverMsg,
          };
        }
      }

      if (pushRes) {
        latestServerVersion = pushRes.serverVersion ?? knownServerVersion;
        const opMap = new Map(syncingOps.map((o) => [o.operationId, o]));
        const ackCandidateIds: string[] = [];

        for (const result of pushRes.results || []) {
          const localOp = opMap.get(result.operationId);
          if (!localOp) continue;

          if (result.status === 'PROCESSED' || result.status === 'ALREADY_PROCESSED') {
            syncedCount += 1;
            ackCandidateIds.push(result.operationId);
            await operationQueue.updateOperationStatus(localOp, 'PROCESSED', { error: null });
          } else if (result.status === 'CONFLICT') {
            conflictCount += 1;
            errorMessage = result.errorMessage || 'Version conflict during sync';
            await operationQueue.updateOperationStatus(localOp, 'CONFLICT', {
              incrementRetry: true,
              error: errorMessage,
            });
          } else {
            failedCount += 1;
            errorMessage = result.errorMessage || 'Operation rejected by server';
            await operationQueue.updateOperationStatus(localOp, 'FAILED', {
              incrementRetry: true,
              error: errorMessage,
            });
          }
        }

        // Explicitly acknowledge processed operations before finalizing local status
        if (ackCandidateIds.length > 0) {
          try {
            const ackRes = await syncService.acknowledgeOperations(ackCandidateIds, workspaceKey);
            lastSuccessfulSync = ackRes.acknowledgedAt || new Date().toISOString();
            for (const ackId of ackRes.acknowledgedIds) {
              const op = opMap.get(ackId);
              if (op) {
                await operationQueue.updateOperationStatus(op, 'ACKNOWLEDGED', { error: null });
              }
            }
          } catch (ackErr: any) {
            if (connectivityService.isNetworkError(ackErr)) {
              connectivityService.reportNetworkFailure();
            }
            // Keep PROCESSED status if ack failed; idempotent re-push will safely return ALREADY_PROCESSED
          }
        }
      }
    }

    // Pull latest server state & reconcile
    try {
      const pullRes = await syncService.pullChanges(workspaceKey, knownServerVersion);
      connectivityService.reportBackendReachable();
      latestServerVersion = pullRes.serverVersion ?? latestServerVersion;
      if (pullRes.lastSyncedAt && !lastSuccessfulSync) {
        lastSuccessfulSync = pullRes.lastSyncedAt;
      }

      const queueAfter = await operationQueue.getQueueSummary(userId, workspaceKey);
      const remainingPending = queueAfter.pendingCount + queueAfter.syncingCount;
      const remainingFailed = queueAfter.failedCount;

      if (pullRes.liveCart && remainingPending === 0) {
        await offlineCache.cacheUserCart(userId, pullRes.liveCart);
      }
      if (pullRes.addresses) {
        await offlineCache.cacheUserAddresses(userId, pullRes.addresses);
      }

      if (pullRes.hasState && pullRes.stateData && remainingPending === 0 && remainingFailed === 0) {
        const currentLocalVersion = Math.max(wsRecord?.localVersion ?? 0, latestServerVersion);
        await storageService.saveWorkspaceState({
          workspaceId,
          userId,
          workspaceKey,
          currentState: pullRes.stateData,
          localVersion: currentLocalVersion,
          serverVersion: latestServerVersion,
          updatedAt: new Date().toISOString(),
        });
      } else if (wsRecord) {
        await storageService.saveWorkspaceState({
          ...wsRecord,
          serverVersion: latestServerVersion,
        });
      }

      if (remainingPending === 0 && remainingFailed === 0 && !lastSuccessfulSync) {
        lastSuccessfulSync = new Date().toISOString();
      }

      const finalStatus =
        remainingFailed > 0
          ? 'SYNC_FAILED'
          : remainingPending > 0
          ? 'SYNC_PENDING'
          : 'ONLINE_SYNCED';

      await storageService.saveSyncMetadata({
        workspaceId,
        userId,
        lastSuccessfulSync,
        lastServerVersion: latestServerVersion,
        lastLocalVersion: Math.max(wsRecord?.localVersion ?? 0, latestServerVersion),
        syncStatus: finalStatus,
        lastSyncError: errorMessage ?? null,
        updatedAt: new Date().toISOString(),
      });

      const outcomeStatus: SyncRunOutcome['status'] =
        conflictCount > 0 && syncedCount === 0
          ? 'CONFLICT'
          : failedCount > 0 && syncedCount === 0
          ? 'FAILED'
          : failedCount > 0 || conflictCount > 0
          ? 'PARTIAL_SUCCESS'
          : syncedCount > 0 || pullRes.hasChanges
          ? 'SUCCESS'
          : 'NO_OP';

      return {
        status: outcomeStatus,
        syncedCount,
        failedCount,
        conflictCount,
        serverVersion: latestServerVersion,
        lastSuccessfulSync,
        pulledState: pullRes.stateData,
        liveCart: pullRes.liveCart,
        conflict: pushRes?.conflict,
        errorMessage,
      };
    } catch (pullErr: any) {
      if (connectivityService.isNetworkError(pullErr)) {
        connectivityService.reportNetworkFailure();
        return {
          status: 'OFFLINE',
          syncedCount,
          failedCount,
          conflictCount,
          serverVersion: latestServerVersion,
          lastSuccessfulSync,
          errorMessage: 'Connectivity lost while pulling latest server state.',
        };
      }
      connectivityService.reportBackendReachable();
      const msg = pullErr.response?.data?.message || 'Failed to pull server state';
      return {
        status: syncedCount > 0 ? 'PARTIAL_SUCCESS' : 'FAILED',
        syncedCount,
        failedCount: failedCount + 1,
        conflictCount,
        serverVersion: latestServerVersion,
        lastSuccessfulSync,
        errorMessage: msg,
      };
    }
  },
};
