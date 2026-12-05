import { Cart } from '../types';

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'error' | 'recovery_available';

export type CheckoutStep = 'ADDRESS' | 'PAYMENT' | 'REVIEW';

export type OrderingStage = 'BROWSING' | 'MENU' | 'CART' | 'CHECKOUT' | 'ORDER_CONFIRMED';

export interface NavigationState {
  currentRoute: string;
  previousRoute: string | null;
  currentPage: string;
  selectedRestaurantId: number | null;
  activeCategory: string;
  activeTab: string;
}

export interface OrderingState {
  selectedRestaurantId: number | null;
  cartId: number | null;
  cartItemIds: number[];
  foodItemIds: number[];
  itemQuantities: Record<string, number>;
  currentStage: OrderingStage;
}

export interface CheckoutState {
  step: CheckoutStep;
  selectedAddressId: number | null;
  paymentMethod: 'CASH_ON_DELIVERY';
  reviewReady: boolean;
  completed: boolean;
}

export interface UiState {
  searchQuery: string;
  selectedCategoryFilter: string;
  activeTab: string;
  scrollPosition: number;
  expandedPanels: string[];
}

export interface StateMetadata {
  stateId: string;
  deviceSessionId: string;
  captureReason: string;
  capturedAt: string;
}

export interface WorkingStatePayload {
  schemaVersion: 1;
  navigation: NavigationState;
  ordering: OrderingState;
  checkout: CheckoutState;
  ui: UiState;
  metadata: StateMetadata;
}

export interface CaptureStateRequest {
  workspaceKey?: string;
  expectedVersion?: number | null;
  captureReason: string;
  forceCheckpoint?: boolean;
  sessionId?: string;
  deviceLabel?: string;
  stateData: WorkingStatePayload;
}

export interface CaptureStateResponse {
  workspaceId: number;
  snapshotId: number;
  version: number;
  snapshotType: 'FULL' | 'DELTA';
  captureReason: string;
  changed: boolean;
  changeCount: number;
  createdAt: string;
}

export interface LatestStateResponse {
  hasState: boolean;
  workspaceId?: number;
  workspaceKey: string;
  currentVersion: number;
  latestSnapshotId?: number;
  snapshotType?: 'FULL' | 'DELTA';
  captureReason?: string;
  lastUpdatedAt?: string;
  totalSnapshots: number;
  stateData?: WorkingStatePayload;
}

export interface SnapshotHistoryItem {
  id: number;
  workspaceId: number;
  version: number;
  snapshotType: 'FULL' | 'DELTA';
  captureReason: string;
  changeCount: number;
  createdAt: string;
  summary?: {
    currentRoute?: string;
    selectedRestaurantId?: number | null;
    activeCategory?: string;
    currentStage?: string;
    cartItemCount?: number;
    checkoutStep?: string;
    selectedAddressId?: number | null;
  };
}

export interface SnapshotHistoryPage {
  workspaceId?: number;
  currentVersion: number;
  latestSnapshotAt?: string;
  totalSnapshots: number;
  page: number;
  size: number;
  totalPages: number;
  snapshots: SnapshotHistoryItem[];
}

export interface SnapshotDetail {
  id: number;
  workspaceId: number;
  version: number;
  snapshotType: 'FULL' | 'DELTA';
  captureReason: string;
  createdAt: string;
  reconstructedState: WorkingStatePayload;
  deltaChanges?: {
    changes?: Array<{
      path: string;
      op: 'ADD' | 'MODIFY' | 'REMOVE';
      oldValue: unknown;
      newValue: unknown;
    }>;
  };
}

export interface RecoverStateResponse {
  recoveryHistoryId: number;
  snapshotId: number;
  recoveredVersion: number;
  recoveryStatus: 'SUCCESS' | 'PARTIAL_SUCCESS' | 'FAILED';
  recoveryReason: string;
  recoveredAt: string;
  warnings: string[];
  validation: {
    restaurantValid?: boolean;
    addressValid?: boolean;
    cartValid?: boolean;
    liveCartItemCount?: number;
  };
  reconstructedState: WorkingStatePayload;
  liveCart?: Cart;
}
