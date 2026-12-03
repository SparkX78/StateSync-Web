import api from './api';
import { ApiResponse, Order } from '../types';
import { connectivityService } from '../statesync/offline/connectivityService';
import { offlineCache } from '../statesync/offline/offlineCache';

function getCurrentUserId(): number | null {
  try {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { id?: number };
    return typeof parsed.id === 'number' ? parsed.id : null;
  } catch {
    return null;
  }
}

export const orderService = {
  async createOrder(data: {
    addressId?: number;
    deliveryAddress?: string;
    paymentMethod?: string;
  }): Promise<Order> {
    if (!connectivityService.isOnline()) {
      throw new Error(
        'Cannot place an order while offline. Your cart and checkout selection are saved locally — reconnect to complete your order.'
      );
    }
    const res = await api.post<ApiResponse<Order>>('/orders', data);
    return res.data.data;
  },

  async getOrders(): Promise<Order[]> {
    const userId = getCurrentUserId();
    if (!connectivityService.isOnline() && userId != null) {
      const cached = await offlineCache.getCachedUserOrders(userId);
      if (cached) return cached;
    }

    try {
      const res = await api.get<ApiResponse<Order[]>>('/orders');
      const data = res.data.data;
      if (userId != null) {
        void offlineCache.cacheUserOrders(userId, data);
      }
      return data;
    } catch (err) {
      if (connectivityService.isNetworkError(err) && userId != null) {
        const cached = await offlineCache.getCachedUserOrders(userId);
        if (cached) return cached;
      }
      throw err;
    }
  },

  async getOrderById(id: number | string): Promise<Order> {
    const res = await api.get<ApiResponse<Order>>(`/orders/${id}`);
    return res.data.data;
  },
};
