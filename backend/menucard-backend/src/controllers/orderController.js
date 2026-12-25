const { prisma } = require('../config/db');
const { emitNewOrder, emitOrderStatusUpdate } = require('../sockets/orderSocket');
const { resolvePublicStore, resolveStoreForRequest } = require('../utils/storeResolver');

const formatOrder = (order) => ({
  ...order,
  _id: order.id,
  table: order.table ? { ...order.table, _id: order.table.id } : null,
  items: (order.items || []).map((item) => ({
    ...item,
    _id: item.id,
    menuItem: item.menuItem ? { ...item.menuItem, _id: item.menuItem.id } : null,
  })),
});

// @desc    Place a new customer order (scoped to resolved store)
// @route   POST /api/orders
// @access  Public (Customer via QR scan)
exports.createOrder = async (req, res, next) => {
  try {
    const { tableId, items } = req.body;

    if (!tableId || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Table and non-empty items array are required' });
    }

    const store = await resolveStoreForRequest(req);
    if (!store) {
      return res.status(404).json({ success: false, message: 'Store not found' });
    }
    if (!store.isActive) {
      return res.status(403).json({ success: false, message: 'This store is currently closed/suspended' });
    }

    let table = await prisma.table.findFirst({
      where: { id: String(tableId), storeId: store.id },
    });
    if (!table) {
      const match = String(tableId).match(/\d+/);
      if (match) {
        table = await prisma.table.findUnique({
          where: {
            storeId_tableNo: {
              storeId: store.id,
              tableNo: parseInt(match[0], 10),
            },
          },
        });
      }
    }

    if (!table) {
      return res.status(404).json({ success: false, message: 'Table not found in this store' });
    }

    const resolvedItems = [];
    let totalAmount = 0;

    for (const item of items) {
      const price = Number(item.price) || 0;
      const quantity = Number(item.quantity) || 1;
      totalAmount += price * quantity;

      let validMenuItemId = null;
      const candidateId = item.menuItem || item.menuItemId;
      if (candidateId) {
        const dbItem = await prisma.menuItem.findFirst({
          where: { id: candidateId, storeId: store.id },
        });
        if (dbItem) {
          if (!dbItem.inStock) {
            return res.status(400).json({
              success: false,
              message: `"${dbItem.name}" is currently out of stock`,
            });
          }
          validMenuItemId = dbItem.id;
        }
      }

      resolvedItems.push({
        menuItemId: validMenuItemId,
        name: item.name || 'Item',
        price,
        quantity,
        notes: item.notes || null,
      });
    }

    const orderCount = await prisma.order.count({ where: { storeId: store.id } });
    const suffix = Math.random().toString(36).slice(2, 5).toUpperCase();
    const orderNumber = `#ORD-${1000 + orderCount + 1}-${suffix}`;

    const order = await prisma.order.create({
      data: {
        storeId: store.id,
        orderNumber,
        tableId: table.id,
        totalAmount,
        status: 'received',
        paymentStatus: 'pending',
        paymentMethod: 'unpaid',
        items: {
          create: resolvedItems,
        },
      },
      include: {
        store: {
          select: { id: true, slug: true, isDefault: true },
        },
        table: {
          select: { id: true, tableNo: true, capacity: true, status: true },
        },
        items: {
          include: {
            menuItem: {
              select: { id: true, name: true, price: true, image: true },
            },
          },
        },
      },
    });

    if (table.status === 'available') {
      await prisma.table.update({
        where: { id: table.id },
        data: { status: 'occupied' },
      });
    }

    const formattedOrder = formatOrder(order);
    emitNewOrder(formattedOrder);

    res.status(201).json({ success: true, data: formattedOrder });
  } catch (error) {
    next(error);
  }
};

// @desc    Get orders for the authenticated Store Owner
// @route   GET /api/orders
// @access  Private (Store Admin)
exports.getOrders = async (req, res, next) => {
  try {
    const storeId = req.user.storeId;
    const { status, tableId, date } = req.query;
    const where = { storeId };

    if (status) where.status = status;
    if (tableId) {
      let table = await prisma.table.findFirst({ where: { id: tableId, storeId } });
      if (!table) {
        const match = String(tableId).match(/\d+/);
        if (match) {
          table = await prisma.table.findUnique({
            where: {
              storeId_tableNo: { storeId, tableNo: parseInt(match[0], 10) },
            },
          });
        }
      }
      where.tableId = table ? table.id : tableId;
    }

    if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      where.createdAt = { gte: startOfDay, lte: endOfDay };
    }

    const orders = await prisma.order.findMany({
      where,
      include: {
        table: {
          select: { id: true, tableNo: true, capacity: true, status: true },
        },
        items: {
          include: {
            menuItem: {
              select: { id: true, name: true, price: true, image: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = orders.map(formatOrder);
    res.status(200).json({ success: true, count: formatted.length, data: formatted });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single order details
// @route   GET /api/orders/:id
// @access  Public/Staff
exports.getOrder = async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        table: {
          select: { id: true, tableNo: true, capacity: true, status: true },
        },
        items: {
          include: {
            menuItem: {
              select: { id: true, name: true, price: true, image: true },
            },
          },
        },
      },
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    res.status(200).json({ success: true, data: formatOrder(order) });
  } catch (error) {
    next(error);
  }
};

// @desc    Get active orders for a specific table in resolved store
// @route   GET /api/orders/table/:tableId
// @access  Public (Customer Table Screen)
exports.getTableOrders = async (req, res, next) => {
  try {
    const store = await resolveStoreForRequest(req);
    const targetTableId = req.params.tableId;

    let table = store
      ? await prisma.table.findFirst({ where: { id: targetTableId, storeId: store.id } })
      : await prisma.table.findUnique({ where: { id: targetTableId } });

    if (!table && store) {
      const match = String(targetTableId).match(/\d+/);
      if (match) {
        table = await prisma.table.findUnique({
          where: {
            storeId_tableNo: { storeId: store.id, tableNo: parseInt(match[0], 10) },
          },
        });
      }
    }

    if (!table) {
      return res.status(200).json({ success: true, count: 0, data: [] });
    }

    const orders = await prisma.order.findMany({
      where: {
        tableId: table.id,
        status: { notIn: ['completed', 'cancelled'] },
      },
      include: {
        table: {
          select: { id: true, tableNo: true, capacity: true, status: true },
        },
        items: {
          include: {
            menuItem: {
              select: { id: true, name: true, price: true, image: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = orders.map(formatOrder);
    res.status(200).json({ success: true, count: formatted.length, data: formatted });
  } catch (error) {
    next(error);
  }
};

// @desc    Update order status (Store Admin)
// @route   PATCH /api/orders/:id/status
// @access  Private (Store Admin)
exports.updateOrderStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const validStatuses = ['received', 'preparing', 'ready', 'served', 'completed', 'cancelled'];

    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Valid values: ${validStatuses.join(', ')}`,
      });
    }

    // Role-based status transition restrictions
    const role = req.user.role;
    if (role === 'kitchen' && !['preparing', 'ready'].includes(status)) {
      return res.status(403).json({
        success: false,
        message: 'Kitchen staff can only mark orders as preparing or ready',
      });
    }
    if (role === 'server' && !['served', 'completed'].includes(status)) {
      return res.status(403).json({
        success: false,
        message: 'Server staff can only mark ready orders as served or completed',
      });
    }

    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
    });

    if (!order || order.storeId !== req.user.storeId) {
      return res.status(404).json({ success: false, message: 'Order not found in your store' });
    }

    const updatedOrder = await prisma.order.update({
      where: { id: req.params.id },
      data: { status },
      include: {
        store: {
          select: { id: true, slug: true, isDefault: true },
        },
        table: {
          select: { id: true, tableNo: true, capacity: true, status: true },
        },
        items: {
          include: {
            menuItem: {
              select: { id: true, name: true, price: true, image: true },
            },
          },
        },
      },
    });

    if (['completed', 'cancelled'].includes(status)) {
      const remainingActive = await prisma.order.count({
        where: {
          tableId: updatedOrder.tableId,
          id: { not: updatedOrder.id },
          status: { notIn: ['completed', 'cancelled'] },
        },
      });

      if (remainingActive === 0) {
        await prisma.table.update({
          where: { id: updatedOrder.tableId },
          data: { status: 'available' },
        });
      }
    }

    const formatted = formatOrder(updatedOrder);
    emitOrderStatusUpdate(formatted);

    res.status(200).json({ success: true, data: formatted });
  } catch (error) {
    next(error);
  }
};
