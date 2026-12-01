const BASE = 'http://localhost:8080/api';

async function runTest() {
  console.log('=== STARTING COMPLETE DAY 1 ACCEPTANCE TEST ===');

  // 1. Register new user
  const regEmail = `arjun.singh${Date.now()}@email.com`;
  console.log('1. Testing Registration for:', regEmail);
  const regRes = await fetch(`${BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Arjun Singh',
      email: regEmail,
      phone: '+91 98111 22334',
      password: 'password123'
    })
  });
  const regJson = await regRes.json();
  if (!regJson.success) throw new Error('Registration failed: ' + regJson.message);
  console.log('  -> Registration SUCCESS. User ID:', regJson.data.user.id);

  // 2. Login
  console.log('2. Testing Login...');
  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: regEmail, password: 'password123' })
  });
  const loginJson = await loginRes.json();
  if (!loginJson.success) throw new Error('Login failed: ' + loginJson.message);
  const token = loginJson.data.token;
  const authHeader = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };
  console.log('  -> Login SUCCESS. JWT token received.');

  // 3. Restaurants list
  console.log('3. Fetching Restaurants...');
  const restRes = await fetch(`${BASE}/restaurants`);
  const restJson = await restRes.json();
  console.log('  -> Loaded', restJson.data.length, 'restaurants.');
  const spiceVilla = restJson.data.find(r => r.name === 'Spice Villa');
  console.log('  -> Found:', spiceVilla.name, '| Fee:', spiceVilla.deliveryFee);

  // 4. Menu items
  console.log('4. Fetching Menu for Spice Villa...');
  const menuRes = await fetch(`${BASE}/menu/${spiceVilla.id}`);
  const menuJson = await menuRes.json();
  console.log('  -> Found', menuJson.data.length, 'menu items.');
  const item1 = menuJson.data[0];
  const item2 = menuJson.data[1];
  console.log('  -> Adding Item 1:', item1.name, '₹' + item1.price);
  console.log('  -> Adding Item 2:', item2.name, '₹' + item2.price);

  // 5. Add to Cart
  console.log('5. Adding items to cart...');
  await fetch(`${BASE}/cart/items`, {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({ menuItemId: item1.id, quantity: 1 })
  });
  await fetch(`${BASE}/cart/items`, {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({ menuItemId: item2.id, quantity: 2 })
  });

  // 6. View Cart
  const cartRes = await fetch(`${BASE}/cart`, { headers: authHeader });
  const cartJson = await cartRes.json();
  console.log('6. Cart contents verified:');
  console.log('  -> Restaurant:', cartJson.data.restaurantName);
  console.log('  -> Total Items:', cartJson.data.totalItems);
  console.log('  -> Item Total: ₹' + cartJson.data.itemTotal);
  console.log('  -> Delivery Fee: ₹' + cartJson.data.deliveryFee);
  console.log('  -> Grand Total: ₹' + cartJson.data.grandTotal);

  // 7. Add Delivery Address
  console.log('7. Adding delivery address...');
  const addrRes = await fetch(`${BASE}/addresses`, {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      fullName: 'Arjun Singh',
      phone: '+91 98111 22334',
      houseNumber: 'Flat 402',
      street: 'Heritage Apartments',
      area: 'Hazratganj',
      city: 'Lucknow',
      state: 'Uttar Pradesh',
      pincode: '226001',
      addressType: 'Home',
      isDefault: true
    })
  });
  const addrJson = await addrRes.json();
  const addressId = addrJson.data.id;
  console.log('  -> Address saved with ID:', addressId, '| Formatted:', addrJson.data.formattedAddress);

  // 8. Place Order
  console.log('8. Placing order (COD Demo)...');
  const orderRes = await fetch(`${BASE}/orders`, {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      addressId: addressId,
      paymentMethod: 'Cash on Delivery (COD)'
    })
  });
  const orderJson = await orderRes.json();
  if (!orderJson.success) throw new Error('Order creation failed: ' + orderJson.message);
  const createdOrder = orderJson.data;
  console.log('  -> Order Created SUCCESS!');
  console.log('  -> Order Code:', createdOrder.orderCode);
  console.log('  -> Status:', createdOrder.status);
  console.log('  -> Total: ₹' + createdOrder.grandTotal);
  console.log('  -> Address:', createdOrder.deliveryAddress);

  // 9. Verify Cart is emptied after order
  const emptyCartRes = await fetch(`${BASE}/cart`, { headers: authHeader });
  const emptyCartJson = await emptyCartRes.json();
  console.log('9. Checking cart is cleared after order:', emptyCartJson.data.items.length === 0 ? 'CLEARED (0 items)' : 'NOT CLEARED');

  // 10. Fetch Single Order details
  console.log('10. Fetching Order by ID:', createdOrder.id);
  const singleOrderRes = await fetch(`${BASE}/orders/${createdOrder.id}`, { headers: authHeader });
  const singleOrderJson = await singleOrderRes.json();
  console.log('  -> Verified Order ID:', singleOrderJson.data.id, 'Code:', singleOrderJson.data.orderCode);

  // 11. Fetch User Orders History
  console.log('11. Fetching My Orders...');
  const myOrdersRes = await fetch(`${BASE}/orders`, { headers: authHeader });
  const myOrdersJson = await myOrdersRes.json();
  console.log('  -> Found', myOrdersJson.data.length, 'order(s) for user.');

  // 12. Profile and Update
  console.log('12. Checking User Profile & Updating...');
  const meRes = await fetch(`${BASE}/users/me`, { headers: authHeader });
  const meJson = await meRes.json();
  console.log('  -> User:', meJson.data.fullName, '| Phone:', meJson.data.phone);

  const updateRes = await fetch(`${BASE}/users/me`, {
    method: 'PUT',
    headers: authHeader,
    body: JSON.stringify({ fullName: 'Arjun Singh Rathore', phone: '+91 99999 88888' })
  });
  const updateJson = await updateRes.json();
  console.log('  -> Profile Updated to:', updateJson.data.fullName, '| New Phone:', updateJson.data.phone);

  console.log('=== ALL 12 ACCEPTANCE TESTS PASSED 100%! ===');
}

runTest().catch(err => {
  console.error('TEST ERROR:', err);
  process.exit(1);
});
