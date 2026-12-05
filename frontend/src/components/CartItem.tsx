import React from 'react';
import { Plus, Minus, Trash2 } from 'lucide-react';
import { CartItem as CartItemType } from '../types';
import { FoodImage } from './FoodImage';

interface CartItemProps {
  item: CartItemType;
  onUpdateQuantity: (quantity: number) => void;
  onRemove: () => void;
}

export const CartItem: React.FC<CartItemProps> = ({ item, onUpdateQuantity, onRemove }) => {
  return (
    <div className="flex items-center justify-between py-4 border-b border-[#EEEEEE] last:border-b-0">
      
      {/* Left Thumbnail & Info */}
      <div className="flex items-center gap-3 sm:gap-4 flex-1">
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0 border border-[#F3F3F3]">
          <FoodImage
            src={item.imageUrl}
            alt={item.itemName}
            className="w-full h-full object-cover object-center"
          />
        </div>
        <div>
          <h4 className="font-bold text-sm sm:text-base text-[#202020]">
            {item.itemName}
          </h4>
          <span className="text-xs sm:text-sm font-semibold text-[#777777] mt-0.5 block">
            ₹{item.price}
          </span>
        </div>
      </div>

      {/* Right Stepper & Remove */}
      <div className="flex items-center gap-3">
        {/* Stepper capsule */}
        <div className="flex items-center bg-[#FFF4ED] border border-[#F46A0B]/30 rounded-xl px-2 py-1 gap-2.5">
          <button
            onClick={() => onUpdateQuantity(item.quantity - 1)}
            className="w-5 h-5 flex items-center justify-center text-[#F46A0B] hover:bg-white rounded transition-colors"
            aria-label="Decrease"
          >
            <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>
          <span className="font-bold text-xs sm:text-sm text-[#202020] min-w-[12px] text-center">
            {item.quantity}
          </span>
          <button
            onClick={() => onUpdateQuantity(item.quantity + 1)}
            className="w-5 h-5 flex items-center justify-center text-[#F46A0B] hover:bg-white rounded transition-colors"
            aria-label="Increase"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>
        </div>

        {/* Trash */}
        <button
          onClick={onRemove}
          className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
          aria-label="Remove item"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
