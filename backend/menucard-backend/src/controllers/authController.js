const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { prisma } = require('../config/db');
const { getDefaultStore } = require('../utils/storeResolver');

const generateToken = (admin) => {
  return jwt.sign(
    { id: admin.id, role: admin.role, storeId: admin.storeId || null },
    process.env.JWT_SECRET || 'super_secret_jwt_key_cafe_menu_2026',
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

// @desc    Register initial admin or staff
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res, next) => {
  try {
    const { name, email, password, role, storeId } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }

    const existingAdmin = await prisma.admin.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (existingAdmin) {
      return res.status(400).json({ success: false, message: 'Admin with this email already exists' });
    }

    let resolvedStoreId = storeId || null;
    if (!resolvedStoreId) {
      const defaultStore = await getDefaultStore();
      resolvedStoreId = defaultStore.id;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const admin = await prisma.admin.create({
      data: {
        name: name.trim(),
        email: email.toLowerCase().trim(),
        password: hashedPassword,
        role: role === 'staff' ? 'staff' : 'admin',
        storeId: resolvedStoreId,
      },
      include: {
        store: {
          select: { id: true, name: true, slug: true, isActive: true, plan: true, isDefault: true },
        },
      },
    });

    const token = generateToken(admin);

    res.status(201).json({
      success: true,
      data: {
        id: admin.id,
        _id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        storeId: admin.storeId,
        store: admin.store,
        token,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login store owner / admin / staff
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const admin = await prisma.admin.findUnique({
      where: { email: email.toLowerCase().trim() },
      include: {
        store: {
          select: { id: true, name: true, slug: true, isActive: true, plan: true, isDefault: true },
        },
      },
    });

    if (!admin) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (admin.store && !admin.store.isActive) {
      return res.status(403).json({
        success: false,
        message: 'This store is currently suspended by Super Admin.',
      });
    }

    const token = generateToken(admin);

    res.status(200).json({
      success: true,
      data: {
        id: admin.id,
        _id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        storeId: admin.storeId,
        store: admin.store,
        token,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current authenticated store owner profile
// @route   GET /api/auth/me
// @access  Private (authMiddleware)
exports.getMe = async (req, res, next) => {
  try {
    const admin = await prisma.admin.findUnique({
      where: { id: req.user.id },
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
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.status(200).json({
      success: true,
      data: {
        ...admin,
        _id: admin.id,
      },
    });
  } catch (error) {
    next(error);
  }
};
