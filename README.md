# 💧 AquaFlow v2 — Real-time Water Trading Platform

Full-stack water trading platform with **Socket.io WebSocket** integration.
Every status update, order assignment and verification decision is pushed live — zero page refresh.

---

## What's new in v2 (vs v1)

| Feature                            | v1 (polling) | v2 (WebSocket) |
|------------------------------------|:------------:|:--------------:|
| Order status update                | Manual refresh | Live push ✅  |
| Transporter assigned notification  | ❌            | Instant ✅     |
| New listing appears on marketplace | Manual refresh | Live push ✅  |
| Admin sees new orders              | Manual refresh | Live push ✅  |
| Admin stats auto-refresh           | ❌            | Live push ✅  |
| Verification result to transporter | ❌            | Instant ✅     |
| Live connection indicator (navbar) | ❌            | Green dot ✅   |
| Socket JWT authentication          | ❌            | ✅             |
| Socket rooms per user              | ❌            | ✅             |

---

## Socket.io Architecture

```
Browser (socket.io-client)
    │
    │  WebSocket handshake + JWT in auth.token
    ▼
server.js  (Socket.io server)
    │
    ├── io.use(jwtMiddleware)       ← verify JWT on every connection
    │
    ├── socket.join(`user:${userId}`)      ← personal room for each user
    ├── socket.join('transporters')        ← all transporters
    ├── socket.join('admins')              ← all admins
    │
    └── events emitted FROM controllers:
         orderController  → 'order_placed', 'new_order_assigned', 'admin_new_order'
         transporterCtrl  → 'order_status_updated', 'my_order_updated', 'admin_order_updated'
         adminController  → 'verification_result', 'transporter_availability_changed'
         listingCtrl      → 'new_listing'
```

### Socket Rooms
- `user:{userId}` — Personal room. Every logged-in user is auto-joined.
- `transporters`  — All connected transporters. Used to broadcast available orders.
- `admins`        — All connected admins. Receives platform-wide events.
- `order:{orderId}` — Created when buyer calls `socket.emit('track_order', id)`.

---

## Setup

### Prerequisites
- Node.js v18+
- MongoDB on port 27017

### 1. Start MongoDB
```bash
# macOS
brew services start mongodb-community
# Ubuntu
sudo systemctl start mongod
# Docker
docker run -d -p 27017:27017 mongo:latest
```

### 2. Backend
```bash
cd aquaflow-v2/backend
npm install
node seed.js          # create test data
npm run dev           # starts on port 5000
```

### 3. Frontend
```bash
cd aquaflow-v2/frontend
npm install
npm run dev           # starts on port 5173
```

Open **http://localhost:5173**

---

## Test Credentials (password: `password123`)

| Role        | Email                       | Notes               |
|-------------|-----------------------------|--------------------|
| 👑 Admin    | admin@water.com             |                    |
| 🛒 Buyer 1  | ravi@buyer.com              |                    |
| 🛒 Buyer 2  | priya@buyer.com             |                    |
| 🏪 Seller 1 | seller1@water.com           |                    |
| 🏪 Seller 2 | seller2@water.com           |                    |
| 🚛 Transporter 1 | ramesh@transporter.com | UNVERIFIED        |
| 🚛 Transporter 2 | suresh@transporter.com | VERIFIED + ONLINE |

---

## Live Testing (open 3 browser tabs)

**Tab 1** — Login as `suresh@transporter.com` → Go to Transporter Dashboard

**Tab 2** — Login as `ravi@buyer.com` → Add items to cart → Checkout
  - Watch: Tab 1 receives the order assignment INSTANTLY (no refresh)
  - Watch: Toast notification appears on Tab 1

**Tab 3** — Login as `admin@water.com` → Admin Dashboard
  - Watch: Stats update live when Tab 2 places an order

Then in Tab 1 (Transporter):
  - Click "Accept Order" → Tab 2 (Buyer orders page) progress bar moves to Accepted LIVE
  - Click "Start Delivery" → Tab 2 moves to InTransit LIVE
  - Click "Mark Delivered" → Tab 2 shows Delivered, toast appears, transporter goes back Online

**Test Verification via WebSocket:**
  - Tab 1: Login as `ramesh@transporter.com`
  - Tab 3 (Admin): Go to Verifications → Verify Ramesh
  - Tab 1: Toast notification appears INSTANTLY saying "Your account has been verified!"

---

## API Routes

### REST (same as v1)
```
POST   /api/auth/signup
POST   /api/auth/login
GET    /api/auth/me
GET    /api/listings
POST   /api/listings          (seller)
GET    /api/listings/my       (seller)
DELETE /api/listings/:id      (seller)
POST   /api/orders            (buyer — auto-assigns transporter)
GET    /api/orders/buyer
GET    /api/orders/seller
PUT    /api/transporter/availability
GET    /api/transporter/orders
PUT    /api/transporter/orders/:id/status
PUT    /api/transporter/location
GET    /api/admin/transporters
GET    /api/admin/verifications
POST   /api/admin/transporters/:id/decision
GET    /api/admin/orders
GET    /api/admin/stats
```

### WebSocket Events (client → server)
```
join_order_room    { orderId }     — buyer subscribes to an order's updates
untrack_order      { orderId }     — buyer unsubscribes
location_update    { lat, lng }    — transporter sends GPS position
```

### WebSocket Events (server → client)
```
order_placed              → buyer          (on checkout)
new_order_assigned        → transporter    (auto-assignment)
new_order_available       → all transporters (when none online)
order_status_updated      → buyer          (on each status change)
my_order_updated          → transporter    (confirms their action)
admin_new_order           → admin
admin_order_updated       → admin
verification_result       → transporter    (Verified/Rejected)
transporter_availability_changed → admin
transporter_location      → admin          (GPS updates)
new_listing               → all clients   (new seller listing)
```
