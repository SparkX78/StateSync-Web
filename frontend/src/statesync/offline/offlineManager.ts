import { Cart, CartItem } from '../../types';
import { offlineCache } from './offlineCache';
import { operationQueue } from './operationQueue';
import { storageService } from '../storage/storageService';

export interface OfflineCartMutationResult {
  success: boolean;
  conflict?: boolean;
  message?: string;
  cart?: Cart;
}

function recalculateCartTotals(cart: Cart, deliveryFeePerOrder: number): Cart {
  let itemTotal = 0;
  let totalItems = 0;
  const items: CartItem[] = cart.items.map((item) => {
    const subtotal = Number((item.price * item.quantity).toFixed(2));
    itemTotal += subtotal;
    totalItems += item.quantity;
    return { ...item, subtotal };
  });

  if (items.length === 0) {
    return {
      ...cart,
      restaurantId: undefined,
      restaurantName: undefined,
      restaurantCuisine: undefined,
      restaurantImageUrl: undefined,
      items: [],
      itemTotal: 0,
      deliveryFee: 0,
      grandTotal: 0,
      totalItems: 0,
    };
  }

  const fee = Number(deliveryFeePerOrder || cart.deliveryFee || 0);
  return {
    ...cart,
    items,
    itemTotal: Number(itemTotal.toFixed(2)),
    deliveryFee: fee,
    grandTotal: Number((itemTotal + fee).toFixed(2)),
    totalItems,
  };
}

async function getVersionPair(userId: number, workspaceKey: string): Promise<{
  localVersion: number;
  serverVersion: number;
}> {
  const ws = await storageService.getWorkspaceState(userId, workspaceKey);
  return {
    localVersion: ws?.localVersion ?? 0,
    serverVersion: ws?.serverVersion ?? 0,
  };
}

export const offlineManager = {
  async addToCartOffline(
    userId: number,
    menuItemId: number,
    quantity: number = 1,
    replaceIfConflict: boolean = false,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<OfflineCartMutationResult> {
    const menuItem = await offlineCache.getCachedMenuItemById(menuItemId);
    if (!menuItem) {
      return {
        success: false,
        message: 'Menu item is not available in offline cache. Please open the restaurant menu online first.',
      };
    }

    const restaurant = await offlineCache.getCachedRestaurantDetail(menuItem.restaurantId);
    const currentCart: Cart = (await offlineCache.getCachedUserCart(userId)) ?? {
      id: 0,
      items: [],
      itemTotal: 0,
      deliveryFee: 0,
      grandTotal: 0,
      totalItems: 0,
    };

    if (
      currentCart.restaurantId &&
      currentCart.items.length > 0 &&
      currentCart.restaurantId !== menuItem.restaurantId
    ) {
      if (!replaceIfConflict) {
        return {
          success: false,
          conflict: true,
          message: `CONFLICT_RESTAURANT: Your cart contains items from ${
            currentCart.restaurantName || 'another restaurant'
          }. Clear cart to order from ${restaurant?.name || 'this restaurant'}?`,
        };
      }
      currentCart.items = [];
    }

    const nextItems = [...currentCart.items];
    const existingIdx = nextItems.findIndex((i) => i.menuItemId === menuItemId);
    if (existingIdx >= 0) {
      const existing = nextItems[existingIdx];
      nextItems[existingIdx] = {
        ...existing,
        quantity: existing.quantity + quantity,
      };
    } else {
      nextItems.push({
        id: -Date.now() - Math.floor(Math.random() * 1000),
        menuItemId: menuItem.id,
        itemName: menuItem.name,
        imageUrl: menuItem.imageUrl,
        price: menuItem.price,
        quantity,
        subtotal: menuItem.price * quantity,
      });
    }

    const deliveryFee = restaurant?.deliveryFee ?? currentCart.deliveryFee ?? 0;
    const updatedCart = recalculateCartTotals(
      {
        ...currentCart,
        restaurantId: menuItem.restaurantId,
        restaurantName: restaurant?.name ?? currentCart.restaurantName ?? 'Restaurant',
        restaurantCuisine: restaurant?.cuisineType ?? currentCart.restaurantCuisine ?? '',
        restaurantImageUrl: restaurant?.imageUrl ?? currentCart.restaurantImageUrl ?? '',
        items: nextItems,
      },
      deliveryFee
    );

    const { localVersion, serverVersion } = await getVersionPair(userId, workspaceKey);
    await offlineCache.cacheUserCart(userId, updatedCart);
    await operationQueue.enqueue({
      userId,
      workspaceKey,
      operationType: 'ADD_CART_ITEM',
      operationPayload: {
        menuItemId,
        quantity,
        replaceIfConflict,
        itemName: menuItem.name,
      },
      baseVersion: localVersion,
      serverBaseVersion: serverVersion,
    });

    return { success: true, cart: updatedCart };
  },

  async updateCartQuantityOffline(
    userId: number,
    cartItemId: number,
    quantity: number,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<OfflineCartMutationResult> {
    const currentCart = await offlineCache.getCachedUserCart(userId);
    if (!currentCart) {
      return { success: false, message: 'No local cart available offline.' };
    }

    const target = currentCart.items.find((i) => i.id === cartItemId);
    if (!target) {
      return { success: false, message: 'Cart item not found locally.' };
    }

    const nextItems =
      quantity <= 0
        ? currentCart.items.filter((i) => i.id !== cartItemId)
        : currentCart.items.map((i) => (i.id === cartItemId ? { ...i, quantity } : i));

    const updatedCart = recalculateCartTotals(
      { ...currentCart, items: nextItems },
      currentCart.deliveryFee
    );

    const { localVersion, serverVersion } = await getVersionPair(userId, workspaceKey);
    await offlineCache.cacheUserCart(userId, updatedCart);
    await operationQueue.enqueue({
      userId,
      workspaceKey,
      operationType: quantity <= 0 ? 'REMOVE_CART_ITEM' : 'UPDATE_CART_ITEM',
      operationPayload: {
        ...(cartItemId > 0 ? { cartItemId } : {}),
        menuItemId: target.menuItemId,
        quantity,
        itemName: target.itemName,
      },
      baseVersion: localVersion,
      serverBaseVersion: serverVersion,
    });

    return { success: true, cart: updatedCart };
  },

  async removeCartItemOffline(
    userId: number,
    cartItemId: number,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<OfflineCartMutationResult> {
    const currentCart = await offlineCache.getCachedUserCart(userId);
    if (!currentCart) {
      return { success: false, message: 'No local cart available offline.' };
    }

    const target = currentCart.items.find((i) => i.id === cartItemId);
    if (!target) {
      return { success: false, message: 'Cart item not found locally.' };
    }

    const nextItems = currentCart.items.filter((i) => i.id !== cartItemId);
    const updatedCart = recalculateCartTotals(
      { ...currentCart, items: nextItems },
      currentCart.deliveryFee
    );

    const { localVersion, serverVersion } = await getVersionPair(userId, workspaceKey);
    await offlineCache.cacheUserCart(userId, updatedCart);
    await operationQueue.enqueue({
      userId,
      workspaceKey,
      operationType: 'REMOVE_CART_ITEM',
      operationPayload: {
        ...(cartItemId > 0 ? { cartItemId } : {}),
        menuItemId: target.menuItemId,
        itemName: target.itemName,
      },
      baseVersion: localVersion,
      serverBaseVersion: serverVersion,
    });

    return { success: true, cart: updatedCart };
  },

  async clearCartOffline(
    userId: number,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<OfflineCartMutationResult> {
    const currentCart = await offlineCache.getCachedUserCart(userId);
    const cleared: Cart = {
      id: currentCart?.id ?? 0,
      items: [],
      itemTotal: 0,
      deliveryFee: 0,
      grandTotal: 0,
      totalItems: 0,
    };

    const { localVersion, serverVersion } = await getVersionPair(userId, workspaceKey);
    await offlineCache.cacheUserCart(userId, cleared);
    await operationQueue.enqueue({
      userId,
      workspaceKey,
      operationType: 'CLEAR_CART',
      operationPayload: {},
      baseVersion: localVersion,
      serverBaseVersion: serverVersion,
    });

    return { success: true, cart: cleared };
  },
};
