const jwt = require('jsonwebtoken');
const { prisma } = require('../config/db');
const { getDefaultStore } = require('../utils/storeResolver');

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    if (process.env.NODE_ENV === 'development' || !process.env.NODE_ENV) {
      const defaultStore = await getDefaultStore();
      let defaultAdmin = await prisma.admin.findFirst({
        where: {
          role: { not: 'superadmin' },
          storeId: defaultStore.id,
        },
        include: {
          store: {
            select: { id: true, name: true, slug: true, isActive: true, plan: true, isDefault: true },
          },
        },
      });
      if (!defaultAdmin) {
        defaultAdmin = await prisma.admin.findFirst({
          where: { role: { not: 'superadmin' } },
          include: {
            store: {
              select: { id: true, name: true, slug: true, isActive: true, plan: true, isDefault: true },
            },
          },
        });
      }
      if (!defaultAdmin) {
        defaultAdmin = await prisma.admin.create({
          data: {
            name: 'Admin',
            email: 'admin@cafemenu.com',
            password: 'local_dev_password_hash',
            role: 'admin',
            storeId: defaultStore.id,
          },
          include: {
            store: {
              select: { id: true, name: true, slug: true, isActive: true, plan: true, isDefault: true },
            },
          },
        });
      }
      if (!defaultAdmin.storeId) {
        defaultAdmin = await prisma.admin.update({
          where: { id: defaultAdmin.id },
          data: { storeId: defaultStore.id },
          include: {
            store: {
              select: { id: true, name: true, slug: true, isActive: true, plan: true, isDefault: true },
            },
          },
        });
      }
      req.user = defaultAdmin;
      return next();
    }

    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route, token missing',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'super_secret_jwt_key_cafe_menu_2026');
    const admin = await prisma.admin.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        storeId: true,
        store: {
          select: { id: true, name: true, slug: true, isActive: true, plan: true, isDefault: true },
        },
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!admin) {
      return res.status(401).json({
        success: false,
        message: 'The user belonging to this token no longer exists',
      });
    }

    if (admin.store && !admin.store.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your store has been suspended by Super Admin. Please contact support.',
      });
    }

    if (!admin.storeId && admin.role !== 'superadmin') {
      const defaultStore = await getDefaultStore();
      admin.storeId = defaultStore.id;
      admin.store = defaultStore;
    }

    req.user = admin;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized, invalid token',
      error: error.message,
    });
  }
};

module.exports = { protect };
