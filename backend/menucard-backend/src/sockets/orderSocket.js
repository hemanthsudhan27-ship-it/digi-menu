let ioInstance = null;

const initOrderSocket = (io) => {
  ioInstance = io;

  io.on('connection', (socket) => {
    // Join store-specific admin/staff rooms (supports storeId string or { storeId, role })
    socket.on('join_admin', (payload) => {
      const storeId = typeof payload === 'object' && payload !== null ? payload.storeId : payload;
      const role = typeof payload === 'object' && payload !== null ? payload.role : null;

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
    socket.on('call_waiter', (payload) => {
      const enriched = {
        ...payload,
        timestamp: new Date().toISOString(),
      };
      if (payload?.storeId) {
        io.to(`admin_room_${payload.storeId}`).emit('waiter_called', enriched);
      } else {
        io.to('admin_room').emit('waiter_called', enriched);
      }
    });

    socket.on('disconnect', () => {
      // client disconnected
    });
  });
};

const emitNewOrder = (order) => {
  if (!ioInstance) return;
  if (order.storeId) {
    ioInstance.to(`admin_room_${order.storeId}`).emit('new_order', order);
  }
  if (!order.storeId || order.store?.isDefault) {
    ioInstance.to('admin_room').emit('new_order', order);
  }
};

const emitOrderStatusUpdate = (order) => {
  if (!ioInstance) return;
  if (order.storeId) {
    ioInstance.to(`admin_room_${order.storeId}`).emit('order_status_updated', order);
    if (order.status === 'ready') {
      ioInstance.to(`admin_room_${order.storeId}`).emit('order_ready', order);
    }
  }
  if (!order.storeId || order.store?.isDefault) {
    ioInstance.to('admin_room').emit('order_status_updated', order);
    if (order.status === 'ready') {
      ioInstance.to('admin_room').emit('order_ready', order);
    }
  }

  const tableNo = order.table?.tableNo;
  if (order.storeId && tableNo) {
    ioInstance.to(`table_${order.storeId}_${tableNo}`).emit('order_status_updated', order);
  }
  if (order.store?.slug && tableNo) {
    ioInstance.to(`table_${order.store.slug}_${tableNo}`).emit('order_status_updated', order);
  }
  if (!order.storeId || order.store?.isDefault) {
    if (order.tableId) {
      ioInstance.to(`table_${order.tableId}`).emit('order_status_updated', order);
    }
    if (tableNo) {
      ioInstance.to(`table_${tableNo}`).emit('order_status_updated', order);
      ioInstance.to(`table_table-${tableNo}`).emit('order_status_updated', order);
    }
  }
};

const emitMenuStockUpdate = (menuItem) => {
  if (!ioInstance || !menuItem) return;
  ioInstance.emit('menu_stock_updated', menuItem);
};

module.exports = {
  initOrderSocket,
  emitNewOrder,
  emitOrderStatusUpdate,
  emitMenuStockUpdate,
};
