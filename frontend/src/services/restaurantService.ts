import api from './api';
import { ApiResponse, Restaurant, MenuItem } from '../types';
import { connectivityService } from '../statesync/offline/connectivityService';
import { offlineCache } from '../statesync/offline/offlineCache';

export const restaurantService = {
  async getAllRestaurants(search?: string, cuisine?: string): Promise<Restaurant[]> {
    const params: Record<string, string> = {};
    if (search) params.search = search;
    if (cuisine && cuisine !== 'All') params.cuisine = cuisine;

    if (!connectivityService.isOnline()) {
      const cached = await offlineCache.getCachedRestaurants(search, cuisine);
      if (cached) return cached;
    }

    try {
      const res = await api.get<ApiResponse<Restaurant[]>>('/restaurants', { params });
      const data = res.data.data;
      if (!search && (!cuisine || cuisine === 'All')) {
        void offlineCache.cacheRestaurantsList(data);
      }
      return data;
    } catch (err) {
      if (connectivityService.isNetworkError(err)) {
        const cached = await offlineCache.getCachedRestaurants(search, cuisine);
        if (cached) return cached;
      }
      throw err;
    }
  },

  async getRestaurantById(id: number | string): Promise<Restaurant> {
    if (!connectivityService.isOnline()) {
      const cached = await offlineCache.getCachedRestaurantDetail(id);
      if (cached) return cached;
    }

    try {
      const res = await api.get<ApiResponse<Restaurant>>(`/restaurants/${id}`);
      const data = res.data.data;
      void offlineCache.cacheRestaurantDetail(data);
      return data;
    } catch (err) {
      if (connectivityService.isNetworkError(err)) {
        const cached = await offlineCache.getCachedRestaurantDetail(id);
        if (cached) return cached;
      }
      throw err;
    }
  },

  async getMenuItems(restaurantId: number | string, category?: string): Promise<MenuItem[]> {
    const params: Record<string, string> = {};
    if (category && category !== 'All') params.category = category;

    if (!connectivityService.isOnline()) {
      const cached = await offlineCache.getCachedMenuItems(restaurantId, category);
      if (cached) return cached;
    }

    try {
      const res = await api.get<ApiResponse<MenuItem[]>>(`/menu/${restaurantId}`, { params });
      const data = res.data.data;
      void offlineCache.cacheMenuItems(restaurantId, category, data);
      return data;
    } catch (err) {
      if (connectivityService.isNetworkError(err)) {
        const cached = await offlineCache.getCachedMenuItems(restaurantId, category);
        if (cached) return cached;
      }
      throw err;
    }
  },
};
