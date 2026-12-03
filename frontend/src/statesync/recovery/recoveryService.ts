import { stateSyncService } from '../stateSyncService';
import { RecoverStateResponse } from '../stateTypes';
import {
  LocalSnapshotRecord,
  PendingOperationRecord,
  SyncMetadataRecord,
  WorkspaceStateRecord,
} from '../storage/databaseSchema';
import { storageService } from '../storage/storageService';
import { offlineCache } from '../offline/offlineCache';
import { Cart } from '../../types';

export interface LocalRecoveryBundle {
  workspaceRecord: WorkspaceStateRecord | null;
  latestSnapshot: LocalSnapshotRecord | null;
  pendingOperations: PendingOperationRecord[];
  failedOperations: PendingOperationRecord[];
  syncMetadata: SyncMetadataRecord | null;
  cachedCart: Cart | null;
}

export const recoveryService = {
  async loadLocalRecoveryBundle(
    userId: number,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<LocalRecoveryBundle> {
    const [workspaceRecord, latestSnapshot, allOps, syncMetadata, cachedCart] = await Promise.all([
      storageService.getWorkspaceState(userId, workspaceKey),
      storageService.getLatestLocalSnapshot(userId, workspaceKey),
      storageService.getOperationsForWorkspace(userId, workspaceKey),
      storageService.getSyncMetadata(userId, workspaceKey),
      offlineCache.getCachedUserCart(userId),
    ]);

    const pendingOperations = allOps.filter(
      (op) => op.status === 'PENDING' || op.status === 'SYNCING' || op.status === 'PROCESSED'
    );
    const failedOperations = allOps.filter(
      (op) => op.status === 'FAILED' || op.status === 'CONFLICT'
    );

    return {
      workspaceRecord,
      latestSnapshot,
      pendingOperations,
      failedOperations,
      syncMetadata,
      cachedCart,
    };
  },

  async recoverServerSnapshot(
    snapshotId: number,
    reason: string = 'USER_RESTORE_SESSION'
  ): Promise<RecoverStateResponse> {
    return await stateSyncService.recoverSnapshot(snapshotId, reason);
  },
};
