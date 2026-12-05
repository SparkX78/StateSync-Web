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

---

## Day 3 — Offline-First Persistence and Browser Recovery

### 1. Why Offline-First Support Is Needed
During multi-step food ordering (browsing restaurants → filtering menus → editing cart quantities → navigating to checkout → selecting a delivery address), network connectivity can drop unexpectedly or the browser may be closed before changes reach the backend. Day 3 extends **StateSync X** with durable browser-side persistence, Service Worker asset caching, an idempotent offline operation queue, automatic reconnection synchronization, and cold-start browser recovery—while ensuring offline actions never create fake placed orders.

### 2. Day 3 Architecture & Project Structure
```text
Browser (React + Vite + Service Worker)
  ├── Application Shell & Static Assets ──► Service Worker (public/sw.js)
  ├── Working State, Snapshots, Queue, Cache ──► IndexedDB (ChatakeDarStateSync)
  └── Connectivity & Sync Manager
        ├── Offline: Optimistic local cart/state + pending_operations queue
        └── Online:  POST /api/sync/push ─► POST /api/sync/ack ─► GET /api/sync/pull
                                              │
                                              ▼
                               Spring Boot REST API + PostgreSQL 17
                               (sync_operations, workspace_states, carts, ...)
```

Added/updated frontend structure:
```text
frontend/
├── public/
│   ├── sw.js
│   ├── offline.html
│   └── favicon.svg
└── src/
    ├── pages/SyncStatusPage.tsx            (/sync-status)
    └── statesync/
        ├── swRegistration.ts
        ├── StateSyncProvider.tsx
        ├── storage/
        │   ├── databaseSchema.ts
        │   ├── indexedDB.ts
        │   └── storageService.ts
        ├── offline/
        │   ├── connectivityService.ts
        │   ├── offlineCache.ts
        │   ├── offlineManager.ts
        │   └── operationQueue.ts
        ├── sync/
        │   ├── syncManager.ts
        │   ├── syncService.ts
        │   └── syncTypes.ts
        └── recovery/
            ├── browserRecovery.ts
            └── recoveryService.ts
```

### 3. IndexedDB Database & Object Stores
IndexedDB database **`ChatakeDarStateSync`** (schema v1 with non-destructive versioned migrations in `databaseSchema.ts`) is the primary persistent browser-side store:
1. **`workspace_states`** (`keyPath: workspaceId`, indexes: `by_userId`, `by_updatedAt`) — Stores `workspaceId` (`chatakedar-web:user_<id>`), `userId`, `currentState`, `localVersion`, `serverVersion`, and `updatedAt`.
2. **`local_snapshots`** (`keyPath: snapshotId`, indexes: `by_workspaceId`, `by_workspace_version`, `by_createdAt`) — Stores `snapshotId`, `workspaceId`, `version`, `stateData`, `createdAt`, `snapshotType`.
3. **`pending_operations`** (`keyPath: operationId`, indexes: `by_workspaceId`, `by_status`, `by_workspace_status`, `by_createdAt`) — Stores `operationId`, `workspaceId`, `operationType`, `operationPayload`, `baseVersion`, `serverBaseVersion`, `createdAt`, `retryCount`, `status`.
4. **`cached_data`** (`keyPath: cacheKey`, indexes: `by_cacheType`, `by_cachedAt`) — Stores previously loaded restaurants, menu items, user-scoped carts (`cart:user_<id>`), addresses (`addresses:user_<id>`), and order history (`orders:user_<id>`).
5. **`sync_metadata`** (`keyPath: workspaceId`, indexes: `by_syncStatus`) — Stores `lastSuccessfulSync`, `lastServerVersion`, `lastLocalVersion`, `syncStatus`.

All writes await `tx.oncomplete` before resolving, sanitize sensitive keys (`password`, `token`, `jwt`, `secret`, `cvv`, `pin`, `otp`, etc.), and handle `QuotaExceededError` by pruning old local snapshots/acknowledged operations before retrying.

### 4. Service Worker Responsibilities
Implemented in `frontend/public/sw.js` and registered in `frontend/src/main.tsx`:
- **Application shell & static assets**: Cache-first for built `/assets/*`, scripts, styles, images, and `/index.html` with controlled background updates; falls back to `/offline.html` when uncached offline.
- **Public catalog (`GET /api/restaurants/**`, `GET /api/menu/**`)**: Network-first with cached fallback.
- **Sensitive/authenticated APIs (`/api/auth`, `/api/users`, `/api/cart`, `/api/orders`, `/api/addresses`, `/api/state`, `/api/sync`) & mutations (`POST/PUT/DELETE/PATCH`)**: Never cached or generically replayed by the Service Worker.
- **Background Sync**: Listens for `sync` (`statesync-pending-ops`) and notifies open client windows, paired with browser `online`/`offline` listeners as a universal fallback.

### 5. Offline State Persistence & Pending Operation Queue
- Meaningful changes (route, selected restaurant, category, tab, cart items & quantities, checkout step, selected delivery address, search/filter state) persist to IndexedDB first and maintain `localVersion` alongside `serverVersion`.
- Offline cart mutations (`ADD_CART_ITEM`, `UPDATE_CART_ITEM`, `REMOVE_CART_ITEM`, `CLEAR_CART`) and workspace updates (`UPDATE_WORKSPACE_STATE`, `UPDATE_CHECKOUT_CONTEXT`) generate unique `operationId` values (`op_<uuid>`) and persist ordered `PENDING` operations in `pending_operations`.
- **Order Safety Rule**: `CREATE_ORDER` / `PLACE_ORDER` / payment execution cannot be queued offline. `Checkout.tsx` disables order submission while offline with an explicit warning banner, and `SyncService` rejects any offline order/payment operation while forcing `checkout.completed = false` during sync.

### 6. Synchronization Architecture & Day 3 REST APIs
Backend persistence adds `sync_operations` (`SyncOperationRecord`) and `last_synced_at` / `last_sync_status` on `workspace_states`, exposed via JWT-protected `SyncController` (`/api/sync/*`):
- `POST /api/sync/push` — Validates JWT & user ownership, enforces idempotency via unique `operation_id`, validates `lastKnownServerVersion` / `baseVersion` (`409` on stale state), executes each operation in an isolated `REQUIRES_NEW` transaction for partial-success support (`207 Multi-Status`), and returns per-operation acknowledgements + live cart.
- `GET /api/sync/pull` — Returns latest server `stateData`, `serverVersion`, `hasChanges`, `liveCart`, and `addresses` for reconciliation.
- `GET /api/sync/status` — Returns `serverVersion`, `lastSuccessfulSync`, operation counts, and recent `sync_operations` history.
- `POST /api/sync/ack` — Transitions `PROCESSED` operations owned by the user to `ACKNOWLEDGED` and updates `last_synced_at`.

### 7. Browser Reopen Recovery & Status Indicators
- **Browser Reopen Recovery (`browserRecovery.ts`)**: On startup/login, `AuthContext` preserves local session identity during offline restarts (logging out only on explicit `401`/`403` or expired JWT while never deleting IndexedDB workspaces). `StateSyncProvider` restores the user-scoped IndexedDB state, cart, and route, and displays **"Your previous session has been recovered."** with last local save time, last successful server sync, pending operation count, and connection status.
- **Global Navbar Indicator (`Navbar.tsx`)**: Displays `ONLINE — SYNCED`, `OFFLINE`, `SAVING LOCALLY`, `SYNC PENDING`, `SYNCHRONIZING`, `SYNC FAILED`, or `RECOVERY AVAILABLE` (never showing "Synced" when pending ops exist, and distinguishing network errors from HTTP server errors).
- **Sync Status Route (`/sync-status`)**: Displays live connectivity, local vs. server versions, last local save, last server sync, pending/failed operations, synchronization history, and manual **Sync Now** / retry controls.

### 8. Verification Status & Known Limitations
- **Implemented and Tested**:
  - Backend unit tests (`mvn test -f backend/pom.xml`): **7/7 passed** (`AuthServiceOtpTest` 2/2, `StateSyncEngineTest` 3/3, `SyncServiceTest` 2/2 covering idempotency, partial success, stale `CONFLICT`, order blocking, and cross-user isolation).
  - Frontend production build (`npm --prefix frontend run build`): TypeScript (`tsc`) + Vite build passed with 0 errors.
  - Live API E2E suite (`test_day3_e2e.mjs` against Spring Boot + PostgreSQL 17): **12/12 checks passed** (`401` JWT guard, Day 1 & Day 2 regression, `/api/sync/push` 5-op batch, duplicate `operationId` prevention, `/api/sync/ack`, `/api/sync/pull`, `checkout.completed=false` enforcement, `207` partial failure + `CREATE_ORDER` block, `409` stale version conflict, cross-user `operationId` rejection, `/api/sync/status`).
  - Real headless Microsoft Edge CDP browser E2E suite (`test_day3_browser.mjs` against Vite + Spring Boot + PostgreSQL): **11/11 checks passed** (Service Worker `/sw.js` activation, IndexedDB `ChatakeDarStateSync` 5 stores, offline cart quantity/remove persistence, offline checkout order-blocking, complete browser close & offline reopen recovery with `"Your previous session has been recovered."` and `/checkout` restoration, automatic reconnection sync, `/sync-status` live view, and User A / User B isolation).
- **Implemented, Partially Exercised**:
  - IndexedDB `QuotaExceededError` pruning fallback and Background Sync `sync` event listener (`sw.js`) are implemented in code; browser quota exhaustion was not artificially triggered in the live browser run, and Background Sync relies on `online` event fallback in headless/non-Chrome environments.
- **Pending Functionality (Reserved for Days 4–5)**:
  - Cross-device live WebSocket synchronization, multi-device presence, interactive conflict resolution UI, Redis/Kafka, and full time-travel Recovery Center remain out of Day 3 scope.
- **Known Limitations (Day 3 Scope)**:
  - Adding/editing/deleting saved delivery addresses requires active connectivity so authoritative PostgreSQL address IDs are assigned.
  - Offline browsing of restaurants and menus relies on pages/catalog items previously cached during an online visit.

---

## Day 4 — Cross-Device Synchronization and Conflict Resolution

### 1. Real-Time WebSocket Integration
Real-time cross-device synchronization is implemented with **Spring WebSocket + STOMP** (`spring-boot-starter-websocket` on the backend and `@stomp/stompjs` on the frontend) without requiring Redis or Kafka:
- **Broker & Endpoints (`WebSocketConfig`, `WebSocketSyncController`)**:
  - `/ws` — Native WebSocket STOMP handshake endpoint (proxied via Vite `/ws` with `ws: true` and bypassed by Service Worker `sw.js`).
  - `/app/state/update` — Client STOMP destination for publishing working-state updates.
  - `/topic/workspace/{workspaceId}` — Workspace broadcast channel for `WORKSPACE_UPDATED` and `CONFLICT_RESOLVED` events.
  - `/user/queue/sync` — User-scoped queue for `CONFLICT_DETECTED`, `CONFLICT_RESOLVED`, and sync error notifications.
- **JWT & Workspace Ownership Security (`WebSocketAuthInterceptor`)**:
  - Authenticates STOMP `CONNECT` frames using `Authorization: Bearer <jwt>` header (JWTs are never placed in URLs or logs).
  - Validates STOMP `SUBSCRIBE` frames on `/topic/workspace/{workspaceId}` against PostgreSQL `workspace_states` (`findByIdWithUser`), rejecting cross-user subscriptions with `AccessDeniedException`.
  - Handles disconnect lifecycle (`WebSocketSessionEventListener`) and automatic STOMP reconnection (`reconnectDelay: 3000`) paired with REST recovery on reconnect.
- **Why No Redis / Kafka**: PostgreSQL 17 remains the persistent source of truth and Spring's in-memory STOMP broker cleanly handles single-instance real-time fan-out without introducing unneeded broker infrastructure.

### 2. Cross-Device Synchronization & Loop Prevention
- **Shared Workspace State (`StateSyncProvider`, `webSocketManager.ts`, `SyncEventPublisher`)**:
  - Synchronizes route, selected restaurant, menu category/tab, cart item IDs & quantities, checkout step & address ID, search query, and UI context.
  - `StateSyncService.captureState`, `SyncService.pushOperations`, and `ConflictResolutionService.resolveConflict` publish real-time envelopes containing updated `stateData` and authoritative `liveCart`.
  - Incoming WebSocket updates validate monotonic versions (`version >= serverVersion`), ignore own-session echoes (`sourceSessionId`), preserve active `/checkout` workflows, update `lastCapturedSignatureRef` before React state updates to avoid rebroadcast loops, and persist accepted state to IndexedDB (`ChatakeDarStateSync`).
- **REST Recovery Fallback**: Background heartbeats (`POST /api/sync/heartbeat` every 20s) and WebSocket reconnect handlers detect missed server versions and pull authoritative snapshots via `GET /api/sync/workspace/{workspaceId}` or `GET /api/sync/pull`.

### 3. Workspace Version Management & Conflict Detection
- **Version-Based Optimistic Validation (`ConflictDetectionService`)**:
  - Evaluates stale writes on `POST /api/state/capture`, STOMP `/app/state/update`, `POST /api/sync/push`, and `CartController` mutations (via optional `X-Workspace-Base-Version`, `X-Device-Session-Id`, `X-Device-Label` headers).
  - Reconstructs `baseState` (at client's base version) and `serverState` (at latest server version) and computes field-level diffs.
  - **Independent Non-Conflicting Changes**: When only non-overlapping navigation/UI fields changed (with no restaurant, cart, or checkout conflicts), `ConflictDetectionService` auto-merges safely and creates a new version without interrupting an active `/checkout`.
  - **Incompatible / Cart Conflicts**: Persists a `workspace_conflicts` (`WorkspaceConflict`) record with `OPEN` status, field-by-field comparison (`baseValue`, `localValue`, `serverValue`), safe `availableStrategies`, returns HTTP `409 Conflict` with conflict details, and pushes `CONFLICT_DETECTED` to `/user/queue/sync`.

### 4. Conflict Resolution Strategies & Interface (`/sync-conflicts`)
- **UI (`SyncConflictsPage.tsx`, `SyncNotificationBanner.tsx`)**: Displays detected conflicts, source device/session label, local vs. server versions and timestamps, field-level diff table, safe strategy buttons, and resolution history.
- **Strategies (`ConflictResolutionService`)**:
  - `KEEP_SERVER` — Converges on the latest authoritative server state and reconciles PostgreSQL cart.
  - `KEEP_LOCAL` — Applies the user's local working state/quantities after validating restaurant, item availability, and address ownership.
  - `MERGE_COMPATIBLE` — Offered only when both states share the same restaurant (or one cart is empty). Merges non-overlapping fields and resolves cart quantities deterministically: preserves single-side edits and uses `Math.max(serverQty, localQty)` when both devices modified the same item.
  - **Order Safety**: Resolution reconciles `carts`/`cart_items` and creates a new `FULL` workspace version while strictly enforcing `checkout.completed = false` (never executing orders or payments).

### 5. Active Device / Session Visibility
- **`ActiveDeviceSession` (`active_device_sessions` table) & `ActiveDeviceSessionService`**:
  - Tracks authenticated sessions per user with sanitized device labels (`Edge on Windows`, etc.), connection status (`CONNECTED`, `ONLINE`, `DISCONNECTED`, `EXPIRED`), last route, last known version, and activity timestamps.
  - Serializes concurrent WebSocket + heartbeat upserts per `sessionId`, prevents cross-account session hijacking (`403`), masks other devices' full session IDs, expires inactive sessions after 120s TTL, and renders `ActiveDevicesPanel` on `/sync-status` and `/sync-conflicts` plus an active device badge in `Navbar.tsx`.

### 6. Day 4 APIs Added or Extended
- `GET /api/sync/devices` — List active/recent sessions for the authenticated user.
- `POST /api/sync/heartbeat` — Record session heartbeat, return active devices, workspace version, and open conflict count.
- `GET /api/sync/conflicts` — List unresolved (or all with `?includeResolved=true`) conflicts for the authenticated user.
- `GET /api/sync/conflicts/{id}` — Inspect a specific owned conflict (`403` on cross-user access).
- `POST /api/sync/conflicts/{id}/resolve` — Resolve a conflict with `KEEP_SERVER`, `KEEP_LOCAL`, or `MERGE_COMPATIBLE`, persist new version, record `CONFLICT_RESOLVED` in `sync_operations`, and broadcast via WebSocket.
- `GET /api/sync/workspace/{workspaceId}` — Fetch authorized workspace state, live cart, addresses, and active devices (`403` on cross-user access).
- Extended `POST /api/state/capture`, `POST /api/sync/push`, and `/api/cart/**` with optional session tracking, conflict creation on stale writes, and real-time WebSocket broadcasts.

### 7. Visual Image Audit & Media Fixes
- Audited all 9 UI pages, all 8 restaurants, 6 Home categories, and all 44 menu items in live headless Edge renders:
  - Fixed 2 broken (`404`) Unsplash image URLs (`Paneer Tikka`, `Tandoori Malai Chaap`, `Chai Shai & Samosa`, `Kulhad Masala Chai`, `Sweet Punjabi Lassi`, `Beverages` category) and replaced mismatched/duplicated Unsplash URLs (including `photo-1599488615731-7e5c2823ff28` which rendered non-food images across sweets/desserts).
  - Mapped every restaurant, Home category, and all 44 food items to verified dish-accurate static images under `/images/food/` (served from Spring Boot `static/images/food/` and `frontend/public/images/food/` for offline Service Worker compatibility).
  - Added reusable `<FoodImage />` component with `/images/food/fallback-food.svg` fallback handling, responsive `object-cover` framing, and item thumbnails on `/checkout` and `/orders/:id`.

### 8. Verification & Testing Performed
- **Backend Unit Tests (`mvn test -f backend/pom.xml`)**: **11/11 passed** (`AuthServiceOtpTest` 2/2, `CrossDeviceSyncTest` 4/4 covering conflict detection, deterministic merge resolution, auto-merge of independent edits, WebSocket JWT/workspace ownership enforcement, and session tracking; `StateSyncEngineTest` 3/3; `SyncServiceTest` 2/2).
- **Frontend Production Build (`npm --prefix frontend run build`)**: TypeScript (`tsc`) + Vite production build passed with 0 errors.
- **Two-Profile Real Browser & API E2E (`test_day4_e2e.mjs`)**: Verified `401` unauthenticated REST guards, `403` cross-user workspace isolation, WebSocket rejection for unauthenticated/cross-user subscriptions, two separate Microsoft Edge profiles (Profile A & Profile B) logging into the same account, working-state restoration to `/checkout`, live cart update delivery across devices without page refresh, automatic conflict detection on simultaneous/stale modification, resolution on `/sync-conflicts` via `MERGE_COMPATIBLE`, convergence across both browser profiles, browser refresh recovery, zero unintended order placement, and 0 console/runtime errors.
- **Visual Audit (`audit_full.mjs`)**: Verified `0` broken images across all 17 desktop (`1280px`) and mobile (`390px`) page/restaurant views and `0` console errors.

### 9. Known Limitations (Day 4 Scope)
- Cross-device real-time messaging uses Spring's single-node in-memory STOMP broker (horizontal multi-node fan-out with Redis/RabbitMQ STOMP relay is outside Day 4 scope).
- Time-travel history scrubbing, AI-assisted conflict resolution, and real payment gateway integration remain outside Day 4 scope.

## Day 5 — Recovery Center and Final Integration

### Recovery Center
- Added the protected `/recovery-center` route with current server/local versions, IndexedDB save time, last successful sync, connectivity, pending operations, unresolved conflicts, and the latest server recovery points.
- Snapshot inspection uses the existing authenticated history/detail API. The Center can restore the latest or previous valid server snapshot and links to `/workspace-history` (the existing `/state-history` interface remains available).
- Restoring an older version warns that newer context may be replaced. Pending offline operations are retained and called out; open conflicts block restore until reviewed.
- The backend validates snapshot ownership, restaurant/address availability, and reconciles against the authoritative live cart. Recovery keeps checkout incomplete and never creates an order or executes payment.
- Historical restore now writes a new full checkpoint through the normal optimistic version path and retains the source snapshot and intervening history. Recovery outcome, source snapshot, resulting version, reason, and validation warnings remain auditable in `recovery_history`.
- `Navbar` and mobile navigation now provide direct Recovery Center access. Continue-session and start-fresh actions are available from the Center.

### Existing capability review
- **Verified in source:** Day 1 ordering/authentication/cart/checkout/order APIs and screens; Day 2 server snapshot/delta history and restore validation; Day 3 IndexedDB, service worker, offline operation queue and synchronization endpoints; Day 4 authenticated WebSocket sessions, device status and conflict resolution.
- **Verified by tests in this checkout:** 11 backend unit tests and the frontend TypeScript/Vite production build. This run did not execute the previously documented live API, multi-device browser, offline interruption, or visual audit scenarios.
- **Not added:** a distinct backend recovery-decision endpoint; the existing version checks, conflict detection, ownership validation, and safe cart reconciliation remain the trusted backend decision/safety logic. The Center presents local IndexedDB details in the authenticated client.

### Security review and limitations
- Reviewed BCrypt configuration, JWT parsing/expiry validation, authenticated principal usage, snapshot ownership checks, WebSocket CONNECT/SUBSCRIBE authorization, state sanitization, and order/payment safety during restore.
- JWT signing now requires `JWT_SECRET` (a random secret of at least 32 bytes); no signing key is committed or supplied as a default. CORS and WebSocket origins default to the two local Vite origins and can be set with the comma-separated `CORS_ALLOWED_ORIGINS` environment variable for deployment.
- Account isolation for local data is keyed and checked by authenticated user ID. Full browser-based account-switch and corrupted-snapshot scenarios were not executed in this run.
- No schema migration was introduced; existing JPA entities/tables and `recovery_history` are reused.

## Project Completion Summary

- **Day 1:** Food ordering foundation with restaurants, menus, cart, COD checkout, orders, and profile.
- **Day 2:** Authenticated working-state capture, versioned snapshots/deltas, history inspection, and recovery validation.
- **Day 3:** IndexedDB local persistence, service worker support, offline operation queue, and sync status.
- **Day 4:** Cross-device session visibility, WebSocket synchronization, conflict detection, and resolution.
- **Day 5:** Recovery Center, safer historical restore checkpointing, navigation integration, and verification notes.

The live cross-device, offline recovery, end-to-end food ordering, and responsive visual scenarios remain to be rerun as final demonstration checks; no result is claimed for them in this Day 5 run.

For local backend startup, set `JWT_SECRET` to a random value of at least 32 bytes before running Spring Boot. Set `CORS_ALLOWED_ORIGINS` to the exact frontend origins when the frontend is hosted anywhere beyond the local Vite defaults.
