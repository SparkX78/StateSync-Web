export type BackgroundSyncHandler = () => void;

const syncListeners = new Set<BackgroundSyncHandler>();

export function onServiceWorkerSyncMessage(handler: BackgroundSyncHandler): () => void {
  syncListeners.add(handler);
  return () => {
    syncListeners.delete(handler);
  };
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });

    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'STATESYNC_BACKGROUND_SYNC') {
        syncListeners.forEach((fn) => {
          try {
            fn();
          } catch {
            // ignore
          }
        });
      }
    });

    // Activate waiting worker smoothly on update
    registration.addEventListener('updatefound', () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          installing.postMessage({ type: 'SKIP_WAITING' });
        }
      });
    });

    return registration;
  } catch (err) {
    console.warn('Service Worker registration failed:', err);
    return null;
  }
}

export async function requestBackgroundSync(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }
  try {
    const registration = await navigator.serviceWorker.ready;
    const regWithSync = registration as ServiceWorkerRegistration & {
      sync?: { register: (tag: string) => Promise<void> };
    };
    if (regWithSync.sync) {
      await regWithSync.sync.register('statesync-pending-ops');
      return true;
    }
  } catch {
    // Background Sync API not supported in this browser; fallback to online listener
  }
  return false;
}
