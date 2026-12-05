import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Star, Clock, Bike } from 'lucide-react';
import { Restaurant } from '../types';
import { FoodImage } from './FoodImage';

interface RestaurantCardProps {
  restaurant: Restaurant;
}

export const RestaurantCard: React.FC<RestaurantCardProps> = ({ restaurant }) => {
  const navigate = useNavigate();

  return (
    <div
      onClick={() => navigate(`/restaurants/${restaurant.id}`)}
      className="group bg-white rounded-2xl border border-[#EEEEEE] overflow-hidden shadow-sm hover:shadow-card transition-all duration-300 cursor-pointer flex flex-col h-full transform hover:-translate-y-1"
    >
      {/* Restaurant Image */}
      <div className="relative aspect-[16/10] overflow-hidden bg-gray-100">
        <FoodImage
          src={restaurant.imageUrl}
          alt={restaurant.name}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        {!restaurant.isOpen && (
          <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] flex items-center justify-center">
            <span className="bg-red-500 text-white font-bold text-xs uppercase px-3 py-1 rounded-full">
              Currently Closed
            </span>
          </div>
        )}
      </div>

      {/* Restaurant Info */}
      <div className="p-4 flex flex-col flex-grow justify-between">
        <div>
          <h3 className="font-bold text-base text-[#202020] group-hover:text-[#F46A0B] transition-colors line-clamp-1">
            {restaurant.name}
          </h3>
          <p className="text-xs text-[#777777] mt-1 line-clamp-1">
            {restaurant.cuisineType} {restaurant.priceRange && `• ${restaurant.priceRange}`}
          </p>
        </div>

        {/* Badges / Metrics Row */}
        <div className="flex items-center justify-between pt-3 mt-3 border-t border-[#F5F5F5] text-xs">
          {/* Rating */}
          <div className="flex items-center gap-1 font-bold text-[#E58A00] bg-[#FFF9E6] px-2 py-0.5 rounded-md">
            <Star className="w-3.5 h-3.5 fill-[#FFB800] text-[#FFB800]" />
            <span>{restaurant.rating.toFixed(1)}</span>
          </div>

          {/* Delivery Time */}
          <div className="flex items-center gap-1 text-[#777777]">
            <Clock className="w-3.5 h-3.5 text-gray-400" />
            <span>{restaurant.deliveryTime}</span>
          </div>

          {/* Delivery Fee */}
          <div className="flex items-center gap-0.5 font-medium text-[#444444]">
            <Bike className="w-3.5 h-3.5 text-gray-400 mr-0.5" />
            <span>₹{restaurant.deliveryFee}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
