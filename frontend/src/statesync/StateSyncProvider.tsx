import React, {
  createContext,
  useCallback,
  useEffect,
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

export interface StateSyncContextValue {
  syncStatus: SyncStatus;
  currentVersion: number;
  lastSavedAt: string | null;
  lastError: string | null;
  latestPersisted: LatestStateResponse | null;
  recoveryPromptOpen: boolean;
  recoveryWarnings: string[];
  clearRecoveryWarnings: () => void;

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
  const [currentVersion, setCurrentVersion] = useState<number>(0);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [latestPersisted, setLatestPersisted] = useState<LatestStateResponse | null>(null);
  const [recoveryPromptOpen, setRecoveryPromptOpen] = useState<boolean>(false);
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
  const lastCapturedSignatureRef = useRef<string>('');
  const pendingCaptureTimerRef = useRef<number | null>(null);
  const inFlightRef = useRef<boolean>(false);
  const pendingQueuedRef = useRef<{ reason: string; force: boolean } | null>(null);
  const prevRouteRef = useRef<string | null>(null);
  const currentRouteRef = useRef<string>(location.pathname);
  const activeUserIdRef = useRef<number | null>(null);
  const pendingScrollRestoreRef = useRef<number | null>(null);
  const scrollPosRef = useRef<number>(0);

  // Track previous route cleanly
  useEffect(() => {
    if (currentRouteRef.current !== location.pathname) {
      prevRouteRef.current = currentRouteRef.current;
      currentRouteRef.current = location.pathname;
    }

    // Apply scroll restoration after navigation finishes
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

  // Reset StateSync cleanly on logout or account switch
  const resetLocalSyncState = useCallback(() => {
    if (pendingCaptureTimerRef.current) {
      window.clearTimeout(pendingCaptureTimerRef.current);
      pendingCaptureTimerRef.current = null;
    }
    inFlightRef.current = false;
    pendingQueuedRef.current = null;
    currentVersionRef.current = 0;
    lastCapturedSignatureRef.current = '';
    setCurrentVersion(0);
    setLastSavedAt(null);
    setLastError(null);
    setLatestPersisted(null);
    setRecoveryPromptOpen(false);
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

  // Check latest persisted state when authenticated user mounts or switches accounts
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
    const checkLatest = async () => {
      try {
        const latest = await stateSyncService.getLatestState(WORKSPACE_KEY);
        if (cancelled) return;

        setLatestPersisted(latest);
        currentVersionRef.current = latest.currentVersion || 0;
        setCurrentVersion(latest.currentVersion || 0);
        if (latest.lastUpdatedAt) {
          setLastSavedAt(latest.lastUpdatedAt);
        }

        const dismissedId = getDismissedSnapshotId();
        const shouldPrompt =
          latest.hasState &&
          latest.latestSnapshotId !== dismissedId &&
          isMeaningfulRestorableState(latest.stateData) &&
          !location.pathname.startsWith('/state-history');

        if (shouldPrompt) {
          setSyncStatus('recovery_available');
          setRecoveryPromptOpen(true);
        } else if (latest.hasState && latest.stateData) {
          lastCapturedSignatureRef.current = computeCoreSignature(latest.stateData);
        }
      } catch (err: any) {
        if (!cancelled) {
          console.error('Failed to check latest StateSync state', err);
        }
      } finally {
        if (!cancelled) {
          setRecoveryCheckDone(true);
        }
      }
    };

    checkLatest();
    return () => {
      cancelled = true;
    };
  }, [authLoading, isAuthenticated, user, recoveryCheckDone, resetLocalSyncState, location.pathname]);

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
      setSyncStatus('saving');
      setLastError(null);

      try {
        const res = await stateSyncService.captureState({
          workspaceKey: WORKSPACE_KEY,
          expectedVersion: currentVersionRef.current,
          captureReason: reason,
          forceCheckpoint: force,
          stateData: payload,
        });

        currentVersionRef.current = res.version;
        setCurrentVersion(res.version);
        lastCapturedSignatureRef.current = signature;
        setLastSavedAt(res.createdAt);
        setSyncStatus('saved');
        setDismissedSnapshotId(null);
      } catch (err: any) {
        if (err.response?.status === 409) {
          // Resync version from server and retry once if stale
          const serverVersion = err.response?.data?.data?.currentVersion;
          if (typeof serverVersion === 'number') {
            currentVersionRef.current = serverVersion;
            setCurrentVersion(serverVersion);
          } else {
            try {
              const latest = await stateSyncService.getLatestState(WORKSPACE_KEY);
              currentVersionRef.current = latest.currentVersion || 0;
              setCurrentVersion(latest.currentVersion || 0);
            } catch {
              // ignore
            }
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
            executeCapture(next.reason, next.force);
          }, 150);
        }
      }
    },
    [isAuthenticated, user, location.pathname, buildCurrentPayload]
  );

  // Automatic debounced capture when tracked state changes
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    if (!recoveryCheckDone || recoveryPromptOpen) return;
    if (isNonRestorableRoute(location.pathname)) return;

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
      executeCapture(reason, false);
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

      // Sync authoritative live cart
      await refreshCart();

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

      // Prevent immediate re-capture loop after restoring
      const restoredSig = computeCoreSignature(state);
      lastCapturedSignatureRef.current = restoredSig;
      setRecoveryWarnings(recovered.warnings || []);
      setSyncStatus('saved');

      if (state.ui?.scrollPosition && state.ui.scrollPosition > 0) {
        pendingScrollRestoreRef.current = state.ui.scrollPosition;
      }

      const targetRoute = state.navigation?.currentRoute || '/';
      if (location.pathname !== targetRoute) {
        navigate(targetRoute);
      }
    },
    [refreshCart, location.pathname, navigate]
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

  const clearRecoveryWarnings = useCallback(() => {
    setRecoveryWarnings([]);
  }, []);

  return (
    <StateSyncContext.Provider
      value={{
        syncStatus,
        currentVersion,
        lastSavedAt,
        lastError,
        latestPersisted,
        recoveryPromptOpen,
        recoveryWarnings,
        clearRecoveryWarnings,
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
      }}
    >
      {children}
    </StateSyncContext.Provider>
  );
};
