const { prisma } = require('../config/db');
const { getPeriodRange, buildFinancialReport } = require('../utils/financialReportBuilder');

// @desc    Get invoice / bill details for an order
// @route   GET /api/billing/order/:orderId
// @access  Public / Staff
exports.getOrderBill = async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.orderId },
      include: {
        table: {
          select: { id: true, tableNo: true },
        },
        items: {
          include: {
            menuItem: {
              select: { id: true, name: true, price: true },
            },
          },
        },
      },
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const subTotal = order.totalAmount;
    const taxRate = 0.05;
    const tax = Math.round(subTotal * taxRate * 100) / 100;
    const grandTotal = Math.round((subTotal + tax) * 100) / 100;

    res.status(200).json({
      success: true,
      data: {
        orderId: order.id,
        _id: order.id,
        orderNumber: order.orderNumber,
        tableNo: order.table ? order.table.tableNo : null,
        items: order.items.map((item) => ({ ...item, _id: item.id })),
        subTotal,
        tax,
        grandTotal,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        orderStatus: order.status,
        createdAt: order.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Record payment for an order in owner's store
// @route   PATCH /api/billing/order/:orderId/pay
// @access  Private (Store Admin)
exports.recordPayment = async (req, res, next) => {
  try {
    const { paymentMethod } = req.body;
    const validMethods = ['cash', 'upi', 'card'];

    if (!paymentMethod || !validMethods.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: `Please specify valid paymentMethod: ${validMethods.join(', ')}`,
      });
    }

    const order = await prisma.order.findUnique({
      where: { id: req.params.orderId },
    });

    if (!order || order.storeId !== req.user.storeId) {
      return res.status(404).json({ success: false, message: 'Order not found in your store' });
    }

    const updatedOrder = await prisma.order.update({
      where: { id: req.params.orderId },
      data: {
        paymentStatus: 'paid',
        paymentMethod,
      },
    });

    res.status(200).json({
      success: true,
      message: 'Payment recorded successfully',
      data: {
        orderId: updatedOrder.id,
        _id: updatedOrder.id,
        orderNumber: updatedOrder.orderNumber,
        paymentStatus: updatedOrder.paymentStatus,
        paymentMethod: updatedOrder.paymentMethod,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get financial & billing summary for today (Store-scoped)
// @route   GET /api/billing/summary
// @access  Private (Store Admin)
exports.getBillingSummary = async (req, res, next) => {
  try {
    const storeId = req.user.storeId;
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const todayOrders = await prisma.order.findMany({
      where: {
        storeId,
        createdAt: { gte: startOfDay, lte: endOfDay },
      },
      select: {
        id: true,
        totalAmount: true,
        paymentStatus: true,
        paymentMethod: true,
        status: true,
      },
    });

    const totalOrders = todayOrders.length;
    const completedOrders = todayOrders.filter((o) => o.status === 'completed').length;
    const paidOrders = todayOrders.filter((o) => o.paymentStatus === 'paid');

    const totalRevenue = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    const paymentBreakdown = {
      cash: paidOrders.filter((o) => o.paymentMethod === 'cash').reduce((sum, o) => sum + o.totalAmount, 0),
      upi: paidOrders.filter((o) => o.paymentMethod === 'upi').reduce((sum, o) => sum + o.totalAmount, 0),
      card: paidOrders.filter((o) => o.paymentMethod === 'card').reduce((sum, o) => sum + o.totalAmount, 0),
    };

    res.status(200).json({
      success: true,
      data: {
        date: startOfDay.toISOString().split('T')[0],
        totalOrders,
        completedOrders,
        paidOrdersCount: paidOrders.length,
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        paymentBreakdown,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Comprehensive Daily/Weekly/Monthly/All-Time financial report (Store-scoped)
// @route   GET /api/billing/financials?period=daily|weekly|monthly|all
// @access  Private (Store Admin)
exports.getFinancialReport = async (req, res, next) => {
  try {
    const storeId = req.user.storeId;
    const periodInfo = getPeriodRange(req.query.period || 'monthly');

    const orderWhere = { storeId };
    if (periodInfo.start) {
      orderWhere.createdAt = { gte: periodInfo.start, lte: periodInfo.end };
    }

    const prevWhere = periodInfo.prevStart
      ? { storeId, createdAt: { gte: periodInfo.prevStart, lte: periodInfo.prevEnd } }
      : null;

    const [orders, previousOrders, menuItems] = await Promise.all([
      prisma.order.findMany({
        where: orderWhere,
        include: {
          items: {
            include: {
              menuItem: {
                select: {
                  id: true,
                  category: { select: { name: true } },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prevWhere
        ? prisma.order.findMany({
            where: prevWhere,
            select: { id: true, totalAmount: true, status: true, paymentStatus: true },
          })
        : Promise.resolve([]),
      prisma.menuItem.findMany({
        where: { storeId },
        include: { category: { select: { name: true } } },
      }),
    ]);

    const report = buildFinancialReport({
      periodInfo,
      orders,
      previousOrders,
      menuItems,
    });

    res.status(200).json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
};
