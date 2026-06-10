# 💧 AquaFlow V2 — Virtual Water Credit System

A full-stack real-time water trading platform with WebSocket live updates.

## Tech Stack
- **Frontend**: React 18, Vite, React Router v6, Axios, Socket.io-client
- **Backend**: Node.js, Express, Socket.io, MongoDB (Mongoose), JWT
- **Real-time**: Socket.io WebSocket with room-based broadcasts

---

## Project Structure

```
aquaflow-v2/
├── backend/
│   ├── config/         db.js
│   ├── controllers/    authController.js, listingController.js,
│   │                   orderController.js, transporterController.js, adminController.js
│   ├── middleware/     auth.js
│   ├── models/         User.js, Listing.js, Order.js, TransporterVerification.js
│   ├── routes/         authRoutes.js, listingRoutes.js, orderRoutes.js,
│   │                   transporterRoutes.js, adminRoutes.js
│   ├── .env
│   ├── server.js
│   └── seed.js
└── frontend/
    ├── src/
    │   ├── api/        index.js
    │   ├── components/ Navbar.jsx, NotificationToasts.jsx
    │   ├── context/    AuthContext.jsx, CartContext.jsx, SocketContext.jsx
    │   ├── pages/      LandingPage, LoginPage, SignupPage, MarketplacePage,
    │   │               CartPage, BuyerOrdersPage, SellerListingsPage,
    │   │               SellerOrdersPage, TransporterDashboard,
    │   │               AdminDashboard, AdminVerifications, AdminOrders
    │   ├── App.jsx
    │   ├── index.css
    │   ├── main.jsx
    │   └── socket.js
    ├── index.html
    ├── package.json
    └── vite.config.js
```

---

## Setup & Run

### Prerequisites
- Node.js 18+
- MongoDB running locally on port 27017

### 1. Backend

```bash
cd backend
npm install
# Seed the database with test users and listings
node seed.js
# Start the server
npm run dev       # with nodemon (auto-restart)
# or
npm start         # production
```

Backend runs on: http://localhost:5000

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on: http://localhost:5173

Vite proxies all `/api` requests to `http://localhost:5000` automatically.

---

## Test Accounts (password: `password123`)

| Role        | Email                      | Notes                    |
|-------------|----------------------------|--------------------------|
| 👑 Admin     | admin@water.com            | Full access              |
| 🛒 Buyer 1   | ravi@buyer.com             | Can buy water            |
| 🛒 Buyer 2   | priya@buyer.com            | Can buy water            |
| 🏪 Seller 1  | seller1@water.com          | AquaPure Pvt Ltd         |
| 🏪 Seller 2  | seller2@water.com          | HydroTech Solutions      |
| 🚛 Transport 1| ramesh@transporter.com    | **UNVERIFIED** (Pending) |
| 🚛 Transport 2| suresh@transporter.com    | **VERIFIED** + Online    |

---

## Features

### 🛒 Buyer
- Browse water listings by type (Drinking / Agricultural / Industrial / Rainwater)
- Add to cart with custom quantity
- Checkout → auto-assigns nearest online verified transporter
- Live order tracking with progress bar (Pending → Assigned → Accepted → InTransit → Delivered)
- Real-time WebSocket notifications for every status change

### 🏪 Seller
- Create and manage water listings
- View incoming orders in real time
- New listings broadcast live to all buyers

### 🚛 Transporter
- Register with Aadhaar + License details
- Receive admin verification (notified live via WebSocket)
- Toggle online/offline availability
- Accept orders → Start delivery → Mark delivered
- Status changes push live to buyer and admin instantly

### 👑 Admin
- Dashboard with live stats (buyers, sellers, transporters, orders)
- Verify or reject transporter applications — transporter notified in real time
- View all orders with filters and search

---

## WebSocket Events

| Event                            | Direction        | Description                            |
|----------------------------------|------------------|----------------------------------------|
| `order_placed`                   | Server → Buyer   | Order confirmed + transporter assigned |
| `order_status_updated`           | Server → Buyer   | Delivery status changed                |
| `new_order_assigned`             | Server → Transporter | New job assigned                   |
| `my_order_updated`               | Server → Transporter | Own order status updated           |
| `verification_result`            | Server → Transporter | Admin approved/rejected            |
| `admin_new_order`                | Server → Admin   | New order placed                       |
| `admin_order_updated`            | Server → Admin   | Transporter updated order              |
| `transporter_availability_changed`| Server → Admin  | Transporter went online/offline        |
| `new_listing`                    | Server → All     | Seller created a new listing           |

---

## API Endpoints

### Auth
- `POST /api/auth/signup`
- `POST /api/auth/login`
- `GET  /api/auth/me`

### Listings
- `GET    /api/listings`          — public
- `GET    /api/listings/my`       — seller
- `POST   /api/listings`          — seller
- `DELETE /api/listings/:id`      — seller

### Orders
- `POST /api/orders`              — buyer (checkout)
- `GET  /api/orders/buyer`        — buyer
- `GET  /api/orders/seller`       — seller

### Transporter
- `PUT /api/transporter/availability`
- `GET /api/transporter/orders`
- `PUT /api/transporter/orders/:id/status`
- `PUT /api/transporter/location`

### Admin
- `GET  /api/admin/stats`
- `GET  /api/admin/transporters`
- `GET  /api/admin/verifications`
- `POST /api/admin/transporters/:id/decision`
- `GET  /api/admin/orders`
