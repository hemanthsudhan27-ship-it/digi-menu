const express = require('express');
const router = express.Router();
const {
  createOrder,
  getOrders,
  getOrder,
  getTableOrders,
  updateOrderStatus,
} = require('../controllers/orderController');
const { protect } = require('../middlewares/authMiddleware');
const { authorize } = require('../middlewares/roleMiddleware');

router.route('/')
  .get(protect, authorize('admin', 'kitchen', 'server', 'staff'), getOrders)
  .post(createOrder);

router.route('/:id')
  .get(getOrder);

router.patch('/:id/status', protect, authorize('admin', 'kitchen', 'server', 'staff'), updateOrderStatus);
router.get('/table/:tableId', getTableOrders);

module.exports = router;
