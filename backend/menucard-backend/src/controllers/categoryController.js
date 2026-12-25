const { prisma } = require('../config/db');
const { resolveStoreForRequest } = require('../utils/storeResolver');

// @desc    Get all active categories for the resolved store
// @route   GET /api/categories
// @access  Public / Store-scoped
exports.getCategories = async (req, res, next) => {
  try {
    const store = await resolveStoreForRequest(req);
    if (!store) {
      return res.status(404).json({ success: false, message: 'Store not found' });
    }
    if (!store.isActive) {
      return res.status(403).json({ success: false, message: 'This store is currently suspended' });
    }

    const { includeInactive } = req.query;
    const where = { storeId: store.id };
    if (includeInactive !== 'true') {
      where.isActive = true;
    }

    const categories = await prisma.category.findMany({
      where,
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });
    const formatted = categories.map((c) => ({ ...c, _id: c.id }));
    res.status(200).json({ success: true, count: formatted.length, data: formatted });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new category in the owner's store
// @route   POST /api/categories
// @access  Private (Store Admin)
exports.createCategory = async (req, res, next) => {
  try {
    const storeId = req.user.storeId;
    const { name, description, image, order, isActive } = req.body;
    const category = await prisma.category.create({
      data: {
        storeId,
        name: name.trim(),
        description: description || null,
        image: image || null,
        order: order !== undefined ? Number(order) : 0,
        isActive: isActive !== undefined ? Boolean(isActive) : true,
      },
    });
    res.status(201).json({ success: true, data: { ...category, _id: category.id } });
  } catch (error) {
    next(error);
  }
};

// @desc    Update category in owner's store
// @route   PUT /api/categories/:id
// @access  Private (Store Admin)
exports.updateCategory = async (req, res, next) => {
  try {
    const existing = await prisma.category.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.storeId !== req.user.storeId) {
      return res.status(404).json({ success: false, message: 'Category not found in your store' });
    }

    const updateData = { ...req.body };
    delete updateData.id;
    delete updateData._id;
    delete updateData.storeId;
    if (updateData.order !== undefined) updateData.order = Number(updateData.order);
    if (updateData.isActive !== undefined) updateData.isActive = Boolean(updateData.isActive);

    const category = await prisma.category.update({
      where: { id: req.params.id },
      data: updateData,
    });
    res.status(200).json({ success: true, data: { ...category, _id: category.id } });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete category from owner's store
// @route   DELETE /api/categories/:id
// @access  Private (Store Admin)
exports.deleteCategory = async (req, res, next) => {
  try {
    const existing = await prisma.category.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.storeId !== req.user.storeId) {
      return res.status(404).json({ success: false, message: 'Category not found in your store' });
    }

    await prisma.category.delete({
      where: { id: req.params.id },
    });
    res.status(200).json({ success: true, message: 'Category deleted successfully' });
  } catch (error) {
    next(error);
  }
};
