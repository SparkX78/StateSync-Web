import api from './api';
import { ApiResponse, Order } from '../types';

export const orderService = {
  async createOrder(data: { addressId?: number; deliveryAddress?: string; paymentMethod?: string }): Promise<Order> {
    const res = await api.post<ApiResponse<Order>>('/orders', data);
    return res.data.data;
  },

  async getOrders(): Promise<Order[]> {
    const res = await api.get<ApiResponse<Order[]>>('/orders');
    return res.data.data;
  },

  async getOrderById(id: number | string): Promise<Order> {
    const res = await api.get<ApiResponse<Order>>(`/orders/${id}`);
    return res.data.data;
  },
};
