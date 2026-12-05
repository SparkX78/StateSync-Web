import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Check, Sparkles, Clock, MapPin, Receipt, ArrowRight, X } from 'lucide-react';
import { orderService } from '../services/orderService';
import { Order } from '../types';
import { useStateSync } from '../statesync/useStateSync';
import { FoodImage } from '../components/FoodImage';

export const OrderConfirmation: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { setCheckoutContext } = useStateSync();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [trackingModalOpen, setTrackingModalOpen] = useState(false);

  useEffect(() => {
    setCheckoutContext({ completed: true });
    if (id) {
      loadOrder(id);
    }
  }, [id, setCheckoutContext]);

  const loadOrder = async (orderId: string) => {
    try {
      setLoading(true);
      const data = await orderService.getOrderById(orderId);
      setOrder(data);
    } catch (err) {
      console.error('Failed to load order', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#F46A0B] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="py-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-[#202020]">Order not found</h2>
        <Link to="/my-orders" className="text-[#F46A0B] font-bold hover:underline">
          View My Orders
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto py-10 sm:py-16 px-4 text-center space-y-8">
      
      {/* Celebratory Checkmark Icon with Confetti particles */}
      <div className="relative inline-block">
        {/* Floating confetti dots */}
        <span className="absolute -top-3 -left-4 w-3 h-3 rounded-full bg-amber-400 animate-bounce"></span>
        <span className="absolute -top-5 right-2 w-2.5 h-2.5 rounded-full bg-[#F46A0B] animate-pulse"></span>
        <span className="absolute top-4 -right-6 w-3 h-3 rounded-full bg-red-400"></span>
        <span className="absolute -bottom-2 -left-3 w-2 h-2 rounded-full bg-green-400"></span>
        <span className="absolute -bottom-3 right-4 w-2.5 h-2.5 rounded-full bg-orange-300"></span>

        {/* Big Green Success Circle */}
        <div className="w-24 h-24 rounded-full bg-[#249B52] text-white flex items-center justify-center mx-auto shadow-xl shadow-[#249B52]/20">
          <Check className="w-12 h-12 stroke-[3]" />
        </div>
      </div>

      {/* Success Headline */}
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#249B52]">
          Order Placed Successfully!
        </h1>
        <p className="text-sm sm:text-base text-[#444444] font-medium">
          Your order has been placed with <strong className="text-[#202020]">{order.restaurantName}</strong>.
        </p>
      </div>

      {/* Info Card matching Screen 5 */}
      <div className="bg-white rounded-3xl border border-[#EEEEEE] p-6 shadow-sm space-y-5 text-left">
        <div className="flex items-center gap-3 pb-4 border-b border-[#EEEEEE]">
          <div className="w-12 h-12 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0 border border-[#F3F3F3]">
            <FoodImage
              src={order.restaurantImageUrl}
              alt={order.restaurantName}
              className="w-full h-full object-cover object-center"
            />
          </div>
          <div className="flex-1">
            <h3 className="font-extrabold text-sm text-[#202020]">{order.restaurantName}</h3>
            <p className="text-xs text-[#777777]">
              {order.items?.length || order.totalItems || 1} dish(es) • Grand Total ₹{order.grandTotal}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-[#EEEEEE] text-center">
          <div className="px-3">
            <span className="text-xs text-[#777777] block font-medium">Order ID</span>
            <span className="text-base sm:text-lg font-extrabold text-[#202020] mt-1 block">
              {order.orderCode}
            </span>
          </div>

          <div className="px-3">
            <span className="text-xs text-[#777777] block font-medium">Estimated Delivery</span>
            <span className="text-base sm:text-lg font-extrabold text-[#202020] mt-1 block">
              {order.estimatedDeliveryTime || '30 – 40 min'}
            </span>
          </div>
        </div>

        {order.items && order.items.length > 0 && (
          <div className="border-t border-[#EEEEEE] pt-4 space-y-2.5">
            {order.items.map((it) => (
              <div key={it.id} className="flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0 border border-[#F3F3F3]">
                    <FoodImage
                      src={it.imageUrl}
                      alt={it.itemName}
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                  <span className="text-[#202020] font-semibold truncate">
                    {it.itemName} × {it.quantity}
                  </span>
                </div>
                <span className="font-bold text-[#202020] flex-shrink-0">
                  ₹{it.subtotal || it.price * it.quantity}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Action Buttons matching Screen 5 */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
        <button
          onClick={() => setTrackingModalOpen(true)}
          className="w-full sm:w-auto px-8 py-3.5 bg-[#F46A0B] hover:bg-[#D94D00] text-white font-bold text-sm rounded-2xl shadow-lg hover:shadow-orange-500/25 transition-all"
        >
          Track Order
        </button>

        <button
          onClick={() => navigate('/my-orders')}
          className="w-full sm:w-auto px-8 py-3.5 bg-white border border-[#DDDDDD] hover:border-[#F46A0B] text-[#444444] hover:text-[#F46A0B] font-bold text-sm rounded-2xl transition-all shadow-sm"
        >
          View My Orders
        </button>
      </div>

      {/* Tracking / Details Modal */}
      {trackingModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 text-left space-y-5 shadow-2xl border border-[#EEEEEE] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-3">
              <div>
                <h3 className="font-extrabold text-base text-[#202020]">
                  Track Order {order.orderCode}
                </h3>
                <p className="text-xs text-[#777777]">
                  From {order.restaurantName}
                </p>
              </div>
              <button
                onClick={() => setTrackingModalOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Status Timeline */}
            <div className="bg-[#FFFDFC] border border-[#EEEEEE] rounded-2xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-[#202020]">Current Status:</span>
                <span className="bg-[#EBF8F0] text-[#249B52] font-bold text-xs px-3 py-1 rounded-full border border-[#249B52]/20">
                  {order.statusDisplayName || order.status}
                </span>
              </div>

              {/* Progress Bar steps */}
              <div className="space-y-3 pt-2">
                {[
                  { label: 'Order Placed', time: 'Received at restaurant', active: true },
                  { label: 'Kitchen Preparing', time: 'Chef preparing fresh meal', active: order.status !== 'CANCELLED' },
                  { label: 'Out for Delivery', time: 'Valet assigned', active: order.status === 'OUT_FOR_DELIVERY' || order.status === 'DELIVERED' },
                  { label: 'Delivered', time: 'Enjoy your food!', active: order.status === 'DELIVERED' },
                ].map((step, idx) => (
                  <div key={idx} className="flex items-start gap-3">
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold mt-0.5 ${
                        step.active ? 'bg-[#249B52] text-white' : 'bg-gray-200 text-gray-500'
                      }`}
                    >
                      ✓
                    </div>
                    <div>
                      <p className={`text-xs font-bold ${step.active ? 'text-[#202020]' : 'text-gray-400'}`}>
                        {step.label}
                      </p>
                      <p className="text-[11px] text-[#777777]">{step.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Items summary */}
            <div className="space-y-2">
              <h4 className="font-bold text-xs text-[#202020] uppercase tracking-wider">Ordered Items</h4>
              <div className="divide-y divide-[#EEEEEE] border border-[#EEEEEE] rounded-2xl p-3">
                {order.items?.map((it) => (
                  <div key={it.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
                        <FoodImage
                          src={it.imageUrl}
                          alt={it.itemName}
                          className="w-full h-full object-cover object-center"
                        />
                      </div>
                      <span className="text-[#202020] font-medium truncate">
                        {it.itemName} × {it.quantity}
                      </span>
                    </div>
                    <span className="font-bold text-[#202020] flex-shrink-0">₹{it.subtotal || it.price * it.quantity}</span>
                  </div>
                ))}
                <div className="pt-2 flex items-center justify-between text-xs font-bold text-[#202020]">
                  <span>Grand Total</span>
                  <span className="text-[#F46A0B]">₹{order.grandTotal}</span>
                </div>
              </div>
            </div>

            {/* Delivery address */}
            <div className="flex items-start gap-2.5 text-xs text-[#777777] bg-gray-50 p-3 rounded-2xl">
              <MapPin className="w-4 h-4 text-[#F46A0B] flex-shrink-0 mt-0.5" />
              <span>{order.deliveryAddress}</span>
            </div>

            <button
              onClick={() => setTrackingModalOpen(false)}
              className="w-full py-2.5 bg-[#F46A0B] text-white font-bold text-xs rounded-xl"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
