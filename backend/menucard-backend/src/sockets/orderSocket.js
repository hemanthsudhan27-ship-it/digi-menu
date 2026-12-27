const jwt = require('jsonwebtoken');
const { recordNotification } = require('../utils/notificationStore');

let ioInstance = null;
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_cafe_menu_2026';

const joinAdminRooms = (socket, storeId, role) => {
  if (storeId) {
    socket.join(`admin_room_${storeId}`);
    if (role) {
      socket.join(`admin_room_${storeId}_${role}`);
    }
    console.log(`[Socket] Staff (${role || 'admin'}) joined store room admin_room_${storeId}: ${socket.id}`);
  } else {
    socket.join('admin_room');
    console.log(`[Socket] Staff joined default admin_room: ${socket.id}`);
  }
};

const getAdminRoomsForOrder = (order) => {
  const rooms = [];
  if (order.storeId) rooms.push(`admin_room_${order.storeId}`);
  if (!order.storeId || order.store?.isDefault) rooms.push('admin_room');
  return rooms;
};

const initOrderSocket = (io) => {
  ioInstance = io;

  io.on('connection', (socket) => {
    // Auto-join authenticated staff/owner room synchronously on handshake (zero race)
    const token = socket.handshake.auth?.token;
    if (token) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        if (decoded?.storeId) {
          joinAdminRooms(socket, decoded.storeId, decoded.role);
        }
      } catch {
        // Ignore invalid/expired token; client can still use public table rooms
      }
    }

    // Fallback explicit room join (e.g. local dev mode without JWT or dynamic store switch)
    socket.on('join_admin', (payload) => {
      const storeId = typeof payload === 'object' && payload !== null ? payload.storeId : payload;
      const role = typeof payload === 'object' && payload !== null ? payload.role : null;
      joinAdminRooms(socket, storeId, role);
    });

    // Join specific table room for status tracking on customer side
    socket.on('join_table', (payload) => {
      const tableId = typeof payload === 'object' && payload !== null ? payload.tableId : payload;
      const storeId = typeof payload === 'object' && payload !== null ? payload.storeId : null;
      const storeSlug = typeof payload === 'object' && payload !== null ? payload.storeSlug : null;

      socket.join(`table_${tableId}`);
      const match = String(tableId).match(/\d+/);
      if (match) {
        socket.join(`table_${match[0]}`);
        socket.join(`table_table-${match[0]}`);
        if (storeId) socket.join(`table_${storeId}_${match[0]}`);
        if (storeSlug) socket.join(`table_${storeSlug}_${match[0]}`);
      }
      console.log(`[Socket] Socket ${socket.id} joined table rooms for: ${tableId} (store: ${storeSlug || storeId || 'default'})`);
    });

    // Customer requests waiter assistance or final bill
    socket.on('call_waiter', async (payload) => {
      const enriched = {
        ...payload,
        timestamp: new Date().toISOString(),
      };
      const tableMatch = String(payload?.tableId || '').match(/\d+/);
      const tableNo = tableMatch ? tableMatch[0] : payload?.tableId || '?';
      const reasonText = payload?.reason || 'Customer Assistance';
      const isBillRequest = String(reasonText).toLowerCase().includes('bill');

      try {
        const notif = await recordNotification({
          storeId: payload?.storeId,
          storeSlug: payload?.storeSlug,
          type: isBillRequest ? 'bill_request' : 'waiter_call',
          title: isBillRequest
            ? `Final Bill Requested • Table ${tableNo}`
            : `Table ${tableNo} Requested Help`,
          message: reasonText,
          tableNo,
          reason: reasonText,
          source: 'customer',
        });

        const targetRooms = [`admin_room_${notif.storeId}`];
        if (!payload?.storeId) targetRooms.push('admin_room');
        io.to(targetRooms).emit('waiter_called', enriched);
        io.to(targetRooms).emit('store_notification', notif);
      } catch (err) {
        console.warn('[Socket] Failed to record call_waiter notification:', err.message);
        if (payload?.storeId) {
          io.to(`admin_room_${payload.storeId}`).emit('waiter_called', enriched);
        } else {
          io.to('admin_room').emit('waiter_called', enriched);
        }
      }
    });

    socket.on('disconnect', () => {
      // client disconnected
    });
  });
};

const emitStoreNotification = (adminRooms, notif) => {
  if (!ioInstance || !notif || adminRooms.length === 0) return;
  ioInstance.to(adminRooms).emit('store_notification', notif);
};

const emitNewOrder = (order) => {
  if (!ioInstance || !order) return;
  const adminRooms = getAdminRoomsForOrder(order);
  if (adminRooms.length > 0) {
    ioInstance.to(adminRooms).emit('new_order', order);
    const tableNo = order.table?.tableNo ?? order.tableId ?? '?';
    recordNotification({
      id: `ord_notif_${order.id}`,
      storeId: order.storeId,
      type: 'new_order',
      title: `New Customer Order ${order.orderNumber || ''}`.trim(),
      message: `Table ${tableNo} ordered ${order.items?.length || 0} item(s)`,
      tableNo,
      orderNumber: order.orderNumber || null,
      source: 'customer',
    })
      .then((notif) => emitStoreNotification(adminRooms, notif))
      .catch(() => {});
  }
};

const emitOrderStatusUpdate = (order) => {
  if (!ioInstance || !order) return;
  const adminRooms = getAdminRoomsForOrder(order);
  if (adminRooms.length > 0) {
    ioInstance.to(adminRooms).emit('order_status_updated', order);
    if (order.status === 'ready') {
      ioInstance.to(adminRooms).emit('order_ready', order);
      const tableNo = order.table?.tableNo ?? order.tableId ?? '?';
      recordNotification({
        id: `ready_notif_${order.id}`,
        storeId: order.storeId,
        type: 'order_ready',
        title: `Order Ready ${order.orderNumber || ''}`.trim(),
        message: `Table ${tableNo} order is prepared and ready to serve`,
        tableNo,
        orderNumber: order.orderNumber || null,
        source: 'kitchen',
      })
        .then((notif) => emitStoreNotification(adminRooms, notif))
        .catch(() => {});
    }
  }

  const tableRooms = [];
  const tableNo = order.table?.tableNo;
  if (order.storeId && tableNo) {
    tableRooms.push(`table_${order.storeId}_${tableNo}`);
  }
  if (order.store?.slug && tableNo) {
    tableRooms.push(`table_${order.store.slug}_${tableNo}`);
  }
  if (!order.storeId || order.store?.isDefault) {
    if (order.tableId) {
      tableRooms.push(`table_${order.tableId}`);
    }
    if (tableNo) {
      tableRooms.push(`table_${tableNo}`, `table_table-${tableNo}`);
    }
  }
  if (tableRooms.length > 0) {
    ioInstance.to(tableRooms).emit('order_status_updated', order);
  }
};

const emitMenuStockUpdate = (menuItem) => {
  if (!ioInstance || !menuItem) return;
  ioInstance.emit('menu_stock_updated', menuItem);
};

const emitNotificationUpdated = (storeId, notification) => {
  if (!ioInstance || !storeId || !notification) return;
  ioInstance.to([`admin_room_${storeId}`, 'admin_room']).emit('store_notification_updated', notification);
};

const emitNotificationsReadAll = (storeId) => {
  if (!ioInstance || !storeId) return;
  ioInstance.to([`admin_room_${storeId}`, 'admin_room']).emit('store_notifications_read_all', { storeId });
};

module.exports = {
  initOrderSocket,
  emitNewOrder,
  emitOrderStatusUpdate,
  emitMenuStockUpdate,
  emitNotificationUpdated,
  emitNotificationsReadAll,
};
