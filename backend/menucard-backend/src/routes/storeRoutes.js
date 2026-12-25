const express = require('express');
const router = express.Router();
const { prisma } = require('../config/db');

// Public list of active stores with their tables (used by root portal & customer pages)
router.get('/', async (req, res, next) => {
  try {
    const stores = await prisma.store.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        address: true,
        isDefault: true,
        tables: {
          select: { id: true, tableNo: true, capacity: true, status: true },
          orderBy: { tableNo: 'asc' },
        },
      },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });

    res.status(200).json({ success: true, count: stores.length, data: stores });
  } catch (error) {
    next(error);
  }
});

router.get('/:slugOrId', async (req, res, next) => {
  try {
    const s = req.params.slugOrId;
    const store = await prisma.store.findFirst({
      where: { OR: [{ id: s }, { slug: s.toLowerCase() }] },
      select: {
        id: true,
        name: true,
        slug: true,
        address: true,
        phone: true,
        isActive: true,
        isDefault: true,
      },
    });
    if (!store) {
      return res.status(404).json({ success: false, message: 'Store not found' });
    }
    res.status(200).json({ success: true, data: store });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
