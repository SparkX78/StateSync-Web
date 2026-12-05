import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { StateSyncProvider } from './statesync/StateSyncProvider';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ProtectedRoute } from './components/ProtectedRoute';
import { RecoveryModal } from './components/RecoveryModal';
import { SyncNotificationBanner } from './components/SyncNotificationBanner';

import { Home } from './pages/Home';
import { RestaurantDetails } from './pages/RestaurantDetails';
import { Cart } from './pages/Cart';
import { Checkout } from './pages/Checkout';
import { OrderConfirmation } from './pages/OrderConfirmation';
import { MyOrders } from './pages/MyOrders';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Profile } from './pages/Profile';
import { StateHistory } from './pages/StateHistory';
import { SyncStatusPage } from './pages/SyncStatusPage';
import { SyncConflictsPage } from './pages/SyncConflictsPage';
import { RecoveryCenter } from './pages/RecoveryCenter';

export const App: React.FC = () => {
  return (
    <Router>
      <AuthProvider>
        <CartProvider>
          <StateSyncProvider>
            <div className="min-h-screen flex flex-col bg-[#FFFDFC]">
              <Navbar />
              <SyncNotificationBanner />
              <RecoveryModal />
              <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
                <Routes>
                  {/* 1. Home */}
                  <Route path="/" element={<Home />} />

                  {/* 2. Restaurant Details and Menu */}
                  <Route path="/restaurants/:id" element={<RestaurantDetails />} />

                  {/* 3. Cart Page */}
                  <Route path="/cart" element={<Cart />} />

                  {/* 4. Checkout Page (Protected) */}
                  <Route
                    path="/checkout"
                    element={
                      <ProtectedRoute>
                        <Checkout />
                      </ProtectedRoute>
                    }
                  />

                  {/* 5. Order Confirmation (Protected) */}
                  <Route
                    path="/orders/:id"
                    element={
                      <ProtectedRoute>
                        <OrderConfirmation />
                      </ProtectedRoute>
                    }
                  />

                  {/* 6. My Orders (Protected) */}
                  <Route
                    path="/my-orders"
                    element={
                      <ProtectedRoute>
                        <MyOrders />
                      </ProtectedRoute>
                    }
                  />

                  {/* 7. Login Page */}
                  <Route path="/login" element={<Login />} />

                  {/* 8. Register Page */}
                  <Route path="/register" element={<Register />} />

                  {/* 9. Profile Page (Protected) */}
                  <Route
                    path="/profile"
                    element={
                      <ProtectedRoute>
                        <Profile />
                      </ProtectedRoute>
                    }
                  />

                  {/* Day 2: StateSync X History Page (Protected) */}
                  <Route
                    path="/recovery-center"
                    element={<ProtectedRoute><RecoveryCenter /></ProtectedRoute>}
                  />
                  <Route
                    path="/workspace-history"
                    element={<ProtectedRoute><StateHistory /></ProtectedRoute>}
                  />
                  <Route
                    path="/state-history"
                    element={
                      <ProtectedRoute>
                        <StateHistory />
                      </ProtectedRoute>
                    }
                  />

                  {/* Day 3: StateSync X Offline & Sync Status Page (Protected) */}
                  <Route
                    path="/sync-status"
                    element={
                      <ProtectedRoute>
                        <SyncStatusPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Day 4: Cross-Device Conflict Resolution Page (Protected) */}
                  <Route
                    path="/sync-conflicts"
                    element={
                      <ProtectedRoute>
                        <SyncConflictsPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Fallback */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </main>
              <Footer />
            </div>
          </StateSyncProvider>
        </CartProvider>
      </AuthProvider>
    </Router>
  );
};

export default App;
