import api from './api';
import { ApiResponse, Cart } from '../types';
import {
  getDeviceLabel,
  getKnownServerVersion,
  getOrCreateSessionId,
} from '../statesync/stateCapture';

function buildSyncHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Device-Session-Id': getOrCreateSessionId(),
    'X-Device-Label': getDeviceLabel(),
  };
  const baseVer = getKnownServerVersion();
  if (baseVer > 0) {
    headers['X-Workspace-Base-Version'] = String(baseVer);
  }
  return headers;
}

export const cartService = {
  async getCart(): Promise<Cart> {
    const res = await api.get<ApiResponse<Cart>>('/cart');
    return res.data.data;
  },

  async addToCart(
    menuItemId: number,
    quantity: number = 1,
    replaceIfConflict: boolean = false
  ): Promise<Cart> {
    const res = await api.post<ApiResponse<Cart>>(
      '/cart/items',
      { menuItemId, quantity },
      { params: { replaceIfConflict }, headers: buildSyncHeaders() }
    );
    return res.data.data;
  },

  async updateQuantity(cartItemId: number, quantity: number): Promise<Cart> {
    const res = await api.put<ApiResponse<Cart>>(
      `/cart/items/${cartItemId}`,
      { quantity },
      { headers: buildSyncHeaders() }
    );
    return res.data.data;
  },

  async removeItem(cartItemId: number): Promise<Cart> {
    const res = await api.delete<ApiResponse<Cart>>(`/cart/items/${cartItemId}`, {
      headers: buildSyncHeaders(),
    });
    return res.data.data;
  },

  async clearCart(): Promise<Cart> {
    const res = await api.delete<ApiResponse<Cart>>('/cart', {
      headers: buildSyncHeaders(),
    });
    return res.data.data;
  },
};
