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
  getDismissedSnapshotId,
  getOrCreateSessionId,
  setDismissedSnapshotId,
} from './stateCapture';
import {
  buildWorkspaceId,
  GlobalSyncDisplayStatus,
} from './storage/databaseSchema';
import { storageService } from './storage/storageService';
import { connectivityService } from './offline/connectivityService';
import { operationQueue } from './offline/operationQueue';
import { syncManager } from './sync/syncManager';
import { syncService } from './sync/syncService';
import {
  browserRecovery,
  RecoveredLocalSession,
} from './recovery/browserRecovery';
import { onServiceWorkerSyncMessage } from './swRegistration';

export interface StateSyncContextValue {
  syncStatus: SyncStatus;
  globalDisplayStatus: GlobalSyncDisplayStatus;
  isOnline: boolean;
  savingLocally: boolean;
  synchronizing: boolean;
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
}

export const StateSyncContext = createContext<StateSyncContextValue | undefined>(undefined);

const WORKSPACE_KEY = 'chatakedar-web';
const DEBOUNCE_MS = 750;

export const StateSyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { cart, refreshCart } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [isOnline, setIsOnline] = useState<boolean>(connectivityService.isOnline());
  const [savingLocally, setSavingLocally] = useState<boolean>(false);
  const [synchronizing, setSynchronizing] = useState<boolean>(false);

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
  const suppressAutoCaptureUntilPathRef = useRef<string | null>(null);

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

  // Reset in-memory StateSync cleanly on logout or account switch (preserving IndexedDB per userId!)
  const resetLocalSyncState = useCallback(() => {
    if (pendingCaptureTimerRef.current) {
      window.clearTimeout(pendingCaptureTimerRef.current);
      pendingCaptureTimerRef.current = null;
    }
    inFlightRef.current = false;
    pendingQueuedRef.current = null;
    currentVersionRef.current = 0;
    localVersionRef.current = 0;
    serverVersionRef.current = 0;
    lastCapturedSignatureRef.current = '';
    lastLocalSignatureRef.current = '';
    suppressAutoCaptureUntilPathRef.current = null;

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

        serverVersionRef.current = outcome.serverVersion;
        currentVersionRef.current = outcome.serverVersion;
        setServerVersion(outcome.serverVersion);
        setCurrentVersion(outcome.serverVersion);

        if (outcome.lastSuccessfulSync) {
          setLastSuccessfulSync(outcome.lastSuccessfulSync);
          setLastSavedAt(outcome.lastSuccessfulSync);
        }

        if (outcome.status === 'FAILED' || outcome.status === 'CONFLICT' || outcome.status === 'PARTIAL_SUCCESS') {
          setSyncStatus('error');
          setLastError(outcome.errorMessage || 'Some operations failed to synchronize');
        } else if (outcome.status === 'SUCCESS' || outcome.status === 'NO_OP') {
          setSyncStatus('saved');
          setLastError(null);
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
    [isAuthenticated, user, refreshQueueCounts, refreshCart]
  );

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
        serverVersionRef.current = localRecovery.serverVersion;
        currentVersionRef.current = localRecovery.serverVersion;
        setLocalVersion(localRecovery.localVersion);
        setServerVersion(localRecovery.serverVersion);
        setCurrentVersion(localRecovery.serverVersion);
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

        // If online, sync pending operations or check Day 2 server state
        if (connectivityService.isOnline()) {
          if (localRecovery.pendingCount > 0) {
            await syncNow(false);
          } else if (!localRecovery.recovered) {
            const latest = await stateSyncService.getLatestState(WORKSPACE_KEY);
            if (cancelled) return;

            setLatestPersisted(latest);
            currentVersionRef.current = latest.currentVersion || 0;
            serverVersionRef.current = latest.currentVersion || 0;
            setCurrentVersion(latest.currentVersion || 0);
            setServerVersion(latest.currentVersion || 0);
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
              !location.pathname.startsWith('/sync-status');

            if (shouldPrompt) {
              setSyncStatus('recovery_available');
              setRecoveryPromptOpen(true);
            } else if (latest.hasState && latest.stateData) {
              lastCapturedSignatureRef.current = computeCoreSignature(latest.stateData);
            }
          } else {
            // Online with recovered local state and 0 pending: reconcile with server pull
            try {
              const pullRes = await syncService.pullChanges(
                WORKSPACE_KEY,
                localRecovery.serverVersion
              );
              if (!cancelled) {
                serverVersionRef.current = pullRes.serverVersion;
                currentVersionRef.current = pullRes.serverVersion;
                setServerVersion(pullRes.serverVersion);
                setCurrentVersion(pullRes.serverVersion);
                if (pullRes.lastSyncedAt) {
                  setLastSuccessfulSync(pullRes.lastSyncedAt);
                }
                setSyncStatus('saved');
              }
            } catch {
              // ignore pull error if network dropped
            }
          }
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
    location.pathname,
    navigate,
    syncNow,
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
          stateData: payload,
        });

        currentVersionRef.current = res.version;
        serverVersionRef.current = res.version;
        setCurrentVersion(res.version);
        setServerVersion(res.version);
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
          const srvVer = err.response?.data?.data?.currentVersion;
          if (typeof srvVer === 'number') {
            currentVersionRef.current = srvVer;
            serverVersionRef.current = srvVer;
            setCurrentVersion(srvVer);
            setServerVersion(srvVer);
          }
          setSyncStatus('error');
          setLastError('State conflict resolved with server version; retry pending.');
          pendingQueuedRef.current = { reason, force };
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
    [isAuthenticated, user, location.pathname, buildCurrentPayload, refreshQueueCounts, syncNow]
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
    [refreshCart, applyWorkingStateToReact, location.pathname, navigate]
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

  const dismissLocalRecoveryBanner = useCallback(() => {
    setLocalRecoveryBannerOpen(false);
  }, []);

  const clearRecoveryWarnings = useCallback(() => {
    setRecoveryWarnings([]);
  }, []);

  // Compute global Navbar status following Day 3 priority & safety rules
  const globalDisplayStatus: GlobalSyncDisplayStatus = useMemo(() => {
    if (synchronizing) return 'SYNCHRONIZING';
    if (savingLocally) return 'SAVING_LOCALLY';
    if (!isOnline) return 'OFFLINE';
    if (failedCount > 0 || syncStatus === 'error') return 'SYNC_FAILED';
    if (pendingCount > 0) return 'SYNC_PENDING';
    if (recoveryPromptOpen || syncStatus === 'recovery_available') return 'RECOVERY_AVAILABLE';
    return 'ONLINE_SYNCED';
  }, [
    synchronizing,
    savingLocally,
    isOnline,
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
        isOnline,
        savingLocally,
        synchronizing,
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
      }}
    >
      {children}
    </StateSyncContext.Provider>
  );
};
