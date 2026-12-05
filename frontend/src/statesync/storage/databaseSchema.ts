import { WorkingStatePayload } from '../stateTypes';

export const STATESYNC_DB_NAME = 'ChatakeDarStateSync';
export const STATESYNC_DB_VERSION = 1;

export const STORE_NAMES = {
  WORKSPACE_STATES: 'workspace_states',
  LOCAL_SNAPSHOTS: 'local_snapshots',
  PENDING_OPERATIONS: 'pending_operations',
  CACHED_DATA: 'cached_data',
  SYNC_METADATA: 'sync_metadata',
} as const;

export type StoreName = (typeof STORE_NAMES)[keyof typeof STORE_NAMES];

export interface WorkspaceStateRecord {
  workspaceId: string; // e.g. "chatakedar-web:user_1"
  userId: number;
  workspaceKey: string;
  currentState: WorkingStatePayload;
  localVersion: number;
  serverVersion: number;
  updatedAt: string;
}

export interface LocalSnapshotRecord {
  snapshotId: string;
  workspaceId: string;
  userId: number;
  version: number;
  stateData: WorkingStatePayload;
  createdAt: string;
  snapshotType: 'FULL' | 'DELTA' | 'LOCAL_CHECKPOINT';
  captureReason?: string;
}

export type OfflineOperationType =
  | 'ADD_CART_ITEM'
  | 'UPDATE_CART_ITEM'
  | 'REMOVE_CART_ITEM'
  | 'CLEAR_CART'
  | 'UPDATE_WORKSPACE_STATE'
  | 'UPDATE_CHECKOUT_CONTEXT';

export type OfflineOperationStatus =
  | 'PENDING'
  | 'SYNCING'
  | 'PROCESSED'
  | 'ACKNOWLEDGED'
  | 'FAILED'
  | 'CONFLICT';

export interface PendingOperationRecord {
  operationId: string;
  workspaceId: string;
  userId: number;
  operationType: OfflineOperationType;
  operationPayload: Record<string, unknown>;
  baseVersion: number;
  serverBaseVersion: number;
  createdAt: string;
  retryCount: number;
  status: OfflineOperationStatus;
  lastError?: string | null;
  updatedAt?: string;
}

export type CacheDataType =
  | 'RESTAURANTS_LIST'
  | 'RESTAURANT_DETAIL'
  | 'MENU_ITEMS'
  | 'CART'
  | 'ADDRESSES'
  | 'ORDERS';

export interface CachedDataRecord<T = unknown> {
  cacheKey: string;
  cacheType: CacheDataType;
  userId?: number | null;
  data: T;
  cachedAt: string;
}

export type GlobalSyncDisplayStatus =
  | 'ONLINE_SYNCED'
  | 'OFFLINE'
  | 'SAVING_LOCALLY'
  | 'SYNC_PENDING'
  | 'SYNCHRONIZING'
  | 'RECONNECTING'
  | 'CONFLICT_DETECTED'
  | 'SYNC_FAILED'
  | 'RECOVERY_AVAILABLE';

export interface SyncMetadataRecord {
  workspaceId: string;
  userId: number;
  lastSuccessfulSync: string | null;
  lastServerVersion: number;
  lastLocalVersion: number;
  syncStatus: GlobalSyncDisplayStatus;
  lastSyncError?: string | null;
  updatedAt: string;
}

export function buildWorkspaceId(userId: number, workspaceKey: string = 'chatakedar-web'): string {
  return `${workspaceKey}:user_${userId}`;
}

/**
 * Applies versioned IndexedDB migrations without wiping existing user records.
 */
export function applyDatabaseMigrations(
  db: IDBDatabase,
  tx: IDBTransaction | null,
  oldVersion: number,
  _newVersion: number | null
): void {
  if (oldVersion < 1) {
    if (!db.objectStoreNames.contains(STORE_NAMES.WORKSPACE_STATES)) {
      const wsStore = db.createObjectStore(STORE_NAMES.WORKSPACE_STATES, {
        keyPath: 'workspaceId',
      });
      wsStore.createIndex('by_userId', 'userId', { unique: false });
      wsStore.createIndex('by_updatedAt', 'updatedAt', { unique: false });
    }

    if (!db.objectStoreNames.contains(STORE_NAMES.LOCAL_SNAPSHOTS)) {
      const snapStore = db.createObjectStore(STORE_NAMES.LOCAL_SNAPSHOTS, {
        keyPath: 'snapshotId',
      });
      snapStore.createIndex('by_workspaceId', 'workspaceId', { unique: false });
      snapStore.createIndex('by_workspace_version', ['workspaceId', 'version'], {
        unique: false,
      });
      snapStore.createIndex('by_createdAt', 'createdAt', { unique: false });
    }

    if (!db.objectStoreNames.contains(STORE_NAMES.PENDING_OPERATIONS)) {
      const opStore = db.createObjectStore(STORE_NAMES.PENDING_OPERATIONS, {
        keyPath: 'operationId',
      });
      opStore.createIndex('by_workspaceId', 'workspaceId', { unique: false });
      opStore.createIndex('by_status', 'status', { unique: false });
      opStore.createIndex('by_workspace_status', ['workspaceId', 'status'], {
        unique: false,
      });
      opStore.createIndex('by_createdAt', 'createdAt', { unique: false });
    }

    if (!db.objectStoreNames.contains(STORE_NAMES.CACHED_DATA)) {
      const cacheStore = db.createObjectStore(STORE_NAMES.CACHED_DATA, {
        keyPath: 'cacheKey',
      });
      cacheStore.createIndex('by_cacheType', 'cacheType', { unique: false });
      cacheStore.createIndex('by_cachedAt', 'cachedAt', { unique: false });
    }

    if (!db.objectStoreNames.contains(STORE_NAMES.SYNC_METADATA)) {
      const metaStore = db.createObjectStore(STORE_NAMES.SYNC_METADATA, {
        keyPath: 'workspaceId',
      });
      metaStore.createIndex('by_syncStatus', 'syncStatus', { unique: false });
    }
  }

  // Future migrations (oldVersion < 2, etc.) should use tx?.objectStore(...) incrementally
  void tx;
}
