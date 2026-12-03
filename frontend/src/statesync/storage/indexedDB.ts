import {
  applyDatabaseMigrations,
  STATESYNC_DB_NAME,
  STATESYNC_DB_VERSION,
  STORE_NAMES,
  StoreName,
} from './databaseSchema';

export class IndexedDBStorageError extends Error {
  public readonly isQuotaExceeded: boolean;
  public readonly causeError?: unknown;

  constructor(message: string, isQuotaExceeded: boolean = false, causeError?: unknown) {
    super(message);
    this.name = 'IndexedDBStorageError';
    this.isQuotaExceeded = isQuotaExceeded;
    this.causeError = causeError;
  }
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number; message?: string };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014 ||
    Boolean(e.message && e.message.toLowerCase().includes('quota'))
  );
}

let dbInstancePromise: Promise<IDBDatabase> | null = null;

export function isIndexedDBSupported(): boolean {
  return typeof window !== 'undefined' && 'indexedDB' in window && window.indexedDB != null;
}

export async function openStateSyncDB(): Promise<IDBDatabase> {
  if (!isIndexedDBSupported()) {
    throw new IndexedDBStorageError('IndexedDB is not supported in this browser');
  }

  if (dbInstancePromise) {
    try {
      const db = await dbInstancePromise;
      return db;
    } catch {
      dbInstancePromise = null;
    }
  }

  dbInstancePromise = new Promise<IDBDatabase>((resolve, reject) => {
    try {
      const request = window.indexedDB.open(STATESYNC_DB_NAME, STATESYNC_DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = request.result;
        const tx = request.transaction;
        applyDatabaseMigrations(db, tx, event.oldVersion, event.newVersion);
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbInstancePromise = null;
        };
        db.onclose = () => {
          dbInstancePromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        dbInstancePromise = null;
        reject(
          new IndexedDBStorageError(
            request.error?.message || 'Failed to open IndexedDB database',
            isQuotaExceededError(request.error),
            request.error
          )
        );
      };

      request.onblocked = () => {
        reject(
          new IndexedDBStorageError(
            'IndexedDB upgrade blocked by another open tab. Please close other tabs and reload.'
          )
        );
      };
    } catch (err) {
      dbInstancePromise = null;
      reject(
        new IndexedDBStorageError(
          'Unexpected error opening IndexedDB',
          isQuotaExceededError(err),
          err
        )
      );
    }
  });

  return dbInstancePromise;
}

/**
 * Runs an IndexedDB transaction and resolves ONLY after tx.oncomplete fires,
 * guaranteeing durable persistence before callers report success.
 */
export async function runTransaction<T>(
  storeNames: StoreName | StoreName[],
  mode: IDBTransactionMode,
  executor: (stores: Record<string, IDBObjectStore>, tx: IDBTransaction) => Promise<T> | T
): Promise<T> {
  const db = await openStateSyncDB();
  const names = Array.isArray(storeNames) ? storeNames : [storeNames];

  return new Promise<T>((resolve, reject) => {
    let settled = false;
    try {
      const tx = db.transaction(names, mode);
      const stores: Record<string, IDBObjectStore> = {};
      for (const name of names) {
        stores[name] = tx.objectStore(name);
      }

      let resultValue: T;
      let hasResult = false;

      tx.oncomplete = () => {
        if (!settled) {
          settled = true;
          resolve(resultValue);
        }
      };

      tx.onerror = () => {
        if (!settled) {
          settled = true;
          const err = tx.error;
          reject(
            new IndexedDBStorageError(
              err?.message || 'IndexedDB transaction failed',
              isQuotaExceededError(err),
              err
            )
          );
        }
      };

      tx.onabort = () => {
        if (!settled) {
          settled = true;
          const err = tx.error;
          reject(
            new IndexedDBStorageError(
              err?.message || 'IndexedDB transaction aborted',
              isQuotaExceededError(err),
              err
            )
          );
        }
      };

      Promise.resolve(executor(stores, tx))
        .then((val) => {
          resultValue = val;
          hasResult = true;
          void hasResult;
        })
        .catch((err) => {
          if (!settled) {
            settled = true;
            try {
              tx.abort();
            } catch {
              // ignore abort error
            }
            reject(
              err instanceof IndexedDBStorageError
                ? err
                : new IndexedDBStorageError(
                    err instanceof Error ? err.message : 'IndexedDB operation error',
                    isQuotaExceededError(err),
                    err
                  )
            );
          }
        });
    } catch (err) {
      if (!settled) {
        settled = true;
        reject(
          new IndexedDBStorageError(
            err instanceof Error ? err.message : 'Failed to create IndexedDB transaction',
            isQuotaExceededError(err),
            err
          )
        );
      }
    }
  });
}

export function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        new IndexedDBStorageError(
          request.error?.message || 'IndexedDB request failed',
          isQuotaExceededError(request.error),
          request.error
        )
      );
  });
}

export async function clearAllStoresForTesting(): Promise<void> {
  const allStores = Object.values(STORE_NAMES) as StoreName[];
  await runTransaction(allStores, 'readwrite', async (stores) => {
    await Promise.all(allStores.map((name) => requestToPromise(stores[name].clear())));
  });
}
