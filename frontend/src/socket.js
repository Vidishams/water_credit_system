import { io } from 'socket.io-client';

// We create ONE socket instance for the entire app.
// autoConnect:false means it won't connect until we call socket.connect()
// which we do inside SocketContext after the user logs in.
const socket = io('http://localhost:5000', {
  autoConnect: false,
  transports: ['websocket', 'polling'],   // prefer WebSocket, fall back to polling
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
});

export default socket;
