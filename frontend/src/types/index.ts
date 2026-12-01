export interface User {
  id: number;
  fullName: string;
  email: string;
  phone?: string | null;
  emailVerified?: boolean;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface OtpResponse {
  email: string;
  requiresVerification: boolean;
}

export interface Address {
  id: number;
  fullName: string;
  phone: string;
  houseNumber: string;
  street: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
  addressType: string;
  isDefault: boolean;
  formattedAddress: string;
}

export interface AddressRequest {
  fullName: string;
  phone: string;
  houseNumber: string;
  street: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
  addressType: string;
  isDefault?: boolean;
}

export interface Restaurant {
  id: number;
  name: string;
  description: string;
  imageUrl: string;
  cuisineType: string;
  rating: number;
  reviewCount: number;
  deliveryTime: string;
  deliveryFee: number;
  priceRange: string;
  isOpen: boolean;
}

export interface MenuItem {
  id: number;
  restaurantId: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  category: string;
  isAvailable: boolean;
  isVeg: boolean;
}

export interface CartItem {
  id: number;
  menuItemId: number;
  itemName: string;
  imageUrl: string;
  price: number;
  quantity: number;
  subtotal: number;
}

export interface Cart {
  id: number;
  restaurantId?: number;
  restaurantName?: string;
  restaurantCuisine?: string;
  restaurantImageUrl?: string;
  items: CartItem[];
  itemTotal: number;
  deliveryFee: number;
  grandTotal: number;
  totalItems: number;
}

export interface OrderItem {
  id: number;
  menuItemId?: number;
  itemName: string;
  imageUrl?: string;
  quantity: number;
  price: number;
  subtotal: number;
}

export type OrderStatus = 'PLACED' | 'PREPARING' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';

export interface Order {
  id: number;
  orderCode: string;
  restaurantId: number;
  restaurantName: string;
  restaurantImageUrl?: string;
  restaurantCuisine?: string;
  deliveryAddress: string;
  totalAmount: number;
  deliveryFee: number;
  grandTotal: number;
  status: OrderStatus;
  statusDisplayName: string;
  paymentMethod: string;
  estimatedDeliveryTime: string;
  createdAt: string;
  items: OrderItem[];
  totalItems: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}
