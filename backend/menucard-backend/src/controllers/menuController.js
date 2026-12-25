const { prisma } = require('../config/db');
const { resolveStoreForRequest } = require('../utils/storeResolver');
const { emitMenuStockUpdate } = require('../sockets/orderSocket');

// @desc    Get menu items for resolved store (with filtering)
// @route   GET /api/menu
// @access  Public / Store-scoped
exports.getMenuItems = async (req, res, next) => {
  try {
    const store = await resolveStoreForRequest(req);
    if (!store) {
      return res.status(404).json({ success: false, message: 'Store not found' });
    }
    if (!store.isActive) {
      return res.status(403).json({ success: false, message: 'This store is currently suspended' });
    }

    const { category, isVeg, inStock, isBestseller } = req.query;
    const where = { storeId: store.id };

    if (category) {
      where.OR = [
        { categoryId: category },
        { category: { name: { equals: category, mode: 'insensitive' } } },
      ];
    }
    if (isVeg !== undefined) where.isVeg = isVeg === 'true';
    if (inStock !== undefined) where.inStock = inStock === 'true';
    if (isBestseller !== undefined) where.isBestseller = isBestseller === 'true';

    const menuItems = await prisma.menuItem.findMany({
      where,
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = menuItems.map((item) => ({
      ...item,
      _id: item.id,
      category: item.category ? { ...item.category, _id: item.category.id } : null,
    }));

    res.status(200).json({ success: true, count: formatted.length, data: formatted });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single menu item
// @route   GET /api/menu/:id
// @access  Public
exports.getMenuItem = async (req, res, next) => {
  try {
    const menuItem = await prisma.menuItem.findUnique({
      where: { id: req.params.id },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    if (!menuItem) {
      return res.status(404).json({ success: false, message: 'Menu item not found' });
    }

    res.status(200).json({
      success: true,
      data: {
        ...menuItem,
        _id: menuItem.id,
        category: menuItem.category ? { ...menuItem.category, _id: menuItem.category.id } : null,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create menu item in owner's store
// @route   POST /api/menu
// @access  Private (Store Admin)
exports.createMenuItem = async (req, res, next) => {
  try {
    const storeId = req.user.storeId;
    const { name, description, price, category, categoryId, isVeg, isBestseller, inStock, image } = req.body;
    let targetCategoryId = categoryId || category;

    if (!targetCategoryId) {
      return res.status(400).json({ success: false, message: 'Category reference is required' });
    }

    let cat = await prisma.category.findFirst({
      where: { id: targetCategoryId, storeId },
    });
    if (!cat) {
      cat = await prisma.category.findUnique({
        where: { storeId_name: { storeId, name: targetCategoryId } },
      });
      if (!cat) {
        cat = await prisma.category.create({
          data: { storeId, name: targetCategoryId, order: 1, isActive: true },
        });
      }
      targetCategoryId = cat.id;
    }

    const menuItem = await prisma.menuItem.create({
      data: {
        storeId,
        name: name.trim(),
        description: description || '',
        price: parseFloat(price),
        categoryId: targetCategoryId,
        isVeg: isVeg !== undefined ? Boolean(isVeg) : true,
        isBestseller: isBestseller !== undefined ? Boolean(isBestseller) : false,
        inStock: inStock !== undefined ? Boolean(inStock) : true,
        image: image || '',
      },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    res.status(201).json({
      success: true,
      data: {
        ...menuItem,
        _id: menuItem.id,
        category: menuItem.category ? { ...menuItem.category, _id: menuItem.category.id } : null,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update menu item in owner's store
// @route   PUT /api/menu/:id
// @access  Private (Store Admin)
exports.updateMenuItem = async (req, res, next) => {
  try {
    const storeId = req.user.storeId;
    const existing = await prisma.menuItem.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.storeId !== storeId) {
      return res.status(404).json({ success: false, message: 'Menu item not found in your store' });
    }

    const updateData = { ...req.body };
    delete updateData.id;
    delete updateData._id;
    delete updateData.storeId;

    if (updateData.category || updateData.categoryId) {
      let targetCategoryId = updateData.categoryId || updateData.category;
      let cat = await prisma.category.findFirst({ where: { id: targetCategoryId, storeId } });
      if (!cat) {
        cat = await prisma.category.findUnique({
          where: { storeId_name: { storeId, name: targetCategoryId } },
        });
        if (!cat) {
          cat = await prisma.category.create({
            data: { storeId, name: targetCategoryId, order: 1, isActive: true },
          });
        }
        targetCategoryId = cat.id;
      }
      updateData.categoryId = targetCategoryId;
      delete updateData.category;
    }

    if (updateData.price !== undefined) updateData.price = parseFloat(updateData.price);
    if (updateData.isVeg !== undefined) updateData.isVeg = Boolean(updateData.isVeg);
    if (updateData.isBestseller !== undefined) updateData.isBestseller = Boolean(updateData.isBestseller);
    if (updateData.inStock !== undefined) updateData.inStock = Boolean(updateData.inStock);

    const menuItem = await prisma.menuItem.update({
      where: { id: req.params.id },
      data: updateData,
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    res.status(200).json({
      success: true,
      data: {
        ...menuItem,
        _id: menuItem.id,
        category: menuItem.category ? { ...menuItem.category, _id: menuItem.category.id } : null,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle item stock status
// @route   PATCH /api/menu/:id/stock
// @access  Private (Store Admin, Kitchen, Staff)
exports.toggleStock = async (req, res, next) => {
  try {
    const existing = await prisma.menuItem.findUnique({
      where: { id: req.params.id },
    });

    if (!existing || existing.storeId !== req.user.storeId) {
      return res.status(404).json({ success: false, message: 'Menu item not found in your store' });
    }

    const newInStock = req.body.inStock !== undefined ? Boolean(req.body.inStock) : !existing.inStock;

    const menuItem = await prisma.menuItem.update({
      where: { id: req.params.id },
      data: { inStock: newInStock },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    const formatted = {
      ...menuItem,
      _id: menuItem.id,
      isOutOfStock: !menuItem.inStock,
      category: menuItem.category ? { ...menuItem.category, _id: menuItem.category.id } : null,
    };

    emitMenuStockUpdate(formatted);

    res.status(200).json({
      success: true,
      data: formatted,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete menu item
// @route   DELETE /api/menu/:id
// @access  Private (Store Admin)
exports.deleteMenuItem = async (req, res, next) => {
  try {
    const existing = await prisma.menuItem.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.storeId !== req.user.storeId) {
      return res.status(404).json({ success: false, message: 'Menu item not found in your store' });
    }

    await prisma.menuItem.delete({
      where: { id: req.params.id },
    });
    res.status(200).json({ success: true, message: 'Menu item deleted successfully' });
  } catch (error) {
    next(error);
  }
};
