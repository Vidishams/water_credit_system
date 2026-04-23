require('dotenv').config();
const express    = require('express');
const http       = require('http');
const { Server } = require('socket.io');
const cors       = require('cors');
const connectDB  = require('./config/db');
const jwt        = require('jsonwebtoken');
const User       = require('./models/User');

const app    = express();
const server = http.createServer(app);   // wrap express in raw http.Server

// ─── Socket.io setup ─────────────────────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: ['http://localhost:5173', 'http://localhost:3000'],
    methods: ['GET', 'POST'],
    credentials: true,
  },
  // Enable WebSocket transport first, fallback to polling
  transports: ['websocket', 'polling'],
});

// ─── Socket.io JWT auth middleware ───────────────────────────────────────────
// Every socket connection must send a valid JWT in the handshake auth object
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user    = await User.findById(decoded.id).select('-password');
    if (!user) return next(new Error('User not found'));
    socket.user = user;          // attach user to the socket for later use
    next();
  } catch (err) {
    next(new Error('Invalid token'));
  }
});

// ─── Socket.io connection handler ────────────────────────────────────────────
io.on('connection', (socket) => {
  const user = socket.user;
  console.log(`[WS] Connected: ${user.name} (${user.role}) — socket ${socket.id}`);

  // Each user auto-joins a personal room named by their MongoDB _id
  // This lets the server emit directly to any specific user
  socket.join(`user:${user._id}`);

  // Transporters additionally join a shared 'transporters' room
  // so the server can broadcast new assignments to ALL online transporters
  if (user.role === 'transporter') {
    socket.join('transporters');
    console.log(`[WS] Transporter ${user.name} joined transporters room`);
  }

  // Transporter updates their live GPS location
  // Frontend sends: socket.emit('location_update', { lat, lng })
  socket.on('location_update', async ({ lat, lng }) => {
    try {
      await User.findByIdAndUpdate(user._id, {
        liveLocation: { lat, lng, updatedAt: new Date() },
      });
      // Broadcast this transporter's location to the admin room
      // and to any buyer who has an active order with this transporter
      io.to('admins').emit('transporter_location', {
        transporterId: user._id,
        name: user.name,
        lat,
        lng,
      });
    } catch (e) {
      console.error('[WS] location_update error:', e.message);
    }
  });

  // Buyer subscribes to a specific order's live updates
  socket.on('track_order', (orderId) => {
    socket.join(`order:${orderId}`);
    console.log(`[WS] ${user.name} tracking order ${orderId}`);
  });

  socket.on('untrack_order', (orderId) => {
    socket.leave(`order:${orderId}`);
  });

  // Admin joins an admin room to receive platform-wide events
  if (user.role === 'admin') {
    socket.join('admins');
  }

  socket.on('disconnect', (reason) => {
    console.log(`[WS] Disconnected: ${user.name} — ${reason}`);
  });
});

// ─── Attach io to every request so controllers can emit events ───────────────
app.use((req, res, next) => { req.io = io; next(); });

// ─── Express middleware ───────────────────────────────────────────────────────
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true,
}));
app.use(express.json());

// ─── REST API routes ──────────────────────────────────────────────────────────
app.use('/api/auth',        require('./routes/authRoutes'));
app.use('/api/listings',    require('./routes/listingRoutes'));
app.use('/api/orders',      require('./routes/orderRoutes'));
app.use('/api/transporter', require('./routes/transporterRoutes'));
app.use('/api/admin',       require('./routes/adminRoutes'));

app.get('/api/health', (req, res) => res.json({ status: 'OK', websocket: 'enabled' }));

// ─── Global error handler ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: err.message || 'Server error' });
});

// ─── Start ────────────────────────────────────────────────────────────────────
connectDB().then(() => {
  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => {           // IMPORTANT: server.listen, not app.listen
    console.log(`HTTP + WebSocket server running on port ${PORT}`);
    console.log(`MongoDB: ${process.env.MONGO_URI}`);
  });
});
