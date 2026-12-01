import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Cart } from '../types';
import { cartService } from '../services/cartService';
import { useAuth } from './AuthContext';

interface CartContextType {
  cart: Cart | null;
  loading: boolean;
  cartCount: number;
  addToCart: (menuItemId: number, quantity?: number, replaceIfConflict?: boolean) => Promise<{ success: boolean; conflict?: boolean; message?: string }>;
  updateQuantity: (cartItemId: number, quantity: number) => Promise<void>;
  removeItem: (cartItemId: number) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated) {
      setCart(null);
      return;
    }
    try {
      setLoading(true);
      const data = await cartService.getCart();
      setCart(data);
    } catch {
      // Ignored if unauthenticated or new
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addToCart = async (
    menuItemId: number,
    quantity: number = 1,
    replaceIfConflict: boolean = false
  ): Promise<{ success: boolean; conflict?: boolean; message?: string }> => {
    if (!isAuthenticated) {
      return { success: false, message: 'Please login to add items to cart' };
    }
    try {
      const updated = await cartService.addToCart(menuItemId, quantity, replaceIfConflict);
      setCart(updated);
      return { success: true };
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || '';
      if (msg.includes('CONFLICT_RESTAURANT') || msg.includes('another restaurant')) {
        return { success: false, conflict: true, message: msg };
      }
      return { success: false, message: msg };
    }
  };

  const updateQuantity = async (cartItemId: number, quantity: number) => {
    try {
      const updated = await cartService.updateQuantity(cartItemId, quantity);
      setCart(updated);
    } catch (err) {
      console.error('Failed to update quantity', err);
    }
  };

  const removeItem = async (cartItemId: number) => {
    try {
      const updated = await cartService.removeItem(cartItemId);
      setCart(updated);
    } catch (err) {
      console.error('Failed to remove item', err);
    }
  };

  const clearCart = async () => {
    try {
      const updated = await cartService.clearCart();
      setCart(updated);
    } catch (err) {
      console.error('Failed to clear cart', err);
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
