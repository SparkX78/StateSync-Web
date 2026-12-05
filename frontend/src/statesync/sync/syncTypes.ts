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
  sessionId?: string;
  deviceLabel?: string;
  localState?: WorkingStatePayload;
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

export type ResolutionStrategy = 'KEEP_SERVER' | 'KEEP_LOCAL' | 'MERGE_COMPATIBLE';

export interface ConflictingField {
  path: string;
  label: string;
  category: string;
  baseValue: unknown;
  localValue: unknown;
  serverValue: unknown;
  safeToMerge: boolean;
}

export interface WorkspaceConflict {
  id: number;
  workspaceId: number;
  workspaceKey: string;
  sourceSessionId?: string | null;
  sourceDeviceLabel?: string | null;
  conflictType: string;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  localVersion: number;
  serverVersion: number;
  localState: WorkingStatePayload;
  serverState: WorkingStatePayload;
  conflictingFields: ConflictingField[];
  availableStrategies: ResolutionStrategy[];
  resolutionStrategy?: ResolutionStrategy | null;
  resolvedVersion?: number | null;
  resolutionNotes?: string | null;
  localUpdatedAt?: string | null;
  serverUpdatedAt?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
}

export interface ResolveConflictRequest {
  strategy: ResolutionStrategy;
  sessionId?: string;
  notes?: string;
}

export interface ResolveConflictResponse {
  conflictId: number;
  status: string;
  strategy: ResolutionStrategy;
  workspaceId: number;
  resolvedVersion: number;
  resolvedState: WorkingStatePayload;
  liveCart?: Cart;
  message: string;
  resolvedAt: string;
}

export interface DeviceSession {
  sessionId: string;
  deviceLabel: string;
  connectionStatus: 'CONNECTED' | 'ONLINE' | 'DISCONNECTED' | 'EXPIRED';
  websocketConnected: boolean;
  lastRoute?: string | null;
  lastKnownVersion: number;
  lastActivityAt: string;
  expiresAt?: string;
  currentDevice: boolean;
}

export interface HeartbeatRequestPayload {
  sessionId: string;
  workspaceKey?: string;
  deviceLabel?: string;
  lastRoute?: string;
  lastKnownVersion?: number;
  websocketConnected?: boolean;
}

export interface HeartbeatResponse {
  sessionId: string;
  workspaceId: number;
  serverVersion: number;
  openConflictCount: number;
  activeDevices: DeviceSession[];
  serverTime: string;
}

export interface WorkspaceSyncSnapshot {
  workspaceId: number;
  workspaceKey: string;
  currentVersion: number;
  lastUpdatedAt?: string;
  lastSyncedAt?: string | null;
  stateData?: WorkingStatePayload;
  liveCart?: Cart;
  addresses?: Address[];
  openConflictCount: number;
  activeDevices: DeviceSession[];
}

export type WebSocketConnectionState =
  | 'CONNECTED'
  | 'DISCONNECTED'
  | 'RECONNECTING'
  | 'CONNECTING';

export interface SyncEventMessage {
  eventType:
    | 'WORKSPACE_UPDATED'
    | 'CART_UPDATED'
    | 'CONFLICT_DETECTED'
    | 'CONFLICT_RESOLVED'
    | 'SESSION_PRESENCE_UPDATED'
    | 'ERROR';
  workspaceId?: number;
  workspaceKey?: string;
  version?: number;
  sourceSessionId?: string | null;
  sourceDeviceLabel?: string | null;
  captureReason?: string;
  stateData?: WorkingStatePayload;
  liveCart?: Cart;
  conflict?: WorkspaceConflict;
  activeDevices?: DeviceSession[];
  message?: string;
  timestamp: string;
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
  conflict?: WorkspaceConflict;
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
  conflict?: WorkspaceConflict;
  errorMessage?: string;
}
