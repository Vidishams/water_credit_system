import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import socket from '../socket';

const SocketContext = createContext(null);

export const SocketProvider = ({ children, user, token }) => {
  const [connected, setConnected]     = useState(false);
  const [notifications, setNotifs]    = useState([]);

  const addNotif = useCallback((msg, type = 'info') => {
    const id = Date.now();
    setNotifs(prev => [{ id, msg, type }, ...prev].slice(0, 20));
    // Auto-dismiss after 6 seconds
    setTimeout(() => setNotifs(prev => prev.filter(n => n.id !== id)), 6000);
  }, []);

  const dismissNotif = (id) => setNotifs(prev => prev.filter(n => n.id !== id));

  useEffect(() => {
    if (!user || !token) {
      // User logged out — disconnect socket
      if (socket.connected) socket.disconnect();
      return;
    }

    // Attach JWT to every connection/reconnection handshake
    socket.auth = { token };

    // Connect (or reconnect with new token)
    socket.connect();

    // ── Core connection events ─────────────────────────────────────────────
    const onConnect    = () => { setConnected(true);  console.log('[WS] Connected', socket.id); };
    const onDisconnect = (r) => { setConnected(false); console.log('[WS] Disconnected', r); };
    const onError      = (e) => { console.error('[WS] Error', e.message); };

    socket.on('connect',    onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onError);

    // ── Order placed (buyer) ───────────────────────────────────────────────
    socket.on('order_placed', ({ message }) => {
      addNotif(message, 'success');
    });

    // ── Order status updated (buyer) ───────────────────────────────────────
    // This is the core real-time event. No page refresh needed.
    socket.on('order_status_updated', ({ message, orderId, deliveryStatus }) => {
      addNotif(message, deliveryStatus === 'Delivered' ? 'success' : 'info');
      // Dispatch a custom DOM event so BuyerOrdersPage can update its local state
      window.dispatchEvent(new CustomEvent('ws:order_status', {
        detail: { orderId, deliveryStatus }
      }));
    });

    // ── New order assigned (transporter) ──────────────────────────────────
    socket.on('new_order_assigned', ({ message, order }) => {
      addNotif(message, 'warning');
      window.dispatchEvent(new CustomEvent('ws:new_assignment', { detail: { order } }));
    });

    // ── Transporter: own order updated ─────────────────────────────────────
    socket.on('my_order_updated', ({ orderId, deliveryStatus }) => {
      window.dispatchEvent(new CustomEvent('ws:my_order_updated', {
        detail: { orderId, deliveryStatus }
      }));
    });

    // ── Verification result (transporter) ─────────────────────────────────
    socket.on('verification_result', ({ decision, message }) => {
      addNotif(message, decision === 'Verified' ? 'success' : 'error');
      // Refresh user data so the verified flag updates
      window.dispatchEvent(new CustomEvent('ws:verification_result', { detail: { decision } }));
    });

    // ── Admin events ───────────────────────────────────────────────────────
    socket.on('admin_new_order', ({ buyerName, amount }) => {
      addNotif(`New order from ${buyerName} — ₹${amount.toFixed(2)}`, 'info');
      window.dispatchEvent(new CustomEvent('ws:admin_new_order'));
      // Sellers also listen to this event to refresh their orders view
      window.dispatchEvent(new CustomEvent('ws:seller_new_order'));
    });

    socket.on('admin_order_updated', ({ transporter, deliveryStatus }) => {
      addNotif(`${transporter} updated order → ${deliveryStatus}`, 'info');
      window.dispatchEvent(new CustomEvent('ws:admin_order_updated'));
    });

    socket.on('transporter_availability_changed', ({ name, availability }) => {
      addNotif(`${name} is now ${availability}`, 'info');
    });

    // ── New listing broadcasted ────────────────────────────────────────────
    socket.on('new_listing', ({ listing }) => {
      window.dispatchEvent(new CustomEvent('ws:new_listing', { detail: { listing } }));
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('connect_error');
      socket.off('order_placed');
      socket.off('order_status_updated');
      socket.off('new_order_assigned');
      socket.off('my_order_updated');
      socket.off('verification_result');
      socket.off('admin_new_order');
      socket.off('admin_order_updated');
      socket.off('transporter_availability_changed');
      socket.off('new_listing');
      socket.disconnect();
    };
  }, [user, token, addNotif]);

  return (
    <SocketContext.Provider value={{ connected, notifications, dismissNotif, socket }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
