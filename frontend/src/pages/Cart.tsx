import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ShoppingCart, ArrowRight, UtensilsCrossed, Trash2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { CartItem } from '../components/CartItem';

export const Cart: React.FC = () => {
  const { cart, loading, updateQuantity, removeItem, clearCart } = useCart();
  const navigate = useNavigate();

  if (loading && !cart) {
    return (
      <div className="py-20 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#F46A0B] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const isEmpty = !cart || !cart.items || cart.items.length === 0;

  if (isEmpty) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <div className="w-20 h-20 rounded-full bg-[#FFF4ED] text-[#F46A0B] flex items-center justify-center mx-auto">
          <ShoppingCart className="w-10 h-10" />
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#202020]">
          Your Cart is Empty
        </h2>
        <p className="text-xs sm:text-sm text-[#777777] max-w-xs mx-auto">
          Good food is always cooking! Go ahead, explore top local restaurants and order your favorite dishes.
        </p>
        <div className="pt-2">
          <button
            onClick={() => navigate('/#restaurants')}
            className="px-6 py-3 bg-[#F46A0B] hover:bg-[#D94D00] text-white font-bold text-sm rounded-full shadow-md transition-colors"
          >
            Explore Restaurants
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* Page Title */}
      <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFF4ED] text-[#F46A0B] flex items-center justify-center">
            <ShoppingCart className="w-5 h-5" />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#202020]">
            Your Cart
          </h1>
        </div>

        <button
          onClick={clearCart}
          className="text-xs font-bold text-red-500 hover:text-red-700 flex items-center gap-1 hover:underline"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear Cart</span>
        </button>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        
        {/* Left Column: Cart Items Card */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-[#EEEEEE] p-6 shadow-sm space-y-4">
          
          {/* Restaurant Header */}
          <div className="flex items-center justify-between pb-4 border-b border-[#EEEEEE]">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0">
                <img
                  src={
                    cart.restaurantImageUrl ||
                    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=400&q=80'
                  }
                  alt={cart.restaurantName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <h3 className="font-bold text-base text-[#202020]">
                  {cart.restaurantName}
                </h3>
                <p className="text-xs text-[#777777]">
                  {cart.restaurantCuisine}
                </p>
              </div>
            </div>

            {cart.restaurantId && (
              <Link
                to={`/restaurants/${cart.restaurantId}`}
                className="text-xs font-bold text-[#F46A0B] hover:underline"
              >
                + Add More Items
              </Link>
            )}
          </div>

          {/* Cart Item Rows */}
          <div className="divide-y divide-[#EEEEEE]">
            {cart.items.map((item) => (
              <CartItem
                key={item.id}
                item={item}
                onUpdateQuantity={(qty) => updateQuantity(item.id, qty)}
                onRemove={() => removeItem(item.id)}
              />
            ))}
          </div>
        </div>

        {/* Right Column: Order Summary Card */}
        <div className="bg-white rounded-3xl border border-[#EEEEEE] p-6 shadow-sm space-y-5 sticky top-28">
          <h3 className="font-extrabold text-base text-[#202020]">
            Order Summary
          </h3>

          <div className="space-y-3 text-xs sm:text-sm text-[#444444]">
            <div className="flex items-center justify-between">
              <span className="text-[#777777]">Item Total</span>
              <span className="font-semibold text-[#202020]">₹{cart.itemTotal}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[#777777]">Delivery Fee</span>
              <span className="font-semibold text-[#202020]">₹{cart.deliveryFee}</span>
            </div>

            <div className="border-t border-[#EEEEEE] pt-3 flex items-center justify-between font-extrabold text-base sm:text-lg text-[#202020]">
              <span>Total</span>
              <span className="text-[#F46A0B]">₹{cart.grandTotal}</span>
            </div>
          </div>

          <button
            onClick={() => navigate('/checkout')}
            className="w-full py-3.5 bg-[#F46A0B] hover:bg-[#D94D00] text-white font-bold text-sm rounded-2xl shadow-lg hover:shadow-orange-500/25 transition-all flex items-center justify-center gap-2 active:scale-95"
          >
            <span>Proceed to Checkout</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
