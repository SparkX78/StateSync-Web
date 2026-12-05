import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { stateSyncService } from './stateSyncService';
import {
  CheckoutStep,
  LatestStateResponse,
  RecoverStateResponse,
  SyncStatus,
  WorkingStatePayload,
} from './stateTypes';
import {
  computeCoreSignature,
  isMeaningfulRestorableState,
  isNonRestorableRoute,
  serializeWorkingState,
} from './stateSerializer';
import {
  getDeviceLabel,
  getDismissedSnapshotId,
  getOrCreateSessionId,
  setDismissedSnapshotId,
  setKnownServerVersion,
} from './stateCapture';
import {
  buildWorkspaceId,
  GlobalSyncDisplayStatus,
} from './storage/databaseSchema';
import { storageService } from './storage/storageService';
import { connectivityService } from './offline/connectivityService';
import { offlineCache } from './offline/offlineCache';
import { operationQueue } from './offline/operationQueue';
import { syncManager } from './sync/syncManager';
import { syncService } from './sync/syncService';
import {
  DeviceSession,
  ResolutionStrategy,
  ResolveConflictResponse,
  SyncEventMessage,
  WebSocketConnectionState,
  WorkspaceConflict,
} from './sync/syncTypes';
import { webSocketManager } from './realtime/webSocketManager';
import {
  browserRecovery,
  RecoveredLocalSession,
} from './recovery/browserRecovery';
import { onServiceWorkerSyncMessage } from './swRegistration';

export interface SyncToastNotification {
  id: string;
  type: 'info' | 'success' | 'conflict' | 'warning';
  title: string;
  message: string;
  actionRoute?: string;
  actionLabel?: string;
}

export interface StateSyncContextValue {
  syncStatus: SyncStatus;
  globalDisplayStatus: GlobalSyncDisplayStatus;
  wsStatus: WebSocketConnectionState;
  isOnline: boolean;
  savingLocally: boolean;
  synchronizing: boolean;
  workspaceId: number | null;
  currentVersion: number;
  localVersion: number;
  serverVersion: number;
  lastSavedAt: string | null;
  lastLocalSaveAt: string | null;
  lastSuccessfulSync: string | null;
  pendingCount: number;
  failedCount: number;
  lastError: string | null;
  latestPersisted: LatestStateResponse | null;
  recoveryPromptOpen: boolean;
  localRecoveryBannerOpen: boolean;
  localRecoveryInfo: RecoveredLocalSession | null;
  recoveryWarnings: string[];
  activeDevices: DeviceSession[];
  openConflicts: WorkspaceConflict[];
  syncNotification: SyncToastNotification | null;
  dismissSyncNotification: () => void;
  clearRecoveryWarnings: () => void;
  dismissLocalRecoveryBanner: () => void;

  // Live tracked working context
  selectedRestaurantId: number | null;
  activeCategory: string;
  activeTab: string;
  checkoutStep: CheckoutStep;
  selectedAddressId: number | null;
  reviewReady: boolean;
  checkoutCompleted: boolean;
  searchQuery: string;
  selectedCategoryFilter: string;
  expandedPanels: string[];

  // Context updaters called by pages
  setRestaurantContext: (restaurantId: number | null, category?: string, tab?: string) => void;
  setMenuSelection: (category: string, tab?: string) => void;
  setHomeFilterState: (searchQuery: string, selectedCategoryFilter: string) => void;
  setCheckoutContext: (partial: {
    step?: CheckoutStep;
    selectedAddressId?: number | null;
    reviewReady?: boolean;
    completed?: boolean;
  }) => void;
  setExpandedPanels: (panels: string[]) => void;

  // Actions
  captureCheckpoint: (reason: string, force?: boolean) => Promise<void>;
  restorePreviousSession: () => Promise<void>;
  dismissRecoveryPrompt: () => void;
  recoverSnapshotById: (snapshotId: number, reason?: string) => Promise<RecoverStateResponse | null>;
  syncNow: (includeFailed?: boolean) => Promise<void>;
  refreshQueueCounts: () => Promise<void>;
  refreshDevices: () => Promise<void>;
  refreshConflicts: () => Promise<void>;
  resolveConflictById: (
    conflictId: number,
    strategy: ResolutionStrategy,
    notes?: string
  ) => Promise<ResolveConflictResponse | null>;
}

export const StateSyncContext = createContext<StateSyncContextValue | undefined>(undefined);

const WORKSPACE_KEY = 'chatakedar-web';
const DEBOUNCE_MS = 750;
const HEARTBEAT_INTERVAL_MS = 20000;

export const StateSyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token, isAuthenticated, loading: authLoading } = useAuth();
  const { cart, refreshCart } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [wsStatus, setWsStatus] = useState<WebSocketConnectionState>('DISCONNECTED');
  const [isOnline, setIsOnline] = useState<boolean>(connectivityService.isOnline());
  const [savingLocally, setSavingLocally] = useState<boolean>(false);
  const [synchronizing, setSynchronizing] = useState<boolean>(false);

  const [workspaceId, setWorkspaceId] = useState<number | null>(null);
  const [currentVersion, setCurrentVersion] = useState<number>(0);
  const [localVersion, setLocalVersion] = useState<number>(0);
  const [serverVersion, setServerVersion] = useState<number>(0);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [lastLocalSaveAt, setLastLocalSaveAt] = useState<string | null>(null);
  const [lastSuccessfulSync, setLastSuccessfulSync] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [failedCount, setFailedCount] = useState<number>(0);
  const [lastError, setLastError] = useState<string | null>(null);
  const [latestPersisted, setLatestPersisted] = useState<LatestStateResponse | null>(null);
  const [recoveryPromptOpen, setRecoveryPromptOpen] = useState<boolean>(false);
  const [localRecoveryBannerOpen, setLocalRecoveryBannerOpen] = useState<boolean>(false);
  const [localRecoveryInfo, setLocalRecoveryInfo] = useState<RecoveredLocalSession | null>(null);
  const [recoveryWarnings, setRecoveryWarnings] = useState<string[]>([]);
  const [recoveryCheckDone, setRecoveryCheckDone] = useState<boolean>(false);

  const [activeDevices, setActiveDevices] = useState<DeviceSession[]>([]);
  const [openConflicts, setOpenConflicts] = useState<WorkspaceConflict[]>([]);
  const [syncNotification, setSyncNotification] = useState<SyncToastNotification | null>(null);

  // Tracked UI / ordering / checkout state
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [activeTab, setActiveTab] = useState<string>('menu');
  const [checkoutStep, setCheckoutStep] = useState<CheckoutStep>('ADDRESS');
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [reviewReady, setReviewReady] = useState<boolean>(false);
  const [checkoutCompleted, setCheckoutCompleted] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('All');
  const [expandedPanels, setExpandedPanels] = useState<string[]>([]);

  // Refs for concurrency safety, debounce, and loop prevention
  const sessionIdRef = useRef<string>(getOrCreateSessionId());
  const deviceLabelRef = useRef<string>(getDeviceLabel());
  const workspaceIdRef = useRef<number | null>(null);
  const currentVersionRef = useRef<number>(0);
  const localVersionRef = useRef<number>(0);
  const serverVersionRef = useRef<number>(0);
  const lastCapturedSignatureRef = useRef<string>('');
  const lastLocalSignatureRef = useRef<string>('');
  const pendingCaptureTimerRef = useRef<number | null>(null);
  const inFlightRef = useRef<boolean>(false);
  const pendingQueuedRef = useRef<{ reason: string; force: boolean } | null>(null);
  const prevRouteRef = useRef<string | null>(null);
  const currentRouteRef = useRef<string>(location.pathname);
  const activeUserIdRef = useRef<number | null>(null);
  const pendingScrollRestoreRef = useRef<number | null>(null);
  const scrollPosRef = useRef<number>(0);
  const prevOnlineRef = useRef<boolean>(connectivityService.isOnline());
  const prevWsStatusRef = useRef<WebSocketConnectionState>('DISCONNECTED');
  const suppressAutoCaptureUntilPathRef = useRef<string | null>(null);
  const pendingCountRef = useRef<number>(0);

  useEffect(() => {
    pendingCountRef.current = pendingCount;
  }, [pendingCount]);

  const updateServerVersionRefs = useCallback((ver: number, wsId?: number | null) => {
    currentVersionRef.current = ver;
    serverVersionRef.current = ver;
    setCurrentVersion(ver);
    setServerVersion(ver);
    setKnownServerVersion(ver);
    if (wsId && wsId > 0) {
      workspaceIdRef.current = wsId;
      setWorkspaceId(wsId);
      webSocketManager.subscribeWorkspace(wsId);
    }
  }, []);

  // Track previous route cleanly
  useEffect(() => {
    if (currentRouteRef.current !== location.pathname) {
      prevRouteRef.current = currentRouteRef.current;
      currentRouteRef.current = location.pathname;
    }

    if (
      suppressAutoCaptureUntilPathRef.current &&
      location.pathname === suppressAutoCaptureUntilPathRef.current
    ) {
      suppressAutoCaptureUntilPathRef.current = null;
    }

    if (pendingScrollRestoreRef.current !== null && pendingScrollRestoreRef.current > 0) {
      const targetScroll = pendingScrollRestoreRef.current;
      pendingScrollRestoreRef.current = null;
      window.setTimeout(() => {
        window.scrollTo({ top: targetScroll, behavior: 'smooth' });
      }, 250);
    }
  }, [location.pathname]);

  // Track scroll position lightly in ref
  useEffect(() => {
    const onScroll = () => {
      scrollPosRef.current = window.scrollY || 0;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const refreshQueueCounts = useCallback(async () => {
    if (!user) {
      setPendingCount(0);
      setFailedCount(0);
      return;
    }
    try {
      const summary = await operationQueue.getQueueSummary(user.id, WORKSPACE_KEY);
      const pending = summary.pendingCount + summary.syncingCount;
      setPendingCount(pending);
      setFailedCount(summary.failedCount);
      setLocalRecoveryInfo((prev) =>
        prev ? { ...prev, pendingCount: pending, failedCount: summary.failedCount } : prev
      );
    } catch {
      // ignore read errors
    }
  }, [user]);

  const refreshConflicts = useCallback(async () => {
    if (!isAuthenticated || !user || !connectivityService.isOnline()) return;
    try {
      const list = await syncService.getConflicts(false);
      setOpenConflicts(list);
    } catch {
      // ignore non-fatal conflict fetch errors
    }
  }, [isAuthenticated, user]);

  const refreshDevices = useCallback(async () => {
    if (!isAuthenticated || !user || !connectivityService.isOnline()) return;
    try {
      const list = await syncService.getDevices(sessionIdRef.current);
      setActiveDevices(list);
    } catch {
      // ignore
    }
  }, [isAuthenticated, user]);

  // Reset in-memory StateSync cleanly on logout or account switch (preserving IndexedDB per userId!)
  const resetLocalSyncState = useCallback(() => {
    webSocketManager.disconnect();
    if (pendingCaptureTimerRef.current) {
      window.clearTimeout(pendingCaptureTimerRef.current);
      pendingCaptureTimerRef.current = null;
    }
    inFlightRef.current = false;
    pendingQueuedRef.current = null;
    workspaceIdRef.current = null;
    currentVersionRef.current = 0;
    localVersionRef.current = 0;
    serverVersionRef.current = 0;
    lastCapturedSignatureRef.current = '';
    lastLocalSignatureRef.current = '';
    suppressAutoCaptureUntilPathRef.current = null;
    sessionIdRef.current = getOrCreateSessionId();
    setKnownServerVersion(0);

    setWorkspaceId(null);
    setWsStatus('DISCONNECTED');
    setCurrentVersion(0);
    setLocalVersion(0);
    setServerVersion(0);
    setLastSavedAt(null);
    setLastLocalSaveAt(null);
    setLastSuccessfulSync(null);
    setPendingCount(0);
    setFailedCount(0);
    setLastError(null);
    setLatestPersisted(null);
    setRecoveryPromptOpen(false);
    setLocalRecoveryBannerOpen(false);
    setLocalRecoveryInfo(null);
    setRecoveryWarnings([]);
    setRecoveryCheckDone(false);
    setActiveDevices([]);
    setOpenConflicts([]);
    setSyncNotification(null);
    setSyncStatus('idle');
    setSelectedRestaurantId(null);
    setActiveCategory('All');
    setActiveTab('menu');
    setCheckoutStep('ADDRESS');
    setSelectedAddressId(null);
    setReviewReady(false);
    setCheckoutCompleted(false);
    setSearchQuery('');
    setSelectedCategoryFilter('All');
    setExpandedPanels([]);
    setDismissedSnapshotId(null);
  }, []);

  const applyWorkingStateToReact = useCallback((state: WorkingStatePayload) => {
    setSelectedRestaurantId(state.navigation?.selectedRestaurantId ?? null);
    setActiveCategory(state.navigation?.activeCategory || 'All');
    setActiveTab(state.navigation?.activeTab || state.ui?.activeTab || 'menu');
    setSearchQuery(state.ui?.searchQuery || '');
    setSelectedCategoryFilter(state.ui?.selectedCategoryFilter || 'All');
    setExpandedPanels(state.ui?.expandedPanels || []);
    setCheckoutStep(state.checkout?.step || 'ADDRESS');
    setSelectedAddressId(state.checkout?.selectedAddressId ?? null);
    setReviewReady(Boolean(state.checkout?.reviewReady));
    setCheckoutCompleted(Boolean(state.checkout?.completed));

    if (state.ui?.scrollPosition && state.ui.scrollPosition > 0) {
      pendingScrollRestoreRef.current = state.ui.scrollPosition;
    }
  }, []);

  const applyAcceptedServerSnapshot = useCallback(
    async (
      stateData: WorkingStatePayload,
      version: number,
      wsId: number | undefined | null,
      liveCart?: any,
      options?: { allowNavigation?: boolean; forceNavigation?: boolean; forceClearSignature?: boolean }
    ) => {
      if (!user) return;
      const sig = computeCoreSignature(stateData);
      lastCapturedSignatureRef.current = sig;
      lastLocalSignatureRef.current = sig;

      updateServerVersionRefs(version, wsId);
      const nextLocalVer = Math.max(localVersionRef.current, version);
      localVersionRef.current = nextLocalVer;
      setLocalVersion(nextLocalVer);
      const nowIso = new Date().toISOString();
      setLastSavedAt(nowIso);
      setLastSuccessfulSync(nowIso);
      setSyncStatus('saved');

      applyWorkingStateToReact(stateData);

      const wsStorageId = buildWorkspaceId(user.id, WORKSPACE_KEY);
      await storageService.saveWorkspaceState({
        workspaceId: wsStorageId,
        userId: user.id,
        workspaceKey: WORKSPACE_KEY,
        currentState: stateData,
        localVersion: nextLocalVer,
        serverVersion: version,
        updatedAt: nowIso,
      });
      await storageService.saveSyncMetadata({
        workspaceId: wsStorageId,
        userId: user.id,
        lastSuccessfulSync: nowIso,
        lastServerVersion: version,
        lastLocalVersion: nextLocalVer,
        syncStatus: 'ONLINE_SYNCED',
        lastSyncError: null,
        updatedAt: nowIso,
      });

      if (liveCart) {
        await offlineCache.cacheUserCart(user.id, liveCart);
        window.dispatchEvent(
          new CustomEvent('statesync:cart-updated', {
            detail: { userId: user.id, cart: liveCart },
          })
        );
      } else {
        await refreshCart();
      }

      if (options?.allowNavigation && stateData.navigation?.currentRoute) {
        const targetRoute = stateData.navigation.currentRoute;
        const currPath = currentRouteRef.current;
        const protectedUserScreens = [
          '/profile',
          '/my-orders',
          '/sync-conflicts',
          '/sync-status',
          '/state-history',
        ];
        const isOnProtectedScreen =
          protectedUserScreens.some((p) => currPath.startsWith(p)) ||
          currPath.startsWith('/orders/');
        const wouldInterruptCheckout =
          currPath === '/checkout' &&
          targetRoute !== '/checkout' &&
          Boolean(liveCart?.items?.length);
        const canAutoNavigate =
          currPath === '/' || options.forceNavigation === true;
        if (
          canAutoNavigate &&
          !isOnProtectedScreen &&
          !wouldInterruptCheckout &&
          !isNonRestorableRoute(targetRoute) &&
          !targetRoute.startsWith('/orders/') &&
          currPath !== targetRoute
        ) {
          suppressAutoCaptureUntilPathRef.current = targetRoute;
          navigate(targetRoute);
        }
      }
    },
    [user, updateServerVersionRefs, applyWorkingStateToReact, refreshCart, navigate]
  );

  const registerConflict = useCallback((conflict: WorkspaceConflict, customMessage?: string) => {
    setOpenConflicts((prev) => {
      const exists = prev.some((c) => c.id === conflict.id);
      if (exists) {
        return prev.map((c) => (c.id === conflict.id ? conflict : c));
      }
      return [conflict, ...prev];
    });
    setSyncStatus('error');
    setLastError(customMessage || 'Synchronization conflict detected');
    setSyncNotification({
      id: `conflict_${conflict.id}_${Date.now()}`,
      type: 'conflict',
      title: 'Synchronization Conflict Detected',
      message:
        customMessage ||
        `Local changes (v${conflict.localVersion}) conflict with server (v${conflict.serverVersion}). Review and resolve safely.`,
      actionRoute: '/sync-conflicts',
      actionLabel: 'Resolve Conflict',
    });
  }, []);

  const syncNow = useCallback(
    async (includeFailed: boolean = false) => {
      if (!isAuthenticated || !user) return;
      if (!connectivityService.isOnline()) {
        await refreshQueueCounts();
        return;
      }

      setSynchronizing(true);
      setLastError(null);
      try {
        const outcome = await syncManager.syncPendingOperations({
          userId: user.id,
          workspaceKey: WORKSPACE_KEY,
          includeFailed,
        });

        updateServerVersionRefs(outcome.serverVersion);

        if (outcome.lastSuccessfulSync) {
          setLastSuccessfulSync(outcome.lastSuccessfulSync);
          setLastSavedAt(outcome.lastSuccessfulSync);
        }

        if (outcome.conflict) {
          registerConflict(outcome.conflict, outcome.errorMessage);
        } else if (
          outcome.status === 'FAILED' ||
          outcome.status === 'CONFLICT' ||
          outcome.status === 'PARTIAL_SUCCESS'
        ) {
          setSyncStatus('error');
          setLastError(outcome.errorMessage || 'Some operations failed to synchronize');
          if (outcome.status === 'CONFLICT') {
            void refreshConflicts();
          }
        } else if (outcome.status === 'SUCCESS' || outcome.status === 'NO_OP') {
          setSyncStatus('saved');
          setLastError(null);
          if (outcome.pulledState && outcome.status === 'SUCCESS') {
            await applyAcceptedServerSnapshot(
              outcome.pulledState,
              outcome.serverVersion,
              workspaceIdRef.current,
              outcome.liveCart,
              { allowNavigation: false }
            );
          }
        }

        await refreshQueueCounts();

        if (outcome.liveCart) {
          window.dispatchEvent(
            new CustomEvent('statesync:cart-updated', {
              detail: { userId: user.id, cart: outcome.liveCart },
            })
          );
        } else {
          await refreshCart();
        }
      } catch (err: any) {
        setSyncStatus('error');
        setLastError(err?.message || 'Synchronization failed');
      } finally {
        setSynchronizing(false);
      }
    },
    [
      isAuthenticated,
      user,
      refreshQueueCounts,
      refreshCart,
      updateServerVersionRefs,
      registerConflict,
      refreshConflicts,
      applyAcceptedServerSnapshot,
    ]
  );

  // Handle incoming real-time STOMP WebSocket events
  const handleRealtimeEvent = useCallback(
    async (event: SyncEventMessage) => {
      if (!user) return;

      if (event.eventType === 'CONFLICT_DETECTED') {
        if (event.conflict) {
          registerConflict(event.conflict, event.message);
        } else {
          void refreshConflicts();
        }
        return;
      }

      if (event.eventType === 'CONFLICT_RESOLVED') {
        await operationQueue.clearConflictedOperations(user.id, WORKSPACE_KEY);
        await refreshQueueCounts();
        setOpenConflicts([]);
        setLastError(null);
        setSyncStatus('saved');
        if (event.stateData && event.version !== undefined) {
          await applyAcceptedServerSnapshot(
            event.stateData,
            event.version,
            event.workspaceId,
            event.liveCart,
            { allowNavigation: true }
          );
        } else {
          await refreshCart();
        }
        setSyncNotification({
          id: `resolved_${Date.now()}`,
          type: 'success',
          title: 'Conflict Resolved',
          message: event.message || `Workspace converged to v${event.version ?? serverVersionRef.current}.`,
        });
        return;
      }

      if (event.eventType === 'WORKSPACE_UPDATED') {
        const incomingVersion = event.version ?? 0;
        const isOwnEcho = event.sourceSessionId === sessionIdRef.current;

        // Loop prevention & stale-version protection
        if (incomingVersion < serverVersionRef.current) {
          return;
        }
        if (isOwnEcho && incomingVersion <= serverVersionRef.current) {
          return;
        }

        // If this tab initiated the write and already received the REST response, just sync refs cleanly
        if (isOwnEcho) {
          updateServerVersionRefs(incomingVersion, event.workspaceId);
          return;
        }

        // If this device has unsaved queued offline operations, do not silently overwrite local edits
        if (pendingCountRef.current > 0) {
          void syncNow(false);
          return;
        }

        if (event.stateData) {
          await applyAcceptedServerSnapshot(
            event.stateData,
            incomingVersion,
            event.workspaceId,
            event.liveCart,
            { allowNavigation: true }
          );
          setSyncNotification({
            id: `ws_update_${incomingVersion}_${Date.now()}`,
            type: 'info',
            title: 'Synced Across Devices',
            message: `Updated from ${event.sourceDeviceLabel || 'another device'} (v${incomingVersion})`,
          });
        }
      }
    },
    [
      user,
      registerConflict,
      refreshConflicts,
      refreshQueueCounts,
      applyAcceptedServerSnapshot,
      refreshCart,
      updateServerVersionRefs,
      syncNow,
    ]
  );

  // Listen to CartContext conflict events (409 on stale cart write)
  useEffect(() => {
    const onCartConflict = (e: Event) => {
      const custom = e as CustomEvent<{
        conflict?: WorkspaceConflict;
        currentVersion?: number;
        message?: string;
      }>;
      if (typeof custom.detail?.currentVersion === 'number') {
        updateServerVersionRefs(custom.detail.currentVersion);
      }
      if (custom.detail?.conflict) {
        registerConflict(custom.detail.conflict, custom.detail.message);
      } else {
        void refreshConflicts();
      }
    };
    window.addEventListener('statesync:conflict-detected', onCartConflict);
    return () => window.removeEventListener('statesync:conflict-detected', onCartConflict);
  }, [updateServerVersionRefs, registerConflict, refreshConflicts]);

  // Connect & maintain WebSocket connection when authenticated & online
  useEffect(() => {
    if (!isAuthenticated || !user || !token || !isOnline) {
      webSocketManager.disconnect();
      return;
    }

    webSocketManager.connect({
      token,
      sessionId: sessionIdRef.current,
      deviceLabel: deviceLabelRef.current,
      workspaceId: workspaceIdRef.current,
      onStatusChange: (status) => {
        setWsStatus(status);
      },
      onEvent: (event) => {
        void handleRealtimeEvent(event);
      },
    });
  }, [isAuthenticated, user, token, isOnline, handleRealtimeEvent]);

  // Recover via REST when WebSocket reconnects after a drop
  useEffect(() => {
    const prev = prevWsStatusRef.current;
    prevWsStatusRef.current = wsStatus;
    if (
      (prev === 'RECONNECTING' || prev === 'DISCONNECTED') &&
      wsStatus === 'CONNECTED' &&
      isAuthenticated &&
      user &&
      recoveryCheckDone
    ) {
      void syncNow(false);
      void refreshConflicts();
      void refreshDevices();
    }
  }, [wsStatus, isAuthenticated, user, recoveryCheckDone, syncNow, refreshConflicts, refreshDevices]);

  // Periodic lightweight heartbeat & missed-update REST recovery
  useEffect(() => {
    if (!isAuthenticated || !user || !isOnline || !recoveryCheckDone) return;

    const sendHeartbeat = async () => {
      try {
        const hb = await syncService.sendHeartbeat({
          sessionId: sessionIdRef.current,
          workspaceKey: WORKSPACE_KEY,
          deviceLabel: deviceLabelRef.current,
          lastRoute: currentRouteRef.current,
          lastKnownVersion: serverVersionRef.current,
          websocketConnected: webSocketManager.isConnected(),
        });
        setActiveDevices(hb.activeDevices || []);
        if (hb.workspaceId && hb.workspaceId > 0) {
          workspaceIdRef.current = hb.workspaceId;
          setWorkspaceId(hb.workspaceId);
          webSocketManager.subscribeWorkspace(hb.workspaceId);
        }
        if (hb.openConflictCount > 0) {
          void refreshConflicts();
        }
        // Missed update recovery over REST if server version advanced beyond our local knowledge
        if (
          hb.serverVersion > serverVersionRef.current &&
          pendingCountRef.current === 0 &&
          hb.openConflictCount === 0 &&
          hb.workspaceId
        ) {
          const snap = await syncService.getAuthorizedWorkspace(hb.workspaceId, sessionIdRef.current);
          if (snap.stateData && snap.currentVersion > serverVersionRef.current) {
            await applyAcceptedServerSnapshot(
              snap.stateData,
              snap.currentVersion,
              snap.workspaceId,
              snap.liveCart,
              { allowNavigation: false }
            );
          }
        }
      } catch {
        // non-fatal heartbeat failure
      }
    };

    void sendHeartbeat();
    const timer = window.setInterval(() => {
      void sendHeartbeat();
    }, HEARTBEAT_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [isAuthenticated, user, isOnline, recoveryCheckDone, refreshConflicts, applyAcceptedServerSnapshot]);

  // Subscribe to connectivity changes & service worker background sync messages
  useEffect(() => {
    const unsubscribeConn = connectivityService.subscribe((connState) => {
      setIsOnline(connState.isOnline);
      if (!prevOnlineRef.current && connState.isOnline && isAuthenticated && user) {
        void syncNow(false);
      }
      prevOnlineRef.current = connState.isOnline;
    });

    const unsubscribeSw = onServiceWorkerSyncMessage(() => {
      if (isAuthenticated && user && connectivityService.isOnline()) {
        void syncNow(false);
      }
    });

    const onQueueChanged = () => {
      void refreshQueueCounts();
    };
    window.addEventListener('statesync:queue-changed', onQueueChanged);

    return () => {
      unsubscribeConn();
      unsubscribeSw();
      window.removeEventListener('statesync:queue-changed', onQueueChanged);
    };
  }, [isAuthenticated, user, syncNow, refreshQueueCounts]);

  // Startup / browser reopen / account switch recovery orchestration
  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated || !user) {
      if (activeUserIdRef.current !== null) {
        activeUserIdRef.current = null;
        resetLocalSyncState();
      }
      return;
    }

    if (activeUserIdRef.current !== null && activeUserIdRef.current !== user.id) {
      resetLocalSyncState();
    }

    if (activeUserIdRef.current === user.id && recoveryCheckDone) {
      return;
    }

    activeUserIdRef.current = user.id;

    let cancelled = false;
    const initializeAndRecover = async () => {
      try {
        await storageService.initialize();
        const localRecovery = await browserRecovery.inspectAndPrepareLocalRecovery(
          user.id,
          WORKSPACE_KEY
        );
        if (cancelled) return;

        localVersionRef.current = localRecovery.localVersion;
        updateServerVersionRefs(localRecovery.serverVersion);
        setLocalVersion(localRecovery.localVersion);
        setLastLocalSaveAt(localRecovery.lastLocalSaveAt);
        setLastSuccessfulSync(localRecovery.lastSuccessfulSync);
        setPendingCount(localRecovery.pendingCount);
        setFailedCount(localRecovery.failedCount);

        if (localRecovery.recovered && localRecovery.state) {
          applyWorkingStateToReact(localRecovery.state);
          const sig = computeCoreSignature(localRecovery.state);
          lastLocalSignatureRef.current = sig;
          lastCapturedSignatureRef.current = sig;

          if (!browserRecovery.hasAlreadyNotifiedThisTab(user.id)) {
            setLocalRecoveryInfo(localRecovery);
            setLocalRecoveryBannerOpen(true);
            browserRecovery.markNotifiedThisTab(user.id);

            const targetRoute = localRecovery.state.navigation?.currentRoute || '/';
            if (
              location.pathname === '/' &&
              targetRoute !== '/' &&
              !isNonRestorableRoute(targetRoute) &&
              !targetRoute.startsWith('/orders/')
            ) {
              suppressAutoCaptureUntilPathRef.current = targetRoute;
              navigate(targetRoute);
            }
          }
        }

        // If online, sync pending operations or restore cross-device server state
        if (connectivityService.isOnline()) {
          if (localRecovery.pendingCount > 0) {
            await syncNow(false);
          } else if (!localRecovery.recovered) {
            const latest = await stateSyncService.getLatestState(WORKSPACE_KEY);
            if (cancelled) return;

            setLatestPersisted(latest);
            updateServerVersionRefs(latest.currentVersion || 0, latest.workspaceId);
            if (latest.lastUpdatedAt) {
              setLastSavedAt(latest.lastUpdatedAt);
            }

            await storageService.saveSyncMetadata({
              workspaceId: buildWorkspaceId(user.id, WORKSPACE_KEY),
              userId: user.id,
              lastSuccessfulSync: latest.lastUpdatedAt || null,
              lastServerVersion: latest.currentVersion || 0,
              lastLocalVersion: localVersionRef.current,
              syncStatus: 'ONLINE_SYNCED',
              lastSyncError: null,
              updatedAt: new Date().toISOString(),
            });

            const dismissedId = getDismissedSnapshotId();
            const shouldPrompt =
              latest.hasState &&
              latest.latestSnapshotId !== dismissedId &&
              isMeaningfulRestorableState(latest.stateData) &&
              !location.pathname.startsWith('/state-history') &&
              !location.pathname.startsWith('/sync-status') &&
              !location.pathname.startsWith('/sync-conflicts');

            if (shouldPrompt) {
              setSyncStatus('recovery_available');
              setRecoveryPromptOpen(true);
            } else if (latest.hasState && latest.stateData) {
              lastCapturedSignatureRef.current = computeCoreSignature(latest.stateData);
            }
          } else {
            // Online with recovered local state and 0 pending: pull latest cross-device server state
            try {
              const pullRes = await syncService.pullChanges(
                WORKSPACE_KEY,
                localRecovery.serverVersion
              );
              if (!cancelled) {
                updateServerVersionRefs(pullRes.serverVersion, pullRes.workspaceId);
                if (pullRes.lastSyncedAt) {
                  setLastSuccessfulSync(pullRes.lastSyncedAt);
                }
                if (pullRes.hasChanges && pullRes.stateData) {
                  await applyAcceptedServerSnapshot(
                    pullRes.stateData,
                    pullRes.serverVersion,
                    pullRes.workspaceId,
                    pullRes.liveCart,
                    { allowNavigation: true }
                  );
                } else {
                  setSyncStatus('saved');
                }
              }
            } catch {
              // ignore pull error if network dropped
            }
          }

          await refreshConflicts();
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to initialize StateSync recovery', err);
        }
      } finally {
        if (!cancelled) {
          setRecoveryCheckDone(true);
        }
      }
    };

    void initializeAndRecover();
    return () => {
      cancelled = true;
    };
  }, [
    authLoading,
    isAuthenticated,
    user,
    recoveryCheckDone,
    resetLocalSyncState,
    applyWorkingStateToReact,
    applyAcceptedServerSnapshot,
    updateServerVersionRefs,
    location.pathname,
    navigate,
    syncNow,
    refreshConflicts,
  ]);

  const buildCurrentPayload = useCallback(
    (captureReason: string): WorkingStatePayload => {
      return serializeWorkingState({
        currentRoute: location.pathname,
        previousRoute: prevRouteRef.current,
        selectedRestaurantId,
        activeCategory,
        activeTab,
        cart,
        checkoutStep,
        selectedAddressId,
        reviewReady,
        checkoutCompleted,
        searchQuery,
        selectedCategoryFilter,
        scrollPosition: scrollPosRef.current,
        expandedPanels,
        deviceSessionId: sessionIdRef.current,
        captureReason,
      });
    },
    [
      location.pathname,
      selectedRestaurantId,
      activeCategory,
      activeTab,
      cart,
      checkoutStep,
      selectedAddressId,
      reviewReady,
      checkoutCompleted,
      searchQuery,
      selectedCategoryFilter,
      expandedPanels,
    ]
  );

  const executeCapture = useCallback(
    async (reason: string, force: boolean = false) => {
      if (!isAuthenticated || !user) return;
      if (isNonRestorableRoute(location.pathname)) return;
      if (suppressAutoCaptureUntilPathRef.current) return;

      const payload = buildCurrentPayload(reason);
      const signature = computeCoreSignature(payload);

      if (!force && signature === lastCapturedSignatureRef.current) {
        return;
      }

      if (inFlightRef.current) {
        pendingQueuedRef.current = { reason, force };
        return;
      }

      inFlightRef.current = true;
      setLastError(null);

      // Step 1: Persist durably to IndexedDB FIRST
      let nextLocalVersion = localVersionRef.current;
      const shouldPersistLocally = force || signature !== lastLocalSignatureRef.current;
      if (shouldPersistLocally) {
        setSavingLocally(true);
        nextLocalVersion = localVersionRef.current + 1;
        try {
          const { workspaceRecord } = await storageService.persistWorkingStateCheckpoint({
            userId: user.id,
            workspaceKey: WORKSPACE_KEY,
            state: payload,
            localVersion: nextLocalVersion,
            serverVersion: serverVersionRef.current,
            snapshotType: force ? 'LOCAL_CHECKPOINT' : 'DELTA',
            captureReason: reason,
            syncMetadata: {
              syncStatus: connectivityService.isOnline() ? 'SYNC_PENDING' : 'OFFLINE',
            },
          });
          localVersionRef.current = nextLocalVersion;
          lastLocalSignatureRef.current = signature;
          setLocalVersion(nextLocalVersion);
          setLastLocalSaveAt(workspaceRecord.updatedAt);
          setSavingLocally(false);
        } catch (idbErr: any) {
          setSavingLocally(false);
          setSyncStatus('error');
          setLastError(
            idbErr?.isQuotaExceeded
              ? 'Browser storage quota exceeded; local save failed.'
              : idbErr?.message || 'Failed to save working state to IndexedDB'
          );
          inFlightRef.current = false;
          return;
        }
      }

      // Step 2: Synchronize with backend or enqueue offline operation
      try {
        if (!connectivityService.isOnline()) {
          const opType = location.pathname.startsWith('/checkout')
            ? 'UPDATE_CHECKOUT_CONTEXT'
            : 'UPDATE_WORKSPACE_STATE';
          await operationQueue.enqueue({
            userId: user.id,
            workspaceKey: WORKSPACE_KEY,
            operationType: opType,
            operationPayload: {
              captureReason: reason,
              stateData: payload,
            },
            baseVersion: nextLocalVersion,
            serverBaseVersion: serverVersionRef.current,
          });
          lastCapturedSignatureRef.current = signature;
          await refreshQueueCounts();
          return;
        }

        // Check if queue already has pending ops (e.g. cart changes); keep order by syncing via queue
        const existingPending = await operationQueue.getPendingOperations(user.id, WORKSPACE_KEY);
        if (existingPending.length > 0) {
          await operationQueue.enqueue({
            userId: user.id,
            workspaceKey: WORKSPACE_KEY,
            operationType: 'UPDATE_WORKSPACE_STATE',
            operationPayload: {
              captureReason: reason,
              stateData: payload,
            },
            baseVersion: nextLocalVersion,
            serverBaseVersion: serverVersionRef.current,
          });
          lastCapturedSignatureRef.current = signature;
          await syncNow(false);
          return;
        }

        setSyncStatus('saving');
        const res = await stateSyncService.captureState({
          workspaceKey: WORKSPACE_KEY,
          expectedVersion: serverVersionRef.current,
          captureReason: reason,
          forceCheckpoint: force,
          sessionId: sessionIdRef.current,
          deviceLabel: deviceLabelRef.current,
          stateData: payload,
        });

        updateServerVersionRefs(res.version, res.workspaceId);
        lastCapturedSignatureRef.current = signature;
        setLastSavedAt(res.createdAt);
        setLastSuccessfulSync(res.createdAt);
        setSyncStatus('saved');
        setDismissedSnapshotId(null);

        const wsId = buildWorkspaceId(user.id, WORKSPACE_KEY);
        await storageService.saveWorkspaceState({
          workspaceId: wsId,
          userId: user.id,
          workspaceKey: WORKSPACE_KEY,
          currentState: payload,
          localVersion: Math.max(nextLocalVersion, res.version),
          serverVersion: res.version,
          updatedAt: res.createdAt,
        });
        await storageService.saveSyncMetadata({
          workspaceId: wsId,
          userId: user.id,
          lastSuccessfulSync: res.createdAt,
          lastServerVersion: res.version,
          lastLocalVersion: Math.max(nextLocalVersion, res.version),
          syncStatus: 'ONLINE_SYNCED',
          lastSyncError: null,
          updatedAt: res.createdAt,
        });
      } catch (err: any) {
        if (connectivityService.isNetworkError(err)) {
          await operationQueue.enqueue({
            userId: user.id,
            workspaceKey: WORKSPACE_KEY,
            operationType: 'UPDATE_WORKSPACE_STATE',
            operationPayload: {
              captureReason: reason,
              stateData: payload,
            },
            baseVersion: nextLocalVersion,
            serverBaseVersion: serverVersionRef.current,
          });
          lastCapturedSignatureRef.current = signature;
          await refreshQueueCounts();
        } else if (err.response?.status === 409) {
          const conflictData = err.response?.data?.data?.conflict as WorkspaceConflict | undefined;
          const srvVer = err.response?.data?.data?.currentVersion;
          if (typeof srvVer === 'number') {
            updateServerVersionRefs(srvVer);
          }
          if (conflictData) {
            registerConflict(conflictData, err.response?.data?.message);
          } else {
            setSyncStatus('error');
            setLastError('State conflict detected with server version; please review conflicts.');
            void refreshConflicts();
          }
        } else {
          setSyncStatus('error');
          setLastError(err.response?.data?.message || 'Failed to persist working state');
        }
      } finally {
        inFlightRef.current = false;
        if (pendingQueuedRef.current) {
          const next = pendingQueuedRef.current;
          pendingQueuedRef.current = null;
          window.setTimeout(() => {
            void executeCapture(next.reason, next.force);
          }, 150);
        }
      }
    },
    [
      isAuthenticated,
      user,
      location.pathname,
      buildCurrentPayload,
      refreshQueueCounts,
      syncNow,
      updateServerVersionRefs,
      registerConflict,
      refreshConflicts,
    ]
  );

  // Automatic debounced capture when tracked state changes
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    if (!recoveryCheckDone || recoveryPromptOpen) return;
    if (isNonRestorableRoute(location.pathname)) return;
    if (suppressAutoCaptureUntilPathRef.current) return;

    const payload = buildCurrentPayload('AUTO_STATE_CHANGE');
    const sig = computeCoreSignature(payload);
    if (sig === lastCapturedSignatureRef.current) return;

    if (pendingCaptureTimerRef.current) {
      window.clearTimeout(pendingCaptureTimerRef.current);
    }

    pendingCaptureTimerRef.current = window.setTimeout(() => {
      const reason =
        location.pathname.startsWith('/checkout')
          ? 'CHECKOUT_STATE_UPDATED'
          : location.pathname.startsWith('/cart')
          ? 'CART_UPDATED'
          : location.pathname.startsWith('/restaurants/')
          ? 'RESTAURANT_MENU_BROWSING'
          : 'NAVIGATION_OR_FILTER_CHANGE';
      void executeCapture(reason, false);
    }, DEBOUNCE_MS);

    return () => {
      if (pendingCaptureTimerRef.current) {
        window.clearTimeout(pendingCaptureTimerRef.current);
      }
    };
  }, [
    isAuthenticated,
    user,
    recoveryCheckDone,
    recoveryPromptOpen,
    location.pathname,
    selectedRestaurantId,
    activeCategory,
    activeTab,
    cart,
    checkoutStep,
    selectedAddressId,
    reviewReady,
    checkoutCompleted,
    searchQuery,
    selectedCategoryFilter,
    expandedPanels,
    buildCurrentPayload,
    executeCapture,
  ]);

  const setRestaurantContext = useCallback(
    (restaurantId: number | null, category?: string, tab?: string) => {
      setSelectedRestaurantId(restaurantId);
      if (category !== undefined) setActiveCategory(category);
      if (tab !== undefined) setActiveTab(tab);
      setCheckoutCompleted(false);
    },
    []
  );

  const setMenuSelection = useCallback((category: string, tab?: string) => {
    setActiveCategory(category);
    if (tab !== undefined) setActiveTab(tab);
  }, []);

  const setHomeFilterState = useCallback((query: string, categoryFilter: string) => {
    setSearchQuery(query);
    setSelectedCategoryFilter(categoryFilter);
  }, []);

  const setCheckoutContext = useCallback(
    (partial: {
      step?: CheckoutStep;
      selectedAddressId?: number | null;
      reviewReady?: boolean;
      completed?: boolean;
    }) => {
      if (partial.step !== undefined) setCheckoutStep(partial.step);
      if (partial.selectedAddressId !== undefined) setSelectedAddressId(partial.selectedAddressId);
      if (partial.reviewReady !== undefined) setReviewReady(partial.reviewReady);
      if (partial.completed !== undefined) setCheckoutCompleted(partial.completed);
    },
    []
  );

  const captureCheckpoint = useCallback(
    async (reason: string, force: boolean = true) => {
      if (pendingCaptureTimerRef.current) {
        window.clearTimeout(pendingCaptureTimerRef.current);
        pendingCaptureTimerRef.current = null;
      }
      await executeCapture(reason, force);
    },
    [executeCapture]
  );

  const applyRecoveredPayload = useCallback(
    async (recovered: RecoverStateResponse) => {
      const state = recovered.reconstructedState;
      if (!state) return;

      await refreshCart();
      applyWorkingStateToReact(state);

      // Backend restore creates a new authoritative version. Advance local references
      // before another autosave can be issued with the pre-restore expected version.
      updateServerVersionRefs(recovered.recoveredVersion);
      const now = recovered.recoveredAt || new Date().toISOString();
      const nextLocalVersion = Math.max(localVersionRef.current + 1, recovered.recoveredVersion);
      localVersionRef.current = nextLocalVersion;
      setLocalVersion(nextLocalVersion);
      setLastSavedAt(now);
      setLastLocalSaveAt(now);
      setLastSuccessfulSync(now);
      if (user) {
        await storageService.persistWorkingStateCheckpoint({
          userId: user.id,
          workspaceKey: WORKSPACE_KEY,
          state,
          localVersion: nextLocalVersion,
          serverVersion: recovered.recoveredVersion,
          snapshotType: 'FULL',
          captureReason: 'RECOVERY_RESTORE',
          syncMetadata: {
            lastSuccessfulSync: now,
            lastServerVersion: recovered.recoveredVersion,
            lastLocalVersion: nextLocalVersion,
            syncStatus: 'ONLINE_SYNCED',
            lastSyncError: null,
          },
        });
      }

      const restoredSig = computeCoreSignature(state);
      lastCapturedSignatureRef.current = restoredSig;
      lastLocalSignatureRef.current = restoredSig;
      setRecoveryWarnings(recovered.warnings || []);
      setSyncStatus('saved');

      const targetRoute = state.navigation?.currentRoute || '/';
      if (location.pathname !== targetRoute) {
        suppressAutoCaptureUntilPathRef.current = targetRoute;
        navigate(targetRoute);
      }
    },
    [refreshCart, applyWorkingStateToReact, location.pathname, navigate, updateServerVersionRefs, user]
  );

  const recoverSnapshotById = useCallback(
    async (snapshotId: number, reason: string = 'HISTORY_RESTORE'): Promise<RecoverStateResponse | null> => {
      try {
        setLastError(null);
        const recovered = await stateSyncService.recoverSnapshot(snapshotId, reason);
        await applyRecoveredPayload(recovered);
        setRecoveryPromptOpen(false);
        return recovered;
      } catch (err: any) {
        setSyncStatus('error');
        setLastError(err.response?.data?.message || 'Failed to recover snapshot');
        return null;
      }
    },
    [applyRecoveredPayload]
  );

  const restorePreviousSession = useCallback(async () => {
    if (!latestPersisted?.latestSnapshotId) {
      setRecoveryPromptOpen(false);
      return;
    }
    await recoverSnapshotById(latestPersisted.latestSnapshotId, 'USER_RESTORE_SESSION');
  }, [latestPersisted, recoverSnapshotById]);

  const dismissRecoveryPrompt = useCallback(() => {
    if (latestPersisted?.latestSnapshotId) {
      setDismissedSnapshotId(latestPersisted.latestSnapshotId);
    }
    setRecoveryPromptOpen(false);
    setSelectedRestaurantId(null);
    setActiveCategory('All');
    setActiveTab('menu');
    setCheckoutStep('ADDRESS');
    setSelectedAddressId(null);
    setReviewReady(false);
    setCheckoutCompleted(false);
    setSearchQuery('');
    setSelectedCategoryFilter('All');
    setSyncStatus('idle');
  }, [latestPersisted]);

  const resolveConflictById = useCallback(
    async (
      conflictId: number,
      strategy: ResolutionStrategy,
      notes?: string
    ): Promise<ResolveConflictResponse | null> => {
      if (!user) return null;
      try {
        setSynchronizing(true);
        setLastError(null);
        const res = await syncService.resolveConflict(conflictId, {
          strategy,
          sessionId: sessionIdRef.current,
          notes,
        });

        await operationQueue.clearConflictedOperations(user.id, WORKSPACE_KEY);
        await refreshQueueCounts();

        await applyAcceptedServerSnapshot(
          res.resolvedState,
          res.resolvedVersion,
          res.workspaceId,
          res.liveCart,
          { allowNavigation: true }
        );

        await refreshConflicts();
        setSyncNotification({
          id: `resolved_${conflictId}_${Date.now()}`,
          type: 'success',
          title: 'Conflict Resolved',
          message: res.message,
        });
        return res;
      } catch (err: any) {
        setSyncStatus('error');
        setLastError(err?.response?.data?.message || 'Failed to resolve conflict');
        return null;
      } finally {
        setSynchronizing(false);
      }
    },
    [user, refreshQueueCounts, applyAcceptedServerSnapshot, refreshConflicts]
  );

  const dismissLocalRecoveryBanner = useCallback(() => {
    setLocalRecoveryBannerOpen(false);
  }, []);

  const dismissSyncNotification = useCallback(() => {
    setSyncNotification(null);
  }, []);

  const clearRecoveryWarnings = useCallback(() => {
    setRecoveryWarnings([]);
  }, []);

  // Compute global Navbar status following Day 3 & Day 4 priority rules
  const globalDisplayStatus: GlobalSyncDisplayStatus = useMemo(() => {
    if (openConflicts.length > 0) return 'CONFLICT_DETECTED';
    if (synchronizing) return 'SYNCHRONIZING';
    if (savingLocally) return 'SAVING_LOCALLY';
    if (!isOnline) return 'OFFLINE';
    if (wsStatus === 'RECONNECTING') return 'RECONNECTING';
    if (failedCount > 0 || syncStatus === 'error') return 'SYNC_FAILED';
    if (pendingCount > 0) return 'SYNC_PENDING';
    if (recoveryPromptOpen || syncStatus === 'recovery_available') return 'RECOVERY_AVAILABLE';
    return 'ONLINE_SYNCED';
  }, [
    openConflicts.length,
    synchronizing,
    savingLocally,
    isOnline,
    wsStatus,
    failedCount,
    syncStatus,
    pendingCount,
    recoveryPromptOpen,
  ]);

  return (
    <StateSyncContext.Provider
      value={{
        syncStatus,
        globalDisplayStatus,
        wsStatus,
        isOnline,
        savingLocally,
        synchronizing,
        workspaceId,
        currentVersion,
        localVersion,
        serverVersion,
        lastSavedAt,
        lastLocalSaveAt,
        lastSuccessfulSync,
        pendingCount,
        failedCount,
        lastError,
        latestPersisted,
        recoveryPromptOpen,
        localRecoveryBannerOpen,
        localRecoveryInfo,
        recoveryWarnings,
        activeDevices,
        openConflicts,
        syncNotification,
        dismissSyncNotification,
        clearRecoveryWarnings,
        dismissLocalRecoveryBanner,
        selectedRestaurantId,
        activeCategory,
        activeTab,
        checkoutStep,
        selectedAddressId,
        reviewReady,
        checkoutCompleted,
        searchQuery,
        selectedCategoryFilter,
        expandedPanels,
        setRestaurantContext,
        setMenuSelection,
        setHomeFilterState,
        setCheckoutContext,
        setExpandedPanels,
        captureCheckpoint,
        restorePreviousSession,
        dismissRecoveryPrompt,
        recoverSnapshotById,
        syncNow,
        refreshQueueCounts,
        refreshDevices,
        refreshConflicts,
        resolveConflictById,
      }}
    >
      {children}
    </StateSyncContext.Provider>
  );
};
