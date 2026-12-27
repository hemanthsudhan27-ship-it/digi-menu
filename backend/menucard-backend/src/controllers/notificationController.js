const {
  getStoreNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} = require('../utils/notificationStore');
const {
  emitNotificationUpdated,
  emitNotificationsReadAll,
} = require('../sockets/orderSocket');

// @desc    Get store notifications (customer waiter/bill requests, new orders, ready alerts)
// @route   GET /api/notifications
// @access  Private (Store Admin, Kitchen, Server, Staff)
exports.getNotifications = async (req, res, next) => {
  try {
    const notifications = await getStoreNotifications(req.user.storeId);
    const unreadCount = notifications.filter((n) => !n.read).length;
    res.status(200).json({
      success: true,
      unreadCount,
      count: notifications.length,
      data: notifications,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark a notification as read / resolved
// @route   PATCH /api/notifications/:id/read
// @access  Private (Store Admin, Kitchen, Server, Staff)
exports.markAsRead = async (req, res, next) => {
  try {
    const resolved = req.body?.resolved !== undefined ? Boolean(req.body.resolved) : true;
    const updated = markNotificationRead(req.user.storeId, req.params.id, {
      resolved,
      resolvedBy: req.user.name || req.user.role,
    });

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    emitNotificationUpdated(req.user.storeId, updated);
    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark all notifications as read for current store
// @route   PATCH /api/notifications/read-all
// @access  Private (Store Admin, Kitchen, Server, Staff)
exports.markAllAsRead = async (req, res, next) => {
  try {
    const updatedList = markAllNotificationsRead(
      req.user.storeId,
      req.user.name || req.user.role
    );
    emitNotificationsReadAll(req.user.storeId);
    res.status(200).json({
      success: true,
      unreadCount: 0,
      count: updatedList.length,
      data: updatedList,
    });
  } catch (error) {
    next(error);
  }
};
