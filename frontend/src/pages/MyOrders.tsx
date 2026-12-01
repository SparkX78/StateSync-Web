import React, { useState, useEffect } from 'react';
import { ShoppingBag, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { orderService } from '../services/orderService';
import { Order } from '../types';
import { OrderCard } from '../components/OrderCard';

export const MyOrders: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    try {
      setLoading(true);
      const data = await orderService.getOrders();
      setOrders(data);
    } catch (err) {
      console.error('Failed to load orders', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      
      {/* Header matching Screen 6 */}
      <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFF4ED] text-[#F46A0B] flex items-center justify-center">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#202020]">
            My Orders
          </h1>
        </div>

        <button
          onClick={() => navigate('/#restaurants')}
          className="text-xs font-bold text-[#F46A0B] hover:underline"
        >
          Browse Restaurants
        </button>
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white rounded-2xl border border-[#EEEEEE] p-5 h-28 animate-pulse"></div>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-[#EEEEEE] space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#FFF4ED] text-[#F46A0B] flex items-center justify-center mx-auto">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h3 className="font-bold text-lg text-[#202020]">No Orders Yet</h3>
          <p className="text-xs sm:text-sm text-[#777777] max-w-xs mx-auto">
            You haven't placed any orders yet. Discover delicious Indian food now!
          </p>
          <button
            onClick={() => navigate('/#restaurants')}
            className="px-6 py-2.5 bg-[#F46A0B] hover:bg-[#D94D00] text-white font-bold text-xs rounded-xl shadow-md transition-colors"
          >
            Order Now
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      )}
    </div>
  );
};
