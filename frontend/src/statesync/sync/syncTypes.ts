import { Address, Cart } from '../../types';
import { WorkingStatePayload } from '../stateTypes';
import { OfflineOperationType } from '../storage/databaseSchema';

export interface SyncOperationItemPayload {
  operationId: string;
  operationType: OfflineOperationType;
  operationPayload: Record<string, unknown>;
  baseVersion: number;
  serverBaseVersion: number;
  createdAt: string;
}

export interface SyncPushRequestPayload {
  workspaceKey: string;
  lastKnownServerVersion: number;
  operations: SyncOperationItemPayload[];
}

export interface SyncOperationResult {
  operationId: string;
  operationType: string;
  status: 'PROCESSED' | 'ALREADY_PROCESSED' | 'FAILED' | 'CONFLICT';
  duplicatePrevented: boolean;
  resultingVersion: number | null;
  errorMessage: string | null;
}

export interface SyncPushResponse {
  workspaceId: number;
  workspaceKey: string;
  serverVersion: number;
  overallStatus: 'SUCCESS' | 'PARTIAL_SUCCESS' | 'CONFLICT' | 'FAILED';
  processedCount: number;
  alreadyProcessedCount: number;
  failedCount: number;
  conflictCount: number;
  syncedAt: string;
  results: SyncOperationResult[];
  liveCart?: Cart;
}

export interface SyncPullResponse {
  workspaceId?: number;
  workspaceKey: string;
  serverVersion: number;
  hasState: boolean;
  hasChanges: boolean;
  latestSnapshotId?: number;
  lastUpdatedAt?: string;
  lastSyncedAt?: string | null;
  stateData?: WorkingStatePayload;
  liveCart?: Cart;
  addresses?: Address[];
}

export interface SyncOperationSummary {
  operationId: string;
  operationType: string;
  status: string;
  baseVersion: number;
  resultingVersion: number | null;
  errorMessage: string | null;
  createdAt: string;
  processedAt: string | null;
  acknowledgedAt: string | null;
}

export interface SyncStatusResponse {
  workspaceId?: number;
  workspaceKey: string;
  serverVersion: number;
  latestSnapshotId?: number;
  lastSuccessfulSync: string | null;
  lastUpdatedAt?: string;
  syncStatus: 'SYNCED' | 'PENDING_ACK' | 'HAS_FAILURES' | 'NEVER_SYNCED';
  totalSnapshots: number;
  processedOperationsCount: number;
  acknowledgedOperationsCount: number;
  failedOperationsCount: number;
  recentOperations: SyncOperationSummary[];
}

export interface SyncAckResponse {
  workspaceId: number;
  serverVersion: number;
  acknowledgedIds: string[];
  skippedIds: string[];
  acknowledgedAt: string;
}

export interface SyncRunOutcome {
  status: 'SUCCESS' | 'PARTIAL_SUCCESS' | 'FAILED' | 'CONFLICT' | 'OFFLINE' | 'NO_OP';
  syncedCount: number;
  failedCount: number;
  conflictCount: number;
  serverVersion: number;
  lastSuccessfulSync: string | null;
  pulledState?: WorkingStatePayload;
  liveCart?: Cart;
  errorMessage?: string;
}
