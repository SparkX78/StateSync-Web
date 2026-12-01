import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, MapPin, ShoppingBag, LogOut, Edit2, Plus, Trash2, X, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { addressService } from '../services/addressService';
import { Address, AddressRequest } from '../types';
import { AddressCard } from '../components/AddressCard';

export const Profile: React.FC = () => {
  const { user, logout, updateProfile } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'profile' | 'addresses'>('profile');
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Edit Profile Modal
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
  });

  // Add/Edit Address Modal
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<number | null>(null);
  const [addressForm, setAddressForm] = useState<AddressRequest>({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    houseNumber: '',
    street: '',
    area: '',
    city: '',
    state: '',
    pincode: '',
    addressType: 'Home',
    isDefault: false,
  });

  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    loadAddresses();
    if (user) {
      setProfileForm({ fullName: user.fullName, phone: user.phone || '' });
    }
  }, [user]);

  const loadAddresses = async () => {
    try {
      setLoading(true);
      const data = await addressService.getAddresses();
      setAddresses(data);
    } catch (err) {
      console.error('Failed to load addresses', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setErrorMsg('');
      await updateProfile(profileForm.fullName, profileForm.phone);
      setEditProfileOpen(false);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to update profile');
    }
  };

  const openAddAddress = () => {
    setEditingAddressId(null);
    setAddressForm({
      fullName: user?.fullName || '',
      phone: user?.phone || '',
      houseNumber: '',
      street: '',
      area: '',
      city: '',
      state: '',
      pincode: '',
      addressType: 'Home',
      isDefault: addresses.length === 0,
    });
    setAddressModalOpen(true);
  };

  const openEditAddress = (addr: Address) => {
    setEditingAddressId(addr.id);
    setAddressForm({
      fullName: addr.fullName,
      phone: addr.phone,
      houseNumber: addr.houseNumber,
      street: addr.street,
      area: addr.area,
      city: addr.city,
      state: addr.state,
      pincode: addr.pincode,
      addressType: addr.addressType,
      isDefault: addr.isDefault,
    });
    setAddressModalOpen(true);
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingAddressId) {
        await addressService.updateAddress(editingAddressId, addressForm);
      } else {
        await addressService.addAddress(addressForm);
      }
      setAddressModalOpen(false);
      loadAddresses();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to save address');
    }
  };

  const handleDeleteAddress = async (id: number) => {
    if (confirm('Are you sure you want to delete this address?')) {
      try {
        await addressService.deleteAddress(id);
        loadAddresses();
      } catch (err) {
        console.error('Failed to delete address', err);
      }
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      
      {/* Page Title */}
      <h1 className="text-xl sm:text-2xl font-extrabold text-[#202020] border-b border-[#EEEEEE] pb-4">
        Profile
      </h1>

      {/* Profile Dashboard Layout: Sidebar + Main Content */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
        
        {/* Sidebar matching Screen 9 */}
        <div className="bg-white rounded-3xl border border-[#EEEEEE] p-6 shadow-sm space-y-6">
          
          {/* Avatar & Name */}
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 shadow-inner">
              <User className="w-10 h-10" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#202020]">
                {user?.fullName || 'User'}
              </h3>
              <p className="text-xs text-[#777777]">{user?.email}</p>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="space-y-1.5 text-xs font-bold pt-2 border-t border-[#EEEEEE]">
            <button
              onClick={() => setActiveTab('profile')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-colors ${
                activeTab === 'profile'
                  ? 'bg-[#FFF4ED] text-[#F46A0B]'
                  : 'text-[#444444] hover:bg-gray-50'
              }`}
            >
              <User className="w-4 h-4" />
              <span>Profile</span>
            </button>

            <button
              onClick={() => setActiveTab('addresses')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-colors ${
                activeTab === 'addresses'
                  ? 'bg-[#FFF4ED] text-[#F46A0B]'
                  : 'text-[#444444] hover:bg-gray-50'
              }`}
            >
              <MapPin className="w-4 h-4" />
              <span>Addresses</span>
            </button>

            <button
              onClick={() => navigate('/my-orders')}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-[#444444] hover:bg-gray-50 transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>My Orders</span>
            </button>

            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-red-500 hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </nav>
        </div>

        {/* Main Content Area */}
        <div className="md:col-span-3 space-y-6">
          
          {/* Section 1: My Profile */}
          <div className="bg-white rounded-3xl border border-[#EEEEEE] p-6 sm:p-7 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-4">
              <h2 className="font-extrabold text-lg text-[#202020]">
                My Profile
              </h2>
              <button
                onClick={() => setEditProfileOpen(true)}
                className="px-4 py-1.5 border border-[#F46A0B] text-[#F46A0B] hover:bg-[#FFF4ED] font-bold text-xs rounded-xl transition-colors"
              >
                Edit Profile
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs sm:text-sm">
              <div>
                <span className="text-[#777777] block text-xs font-semibold mb-1">Full Name</span>
                <span className="font-bold text-[#202020] text-sm sm:text-base">{user?.fullName}</span>
              </div>
              <div>
                <span className="text-[#777777] block text-xs font-semibold mb-1">Email</span>
                <span className="font-bold text-[#202020] text-sm sm:text-base">{user?.email}</span>
              </div>
              <div>
                <span className="text-[#777777] block text-xs font-semibold mb-1">Phone</span>
                <span className="font-bold text-[#202020] text-sm sm:text-base">{user?.phone || 'Not added'}</span>
              </div>
            </div>
          </div>

          {/* Section 2: Saved Addresses */}
          <div className="bg-white rounded-3xl border border-[#EEEEEE] p-6 sm:p-7 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-4">
              <h2 className="font-extrabold text-lg text-[#202020]">
                Saved Addresses
              </h2>
            </div>

            {loading ? (
              <div className="space-y-3">
                <div className="h-20 bg-gray-100 rounded-2xl animate-pulse"></div>
              </div>
            ) : addresses.length === 0 ? (
              <p className="text-xs text-[#777777]">No saved addresses yet.</p>
            ) : (
              <div className="space-y-3">
                {addresses.map((addr) => (
                  <AddressCard
                    key={addr.id}
                    address={addr}
                    onEdit={() => openEditAddress(addr)}
                    onDelete={() => handleDeleteAddress(addr.id)}
                  />
                ))}
              </div>
            )}

            <button
              onClick={openAddAddress}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 border-2 border-[#F46A0B] text-[#F46A0B] hover:bg-[#FFF4ED] font-bold text-xs rounded-xl transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Address</span>
            </button>
          </div>
        </div>
      </div>

      {/* Edit Profile Modal */}
      {editProfileOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#EEEEEE]">
            <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-3">
              <h3 className="font-extrabold text-base text-[#202020]">Edit Profile</h3>
              <button onClick={() => setEditProfileOpen(false)} className="text-gray-400 hover:text-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-[#444444] block mb-1">Full Name</label>
                <input
                  type="text"
                  value={profileForm.fullName}
                  onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                  className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                  required
                />
              </div>

              <div>
                <label className="font-bold text-[#444444] block mb-1">Phone Number</label>
                <input
                  type="text"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  placeholder="Enter phone number"
                  className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditProfileOpen(false)}
                  className="px-4 py-2 border border-[#DDDDDD] text-[#444444] font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#F46A0B] hover:bg-[#D94D00] text-white font-bold rounded-xl shadow-md"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Address Modal */}
      {addressModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-[#EEEEEE] my-8">
            <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-3">
              <h3 className="font-extrabold text-base text-[#202020]">
                {editingAddressId ? 'Edit Address' : 'Add New Address'}
              </h3>
              <button onClick={() => setAddressModalOpen(false)} className="text-gray-400 hover:text-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAddress} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#444444] block mb-1">Full Name</label>
                  <input
                    type="text"
                    value={addressForm.fullName}
                    onChange={(e) => setAddressForm({ ...addressForm, fullName: e.target.value })}
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                    required
                  />
                </div>
                <div>
                  <label className="font-bold text-[#444444] block mb-1">Phone</label>
                  <input
                    type="text"
                    value={addressForm.phone}
                    onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })}
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-[#444444] block mb-1">House/Flat No</label>
                  <input
                    type="text"
                    value={addressForm.houseNumber}
                    onChange={(e) => setAddressForm({ ...addressForm, houseNumber: e.target.value })}
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-bold text-[#444444] block mb-1">Street / Colony</label>
                  <input
                    type="text"
                    value={addressForm.street}
                    onChange={(e) => setAddressForm({ ...addressForm, street: e.target.value })}
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-[#444444] block mb-1">Area</label>
                  <input
                    type="text"
                    value={addressForm.area}
                    onChange={(e) => setAddressForm({ ...addressForm, area: e.target.value })}
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                    required
                  />
                </div>
                <div>
                  <label className="font-bold text-[#444444] block mb-1">City</label>
                  <input
                    type="text"
                    value={addressForm.city}
                    onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                    required
                  />
                </div>
                <div>
                  <label className="font-bold text-[#444444] block mb-1">State</label>
                  <input
                    type="text"
                    value={addressForm.state}
                    onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })}
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#444444] block mb-1">PIN Code (6 digits)</label>
                  <input
                    type="text"
                    value={addressForm.pincode}
                    maxLength={6}
                    onChange={(e) => setAddressForm({ ...addressForm, pincode: e.target.value })}
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                    required
                  />
                </div>

                <div>
                  <label className="font-bold text-[#444444] block mb-1">Type</label>
                  <div className="flex gap-2 pt-1">
                    {['Home', 'Office', 'Other'].map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setAddressForm({ ...addressForm, addressType: type })}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${
                          addressForm.addressType === type
                            ? 'border-[#F46A0B] bg-[#FFF4ED] text-[#F46A0B]'
                            : 'border-[#EEEEEE] text-[#777777]'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddressModalOpen(false)}
                  className="px-4 py-2 border border-[#DDDDDD] text-[#444444] font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#F46A0B] hover:bg-[#D94D00] text-white font-bold rounded-xl shadow-md"
                >
                  Save Address
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
