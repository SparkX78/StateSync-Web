import api from './api';
import { ApiResponse, Cart } from '../types';

export const cartService = {
  async getCart(): Promise<Cart> {
    const res = await api.get<ApiResponse<Cart>>('/cart');
    return res.data.data;
  },

  async addToCart(menuItemId: number, quantity: number = 1, replaceIfConflict: boolean = false): Promise<Cart> {
    const res = await api.post<ApiResponse<Cart>>(
      '/cart/items',
      { menuItemId, quantity },
      { params: { replaceIfConflict } }
    );
    return res.data.data;
  },

  async updateQuantity(cartItemId: number, quantity: number): Promise<Cart> {
    const res = await api.put<ApiResponse<Cart>>(`/cart/items/${cartItemId}`, { quantity });
    return res.data.data;
  },

  async removeItem(cartItemId: number): Promise<Cart> {
    const res = await api.delete<ApiResponse<Cart>>(`/cart/items/${cartItemId}`);
    return res.data.data;
  },

  async clearCart(): Promise<Cart> {
    const res = await api.delete<ApiResponse<Cart>>('/cart');
    return res.data.data;
  },
};
