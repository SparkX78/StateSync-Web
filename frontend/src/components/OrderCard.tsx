import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Order } from '../types';

interface OrderCardProps {
  order: Order;
}

export const OrderCard: React.FC<OrderCardProps> = ({ order }) => {
  const navigate = useNavigate();

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'DELIVERED':
        return 'bg-[#EBF8F0] text-[#249B52] border-[#249B52]/20';
      case 'PREPARING':
        return 'bg-[#EBF8F0] text-[#249B52] border-[#249B52]/20';
      case 'OUT_FOR_DELIVERY':
        return 'bg-[#FFF7ED] text-[#F46A0B] border-[#F46A0B]/20';
      case 'PLACED':
        return 'bg-[#EFF6FF] text-[#2563EB] border-[#2563EB]/20';
      case 'CANCELLED':
        return 'bg-[#FEF2F2] text-[#DC2626] border-[#DC2626]/20';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#EEEEEE] p-4 sm:p-5 shadow-sm hover:shadow-card transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      
      {/* Left: Thumbnail & Details */}
      <div className="flex items-center gap-4">
        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0">
          <img
            src={
              order.restaurantImageUrl ||
              'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=400&q=80'
            }
            alt={order.restaurantName}
            className="w-full h-full object-cover"
          />
        </div>

        <div>
          <span className="font-extrabold text-sm text-[#202020]">
            {order.orderCode}
          </span>
          <h3 className="font-bold text-base text-[#202020] mt-0.5">
            {order.restaurantName}
          </h3>
          <p className="text-xs text-[#777777] mt-1 font-medium">
            ₹{order.grandTotal || order.totalAmount} • {order.totalItems || order.items?.length || 1} items
          </p>
          <p className="text-xs text-[#777777] mt-0.5">
            Placed on {formatDate(order.createdAt)}
          </p>
        </div>
      </div>

      {/* Right: Status Pill & View Details Button */}
      <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-3">
        <span
          className={`px-3 py-1 text-xs font-bold rounded-full border ${getStatusColor(
            order.status
          )}`}
        >
          {order.statusDisplayName || order.status}
        </span>

        <button
          onClick={() => navigate(`/orders/${order.id}`)}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 border border-[#DDDDDD] hover:border-[#F46A0B] text-xs font-bold text-[#444444] hover:text-[#F46A0B] rounded-xl hover:bg-[#FFF4ED] transition-colors"
        >
          <span>View Details</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
