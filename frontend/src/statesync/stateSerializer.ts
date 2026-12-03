import { Cart } from '../types';
import {
  CheckoutStep,
  OrderingStage,
  WorkingStatePayload,
} from './stateTypes';

export interface LiveContextSnapshotInput {
  currentRoute: string;
  previousRoute: string | null;
  selectedRestaurantId: number | null;
  activeCategory: string;
  activeTab: string;
  cart: Cart | null;
  checkoutStep: CheckoutStep;
  selectedAddressId: number | null;
  reviewReady: boolean;
  checkoutCompleted: boolean;
  searchQuery: string;
  selectedCategoryFilter: string;
  scrollPosition: number;
  expandedPanels: string[];
  deviceSessionId: string;
  captureReason: string;
}

export function derivePageName(route: string): string {
  if (route === '/' || route === '') return 'HOME';
  if (route.startsWith('/restaurants/')) return 'RESTAURANT_DETAILS';
  if (route.startsWith('/cart')) return 'CART';
  if (route.startsWith('/checkout')) return 'CHECKOUT';
  if (route.startsWith('/orders/')) return 'ORDER_CONFIRMATION';
  if (route.startsWith('/my-orders')) return 'MY_ORDERS';
  if (route.startsWith('/profile')) return 'PROFILE';
  if (route.startsWith('/state-history')) return 'STATE_HISTORY';
  if (route.startsWith('/sync-status')) return 'SYNC_STATUS';
  return 'OTHER';
}

export function deriveOrderingStage(route: string, checkoutCompleted: boolean): OrderingStage {
  if (checkoutCompleted || route.startsWith('/orders/')) return 'ORDER_CONFIRMED';
  if (route.startsWith('/checkout')) return 'CHECKOUT';
  if (route.startsWith('/cart')) return 'CART';
  if (route.startsWith('/restaurants/')) return 'MENU';
  return 'BROWSING';
}

export function serializeWorkingState(input: LiveContextSnapshotInput): WorkingStatePayload {
  const cartItems = input.cart?.items ?? [];
  const cartItemIds = cartItems.map((i) => i.id);
  const foodItemIds = cartItems.map((i) => i.menuItemId);
  const itemQuantities: Record<string, number> = {};
  cartItems.forEach((i) => {
    itemQuantities[String(i.menuItemId)] = i.quantity;
  });

  const restaurantId =
    input.selectedRestaurantId ??
    (input.cart?.restaurantId ? input.cart.restaurantId : null);

  return {
    schemaVersion: 1,
    navigation: {
      currentRoute: input.currentRoute,
      previousRoute: input.previousRoute,
      currentPage: derivePageName(input.currentRoute),
      selectedRestaurantId: restaurantId,
      activeCategory: input.activeCategory || 'All',
      activeTab: input.activeTab || 'menu',
    },
    ordering: {
      selectedRestaurantId: input.cart?.restaurantId ?? restaurantId,
      cartId: input.cart?.id ?? null,
      cartItemIds,
      foodItemIds,
      itemQuantities,
      currentStage: deriveOrderingStage(input.currentRoute, input.checkoutCompleted),
    },
    checkout: {
      step: input.checkoutStep || 'ADDRESS',
      selectedAddressId: input.selectedAddressId,
      paymentMethod: 'CASH_ON_DELIVERY',
      reviewReady: input.reviewReady,
      completed: input.checkoutCompleted,
    },
    ui: {
      searchQuery: input.searchQuery || '',
      selectedCategoryFilter: input.selectedCategoryFilter || 'All',
      activeTab: input.activeTab || 'menu',
      scrollPosition: Math.max(0, Math.round(input.scrollPosition || 0)),
      expandedPanels: input.expandedPanels || [],
    },
    metadata: {
      stateId: `st_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      deviceSessionId: input.deviceSessionId,
      captureReason: input.captureReason,
      capturedAt: new Date().toISOString(),
    },
  };
}

/**
 * Produces a deterministic comparison signature for meaningful change detection
 * (ignores volatile metadata timestamps/IDs).
 */
export function computeCoreSignature(payload: WorkingStatePayload): string {
  return JSON.stringify({
    schemaVersion: payload.schemaVersion,
    navigation: payload.navigation,
    ordering: payload.ordering,
    checkout: payload.checkout,
    ui: payload.ui,
  });
}

export function isNonRestorableRoute(route: string): boolean {
  return (
    route.startsWith('/login') ||
    route.startsWith('/register') ||
    route.startsWith('/state-history') ||
    route.startsWith('/sync-status')
  );
}

export function isMeaningfulRestorableState(state?: WorkingStatePayload | null): boolean {
  if (!state || state.schemaVersion !== 1) return false;
  if (state.checkout?.completed) return false;

  const route = state.navigation?.currentRoute || '/';
  if (isNonRestorableRoute(route) || route.startsWith('/orders/')) {
    return false;
  }

  const hasCartItems = (state.ordering?.cartItemIds?.length ?? 0) > 0;
  const hasRestaurant = state.navigation?.selectedRestaurantId != null;
  const hasAddress = state.checkout?.selectedAddressId != null;
  const hasSearchOrFilter =
    Boolean(state.ui?.searchQuery?.trim()) ||
    (state.ui?.selectedCategoryFilter && state.ui.selectedCategoryFilter !== 'All');
  const isNonRootRoute = route !== '/';

  return isNonRootRoute || hasCartItems || hasRestaurant || hasAddress || Boolean(hasSearchOrFilter);
}
