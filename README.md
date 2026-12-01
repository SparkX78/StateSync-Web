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

Day 1 establishes the complete **ChatakeDar Khazana** food ordering platform, including 9 React UI screens, JWT authentication, restaurant discovery, menu browsing, cart management, checkout with demo COD, order placement, order history, and profile management, powered by a Spring Boot REST API and PostgreSQL database.
