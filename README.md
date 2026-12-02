# 🍲 ChatakeDar Khazana — Food Ordering Platform (Day 1)

Welcome to **ChatakeDar Khazana**, a modern Indian food ordering web platform built for Day 1 of the hackathon.

ChatakeDar Khazana delivers an authentic, appetizing culinary experience featuring popular Indian restaurants, mouth-watering street food, regional delicacies (North Indian, South Indian, Awadhi, Punjabi, Sweets, and Beverages), live cart calculations, multi-address management, and seamless order checkout.

---

## 📸 9 UI Screens Implemented

All 9 UI screens strictly adhere to the visual reference design:

| # | Screen | Route | Description |
|---|--------|-------|-------------|
| **1** | **Home Page** | `/` | Hero section with appetizing Biryani photography, "Craving Something Chatpata?" banner, 6 category chips (North Indian, South Indian, Street Food, Snacks, Desserts, Beverages), and popular restaurant cards with star ratings, delivery times, and fees. |
| **2** | **Restaurant Details & Menu** | `/restaurants/:id` | Restaurant interior banner, metadata badges, category pills (`All`, `Starters`, `Main Course`, `Biryani`, `Combos`, `Desserts`), menu item cards with veg indicators, pricing in INR, `Add +` button, and quantity stepper controls. Includes conflict detection if ordering from another restaurant. |
| **3** | **Cart Page** | `/cart` | Two-column desktop layout. Left column lists cart items with image thumbnails, price, stepper (`[-] qty [+]`), and delete trash icon. Right column displays dynamic Order Summary with item total, delivery fee, and grand total calculated by the backend. |
| **4** | **Checkout Page** | `/checkout` | 3-step progress indicator (`Address` → `Payment` → `Review`), delivery address selection with radio cards, "+ Add New Address" modal form, Order Summary snapshot, and Demo Cash on Delivery (COD) payment method. |
| **5** | **Order Confirmation** | `/orders/:id` | Confetti celebratory screen with green checkmark, generated Order ID (`#CK...`), estimated delivery time, "Track Order" status modal, and "View My Orders" navigation. |
| **6** | **My Orders** | `/my-orders` | Clean chronological order history cards displaying restaurant thumbnail, order code, restaurant name, item count, formatted date/time, order status badge (`Placed`, `Preparing`, `Out for Delivery`, `Delivered`, `Cancelled`), and "View Details →" button. |
| **7** | **Login Page** | `/login` | Split-screen design. Left: appetizing food photography with "Your favourite food is just a login away!". Right: Welcome Back header, email/password fields with password visibility toggle, demo credentials helper, and login button. |
| **8** | **Register Page** | `/register` | Split-screen design. Left: food photography with "Join ChatakeDar Khazana and explore a world of delicious food!". Right: Full Name, Email, Phone, Password, and Confirm Password fields with comprehensive validation. |
| **9** | **Profile Page** | `/profile` | Profile dashboard with navigation sidebar (Profile, Addresses, My Orders, Logout) and main content with user details, "Edit Profile" modal, and Saved Addresses manager (add, edit, delete, default address badges). |

---

## 🛠️ Strict Technology Stack

### Backend
- **Language**: Java 17+ (JDK 24 compatible)
- **Framework**: Spring Boot 3.3.5
- **Security**: Spring Security + BCrypt password encoder
- **Authentication**: JWT (`io.jsonwebtoken` 0.12.6)
- **Persistence**: Spring Data JPA + Hibernate
- **Database**: PostgreSQL 17 (UTF-8)
- **Validation**: Jakarta Bean Validation (`spring-boot-starter-validation`)
- **Build Tool**: Apache Maven

### Frontend
- **Framework**: React 18
- **Language**: TypeScript
- **Bundler & Dev Server**: Vite 6
- **Styling**: Tailwind CSS 3.4
- **Routing**: React Router DOM v6
- **HTTP Client**: Axios with JWT interceptor
- **Icons**: Lucide React

---

## 🗄️ Database Architecture

The PostgreSQL database (`chatakedar_db`) contains the following normalized relational tables:

1. `users` — `id`, `full_name`, `email` (unique), `password` (BCrypt hash), `phone`, `created_at`
2. `addresses` — `id`, `user_id` (FK), `full_name`, `phone`, `house_number`, `street`, `area`, `city`, `state`, `pincode`, `address_type`, `is_default`
3. `restaurants` — `id`, `name`, `description`, `image_url`, `cuisine_type`, `rating`, `review_count`, `delivery_time`, `delivery_fee`, `price_range`, `is_open`
4. `menu_items` — `id`, `restaurant_id` (FK), `name`, `description`, `price`, `image_url`, `category`, `is_available`, `is_veg`
5. `carts` — `id`, `user_id` (FK unique), `restaurant_id` (FK), `updated_at`
6. `cart_items` — `id`, `cart_id` (FK), `menu_item_id` (FK), `quantity`, `item_price`
7. `orders` — `id`, `order_code` (unique `#CK...`), `user_id` (FK), `restaurant_id` (FK), `address_id` (FK), `delivery_address` (snapshot text), `total_amount`, `delivery_fee`, `status` (`PLACED`, `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`), `payment_method`, `estimated_delivery_time`, `created_at`
8. `order_items` — `id`, `order_id` (FK), `menu_item_id`, `item_name` (snapshot), `image_url`, `quantity`, `price` (snapshot)

---

## 📡 REST API Documentation

### Authentication & User
- `POST /api/auth/register` — Register a new customer
- `POST /api/auth/login` — Authenticate and receive JWT token
- `GET /api/users/me` — Get current logged-in user profile (Protected)
- `PUT /api/users/me` — Update full name and phone number (Protected)

### Restaurants & Menus
- `GET /api/restaurants` — List all restaurants with optional `?search=` and `?cuisine=` filters (Public)
- `GET /api/restaurants/{id}` — Get single restaurant details by ID (Public)
- `GET /api/menu/{restaurantId}` — Get menu items with optional `?category=` filter (Public)

### Cart
- `GET /api/cart` — Get user's cart with backend recalculated totals (Protected)
- `POST /api/cart/items?replaceIfConflict=false` — Add menu item to cart (Protected)
- `PUT /api/cart/items/{id}` — Update item quantity (Protected)
- `DELETE /api/cart/items/{id}` — Remove item from cart (Protected)
- `DELETE /api/cart` — Clear entire cart (Protected)

### Addresses
- `GET /api/addresses` — List saved delivery addresses for authenticated user (Protected)
- `POST /api/addresses` — Add a new address (Protected)
- `PUT /api/addresses/{id}` — Update an existing address (Protected)
- `DELETE /api/addresses/{id}` — Delete an address (Protected)

### Orders
- `POST /api/orders` — Atomically create order from cart, snapshot prices & address, and clear cart (Protected)
- `GET /api/orders` — List user's order history sorted latest first (Protected)
- `GET /api/orders/{id}` — Get order confirmation and tracking details by ID (Protected)

---

## 🚀 Execution & Setup Instructions

### 1. Database Setup
PostgreSQL 17 is configured on port `5433` (or default `5432` in `backend/src/main/resources/application.properties`):
```bash
# Start PostgreSQL server (if not already running)
pg_ctl -D "d:\StateSync Web\pgdata" start
```

### 2. Backend Setup & Run
```bash
# Navigate to backend directory
cd backend

# Compile and start Spring Boot (runs on port 8080)
mvn spring-boot:run
```
Upon the first boot, `DataSeeder` automatically populates the database with:
- 8 Indian Restaurants (Spice Villa, Dosa Corner, Chaat Bazaar, Pind Da Dhaba, Royal Awadh Darbar, Saffron Sweets & Mithai, Chai Shai & Samosa, Dakshin Delights)
- 40+ Authentic Menu Items across all categories
- Demo user (`riya.sharma@email.com` / `password123`)
- 2 Demo saved addresses (Home & Office in Lucknow)
- 3 Prior demo orders (#CK100234, #CK100223, #CK100198)

### 3. Frontend Setup & Run
```bash
# Navigate to frontend directory
cd frontend

# Install dependencies (already installed)
npm install

# Start Vite development server
npm run dev
```
Open **[http://localhost:5173](http://localhost:5173)** in your browser.

---

## 🔑 Demo Account Credentials

For instant evaluation, you can use the seeded demo account:
- **Email**: `riya.sharma@email.com`
- **Password**: `password123`

You can also click **Register** on the website to create any new user account with complete live validation.

---

## ✅ Acceptance Test Results

All 12 acceptance criteria have been verified with 100% pass rate:

1. **User Registration**: Successfully registered `arjun.singh...@email.com` with hashed password.
2. **User Login & JWT**: Successfully authenticated and acquired Bearer token.
3. **Restaurant Fetching**: 8 popular restaurants returned with ratings, cuisine types, and fees.
4. **Menu Fetching**: 8 menu items loaded for Spice Villa with images and prices.
5. **Cart Persistence**: Added items stored directly in PostgreSQL with quantity stepper.
6. **Cart Calculations**: Verified backend total (₹647 item total + ₹40 delivery fee = ₹687 grand total).
7. **Address Management**: Created and saved a new address with ID and formatted string.
8. **Order Placement**: Transactional checkout created Order `#CK289781`.
9. **Cart Clearing**: Confirmed that cart was atomically emptied following checkout.
10. **Order Confirmation**: Verified single order lookup with status and address snapshot.
11. **Order History**: Verified user's order history sorted with latest orders first.
12. **Profile & Update**: Profile fetched and updated name and phone number successfully.

---

## 📌 Day 1 — Food Ordering Foundation

Day 1 establishes the complete **ChatakeDar Khazana** food ordering platform, including 9 React UI screens, JWT authentication (extended with email-only registration and SMTP OTP verification), restaurant discovery, menu browsing, cart management, checkout with demo COD, order placement, order history, and profile management, powered by a Spring Boot REST API and PostgreSQL database.

---

## Day 2 — StateSync X: State Capture and Snapshot Engine

### Why StateSync X Is Required
In multi-step food ordering workflows (browsing restaurants → filtering menus → adding items to cart → proceeding to checkout → selecting a delivery address), refreshing the browser, navigating away, or closing the session normally resets React UI and workflow context. **StateSync X** captures the authenticated user's live working context into PostgreSQL `JSONB`, tracks versioned snapshots and deltas, and lets users seamlessly resume where they left off without losing progress or duplicating cart/order records.

### State Capture Architecture
- **Frontend (`frontend/src/statesync/`)**:
  - `stateTypes.ts` — Strongly typed working-state schema (`WorkingStatePayload`), sync statuses (`idle`, `saving`, `saved`, `error`, `recovery_available`), and API DTOs.
  - `stateSerializer.ts` — Deterministic state serialization, core-signature computation for meaningful diff detection, and restorable-state checks.
  - `stateCapture.ts` — Per-tab session ID and recovery prompt dismissal helpers.
  - `stateSyncService.ts` — Axios client for `/api/state/*` endpoints.
  - `StateSyncProvider.tsx` & `useStateSync.ts` — Debounced automatic capture (`750ms`), serialized in-flight request queue, stale-version (`409`) resync, logout/account-switch cleanup, and recovery orchestration.
- **UI Components & Routes**:
  - `RecoveryModal.tsx` — Prompts *"Welcome Back! Your previous session is available."* with **Restore My Session** and **Start Fresh** actions plus non-blocking validation warning banners.
  - `StateHistory.tsx` (`/state-history`) — Displays workspace version, latest snapshot timestamp, total snapshots, paginated `Full` / `Delta` timeline, reconstructed JSON inspector, manual checkpoint trigger, and per-version **Restore** actions.
  - `Navbar.tsx` — Live sync status pill (`Saving...`, `Saved vX`, `Sync Failed`, `Recovery Ready`) linked to `/state-history`.
- **Backend (`backend/src/main/java/com/chatakedar/khazana/`)**:
  - `StateSyncController` — JWT-protected `/api/state/*` REST endpoints.
  - `StateSyncService` — Transactional snapshot & checkpoint management, optimistic version enforcement, state reconstruction, and business-entity recovery validation.
  - `StateDiffEngine` — Recursive JSON diff (`ADD`, `MODIFY`, `REMOVE`), delta reconstruction (`applyDiff`), and recursive stripping of sensitive keys (`password`, `token`, `jwt`, `secret`, `cardNumber`, `cvv`, `pin`, `otp`, etc.).

### State Model and JSON Structure
```json
{
  "schemaVersion": 1,
  "navigation": {
    "currentRoute": "/checkout",
    "previousRoute": "/cart",
    "currentPage": "CHECKOUT",
    "selectedRestaurantId": 1,
    "activeCategory": "Main Course",
    "activeTab": "menu"
  },
  "ordering": {
    "selectedRestaurantId": 1,
    "cartId": 3,
    "cartItemIds": [10, 11],
    "foodItemIds": [3, 4],
    "itemQuantities": { "3": 1, "4": 2 },
    "currentStage": "CHECKOUT"
  },
  "checkout": {
    "step": "PAYMENT",
    "selectedAddressId": 5,
    "paymentMethod": "CASH_ON_DELIVERY",
    "reviewReady": false,
    "completed": false
  },
  "ui": {
    "searchQuery": "Paneer",
    "selectedCategoryFilter": "North Indian",
    "activeTab": "menu",
    "scrollPosition": 180,
    "expandedPanels": []
  },
  "metadata": {
    "stateId": "st_...",
    "deviceSessionId": "sess_...",
    "captureReason": "SELECT_ADDRESS",
    "capturedAt": "2026-12-02T13:11:46.000Z"
  }
}
```
*Existing `carts` and `addresses` tables remain the single source of truth for business data; StateSync X never stores passwords, JWTs, or payment credentials.*

### New Database Tables (PostgreSQL JSONB)
1. **`workspace_states`**: `id`, `user_id` (FK → `users`), `workspace_key`, `current_version`, `latest_snapshot_id`, `opt_lock_version` (`@Version`), `created_at`, `updated_at` — unique `(user_id, workspace_key)`.
2. **`state_snapshots`**: `id`, `workspace_id` (FK), `version`, `state_data` (`jsonb`), `snapshot_type` (`FULL` | `DELTA`), `capture_reason`, `created_at` — unique `(workspace_id, version)`.
3. **`state_changes`**: `id`, `workspace_id` (FK), `from_version`, `to_version`, `change_data` (`jsonb`), `change_type` (`DELTA` | `CHECKPOINT_DELTA`), `created_at` — unique `(workspace_id, from_version, to_version)`.
4. **`recovery_history`**: `id`, `workspace_id` (FK), `snapshot_id` (FK → `state_snapshots`), `recovered_version`, `recovery_status` (`SUCCESS` | `PARTIAL_SUCCESS` | `FAILED`), `recovery_reason`, `warnings` (`jsonb`), `created_at`.

### Full Snapshots, Delta Changes, and Version Management
- **Monotonic Versioning**: Every meaningful state transition increments `workspace_states.current_version` inside a `@Transactional` boundary.
- **Checkpoint Strategy**: Version `1` is always stored as a `FULL` snapshot. Subsequent changes store `DELTA` diffs in `state_changes` and compact delta metadata in `state_snapshots`. Every `statesync.checkpoint.interval` versions (default `5`, e.g., `v1`, `v6`, `v11`, ...), or when `forceCheckpoint=true`, a new `FULL` checkpoint is persisted.
- **Historical Reconstruction**: Any version `V` is reconstructed by loading the latest `FULL` snapshot with `version <= V` and sequentially applying `state_changes` up to `V`.
- **Concurrency & No-Op Filtering**: Requests validate `expectedVersion` (returning `409 Conflict` on stale writes) alongside JPA `@Version` optimistic locking. Unchanged core payloads skip redundant snapshot creation (`changed: false`).

### Day 2 REST API Endpoints (All JWT Protected)
- `POST /api/state/capture` — Validate, sanitize, diff, and persist a new working-state version or checkpoint.
- `GET /api/state/latest` — Retrieve latest version, metadata, and reconstructed working state.
- `GET /api/state/history?page=0&size=20` — Paginated snapshot timeline for the authenticated user's workspace.
- `GET /api/state/{id}` — Reconstruct and inspect a specific historical snapshot (`403` on cross-user access).
- `POST /api/state/recover/{id}` — Reconstruct snapshot, validate referenced restaurant, address, and live cart, record `recovery_history`, and return safe restoration payload without placing orders.

### Automatic Capture Triggers & Restoration Workflow
- **Capture Triggers**: Route changes, restaurant selection, menu category/tab selection, cart additions/quantity updates/removals, checkout entry, delivery address selection, checkout step changes (`ADDRESS` → `PAYMENT` → `REVIEW`), home search/category filters, and manual checkpoints.
- **Restoration Workflow**: On login or page refresh, `StateSyncProvider` checks `GET /api/state/latest` before allowing auto-capture. If a meaningful incomplete session exists, `RecoveryModal` lets the user choose **Restore My Session** (reconciling live cart, validating address/restaurant, restoring UI filters/checkout step/scroll, and navigating back) or **Start Fresh**. Completed orders (`checkout.completed = true`) never trigger abandoned-checkout prompts.

### Verification Status & Known Limitations
- **Implemented & Tested**:
  - Backend build (`mvn clean compile`) and unit tests (`mvn test -f backend/pom.xml`: 5/5 passed — `AuthServiceOtpTest` 2/2, `StateSyncEngineTest` 3/3).
  - Frontend TypeScript & Vite production build (`npm run build` — 0 errors).
  - PostgreSQL schema verification (`workspace_states`, `state_snapshots`, `state_changes`, `recovery_history` with `jsonb` columns and unique/FK constraints).
  - Live API integration suite (`test_day2_e2e.mjs` against running Spring Boot + PostgreSQL): all 10 checks passed (`401` JWT guard, empty initial state, `v1 FULL` → `v2..v5 DELTA` → `v6 FULL`, `409` stale version conflict, `v3` delta reconstruction, `403` cross-user isolation, `SUCCESS` session recovery without order placement, and `PARTIAL_SUCCESS` recovery with warning after deleting the address).
- **Partially Tested / Manual UI Verification Pending**:
  - Interactive browser E2E walkthrough on `http://localhost:5173` reached login and Spice Villa menu browsing before browser control was handed back to the user; full manual click-through of refresh → `RecoveryModal` → `/state-history` in the active browser tab remains available for final visual confirmation.
- **Known Limitations (Day 2 Scope)**:
  - Server-backed persistence only (IndexedDB offline queues, Service Workers, WebSockets, and multi-device sync are reserved for Days 3–5).
  - `scrollPosition` is stored when another meaningful capture occurs rather than firing continuous scroll-only network requests.
