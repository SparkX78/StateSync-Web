import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingBag, Plus, MapPin, Check, AlertCircle, X, WifiOff } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { addressService } from '../services/addressService';
import { orderService } from '../services/orderService';
import { Address, AddressRequest } from '../types';
import { AddressCard } from '../components/AddressCard';
import { FoodImage } from '../components/FoodImage';
import { useStateSync } from '../statesync/useStateSync';
import { CheckoutStep } from '../statesync/stateTypes';

export const Checkout: React.FC = () => {
  const { cart, refreshCart } = useCart();
  const navigate = useNavigate();
  const {
    isOnline,
    pendingCount,
    selectedAddressId: syncedAddressId,
    checkoutStep: syncedStep,
    setCheckoutContext,
    captureCheckpoint,
  } = useStateSync();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(syncedAddressId);
  const [loadingAddresses, setLoadingAddresses] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Add Address Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [addressForm, setAddressForm] = useState<AddressRequest>({
    fullName: '',
    phone: '',
    houseNumber: '',
    street: '',
    area: '',
    city: '',
    state: '',
    pincode: '',
    addressType: 'Home',
    isDefault: false,
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (syncedAddressId !== null) {
      setSelectedAddressId(syncedAddressId);
    }
  }, [syncedAddressId]);

  useEffect(() => {
    loadAddresses();
  }, []);

  const loadAddresses = async () => {
    try {
      setLoadingAddresses(true);
      const data = await addressService.getAddresses();
      setAddresses(data);
      if (data.length > 0) {
        const hasSyncedMatch =
          syncedAddressId !== null && data.some((a) => a.id === syncedAddressId);
        if (hasSyncedMatch) {
          setSelectedAddressId(syncedAddressId);
        } else {
          const defaultAddr = data.find((a) => a.isDefault) || data[0];
          setSelectedAddressId(defaultAddr.id);
          setCheckoutContext({ selectedAddressId: defaultAddr.id });
        }
      }
    } catch (err) {
      console.error('Failed to load addresses', err);
    } finally {
      setLoadingAddresses(false);
    }
  };

  const validateAddressForm = () => {
    const errors: Record<string, string> = {};
    if (!addressForm.fullName.trim()) errors.fullName = 'Full name is required';
    if (!addressForm.phone.trim()) errors.phone = 'Phone number is required';
    if (!addressForm.houseNumber.trim()) errors.houseNumber = 'House / Flat no is required';
    if (!addressForm.street.trim()) errors.street = 'Street is required';
    if (!addressForm.area.trim()) errors.area = 'Area is required';
    if (!addressForm.city.trim()) errors.city = 'City is required';
    if (!addressForm.state.trim()) errors.state = 'State is required';
    if (!/^[1-9][0-9]{5}$/.test(addressForm.pincode.trim())) {
      errors.pincode = 'Valid 6-digit PIN code is required';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreateAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateAddressForm()) return;

    try {
      const created = await addressService.addAddress(addressForm);
      setAddresses((prev) => [...prev, created]);
      setSelectedAddressId(created.id);
      setCheckoutContext({ selectedAddressId: created.id, step: 'PAYMENT' });
      setModalOpen(false);
      setAddressForm({
        fullName: '',
        phone: '',
        houseNumber: '',
        street: '',
        area: '',
        city: '',
        state: '',
        pincode: '',
        addressType: 'Home',
        isDefault: false,
      });
      setFormErrors({});
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to save address');
    }
  };

  const handlePlaceOrder = async () => {
    if (!isOnline) {
      setErrorMsg(
        'You are offline. Your cart and delivery address selection are saved locally, but placing an order requires an active internet connection and server verification.'
      );
      return;
    }

    if (!cart || cart.items.length === 0) {
      navigate('/cart');
      return;
    }

    if (!selectedAddressId) {
      setErrorMsg('Please select or add a delivery address');
      return;
    }

    const selectedAddr = addresses.find((a) => a.id === selectedAddressId);
    if (!selectedAddr) {
      setErrorMsg('Selected address not found');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg('');

      const order = await orderService.createOrder({
        addressId: selectedAddressId,
        deliveryAddress: selectedAddr.formattedAddress,
        paymentMethod: 'Cash on Delivery (COD)',
      });

      // Refresh cart context (cart is now empty on backend)
      await refreshCart();

      // Mark checkout completed & capture checkpoint so session recovery won't re-prompt for this completed order
      setCheckoutContext({ completed: true, step: 'REVIEW', reviewReady: true });
      await captureCheckpoint('ORDER_PLACED', true);

      // Navigate to order confirmation
      navigate(`/orders/${order.id}`);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!cart || cart.items.length === 0) {
    return (
      <div className="py-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-[#202020]">No items in cart to checkout</h2>
        <button
          onClick={() => navigate('/#restaurants')}
          className="px-6 py-2.5 bg-[#F46A0B] text-white font-bold text-xs rounded-xl"
        >
          Browse Restaurants
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      
      {/* Checkout Title */}
      <div className="flex items-center gap-3 border-b border-[#EEEEEE] pb-4">
        <div className="w-10 h-10 rounded-xl bg-[#FFF4ED] text-[#F46A0B] flex items-center justify-center">
          <ShoppingBag className="w-5 h-5" />
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#202020]">
          Checkout
        </h1>
      </div>

      {/* Progress Indicator matching Screen 4 */}
      <div className="max-w-md mx-auto py-2">
        <div className="flex items-center justify-between relative">
          <div className="absolute left-6 right-6 top-1/2 -translate-y-1/2 h-0.5 bg-[#EEEEEE] z-0"></div>

          {/* Step 1: Address */}
          <button
            type="button"
            onClick={() => setCheckoutContext({ step: 'ADDRESS', reviewReady: false })}
            className="flex flex-col items-center relative z-10 space-y-1.5 focus:outline-none"
          >
            <div className="w-8 h-8 rounded-full bg-[#F46A0B] text-white flex items-center justify-center font-bold text-xs shadow-md">
              <Check className="w-4 h-4 stroke-[3]" />
            </div>
            <span className="text-xs font-bold text-[#F46A0B]">Address</span>
          </button>

          {/* Step 2: Payment */}
          <button
            type="button"
            onClick={() => setCheckoutContext({ step: 'PAYMENT', reviewReady: false })}
            className="flex flex-col items-center relative z-10 space-y-1.5 focus:outline-none"
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shadow-md transition-colors ${
                syncedStep === 'PAYMENT' || syncedStep === 'REVIEW'
                  ? 'bg-[#F46A0B] text-white'
                  : 'bg-[#EEEEEE] text-[#777777]'
              }`}
            >
              ₹
            </div>
            <span
              className={`text-xs font-bold ${
                syncedStep === 'PAYMENT' || syncedStep === 'REVIEW'
                  ? 'text-[#F46A0B]'
                  : 'text-[#777777]'
              }`}
            >
              Payment
            </span>
          </button>

          {/* Step 3: Review */}
          <button
            type="button"
            onClick={() => setCheckoutContext({ step: 'REVIEW', reviewReady: true })}
            className="flex flex-col items-center relative z-10 space-y-1.5 focus:outline-none"
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs transition-colors ${
                syncedStep === 'REVIEW'
                  ? 'bg-[#F46A0B] text-white shadow-md'
                  : 'bg-[#EEEEEE] text-[#777777]'
              }`}
            >
              ✓
            </div>
            <span
              className={`text-xs font-semibold ${
                syncedStep === 'REVIEW' ? 'text-[#F46A0B] font-bold' : 'text-[#777777]'
              }`}
            >
              Review
            </span>
          </button>
        </div>
      </div>

      {!isOnline && (
        <div
          data-testid="checkout-offline-warning"
          className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3 text-amber-900 text-xs"
        >
          <WifiOff className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-amber-950">
              Offline Mode — Order Placement Paused
            </p>
            <p className="text-amber-800 leading-relaxed">
              Your cart and selected delivery address are saved locally in IndexedDB. Placing an order cannot be completed offline and requires reconnection + server validation.
            </p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 text-red-700 text-xs">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        
        {/* Left Section: Delivery Address */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-[#EEEEEE] p-6 shadow-sm space-y-5">
            
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[#F46A0B]" />
                <h3 className="font-extrabold text-base text-[#202020]">
                  Delivery Address
                </h3>
              </div>

              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#F46A0B] text-[#F46A0B] hover:bg-[#FFF4ED] font-bold text-xs rounded-xl transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add New Address</span>
              </button>
            </div>

            {/* Address Cards List */}
            {loadingAddresses ? (
              <div className="space-y-3">
                <div className="h-20 bg-gray-100 rounded-2xl animate-pulse"></div>
                <div className="h-20 bg-gray-100 rounded-2xl animate-pulse"></div>
              </div>
            ) : addresses.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-gray-300 rounded-2xl space-y-3">
                <p className="text-xs text-[#777777]">No saved addresses yet.</p>
                <button
                  onClick={() => setModalOpen(true)}
                  className="px-4 py-2 bg-[#F46A0B] text-white font-bold text-xs rounded-xl"
                >
                  + Add Your Address
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {addresses.map((addr) => (
                  <AddressCard
                    key={addr.id}
                    address={addr}
                    selectable
                    selected={selectedAddressId === addr.id}
                    onSelect={() => {
                      setSelectedAddressId(addr.id);
                      setCheckoutContext({
                        selectedAddressId: addr.id,
                        step: 'PAYMENT' as CheckoutStep,
                      });
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Section: Order Summary & Demo Payment */}
        <div className="space-y-6">
          
          {/* Order Summary */}
          <div className="bg-white rounded-3xl border border-[#EEEEEE] p-6 shadow-sm space-y-4">
            <h3 className="font-extrabold text-base text-[#202020]">
              Order Summary
            </h3>

            {/* Restaurant miniature */}
            <div className="flex items-center gap-3 pb-3 border-b border-[#EEEEEE]">
              <div className="w-10 h-10 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0 border border-[#F3F3F3]">
                <FoodImage
                  src={cart.restaurantImageUrl}
                  alt={cart.restaurantName || 'Restaurant'}
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <div className="flex-1">
                <h4 className="font-bold text-sm text-[#202020]">
                  {cart.restaurantName}
                </h4>
                <p className="text-xs text-[#777777]">
                  {cart.totalItems} items
                </p>
              </div>
            </div>

            {/* Cart Items Thumbnail Snapshot */}
            <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1 pb-2 border-b border-[#EEEEEE]">
              {cart.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2.5 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0 border border-[#F3F3F3]">
                      <FoodImage
                        src={item.imageUrl}
                        alt={item.itemName}
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-[#202020] truncate">{item.itemName}</p>
                      <p className="text-[11px] text-[#777777]">Qty: {item.quantity}</p>
                    </div>
                  </div>
                  <span className="font-bold text-[#202020] flex-shrink-0">₹{item.subtotal}</span>
                </div>
              ))}
            </div>

            {/* Item Total, Delivery Fee, Grand Total */}
            <div className="space-y-2.5 text-xs text-[#444444]">
              <div className="flex items-center justify-between">
                <span className="text-[#777777]">Item Total</span>
                <span className="font-semibold text-[#202020]">₹{cart.itemTotal}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#777777]">Delivery Fee</span>
                <span className="font-semibold text-[#202020]">₹{cart.deliveryFee}</span>
              </div>
              <div className="border-t border-[#EEEEEE] pt-3 flex items-center justify-between font-extrabold text-base text-[#202020]">
                <span>Total</span>
                <span className="text-[#F46A0B]">₹{cart.grandTotal}</span>
              </div>
            </div>
          </div>

          {/* Payment Method (Demo) */}
          <div className="bg-white rounded-3xl border border-[#EEEEEE] p-6 shadow-sm space-y-3">
            <h3 className="font-extrabold text-sm text-[#202020]">
              Payment Method (Demo)
            </h3>

            <div className="p-3.5 rounded-2xl border-2 border-[#F46A0B] bg-[#FFFDFC] flex items-center gap-3">
              <div className="w-4 h-4 rounded-full border-2 border-[#F46A0B] flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-[#F46A0B]" />
              </div>
              <div>
                <p className="font-bold text-xs text-[#202020]">
                  Cash on Delivery (COD)
                </p>
                <p className="text-[11px] text-[#777777]">
                  Pay when your order is delivered
                </p>
              </div>
            </div>
          </div>

          {/* Place Order CTA Button */}
          <button
            onClick={handlePlaceOrder}
            disabled={submitting || !isOnline || pendingCount > 0}
            className="w-full py-3.5 bg-[#F46A0B] hover:bg-[#D94D00] disabled:bg-gray-400 text-white font-bold text-sm rounded-2xl shadow-lg hover:shadow-orange-500/25 transition-all flex items-center justify-center gap-2 active:scale-95"
          >
            {submitting ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : !isOnline ? (
              <span>Reconnect to Place Order</span>
            ) : pendingCount > 0 ? (
              <span>Syncing Pending Changes...</span>
            ) : (
              <span>Place Order (₹{cart.grandTotal})</span>
            )}
          </button>
        </div>
      </div>

      {/* Add New Address Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-[#EEEEEE] my-8">
            <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-3">
              <h3 className="font-extrabold text-base text-[#202020]">
                Add New Delivery Address
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAddress} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#444444] block mb-1">Full Name</label>
                  <input
                    type="text"
                    value={addressForm.fullName}
                    onChange={(e) => setAddressForm({ ...addressForm, fullName: e.target.value })}
                    placeholder="Enter full name"
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                  />
                  {formErrors.fullName && <p className="text-red-500 text-[10px] mt-1">{formErrors.fullName}</p>}
                </div>

                <div>
                  <label className="font-bold text-[#444444] block mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={addressForm.phone}
                    onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })}
                    placeholder="Enter 10-digit mobile"
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                  />
                  {formErrors.phone && <p className="text-red-500 text-[10px] mt-1">{formErrors.phone}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-[#444444] block mb-1">House / Flat No.</label>
                  <input
                    type="text"
                    value={addressForm.houseNumber}
                    onChange={(e) => setAddressForm({ ...addressForm, houseNumber: e.target.value })}
                    placeholder="e.g. H.No 45"
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                  />
                  {formErrors.houseNumber && <p className="text-red-500 text-[10px] mt-1">{formErrors.houseNumber}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label className="font-bold text-[#444444] block mb-1">Street / Building</label>
                  <input
                    type="text"
                    value={addressForm.street}
                    onChange={(e) => setAddressForm({ ...addressForm, street: e.target.value })}
                    placeholder="e.g. Green Park, Main Road"
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                  />
                  {formErrors.street && <p className="text-red-500 text-[10px] mt-1">{formErrors.street}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-[#444444] block mb-1">Area / Locality</label>
                  <input
                    type="text"
                    value={addressForm.area}
                    onChange={(e) => setAddressForm({ ...addressForm, area: e.target.value })}
                    placeholder="e.g. Civil Lines"
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                  />
                  {formErrors.area && <p className="text-red-500 text-[10px] mt-1">{formErrors.area}</p>}
                </div>

                <div>
                  <label className="font-bold text-[#444444] block mb-1">City</label>
                  <input
                    type="text"
                    value={addressForm.city}
                    onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                    placeholder="e.g. Lucknow"
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                  />
                  {formErrors.city && <p className="text-red-500 text-[10px] mt-1">{formErrors.city}</p>}
                </div>

                <div>
                  <label className="font-bold text-[#444444] block mb-1">State</label>
                  <input
                    type="text"
                    value={addressForm.state}
                    onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })}
                    placeholder="e.g. Uttar Pradesh"
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                  />
                  {formErrors.state && <p className="text-red-500 text-[10px] mt-1">{formErrors.state}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#444444] block mb-1">PIN Code (6 digits)</label>
                  <input
                    type="text"
                    value={addressForm.pincode}
                    onChange={(e) => setAddressForm({ ...addressForm, pincode: e.target.value })}
                    placeholder="e.g. 226001"
                    maxLength={6}
                    className="w-full p-2.5 border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B]"
                  />
                  {formErrors.pincode && <p className="text-red-500 text-[10px] mt-1">{formErrors.pincode}</p>}
                </div>

                <div>
                  <label className="font-bold text-[#444444] block mb-1">Address Type</label>
                  <div className="flex items-center gap-2 pt-1">
                    {['Home', 'Office', 'Other'].map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setAddressForm({ ...addressForm, addressType: type })}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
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
                  onClick={() => setModalOpen(false)}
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
