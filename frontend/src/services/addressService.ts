import api from './api';
import { Address, AddressRequest, ApiResponse } from '../types';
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

export const addressService = {
  async getAddresses(): Promise<Address[]> {
    const userId = getCurrentUserId();

    if (!connectivityService.isOnline() && userId != null) {
      const cached = await offlineCache.getCachedUserAddresses(userId);
      if (cached) return cached;
    }

    try {
      const res = await api.get<ApiResponse<Address[]>>('/addresses');
      const data = res.data.data;
      if (userId != null) {
        void offlineCache.cacheUserAddresses(userId, data);
      }
      return data;
    } catch (err) {
      if (connectivityService.isNetworkError(err) && userId != null) {
        const cached = await offlineCache.getCachedUserAddresses(userId);
        if (cached) return cached;
      }
      throw err;
    }
  },

  async addAddress(data: AddressRequest): Promise<Address> {
    if (!connectivityService.isOnline()) {
      throw new Error('Adding a new delivery address requires an internet connection.');
    }
    const res = await api.post<ApiResponse<Address>>('/addresses', data);
    const userId = getCurrentUserId();
    if (userId != null) {
      const existing = (await offlineCache.getCachedUserAddresses(userId)) ?? [];
      void offlineCache.cacheUserAddresses(userId, [...existing, res.data.data]);
    }
    return res.data.data;
  },

  async updateAddress(id: number, data: AddressRequest): Promise<Address> {
    if (!connectivityService.isOnline()) {
      throw new Error('Updating a delivery address requires an internet connection.');
    }
    const res = await api.put<ApiResponse<Address>>(`/addresses/${id}`, data);
    return res.data.data;
  },

  async deleteAddress(id: number): Promise<void> {
    if (!connectivityService.isOnline()) {
      throw new Error('Deleting a delivery address requires an internet connection.');
    }
    await api.delete<ApiResponse<void>>(`/addresses/${id}`);
  },
};
