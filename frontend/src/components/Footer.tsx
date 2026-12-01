import React from 'react';
import { ChefHat, Heart } from 'lucide-react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-white border-t border-[#EEEEEE] mt-20 pt-12 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
          
          {/* Brand */}
          <div className="col-span-1 md:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#F46A0B] to-[#D94D00] flex items-center justify-center text-white">
                <ChefHat className="w-6 h-6" />
              </div>
              <span className="font-extrabold text-xl text-[#202020]">
                ChatakeDar <span className="text-[#F46A0B]">Khazana</span>
              </span>
            </div>
            <p className="text-[#777777] text-sm max-w-sm leading-relaxed">
              Serving the authentic flavours of India with love. From hot tandoori kebabs to slow-dum biryanis and street delights, relish the best Indian food delivered right to your doorstep.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="font-bold text-sm text-[#202020] uppercase tracking-wider mb-4">Quick Links</h4>
            <ul className="space-y-2.5 text-sm text-[#777777]">
              <li><Link to="/" className="hover:text-[#F46A0B] transition-colors">Home</Link></li>
              <li><Link to="/#restaurants" className="hover:text-[#F46A0B] transition-colors">Popular Restaurants</Link></li>
              <li><Link to="/my-orders" className="hover:text-[#F46A0B] transition-colors">Track Orders</Link></li>
              <li><Link to="/profile" className="hover:text-[#F46A0B] transition-colors">My Profile</Link></li>
            </ul>
          </div>

          {/* Cuisines */}
          <div>
            <h4 className="font-bold text-sm text-[#202020] uppercase tracking-wider mb-4">Cuisines</h4>
            <ul className="space-y-2.5 text-sm text-[#777777]">
              <li>North Indian Thalis</li>
              <li>Authentic South Indian</li>
              <li>Tangy Street Food</li>
              <li>Royal Mughlai & Biryani</li>
              <li>Desi Ghee Sweets</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[#EEEEEE] pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-[#777777] gap-3">
          <p>© {new Date().getFullYear()} ChatakeDar Khazana. All rights reserved.</p>
          <p className="flex items-center gap-1">
            Crafted with <Heart className="w-3.5 h-3.5 text-[#F46A0B] fill-[#F46A0B]" /> for food lovers
          </p>
        </div>
      </div>
    </footer>
  );
};
