import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Search, User, ShoppingCart, Menu, X, ChefHat, History, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useStateSync } from '../statesync/useStateSync';

interface NavbarProps {
  onSearchClick?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onSearchClick }) => {
  const { isAuthenticated, user } = useAuth();
  const { cartCount } = useCart();
  const { syncStatus, currentVersion, lastError } = useStateSync();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#EEEEEE] transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          
          {/* Logo */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#F46A0B] to-[#D94D00] flex items-center justify-center text-white shadow-md shadow-[#F46A0B]/20 group-hover:scale-105 transition-transform">
              <ChefHat className="w-7 h-7" />
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-xl leading-tight tracking-tight text-[#8B1E0F]">
                ChatakeDar
              </span>
              <span className="font-extrabold text-lg leading-tight tracking-tight text-[#F46A0B] -mt-1">
                Khazana
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-8">
            <Link
              to="/"
              className={`text-sm font-semibold transition-colors hover:text-[#F46A0B] ${
                isActive('/') ? 'text-[#F46A0B]' : 'text-[#444444]'
              }`}
            >
              Home
            </Link>
            <Link
              to="/#restaurants"
              onClick={() => {
                const el = document.getElementById('restaurants');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`text-sm font-semibold transition-colors hover:text-[#F46A0B] ${
                location.pathname === '/' && location.hash === '#restaurants'
                  ? 'text-[#F46A0B]'
                  : 'text-[#444444]'
              }`}
            >
              Restaurants
            </Link>
            <Link
              to="/my-orders"
              className={`text-sm font-semibold transition-colors hover:text-[#F46A0B] ${
                isActive('/my-orders') ? 'text-[#F46A0B]' : 'text-[#444444]'
              }`}
            >
              My Orders
            </Link>
          </nav>

          {/* Right Action Icons */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* StateSync X Status Pill */}
            {isAuthenticated && (
              <Link
                to="/state-history"
                title={lastError || 'View StateSync X snapshot history'}
                className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors ${
                  syncStatus === 'error'
                    ? 'bg-red-50 text-red-600 border-red-200'
                    : syncStatus === 'saving'
                    ? 'bg-[#FFF4ED] text-[#F46A0B] border-[#F46A0B]/20'
                    : syncStatus === 'saved'
                    ? 'bg-[#EBF8F0] text-[#249B52] border-[#249B52]/20'
                    : 'bg-gray-50 text-[#444444] border-[#EEEEEE] hover:border-[#F46A0B]'
                }`}
              >
                {syncStatus === 'saving' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : syncStatus === 'error' ? (
                  <AlertCircle className="w-3.5 h-3.5" />
                ) : syncStatus === 'saved' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <History className="w-3.5 h-3.5 text-[#F46A0B]" />
                )}
                <span>
                  {syncStatus === 'saving'
                    ? 'Saving...'
                    : syncStatus === 'error'
                    ? 'Sync Failed'
                    : syncStatus === 'saved'
                    ? `Saved v${currentVersion}`
                    : syncStatus === 'recovery_available'
                    ? 'Recovery Ready'
                    : currentVersion > 0
                    ? `History v${currentVersion}`
                    : 'State History'}
                </span>
              </Link>
            )}

            {/* Search Button */}
            <button
              onClick={() => {
                if (onSearchClick) {
                  onSearchClick();
                } else {
                  navigate('/#restaurants');
                }
              }}
              aria-label="Search"
              className="p-2.5 rounded-full text-[#444444] hover:text-[#F46A0B] hover:bg-[#FFF4ED] transition-colors"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Profile Button */}
            <button
              onClick={() => navigate(isAuthenticated ? '/profile' : '/login')}
              aria-label="Profile"
              className="p-2.5 rounded-full text-[#444444] hover:text-[#F46A0B] hover:bg-[#FFF4ED] transition-colors relative"
            >
              <User className="w-5 h-5" />
              {isAuthenticated && (
                <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-[#249B52] border-2 border-white rounded-full"></span>
              )}
            </button>

            {/* Cart Button */}
            <Link
              to="/cart"
              aria-label="Cart"
              className="p-2.5 rounded-full text-[#444444] hover:text-[#F46A0B] hover:bg-[#FFF4ED] transition-colors relative"
            >
              <ShoppingCart className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#F46A0B] text-white text-[11px] font-bold w-5 h-5 rounded-full flex items-center justify-center shadow-sm">
                  {cartCount}
                </span>
              )}
            </Link>

            {/* Mobile menu trigger */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 text-[#444444] hover:text-[#F46A0B]"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-[#EEEEEE] px-4 pt-2 pb-6 space-y-3">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-base font-semibold text-[#202020] hover:bg-[#FFF4ED] hover:text-[#F46A0B]"
          >
            Home
          </Link>
          <Link
            to="/#restaurants"
            onClick={() => {
              setMobileMenuOpen(false);
              const el = document.getElementById('restaurants');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
            className="block px-3 py-2 rounded-lg text-base font-semibold text-[#202020] hover:bg-[#FFF4ED] hover:text-[#F46A0B]"
          >
            Restaurants
          </Link>
          <Link
            to="/my-orders"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-base font-semibold text-[#202020] hover:bg-[#FFF4ED] hover:text-[#F46A0B]"
          >
            My Orders
          </Link>
          {isAuthenticated && (
            <Link
              to="/state-history"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-base font-semibold text-[#202020] hover:bg-[#FFF4ED] hover:text-[#F46A0B]"
            >
              State History (v{currentVersion})
            </Link>
          )}
          <Link
            to={isAuthenticated ? '/profile' : '/login'}
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-base font-semibold text-[#202020] hover:bg-[#FFF4ED] hover:text-[#F46A0B]"
          >
            {isAuthenticated ? `Profile (${user?.fullName || 'User'})` : 'Login / Register'}
          </Link>
        </div>
      )}
    </header>
  );
};
