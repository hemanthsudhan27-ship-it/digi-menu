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
      orderBy: { tableNo: 'asc' },
    });
    const formatted = tables.map((t) => ({ ...t, _id: t.id }));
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
        });
      }
    }

    if (!table) {
      return res.status(404).json({ success: false, message: 'Table not found' });
    }
    res.status(200).json({ success: true, data: { ...table, _id: table.id } });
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
    const { tableNo, capacity, status } = req.body;
    const num = parseInt(tableNo, 10);
    const qrCodeUrl = await generateTableQR(num, store);

    const table = await prisma.table.create({
      data: {
        storeId,
        tableNo: num,
        capacity: capacity ? parseInt(capacity, 10) : 4,
        status: status || 'available',
        qrCodeUrl,
      },
    });

    res.status(201).json({ success: true, data: { ...table, _id: table.id } });
  } catch (error) {
    next(error);
  }
};

// @desc    Update table in owner's store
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
    const updateData = { ...req.body };
    delete updateData.id;
    delete updateData._id;
    delete updateData.storeId;

    if (updateData.tableNo) {
      updateData.tableNo = parseInt(updateData.tableNo, 10);
      updateData.qrCodeUrl = await generateTableQR(updateData.tableNo, store);
    }
    if (updateData.capacity) updateData.capacity = parseInt(updateData.capacity, 10);

    const table = await prisma.table.update({
      where: { id: req.params.id },
      data: updateData,
    });
    res.status(200).json({ success: true, data: { ...table, _id: table.id } });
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

    await prisma.table.delete({
      where: { id: req.params.id },
    });
    res.status(200).json({ success: true, message: 'Table removed successfully' });
  } catch (error) {
    next(error);
  }
};
