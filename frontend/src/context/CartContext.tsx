import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Cart } from '../types';
import { cartService } from '../services/cartService';
import { useAuth } from './AuthContext';
import { connectivityService } from '../statesync/offline/connectivityService';
import { offlineCache } from '../statesync/offline/offlineCache';
import { offlineManager } from '../statesync/offline/offlineManager';
import { operationQueue } from '../statesync/offline/operationQueue';

interface CartContextType {
  cart: Cart | null;
  loading: boolean;
  cartCount: number;
  addToCart: (
    menuItemId: number,
    quantity?: number,
    replaceIfConflict?: boolean
  ) => Promise<{ success: boolean; conflict?: boolean; message?: string }>;
  updateQuantity: (cartItemId: number, quantity: number) => Promise<void>;
  removeItem: (cartItemId: number) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_OP_TYPES = new Set([
  'ADD_CART_ITEM',
  'UPDATE_CART_ITEM',
  'REMOVE_CART_ITEM',
  'CLEAR_CART',
]);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const notifyQueueChanged = () => {
    window.dispatchEvent(new CustomEvent('statesync:queue-changed'));
  };

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setCart(null);
      return;
    }

    try {
      setLoading(true);
      const cached = await offlineCache.getCachedUserCart(user.id);
      if (cached) {
        setCart(cached);
      }

      const pending = await operationQueue.getPendingOperations(user.id);
      const hasPendingCartOps = pending.some((op) => CART_OP_TYPES.has(op.operationType));

      // Do not overwrite locally modified cart before pending operations finish syncing
      if (!connectivityService.isOnline() || hasPendingCartOps) {
        return;
      }

      const data = await cartService.getCart();
      setCart(data);
      await offlineCache.cacheUserCart(user.id, data);
    } catch (err) {
      if (connectivityService.isNetworkError(err)) {
        const cached = await offlineCache.getCachedUserCart(user.id);
        if (cached) setCart(cached);
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  useEffect(() => {
    const onCartSynced = (e: Event) => {
      const custom = e as CustomEvent<{ userId?: number; cart?: Cart }>;
      if (custom.detail?.userId && user && custom.detail.userId !== user.id) {
        return;
      }
      if (custom.detail?.cart) {
        setCart(custom.detail.cart);
      } else {
        void refreshCart();
      }
    };
    window.addEventListener('statesync:cart-updated', onCartSynced);
    return () => window.removeEventListener('statesync:cart-updated', onCartSynced);
  }, [user, refreshCart]);

  const addToCart = async (
    menuItemId: number,
    quantity: number = 1,
    replaceIfConflict: boolean = false
  ): Promise<{ success: boolean; conflict?: boolean; message?: string }> => {
    if (!isAuthenticated || !user) {
      return { success: false, message: 'Please login to add items to cart' };
    }

    if (!connectivityService.isOnline()) {
      const res = await offlineManager.addToCartOffline(
        user.id,
        menuItemId,
        quantity,
        replaceIfConflict
      );
      if (res.success && res.cart) {
        setCart(res.cart);
        notifyQueueChanged();
      }
      return { success: res.success, conflict: res.conflict, message: res.message };
    }

    try {
      const updated = await cartService.addToCart(menuItemId, quantity, replaceIfConflict);
      setCart(updated);
      await offlineCache.cacheUserCart(user.id, updated);
      return { success: true };
    } catch (err: any) {
      if (connectivityService.isNetworkError(err)) {
        const res = await offlineManager.addToCartOffline(
          user.id,
          menuItemId,
          quantity,
          replaceIfConflict
        );
        if (res.success && res.cart) {
          setCart(res.cart);
          notifyQueueChanged();
        }
        return { success: res.success, conflict: res.conflict, message: res.message };
      }

      const msg = err.response?.data?.message || err.message || '';
      if (err.response?.status === 409 && err.response?.data?.data?.conflict) {
        window.dispatchEvent(
          new CustomEvent('statesync:conflict-detected', {
            detail: {
              conflict: err.response.data.data.conflict,
              currentVersion: err.response.data.data.currentVersion,
              message: msg,
            },
          })
        );
        return { success: false, message: msg };
      }
      if (msg.includes('CONFLICT_RESTAURANT') || msg.includes('another restaurant')) {
        return { success: false, conflict: true, message: msg };
      }
      return { success: false, message: msg };
    }
  };

  const updateQuantity = async (cartItemId: number, quantity: number) => {
    if (!isAuthenticated || !user) return;

    if (!connectivityService.isOnline()) {
      const res = await offlineManager.updateCartQuantityOffline(user.id, cartItemId, quantity);
      if (res.success && res.cart) {
        setCart(res.cart);
        notifyQueueChanged();
      }
      return;
    }

    try {
      const updated = await cartService.updateQuantity(cartItemId, quantity);
      setCart(updated);
      await offlineCache.cacheUserCart(user.id, updated);
    } catch (err: any) {
      if (connectivityService.isNetworkError(err)) {
        const res = await offlineManager.updateCartQuantityOffline(user.id, cartItemId, quantity);
        if (res.success && res.cart) {
          setCart(res.cart);
          notifyQueueChanged();
        }
      } else if (err?.response?.status === 409 && err?.response?.data?.data?.conflict) {
        window.dispatchEvent(
          new CustomEvent('statesync:conflict-detected', {
            detail: {
              conflict: err.response.data.data.conflict,
              currentVersion: err.response.data.data.currentVersion,
              message: err.response.data.message,
            },
          })
        );
      } else {
        console.error('Failed to update quantity', err);
      }
    }
  };

  const removeItem = async (cartItemId: number) => {
    if (!isAuthenticated || !user) return;

    if (!connectivityService.isOnline()) {
      const res = await offlineManager.removeCartItemOffline(user.id, cartItemId);
      if (res.success && res.cart) {
        setCart(res.cart);
        notifyQueueChanged();
      }
      return;
    }

    try {
      const updated = await cartService.removeItem(cartItemId);
      setCart(updated);
      await offlineCache.cacheUserCart(user.id, updated);
    } catch (err: any) {
      if (connectivityService.isNetworkError(err)) {
        const res = await offlineManager.removeCartItemOffline(user.id, cartItemId);
        if (res.success && res.cart) {
          setCart(res.cart);
          notifyQueueChanged();
        }
      } else if (err?.response?.status === 409 && err?.response?.data?.data?.conflict) {
        window.dispatchEvent(
          new CustomEvent('statesync:conflict-detected', {
            detail: {
              conflict: err.response.data.data.conflict,
              currentVersion: err.response.data.data.currentVersion,
              message: err.response.data.message,
            },
          })
        );
      } else {
        console.error('Failed to remove item', err);
      }
    }
  };

  const clearCart = async () => {
    if (!isAuthenticated || !user) return;

    if (!connectivityService.isOnline()) {
      const res = await offlineManager.clearCartOffline(user.id);
      if (res.success && res.cart) {
        setCart(res.cart);
        notifyQueueChanged();
      }
      return;
    }

    try {
      const updated = await cartService.clearCart();
      setCart(updated);
      await offlineCache.cacheUserCart(user.id, updated);
    } catch (err: any) {
      if (connectivityService.isNetworkError(err)) {
        const res = await offlineManager.clearCartOffline(user.id);
        if (res.success && res.cart) {
          setCart(res.cart);
          notifyQueueChanged();
        }
      } else if (err?.response?.status === 409 && err?.response?.data?.data?.conflict) {
        window.dispatchEvent(
          new CustomEvent('statesync:conflict-detected', {
            detail: {
              conflict: err.response.data.data.conflict,
              currentVersion: err.response.data.data.currentVersion,
              message: err.response.data.message,
            },
          })
        );
      } else {
        console.error('Failed to clear cart', err);
      }
    }
  };

  const cartCount = cart ? cart.totalItems : 0;

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        cartCount,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        refreshCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
