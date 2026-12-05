import React from 'react';
import { Plus, Minus, Trash2 } from 'lucide-react';
import { MenuItem } from '../types';
import { FoodImage } from './FoodImage';

interface FoodItemCardProps {
  item: MenuItem;
  quantity: number;
  onAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
  onRemove: () => void;
}

export const FoodItemCard: React.FC<FoodItemCardProps> = ({
  item,
  quantity,
  onAdd,
  onIncrement,
  onDecrement,
  onRemove,
}) => {
  return (
    <div className="flex items-center justify-between p-4 bg-white rounded-2xl border border-[#EEEEEE] shadow-sm hover:shadow-md transition-shadow">
      
      {/* Left Thumbnail + Info */}
      <div className="flex items-center gap-4 flex-1 pr-3">
        {/* Food Thumbnail */}
        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0 border border-[#F3F3F3]">
          <FoodImage
            src={item.imageUrl}
            alt={item.name}
            className="w-full h-full object-cover object-center"
            loading="lazy"
          />
        </div>

        {/* Text Details */}
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span
              className={`w-3.5 h-3.5 border flex items-center justify-center rounded-sm ${
                item.isVeg ? 'border-green-600' : 'border-red-600'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  item.isVeg ? 'bg-green-600' : 'bg-red-600'
                }`}
              />
            </span>
            <h4 className="font-bold text-base text-[#202020]">{item.name}</h4>
          </div>
          <p className="text-xs text-[#777777] mt-1 line-clamp-2 max-w-lg">
            {item.description}
          </p>
          <div className="font-bold text-sm text-[#202020] mt-2">
            ₹{item.price}
          </div>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex-shrink-0">
        {quantity === 0 ? (
          <button
            onClick={onAdd}
            className="px-6 py-2 border-2 border-[#F46A0B] text-[#F46A0B] hover:bg-[#FFF4ED] font-bold text-sm rounded-xl transition-colors shadow-sm active:scale-95"
          >
            Add +
          </button>
        ) : (
          <div className="flex items-center gap-2">
            {/* Stepper capsule */}
            <div className="flex items-center bg-[#FFF4ED] border border-[#F46A0B]/30 rounded-xl px-2 py-1 gap-3">
              <button
                onClick={onDecrement}
                className="w-6 h-6 flex items-center justify-center text-[#F46A0B] hover:bg-white rounded transition-colors"
                aria-label="Decrease"
              >
                <Minus className="w-3.5 h-3.5 stroke-[3]" />
              </button>
              <span className="font-bold text-sm text-[#202020] min-w-[14px] text-center">
                {quantity}
              </span>
              <button
                onClick={onIncrement}
                className="w-6 h-6 flex items-center justify-center text-[#F46A0B] hover:bg-white rounded transition-colors"
                aria-label="Increase"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
              </button>
            </div>

            {/* Trash button */}
            <button
              onClick={onRemove}
              className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
              aria-label="Remove item"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
