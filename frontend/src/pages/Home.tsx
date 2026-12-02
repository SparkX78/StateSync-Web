import React, { useState, useEffect } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { restaurantService } from '../services/restaurantService';
import { Restaurant } from '../types';
import { RestaurantCard } from '../components/RestaurantCard';
import { useStateSync } from '../statesync/useStateSync';

const CATEGORIES = [
  {
    name: 'North Indian',
    image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'South Indian',
    image: 'https://images.unsplash.com/photo-1610192244261-3f33de3f55e4?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Street Food',
    image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Snacks',
    image: 'https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Desserts',
    image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Beverages',
    image: 'https://images.unsplash.com/photo-1571934811356-5cc506b3a3ab?auto=format&fit=crop&w=300&q=80',
  },
];

export const Home: React.FC = () => {
  const {
    searchQuery: syncedSearch,
    selectedCategoryFilter: syncedCategory,
    setHomeFilterState,
  } = useStateSync();

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedCategory, setSelectedCategory] = useState<string>(syncedCategory || 'All');
  const [searchQuery, setSearchQuery] = useState<string>(syncedSearch || '');

  useEffect(() => {
    setSelectedCategory(syncedCategory || 'All');
    setSearchQuery(syncedSearch || '');
  }, [syncedCategory, syncedSearch]);

  useEffect(() => {
    fetchRestaurants();
  }, [selectedCategory]);

  const fetchRestaurants = async (search?: string) => {
    try {
      setLoading(true);
      const data = await restaurantService.getAllRestaurants(
        search !== undefined ? search : searchQuery,
        selectedCategory
      );
      setRestaurants(data);
    } catch (err) {
      console.error('Failed to fetch restaurants', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setHomeFilterState(searchQuery, selectedCategory);
    fetchRestaurants(searchQuery);
  };

  const handleCategorySelect = (nextCategory: string) => {
    setSelectedCategory(nextCategory);
    setHomeFilterState(searchQuery, nextCategory);
  };

  const scrollToRestaurants = () => {
    const el = document.getElementById('restaurants');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-12 sm:space-y-16">
      
      {/* 1. HERO SECTION */}
      <section className="relative rounded-3xl overflow-hidden bg-[#2D1B0E] text-white shadow-xl min-h-[380px] sm:min-h-[440px] flex items-center">
        {/* Background Food Photography (Right side Biryani) */}
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=1600&q=85"
            alt="Delicious Biryani Pot"
            className="w-full h-full object-cover object-right md:object-center opacity-85"
          />
          {/* Gradient Overlay for high text contrast */}
          <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-transparent"></div>
        </div>

        {/* Hero Content */}
        <div className="relative z-10 max-w-2xl px-6 sm:px-12 py-10 space-y-4">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Craving Something <br />
            <span className="text-[#F46A0B]">Chatpata?</span>
          </h1>
          <p className="text-sm sm:text-base text-gray-200 font-medium max-w-lg leading-relaxed">
            Order your favorite food from the best local restaurants. Fast delivery, fresh flavors, and authentic Indian taste.
          </p>

          <div className="pt-2">
            <button
              onClick={scrollToRestaurants}
              className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#F46A0B] hover:bg-[#D94D00] text-white font-bold text-sm sm:text-base rounded-full shadow-lg hover:shadow-orange-500/30 transition-all transform active:scale-95"
            >
              <span>Order Now</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 2. EXPLORE BY CATEGORY */}
      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#202020]">
            Explore by Category
          </h2>
          {selectedCategory !== 'All' && (
            <button
              onClick={() => handleCategorySelect('All')}
              className="text-xs font-bold text-[#F46A0B] hover:underline"
            >
              Reset Filter
            </button>
          )}
        </div>

        <div className="flex items-center gap-4 sm:gap-6 overflow-x-auto pb-4 pt-1 scrollbar-none no-scrollbar">
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.name;
            return (
              <button
                key={cat.name}
                onClick={() => handleCategorySelect(isSelected ? 'All' : cat.name)}
                className={`flex flex-col items-center flex-shrink-0 group focus:outline-none transition-transform ${
                  isSelected ? 'scale-105' : 'hover:scale-105'
                }`}
              >
                <div
                  className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden p-1 transition-all ${
                    isSelected
                      ? 'ring-4 ring-[#F46A0B] shadow-md shadow-[#F46A0B]/20'
                      : 'border-2 border-[#EEEEEE] group-hover:border-[#F46A0B]'
                  }`}
                >
                  <img
                    src={cat.image}
                    alt={cat.name}
                    className="w-full h-full object-cover rounded-full"
                    loading="lazy"
                  />
                </div>
                <span
                  className={`mt-2.5 text-xs sm:text-sm font-bold transition-colors ${
                    isSelected ? 'text-[#F46A0B]' : 'text-[#444444] group-hover:text-[#F46A0B]'
                  }`}
                >
                  {cat.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. POPULAR RESTAURANTS */}
      <section id="restaurants" className="space-y-6 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#202020]">
              Popular Restaurants
            </h2>
            <p className="text-xs sm:text-sm text-[#777777] mt-0.5">
              {selectedCategory !== 'All' ? `Showing ${selectedCategory} cuisines` : 'Handpicked Indian favorites near you'}
            </p>
          </div>

          {/* Search bar inside restaurant section */}
          <form onSubmit={handleSearchSubmit} className="relative max-w-xs w-full">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search restaurants or cuisines..."
              className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-white border border-[#EEEEEE] rounded-full focus:outline-none focus:border-[#F46A0B] focus:ring-1 focus:ring-[#F46A0B] shadow-sm"
            />
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          </form>
        </div>

        {/* Restaurant Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="bg-white rounded-2xl border border-[#EEEEEE] h-64 animate-pulse p-4 flex flex-col justify-between">
                <div className="bg-gray-200 h-36 rounded-xl"></div>
                <div className="space-y-2">
                  <div className="bg-gray-200 h-4 rounded w-3/4"></div>
                  <div className="bg-gray-200 h-3 rounded w-1/2"></div>
                </div>
              </div>
            ))}
          </div>
        ) : restaurants.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-[#EEEEEE] space-y-3">
            <p className="text-base font-bold text-[#444444]">No restaurants found</p>
            <p className="text-xs text-[#777777]">Try clearing search or picking another category</p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
                setHomeFilterState('', 'All');
                fetchRestaurants('');
              }}
              className="px-4 py-2 bg-[#FFF4ED] text-[#F46A0B] font-bold text-xs rounded-xl hover:bg-[#F46A0B] hover:text-white transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {restaurants.map((restaurant) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
