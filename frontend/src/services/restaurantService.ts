import api from './api';
import { ApiResponse, Restaurant, MenuItem } from '../types';

export const restaurantService = {
  async getAllRestaurants(search?: string, cuisine?: string): Promise<Restaurant[]> {
    const params: Record<string, string> = {};
    if (search) params.search = search;
    if (cuisine && cuisine !== 'All') params.cuisine = cuisine;

    const res = await api.get<ApiResponse<Restaurant[]>>('/restaurants', { params });
    return res.data.data;
  },

  async getRestaurantById(id: number | string): Promise<Restaurant> {
    const res = await api.get<ApiResponse<Restaurant>>(`/restaurants/${id}`);
    return res.data.data;
  },

  async getMenuItems(restaurantId: number | string, category?: string): Promise<MenuItem[]> {
    const params: Record<string, string> = {};
    if (category && category !== 'All') params.category = category;

    const res = await api.get<ApiResponse<MenuItem[]>>(`/menu/${restaurantId}`, { params });
    return res.data.data;
  },
};
