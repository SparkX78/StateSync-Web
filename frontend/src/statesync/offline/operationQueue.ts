import {
  buildWorkspaceId,
  OfflineOperationStatus,
  OfflineOperationType,
  PendingOperationRecord,
} from '../storage/databaseSchema';
import { storageService } from '../storage/storageService';
import { requestBackgroundSync } from '../swRegistration';

let opSeq = 0;

export function generateOperationId(): string {
  opSeq += 1;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `op_${crypto.randomUUID()}`;
  }
  return `op_${Date.now().toString(36)}_${opSeq}_${Math.random().toString(36).slice(2, 9)}`;
}

function nextMonotonicIso(): string {
  opSeq += 1;
  const now = new Date();
  // Encode sub-ms sequence suffix so lexical sorting preserves exact enqueue order
  const seqStr = String(opSeq % 1000).padStart(3, '0');
  return `${now.toISOString().slice(0, -1)}${seqStr}Z`;
}

export const operationQueue = {
  async enqueue(params: {
    userId: number;
    workspaceKey?: string;
    operationType: OfflineOperationType;
    operationPayload: Record<string, unknown>;
    baseVersion: number;
    serverBaseVersion: number;
  }): Promise<PendingOperationRecord> {
    const workspaceKey = params.workspaceKey || 'chatakedar-web';
    const workspaceId = buildWorkspaceId(params.userId, workspaceKey);
    const now = nextMonotonicIso();

    // Coalesce consecutive PENDING workspace-state updates only if no cart ops follow them
    if (
      params.operationType === 'UPDATE_WORKSPACE_STATE' ||
      params.operationType === 'UPDATE_CHECKOUT_CONTEXT'
    ) {
      const existing = await storageService.getOperationsForWorkspace(params.userId, workspaceKey);
      const pendingOps = existing.filter((o) => o.status === 'PENDING');
      const lastOp = pendingOps[pendingOps.length - 1];
      if (
        lastOp &&
        (lastOp.operationType === 'UPDATE_WORKSPACE_STATE' ||
          lastOp.operationType === 'UPDATE_CHECKOUT_CONTEXT')
      ) {
        const updated: PendingOperationRecord = {
          ...lastOp,
          operationType: params.operationType,
          operationPayload: params.operationPayload,
          baseVersion: params.baseVersion,
          updatedAt: now,
        };
        await storageService.putPendingOperation(updated);
        await requestBackgroundSync();
        return updated;
      }
    }

    const record: PendingOperationRecord = {
      operationId: generateOperationId(),
      workspaceId,
      userId: params.userId,
      operationType: params.operationType,
      operationPayload: params.operationPayload,
      baseVersion: params.baseVersion,
      serverBaseVersion: params.serverBaseVersion,
      createdAt: now,
      updatedAt: now,
      retryCount: 0,
      status: 'PENDING',
      lastError: null,
    };

    await storageService.putPendingOperation(record);
    await requestBackgroundSync();
    return record;
  },

  async getAllOperations(
    userId: number,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<PendingOperationRecord[]> {
    return await storageService.getOperationsForWorkspace(userId, workspaceKey);
  },

  async getPendingOperations(
    userId: number,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<PendingOperationRecord[]> {
    const all = await storageService.getOperationsForWorkspace(userId, workspaceKey);
    return all.filter((op) => op.status === 'PENDING' || op.status === 'SYNCING');
  },

  async getRetryableOperations(
    userId: number,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<PendingOperationRecord[]> {
    const all = await storageService.getOperationsForWorkspace(userId, workspaceKey);
    return all.filter(
      (op) => op.status === 'PENDING' || op.status === 'SYNCING' || op.status === 'FAILED'
    );
  },

  async updateOperationStatus(
    op: PendingOperationRecord,
    status: OfflineOperationStatus,
    options?: { error?: string | null; incrementRetry?: boolean }
  ): Promise<PendingOperationRecord> {
    const updated: PendingOperationRecord = {
      ...op,
      status,
      retryCount: options?.incrementRetry ? op.retryCount + 1 : op.retryCount,
      lastError: options?.error !== undefined ? options.error : op.lastError,
      updatedAt: new Date().toISOString(),
    };
    await storageService.putPendingOperation(updated);
    return updated;
  },

  async retryFailedOperations(
    userId: number,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<number> {
    const all = await storageService.getOperationsForWorkspace(userId, workspaceKey);
    const failed = all.filter((o) => o.status === 'FAILED' || o.status === 'CONFLICT');
    for (const op of failed) {
      await this.updateOperationStatus(op, 'PENDING', { error: null });
    }
    return failed.length;
  },

  async discardOperation(operationId: string): Promise<void> {
    await storageService.deleteOperation(operationId);
  },

  async clearConflictedOperations(
    userId: number,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<void> {
    const all = await storageService.getOperationsForWorkspace(userId, workspaceKey);
    for (const op of all) {
      if (op.status === 'CONFLICT' || op.status === 'PENDING' || op.status === 'SYNCING') {
        await storageService.deleteOperation(op.operationId);
      }
    }
  },

  async getQueueSummary(
    userId: number,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<{
    pendingCount: number;
    syncingCount: number;
    failedCount: number;
    acknowledgedCount: number;
    operations: PendingOperationRecord[];
  }> {
    const operations = await storageService.getOperationsForWorkspace(userId, workspaceKey);
    let pendingCount = 0;
    let syncingCount = 0;
    let failedCount = 0;
    let acknowledgedCount = 0;

    for (const op of operations) {
      if (op.status === 'PENDING') pendingCount += 1;
      else if (op.status === 'SYNCING') syncingCount += 1;
      else if (op.status === 'FAILED' || op.status === 'CONFLICT') failedCount += 1;
      else if (op.status === 'ACKNOWLEDGED' || op.status === 'PROCESSED') acknowledgedCount += 1;
    }

    return {
      pendingCount,
      syncingCount,
      failedCount,
      acknowledgedCount,
      operations,
    };
  },
};
