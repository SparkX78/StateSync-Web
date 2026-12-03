import { Address, Cart, MenuItem, Order, Restaurant } from '../../types';
import { storageService } from '../storage/storageService';

export const offlineCache = {
  async cacheRestaurantsList(restaurants: Restaurant[]): Promise<void> {
    const now = new Date().toISOString();
    await storageService.putCachedData<Restaurant[]>({
      cacheKey: 'restaurants:all',
      cacheType: 'RESTAURANTS_LIST',
      userId: null,
      data: restaurants,
      cachedAt: now,
    });
    // Also index individual restaurants so /restaurants/:id works offline even if only Home was visited
    await Promise.all(
      restaurants.map((r) =>
        storageService.putCachedData<Restaurant>({
          cacheKey: `restaurant:${r.id}`,
          cacheType: 'RESTAURANT_DETAIL',
          userId: null,
          data: r,
          cachedAt: now,
        })
      )
    );
  },

  async getCachedRestaurants(search?: string, cuisine?: string): Promise<Restaurant[] | null> {
    const record = await storageService.getCachedData<Restaurant[]>('restaurants:all');
    if (!record || !Array.isArray(record.data)) return null;

    let list = record.data;
    if (cuisine && cuisine !== 'All') {
      const cLower = cuisine.toLowerCase();
      list = list.filter((r) => r.cuisineType.toLowerCase().includes(cLower));
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.cuisineType.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q)
      );
    }
    return list;
  },

  async cacheRestaurantDetail(restaurant: Restaurant): Promise<void> {
    await storageService.putCachedData<Restaurant>({
      cacheKey: `restaurant:${restaurant.id}`,
      cacheType: 'RESTAURANT_DETAIL',
      userId: null,
      data: restaurant,
      cachedAt: new Date().toISOString(),
    });
  },

  async getCachedRestaurantDetail(id: number | string): Promise<Restaurant | null> {
    const direct = await storageService.getCachedData<Restaurant>(`restaurant:${id}`);
    if (direct?.data) return direct.data;

    const listRecord = await storageService.getCachedData<Restaurant[]>('restaurants:all');
    const found = listRecord?.data?.find((r) => String(r.id) === String(id));
    return found ?? null;
  },

  async cacheMenuItems(
    restaurantId: number | string,
    category: string | undefined,
    items: MenuItem[]
  ): Promise<void> {
    const catKey = category && category !== 'All' ? category : 'All';
    const now = new Date().toISOString();
    await storageService.putCachedData<MenuItem[]>({
      cacheKey: `menu:${restaurantId}:${catKey}`,
      cacheType: 'MENU_ITEMS',
      userId: null,
      data: items,
      cachedAt: now,
    });
    // Also cache individual items by menuItemId for offline cart addition
    await Promise.all(
      items.map((item) =>
        storageService.putCachedData<MenuItem>({
          cacheKey: `menu_item:${item.id}`,
          cacheType: 'MENU_ITEMS',
          userId: null,
          data: item,
          cachedAt: now,
        })
      )
    );
  },

  async getCachedMenuItems(
    restaurantId: number | string,
    category?: string
  ): Promise<MenuItem[] | null> {
    const catKey = category && category !== 'All' ? category : 'All';
    const exact = await storageService.getCachedData<MenuItem[]>(`menu:${restaurantId}:${catKey}`);
    if (exact?.data) return exact.data;

    // Fallback: filter from cached 'All' menu
    if (catKey !== 'All') {
      const allMenu = await storageService.getCachedData<MenuItem[]>(`menu:${restaurantId}:All`);
      if (allMenu?.data) {
        return allMenu.data.filter(
          (item) => item.category.toLowerCase() === catKey.toLowerCase()
        );
      }
    }
    return null;
  },

  async getCachedMenuItemById(menuItemId: number): Promise<MenuItem | null> {
    const record = await storageService.getCachedData<MenuItem>(`menu_item:${menuItemId}`);
    return record?.data ?? null;
  },

  async cacheUserCart(userId: number, cart: Cart): Promise<void> {
    await storageService.putCachedData<Cart>({
      cacheKey: `cart:user_${userId}`,
      cacheType: 'CART',
      userId,
      data: cart,
      cachedAt: new Date().toISOString(),
    });
  },

  async getCachedUserCart(userId: number): Promise<Cart | null> {
    const record = await storageService.getCachedData<Cart>(`cart:user_${userId}`);
    if (!record || record.userId !== userId) return null;
    return record.data;
  },

  async cacheUserAddresses(userId: number, addresses: Address[]): Promise<void> {
    await storageService.putCachedData<Address[]>({
      cacheKey: `addresses:user_${userId}`,
      cacheType: 'ADDRESSES',
      userId,
      data: addresses,
      cachedAt: new Date().toISOString(),
    });
  },

  async getCachedUserAddresses(userId: number): Promise<Address[] | null> {
    const record = await storageService.getCachedData<Address[]>(`addresses:user_${userId}`);
    if (!record || record.userId !== userId) return null;
    return record.data;
  },

  async cacheUserOrders(userId: number, orders: Order[]): Promise<void> {
    await storageService.putCachedData<Order[]>({
      cacheKey: `orders:user_${userId}`,
      cacheType: 'ORDERS',
      userId,
      data: orders,
      cachedAt: new Date().toISOString(),
    });
  },

  async getCachedUserOrders(userId: number): Promise<Order[] | null> {
    const record = await storageService.getCachedData<Order[]>(`orders:user_${userId}`);
    if (!record || record.userId !== userId) return null;
    return record.data;
  },
};
