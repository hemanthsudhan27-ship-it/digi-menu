const { prisma } = require('../config/db');
const QRCode = require('qrcode');
const { resolveStoreForRequest } = require('../utils/storeResolver');

const generateTableQR = async (tableNo, store) => {
  const clientBaseUrl = process.env.CLIENT_URL || 'http://localhost:3000';
  const targetUrl = store && !store.isDefault
    ? `${clientBaseUrl}/s/${store.slug}/${tableNo}`
    : `${clientBaseUrl}/${tableNo}`;
  return await QRCode.toDataURL(targetUrl);
};

const VALID_TABLE_STATUSES = ['available', 'occupied', 'reserved'];

const formatTable = (t) => ({
  ...t,
  _id: t.id,
  orderCount: t._count?.orders ?? undefined,
});

// @desc    Get all tables for resolved store
// @route   GET /api/tables
// @access  Public / Store-scoped
exports.getTables = async (req, res, next) => {
  try {
    const store = await resolveStoreForRequest(req);
    if (!store) {
      return res.status(404).json({ success: false, message: 'Store not found' });
    }
    if (!store.isActive) {
      return res.status(403).json({ success: false, message: 'This store is currently suspended' });
    }

    const tables = await prisma.table.findMany({
      where: { storeId: store.id },
      include: { _count: { select: { orders: true } } },
      orderBy: { tableNo: 'asc' },
    });
    const formatted = tables.map(formatTable);
    res.status(200).json({ success: true, count: formatted.length, data: formatted });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single table (supports id or tableNo within resolved store)
// @route   GET /api/tables/:id
// @access  Public
exports.getTable = async (req, res, next) => {
  try {
    const store = await resolveStoreForRequest(req);
    let table = await prisma.table.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { orders: true } } },
    });

    if (!table && store) {
      const match = String(req.params.id).match(/\d+/);
      if (match) {
        table = await prisma.table.findUnique({
          where: {
            storeId_tableNo: {
              storeId: store.id,
              tableNo: parseInt(match[0], 10),
            },
          },
          include: { _count: { select: { orders: true } } },
        });
      }
    }

    if (!table) {
      return res.status(404).json({ success: false, message: 'Table not found' });
    }
    res.status(200).json({ success: true, data: formatTable(table) });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new table in owner's store & generate QR code
// @route   POST /api/tables
// @access  Private (Store Admin)
exports.createTable = async (req, res, next) => {
  try {
    const storeId = req.user.storeId;
    const store = await prisma.store.findUnique({ where: { id: storeId } });
    if (!store) {
      return res.status(404).json({ success: false, message: 'Store not found' });
    }

    const { tableNo, capacity, status } = req.body;
    let num;
    if (tableNo === undefined || tableNo === null || tableNo === '') {
      const existingTables = await prisma.table.findMany({
        where: { storeId },
        select: { tableNo: true },
        orderBy: { tableNo: 'asc' },
      });
      const used = new Set(existingTables.map((t) => t.tableNo));
      num = 1;
      while (used.has(num)) num += 1;
    } else {
      num = parseInt(tableNo, 10);
      if (!Number.isInteger(num) || num < 1) {
        return res.status(400).json({ success: false, message: 'Table number must be 1 or higher' });
      }
      const duplicate = await prisma.table.findUnique({
        where: { storeId_tableNo: { storeId, tableNo: num } },
      });
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `Table ${num} already exists in your store`,
        });
      }
    }

    const parsedCapacity = capacity !== undefined ? parseInt(capacity, 10) : 4;
    if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1 || parsedCapacity > 100) {
      return res.status(400).json({
        success: false,
        message: 'Seating capacity must be between 1 and 100',
      });
    }

    const nextStatus = status || 'available';
    if (!VALID_TABLE_STATUSES.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed: ${VALID_TABLE_STATUSES.join(', ')}`,
      });
    }

    const qrCodeUrl = await generateTableQR(num, store);

    const table = await prisma.table.create({
      data: {
        storeId,
        tableNo: num,
        capacity: parsedCapacity,
        status: nextStatus,
        qrCodeUrl,
      },
      include: { _count: { select: { orders: true } } },
    });

    res.status(201).json({ success: true, data: formatTable(table) });
  } catch (error) {
    next(error);
  }
};

// @desc    Update table in owner's store (table number, capacity, or status)
// @route   PUT /api/tables/:id
// @access  Private (Store Admin)
exports.updateTable = async (req, res, next) => {
  try {
    const storeId = req.user.storeId;
    const existing = await prisma.table.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.storeId !== storeId) {
      return res.status(404).json({ success: false, message: 'Table not found in your store' });
    }

    const store = await prisma.store.findUnique({ where: { id: storeId } });
    const updateData = {};

    if (req.body.tableNo !== undefined) {
      const nextNo = parseInt(req.body.tableNo, 10);
      if (!Number.isInteger(nextNo) || nextNo < 1) {
        return res.status(400).json({ success: false, message: 'Table number must be 1 or higher' });
      }
      if (nextNo !== existing.tableNo) {
        const conflict = await prisma.table.findUnique({
          where: { storeId_tableNo: { storeId, tableNo: nextNo } },
        });
        if (conflict) {
          return res.status(409).json({
            success: false,
            message: `Table ${nextNo} already exists in your store`,
          });
        }
        updateData.tableNo = nextNo;
        updateData.qrCodeUrl = await generateTableQR(nextNo, store);
      }
    }

    if (req.body.capacity !== undefined) {
      const nextCap = parseInt(req.body.capacity, 10);
      if (!Number.isInteger(nextCap) || nextCap < 1 || nextCap > 100) {
        return res.status(400).json({
          success: false,
          message: 'Seating capacity must be between 1 and 100',
        });
      }
      updateData.capacity = nextCap;
    }

    if (req.body.status !== undefined) {
      if (!VALID_TABLE_STATUSES.includes(req.body.status)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status. Allowed: ${VALID_TABLE_STATUSES.join(', ')}`,
        });
      }
      updateData.status = req.body.status;
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid table fields provided to update',
      });
    }

    const table = await prisma.table.update({
      where: { id: req.params.id },
      data: updateData,
      include: { _count: { select: { orders: true } } },
    });
    res.status(200).json({ success: true, data: formatTable(table) });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete table from owner's store
// @route   DELETE /api/tables/:id
// @access  Private (Store Admin)
exports.deleteTable = async (req, res, next) => {
  try {
    const existing = await prisma.table.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.storeId !== req.user.storeId) {
      return res.status(404).json({ success: false, message: 'Table not found in your store' });
    }

    const activeOrdersCount = await prisma.order.count({
      where: {
        tableId: existing.id,
        status: { notIn: ['completed', 'cancelled'] },
      },
    });

    if (activeOrdersCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Table ${existing.tableNo} has ${activeOrdersCount} active order(s). Complete or cancel them before deleting.`,
      });
    }

    await prisma.table.delete({
      where: { id: req.params.id },
    });
    res.status(200).json({ success: true, message: `Table ${existing.tableNo} removed successfully` });
  } catch (error) {
    next(error);
  }
};
