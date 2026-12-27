const express = require('express');
const router = express.Router();
const {
  getOrderBill,
  recordPayment,
  getBillingSummary,
  getFinancialReport,
} = require('../controllers/billingController');
const { protect } = require('../middlewares/authMiddleware');
const { authorize } = require('../middlewares/roleMiddleware');

router.get('/order/:orderId', getOrderBill);
router.patch('/order/:orderId/pay', protect, authorize('admin'), recordPayment);
router.get('/summary', protect, authorize('admin'), getBillingSummary);
router.get('/financials', protect, authorize('admin'), getFinancialReport);

module.exports = router;
