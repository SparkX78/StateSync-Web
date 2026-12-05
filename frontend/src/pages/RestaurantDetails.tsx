import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Star, Clock, Bike, ChevronRight, AlertCircle, ShoppingBag } from 'lucide-react';
import { restaurantService } from '../services/restaurantService';
import { Restaurant, MenuItem } from '../types';
import { FoodItemCard } from '../components/FoodItemCard';
import { FoodImage } from '../components/FoodImage';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useStateSync } from '../statesync/useStateSync';

export const RestaurantDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { cart, addToCart, updateQuantity, removeItem } = useCart();
  const { isAuthenticated } = useAuth();
  const {
    activeCategory: syncedCategory,
    activeTab: syncedTab,
    setRestaurantContext,
    setMenuSelection,
  } = useStateSync();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'menu' | 'reviews' | 'info'>(
    (syncedTab as 'menu' | 'reviews' | 'info') || 'menu'
  );
  const [selectedCategory, setSelectedCategory] = useState<string>(syncedCategory || 'All');
  
  // Conflict modal state
  const [conflictModalOpen, setConflictModalOpen] = useState(false);
  const [pendingItem, setPendingItem] = useState<MenuItem | null>(null);
  const [conflictMessage, setConflictMessage] = useState('');

  useEffect(() => {
    if (id) {
      const restIdNum = Number(id);
      if (!Number.isNaN(restIdNum)) {
        setRestaurantContext(restIdNum);
      }
    }
  }, [id, setRestaurantContext]);

  useEffect(() => {
    if (syncedCategory) setSelectedCategory(syncedCategory);
    if (syncedTab === 'menu' || syncedTab === 'reviews' || syncedTab === 'info') {
      setActiveTab(syncedTab);
    }
  }, [syncedCategory, syncedTab]);

  useEffect(() => {
    if (id) {
      loadData(id);
    }
  }, [id, selectedCategory]);

  const loadData = async (restId: string) => {
    try {
      setLoading(true);
      const [restData, itemsData] = await Promise.all([
        restaurantService.getRestaurantById(restId),
        restaurantService.getMenuItems(restId, selectedCategory),
      ]);
      setRestaurant(restData);
      setMenuItems(itemsData);
    } catch (err) {
      console.error('Failed to load restaurant details', err);
    } finally {
      setLoading(false);
    }
  };

  const categories = ['All', 'Starters', 'Main Course', 'Biryani', 'Combos', 'Desserts', 'Beverages', 'Snacks'];

  const getItemQuantityInCart = (menuItemId: number): { quantity: number; cartItemId?: number } => {
    if (!cart || !cart.items) return { quantity: 0 };
    const found = cart.items.find((i) => i.menuItemId === menuItemId);
    return found ? { quantity: found.quantity, cartItemId: found.id } : { quantity: 0 };
  };

  const handleAddItem = async (item: MenuItem) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    const res = await addToCart(item.id, 1, false);
    if (!res.success && res.conflict) {
      setPendingItem(item);
      setConflictMessage(res.message || 'Cart contains items from another restaurant.');
      setConflictModalOpen(true);
    }
  };

  const handleConfirmReplace = async () => {
    if (pendingItem) {
      await addToCart(pendingItem.id, 1, true);
      setConflictModalOpen(false);
      setPendingItem(null);
    }
  };

  if (loading && !restaurant) {
    return (
      <div className="py-20 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#F46A0B] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="text-center py-20 space-y-4">
        <h2 className="text-xl font-bold text-[#202020]">Restaurant not found</h2>
        <Link to="/" className="text-[#F46A0B] font-bold hover:underline">
          Return to Home
        </Link>
      </div>
    );
  }

  // Group items by category if "All" is selected
  const groupedItems: Record<string, MenuItem[]> = {};
  if (selectedCategory === 'All') {
    menuItems.forEach((item) => {
      if (!groupedItems[item.category]) groupedItems[item.category] = [];
      groupedItems[item.category].push(item);
    });
  }

  return (
    <div className="space-y-8">
      
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-[#777777]">
        <Link to="/" className="hover:text-[#F46A0B] transition-colors">Home</Link>
        <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
        <Link to="/#restaurants" className="hover:text-[#F46A0B] transition-colors">Restaurants</Link>
        <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
        <span className="font-semibold text-[#202020]">{restaurant.name}</span>
      </nav>

      {/* Restaurant Header Banner Card */}
      <div className="relative rounded-3xl overflow-hidden bg-[#2D1B0E] text-white shadow-card min-h-[220px] sm:min-h-[260px] flex items-end">
        <FoodImage
          src={restaurant.imageUrl}
          alt={restaurant.name}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent"></div>

        <div className="relative z-10 p-6 sm:p-8 space-y-2 max-w-3xl">
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            {restaurant.name}
          </h1>
          <p className="text-xs sm:text-sm text-gray-200 font-medium">
            {restaurant.cuisineType}
          </p>

          <div className="flex flex-wrap items-center gap-3 sm:gap-6 pt-2 text-xs sm:text-sm">
            {/* Rating */}
            <div className="flex items-center gap-1 font-bold text-[#FFB800] bg-black/40 backdrop-blur-sm px-2.5 py-1 rounded-lg">
              <Star className="w-4 h-4 fill-[#FFB800]" />
              <span>{restaurant.rating.toFixed(1)}</span>
              <span className="text-gray-300 font-normal">
                ({(restaurant.reviewCount / 1000).toFixed(1)}K reviews)
              </span>
            </div>

            {/* Delivery Time */}
            <div className="flex items-center gap-1.5 text-gray-200">
              <Clock className="w-4 h-4 text-gray-300" />
              <span>{restaurant.deliveryTime}</span>
            </div>

            <span className="text-gray-400">•</span>

            {/* Delivery Fee */}
            <div className="flex items-center gap-1.5 text-gray-200">
              <Bike className="w-4 h-4 text-gray-300" />
              <span>₹{restaurant.deliveryFee} delivery</span>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs (Menu, Reviews, Info) */}
      <div className="border-b border-[#EEEEEE] flex items-center gap-8 text-sm font-bold">
        <button
          onClick={() => {
            setActiveTab('menu');
            setMenuSelection(selectedCategory, 'menu');
          }}
          className={`pb-3 relative transition-colors ${
            activeTab === 'menu' ? 'text-[#F46A0B]' : 'text-[#777777] hover:text-[#202020]'
          }`}
        >
          Menu
          {activeTab === 'menu' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#F46A0B] rounded-full"></span>
          )}
        </button>
        <button
          onClick={() => {
            setActiveTab('reviews');
            setMenuSelection(selectedCategory, 'reviews');
          }}
          className={`pb-3 relative transition-colors ${
            activeTab === 'reviews' ? 'text-[#F46A0B]' : 'text-[#777777] hover:text-[#202020]'
          }`}
        >
          Reviews
          {activeTab === 'reviews' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#F46A0B] rounded-full"></span>
          )}
        </button>
        <button
          onClick={() => {
            setActiveTab('info');
            setMenuSelection(selectedCategory, 'info');
          }}
          className={`pb-3 relative transition-colors ${
            activeTab === 'info' ? 'text-[#F46A0B]' : 'text-[#777777] hover:text-[#202020]'
          }`}
        >
          Info
          {activeTab === 'info' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#F46A0B] rounded-full"></span>
          )}
        </button>
      </div>

      {/* TAB CONTENT */}
      {activeTab === 'menu' && (
        <div className="space-y-8">
          {/* Sub-category Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
            {categories.map((cat) => {
              const isActive = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => {
                    setSelectedCategory(cat);
                    setMenuSelection(cat, activeTab);
                  }}
                  className={`px-5 py-2 rounded-full text-xs font-bold transition-all flex-shrink-0 ${
                    isActive
                      ? 'bg-[#F46A0B] text-white shadow-sm'
                      : 'bg-white text-[#444444] border border-[#EEEEEE] hover:border-[#F46A0B]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Menu Items List */}
          {menuItems.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-[#EEEEEE]">
              <p className="text-sm font-semibold text-[#777777]">No items found in this category</p>
            </div>
          ) : selectedCategory === 'All' ? (
            <div className="space-y-8">
              {Object.entries(groupedItems).map(([categoryName, items]) => (
                <div key={categoryName} className="space-y-3">
                  <h3 className="text-lg font-extrabold text-[#202020]">
                    {categoryName}
                  </h3>
                  <div className="space-y-3">
                    {items.map((item) => {
                      const { quantity, cartItemId } = getItemQuantityInCart(item.id);
                      return (
                        <FoodItemCard
                          key={item.id}
                          item={item}
                          quantity={quantity}
                          onAdd={() => handleAddItem(item)}
                          onIncrement={() => cartItemId && updateQuantity(cartItemId, quantity + 1)}
                          onDecrement={() => cartItemId && updateQuantity(cartItemId, quantity - 1)}
                          onRemove={() => cartItemId && removeItem(cartItemId)}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <h3 className="text-lg font-extrabold text-[#202020]">
                {selectedCategory}
              </h3>
              <div className="space-y-3">
                {menuItems.map((item) => {
                  const { quantity, cartItemId } = getItemQuantityInCart(item.id);
                  return (
                    <FoodItemCard
                      key={item.id}
                      item={item}
                      quantity={quantity}
                      onAdd={() => handleAddItem(item)}
                      onIncrement={() => cartItemId && updateQuantity(cartItemId, quantity + 1)}
                      onDecrement={() => cartItemId && updateQuantity(cartItemId, quantity - 1)}
                      onRemove={() => cartItemId && removeItem(cartItemId)}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Reviews Tab */}
      {activeTab === 'reviews' && (
        <div className="bg-white rounded-2xl border border-[#EEEEEE] p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#FFF9E6] text-[#E58A00] flex items-center justify-center font-bold text-xl">
              ★ {restaurant.rating.toFixed(1)}
            </div>
            <div>
              <h4 className="font-bold text-base text-[#202020]">Customer Ratings</h4>
              <p className="text-xs text-[#777777]">Based on {restaurant.reviewCount} verified reviews</p>
            </div>
          </div>
          <div className="border-t border-[#EEEEEE] pt-4 space-y-3 text-sm text-[#444444]">
            <div className="p-3 bg-gray-50 rounded-xl">
              <p className="font-semibold text-xs text-[#202020]">Aman Verma — ★ 5.0</p>
              <p className="text-xs text-[#777777] mt-1">Outstanding Paneer Tikka! Smoked to perfection with rich aromatic flavors.</p>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl">
              <p className="font-semibold text-xs text-[#202020]">Pooja Mishra — ★ 4.5</p>
              <p className="text-xs text-[#777777] mt-1">Super fast delivery and packaging was intact. The gravies were delicious.</p>
            </div>
          </div>
        </div>
      )}

      {/* Info Tab */}
      {activeTab === 'info' && (
        <div className="bg-white rounded-2xl border border-[#EEEEEE] p-6 space-y-4 text-sm">
          <h4 className="font-bold text-base text-[#202020]">About {restaurant.name}</h4>
          <p className="text-xs text-[#777777] leading-relaxed">{restaurant.description}</p>
          <div className="border-t border-[#EEEEEE] pt-4 space-y-2 text-xs text-[#444444]">
            <p><strong>Cuisine:</strong> {restaurant.cuisineType}</p>
            <p><strong>Average Preparation Time:</strong> {restaurant.deliveryTime}</p>
            <p><strong>Standard Delivery Fee:</strong> ₹{restaurant.deliveryFee}</p>
            <p><strong>Status:</strong> {restaurant.isOpen ? 'Open Now (Accepting Orders)' : 'Closed'}</p>
          </div>
        </div>
      )}

      {/* Floating Bottom Cart Bar if items exist in cart */}
      {cart && cart.totalItems > 0 && (
        <div className="fixed bottom-6 left-4 right-4 max-w-xl mx-auto z-30">
          <div className="bg-[#202020] text-white rounded-2xl p-4 shadow-2xl flex items-center justify-between border border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F46A0B] flex items-center justify-center font-bold text-white">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-gray-300 font-medium">
                  {cart.totalItems} {cart.totalItems === 1 ? 'item' : 'items'} • ₹{cart.grandTotal}
                </p>
                <p className="text-xs font-bold text-white line-clamp-1">
                  From {cart.restaurantName}
                </p>
              </div>
            </div>

            <button
              onClick={() => navigate('/cart')}
              className="px-5 py-2 bg-[#F46A0B] hover:bg-[#D94D00] text-white text-xs font-bold rounded-xl transition-colors shadow-md"
            >
              View Cart →
            </button>
          </div>
        </div>
      )}

      {/* Restaurant Conflict Modal */}
      {conflictModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#EEEEEE]">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>

            <div className="text-center space-y-2">
              <h3 className="font-extrabold text-lg text-[#202020]">
                Replace Cart Items?
              </h3>
              <p className="text-xs text-[#777777] leading-relaxed">
                {conflictMessage || 'Your cart contains items from another restaurant. Do you want to clear your cart and start fresh?'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => setConflictModalOpen(false)}
                className="w-full py-2.5 border border-[#DDDDDD] text-[#444444] font-bold text-xs rounded-xl hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmReplace}
                className="w-full py-2.5 bg-[#F46A0B] hover:bg-[#D94D00] text-white font-bold text-xs rounded-xl transition-colors shadow-md"
              >
                Clear & Add
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
