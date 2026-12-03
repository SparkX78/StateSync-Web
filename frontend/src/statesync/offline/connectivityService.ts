export type ConnectivityListener = (state: ConnectivityState) => void;

export interface ConnectivityState {
  browserOnline: boolean;
  backendReachable: boolean;
  isOnline: boolean;
  lastChangedAt: string;
}

class ConnectivityService {
  private browserOnline: boolean =
    typeof navigator !== 'undefined' ? navigator.onLine : true;
  private backendReachable: boolean = true;
  private lastChangedAt: string = new Date().toISOString();
  private listeners: Set<ConnectivityListener> = new Set();
  private probeTimer: number | null = null;
  private initialized = false;

  init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;
    this.browserOnline = navigator.onLine;

    window.addEventListener('online', this.handleBrowserOnline);
    window.addEventListener('offline', this.handleBrowserOffline);
  }

  destroy(): void {
    if (!this.initialized || typeof window === 'undefined') return;
    this.initialized = false;
    window.removeEventListener('online', this.handleBrowserOnline);
    window.removeEventListener('offline', this.handleBrowserOffline);
    this.stopProbe();
  }

  private handleBrowserOnline = async () => {
    this.browserOnline = true;
    this.backendReachable = true;
    this.lastChangedAt = new Date().toISOString();
    this.stopProbe();
    this.notify();
    await this.probeBackend();
  };

  private handleBrowserOffline = () => {
    this.browserOnline = false;
    this.lastChangedAt = new Date().toISOString();
    this.stopProbe();
    this.notify();
  };

  getState(): ConnectivityState {
    return {
      browserOnline: this.browserOnline,
      backendReachable: this.backendReachable,
      isOnline: this.browserOnline && this.backendReachable,
      lastChangedAt: this.lastChangedAt,
    };
  }

  isOnline(): boolean {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return false;
    }
    return this.browserOnline && this.backendReachable;
  }

  /**
   * True only for transport/network failures (no HTTP response received),
   * never for 4xx/5xx server-side errors.
   */
  isNetworkError(err: unknown): boolean {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return true;
    }
    if (!err || typeof err !== 'object') return false;
    const anyErr = err as {
      response?: unknown;
      code?: string;
      message?: string;
      isAxiosError?: boolean;
    };
    if (anyErr.response) {
      // Server responded with an HTTP status -> network IS available
      return false;
    }
    if (
      anyErr.code === 'ERR_NETWORK' ||
      anyErr.code === 'ECONNABORTED' ||
      anyErr.code === 'ERR_INTERNET_DISCONNECTED'
    ) {
      return true;
    }
    const msg = (anyErr.message || '').toLowerCase();
    return (
      msg.includes('network error') ||
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('load failed') ||
      Boolean(anyErr.isAxiosError && !anyErr.response)
    );
  }

  reportNetworkFailure(): void {
    const prev = this.isOnline();
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.browserOnline = false;
    } else {
      this.backendReachable = false;
      this.startProbe();
    }
    if (prev !== this.isOnline()) {
      this.lastChangedAt = new Date().toISOString();
      this.notify();
    }
  }

  reportBackendReachable(): void {
    const prev = this.isOnline();
    this.browserOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    this.backendReachable = true;
    this.stopProbe();
    if (prev !== this.isOnline()) {
      this.lastChangedAt = new Date().toISOString();
      this.notify();
    }
  }

  async probeBackend(): Promise<boolean> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.browserOnline = false;
      this.notify();
      return false;
    }
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 3500);
      const res = await fetch('/api/restaurants', {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
      // Any HTTP response (even non-2xx) means network/backend is reachable
      if (res.status > 0 && res.status !== 503) {
        this.reportBackendReachable();
        return true;
      }
      return false;
    } catch {
      this.backendReachable = false;
      this.startProbe();
      this.notify();
      return false;
    }
  }

  private startProbe(): void {
    if (this.probeTimer !== null || typeof window === 'undefined') return;
    this.probeTimer = window.setInterval(() => {
      if (navigator.onLine && !this.backendReachable) {
        void this.probeBackend();
      }
    }, 8000);
  }

  private stopProbe(): void {
    if (this.probeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.probeTimer);
      this.probeTimer = null;
    }
  }

  subscribe(listener: ConnectivityListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const state = this.getState();
    this.listeners.forEach((listener) => {
      try {
        listener(state);
      } catch {
        // ignore listener failure
      }
    });
  }
}

export const connectivityService = new ConnectivityService();
