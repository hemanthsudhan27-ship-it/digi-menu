const bcrypt = require('bcryptjs');
const { prisma } = require('../config/db');

const ALLOWED_STAFF_ROLES = ['kitchen', 'server', 'staff'];

// @desc    List all staff members (kitchen, server, staff) for the owner's store
// @route   GET /api/staff
// @access  Private (Store Owner: admin)
exports.getStaff = async (req, res, next) => {
  try {
    const staff = await prisma.admin.findMany({
      where: {
        storeId: req.user.storeId,
        role: { in: ALLOWED_STAFF_ROLES },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        storeId: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({ success: true, count: staff.length, data: staff });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new staff member (kitchen or server) for the owner's store
// @route   POST /api/staff
// @access  Private (Store Owner: admin)
exports.createStaff = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required',
      });
    }

    const targetRole = role || 'server';
    if (!ALLOWED_STAFF_ROLES.includes(targetRole)) {
      return res.status(400).json({
        success: false,
        message: `Invalid staff role. Allowed: ${ALLOWED_STAFF_ROLES.join(', ')}`,
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await prisma.admin.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email already exists',
      });
    }

    const hashedPassword = await bcrypt.hash(password, await bcrypt.genSalt(10));
    const member = await prisma.admin.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: targetRole,
        storeId: req.user.storeId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        storeId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.status(201).json({ success: true, data: member });
  } catch (error) {
    next(error);
  }
};

// @desc    Update staff member details, role, or password
// @route   PUT /api/staff/:id
// @access  Private (Store Owner: admin)
exports.updateStaff = async (req, res, next) => {
  try {
    const existing = await prisma.admin.findUnique({ where: { id: req.params.id } });
    if (
      !existing ||
      existing.storeId !== req.user.storeId ||
      !ALLOWED_STAFF_ROLES.includes(existing.role)
    ) {
      return res.status(404).json({ success: false, message: 'Staff member not found in your store' });
    }

    const { name, email, password, role } = req.body;
    const data = {};

    if (name !== undefined) data.name = name.trim();
    if (email !== undefined) data.email = email.toLowerCase().trim();
    if (role !== undefined) {
      if (!ALLOWED_STAFF_ROLES.includes(role)) {
        return res.status(400).json({
          success: false,
          message: `Invalid staff role. Allowed: ${ALLOWED_STAFF_ROLES.join(', ')}`,
        });
      }
      data.role = role;
    }
    if (password) {
      data.password = await bcrypt.hash(password, await bcrypt.genSalt(10));
    }

    const updated = await prisma.admin.update({
      where: { id: req.params.id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        storeId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

// @desc    Remove a staff member from the owner's store
// @route   DELETE /api/staff/:id
// @access  Private (Store Owner: admin)
exports.deleteStaff = async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ success: false, message: 'Cannot delete your own account' });
    }

    const existing = await prisma.admin.findUnique({ where: { id: req.params.id } });
    if (
      !existing ||
      existing.storeId !== req.user.storeId ||
      !ALLOWED_STAFF_ROLES.includes(existing.role)
    ) {
      return res.status(404).json({ success: false, message: 'Staff member not found in your store' });
    }

    await prisma.admin.delete({ where: { id: req.params.id } });
    res.status(200).json({ success: true, message: 'Staff member removed successfully' });
  } catch (error) {
    next(error);
  }
};
